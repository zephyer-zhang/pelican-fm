import { bumpTraffic, makeStreetActors, moveStreetActors } from './actors.js';
import { BUTTON_TICKS, ESCAPE_TICKS, PARK_TICKS, UPGRADES, UPGRADE_COST, chooseLineup, inBay, makeCall, stopped } from './calls.js';
import { angleGap, clamp, distance, mix } from './util.js';
import { BAYS, BILLBOARDS, STATION, VIEW_HEIGHT, VIEW_WIDTH, clearPath, followCamera, moveBody, missionBays, nearestRoad, roadField, sidewalkExit } from './world.js';

export const STEP = 1 / 60;
export const REPLAY_SAMPLES = 60;
const SAMPLE_TICKS = 6;
const COOL_TICKS = 240;
const CONTACT_TICKS = 120;
const BUTTON_RADIUS = 20;
const WALK_RADIUS = 6;

const blankTape = pose => ({ frames: new Array(REPLAY_SAMPLES), head: 0, count: 0, ticks: 0, before: pose });
const transform = ({ x, y, heading }) => ({ x, y, heading });

function readTape(tape) {
  const start = (tape.head - tape.count + REPLAY_SAMPLES) % REPLAY_SAMPLES;
  const path = [tape.before];
  for (let i = 0; i < tape.count; i++) path.push(tape.frames[(start + i) % REPLAY_SAMPLES]);
  return path;
}

export function replayReady(tape) {
  if (tape.count < REPLAY_SAMPLES) return false;
  const path = readTape(tape);
  let travel = 0;
  for (let i = 1; i < path.length; i++) {
    travel += distance(path[i - 1], path[i]);
    if (travel >= 48) return true;
  }
  return false;
}

function record(tape, player) {
  tape.ticks++;
  if (tape.ticks < SAMPLE_TICKS) return;
  tape.ticks = 0;
  if (tape.count === REPLAY_SAMPLES) tape.before = tape.frames[tape.head];
  tape.frames[tape.head] = transform(player);
  tape.head = (tape.head + 1) % REPLAY_SAMPLES;
  tape.count = Math.min(tape.count + 1, REPLAY_SAMPLES);
}

function resetCall(game) {
  const pose = game.curb;
  game.player = { ...pose, speed: 0, vx: 0, vy: 0 };
  game.walker = null;
  game.tape = blankTape(transform(pose));
  game.echo = null;
  game.tuners = [];
  game.wanted = 0;
  game.cool = 0;
  game.contact = 0;
  game.parked = 0;
  game.buttonHeld = 0;
  game.flipped = false;
  game.callTicks = 0;
  game.gates = 0;
  if (game.callIndex === 0) game.usedReplay = false;
  game.bumpCooldown = 0;
  game.notice = null;
  Object.assign(game, makeStreetActors(game.world));
  followCamera(game.camera, game.player, STEP, true);
  addHeat(game, game.startHeat);
}

export function newGame(world, { practice = '', district = 'motel', final = false, nearPier = false } = {}) {
  const game = {
    world, calls: [makeCall('delivery')], playlist: [], callIndex: 0,
    curb: nearPier ? { x: BAYS.pier.x - 39, y: BAYS.pier.y, heading: 0 } : STATION,
    camera: { x: 0, y: 0 }, cash: 0, fees: 0, ticks: 0, recoveries: 0,
    phase: 'active', upgrade: null, upgradeOffered: false, usedReplay: false,
    startHeat: 0,
  };
  if (practice === 'escape' || practice === 'sabotage') {
    const other = practice === 'escape' ? 'sabotage' : 'escape';
    const otherDistrict = district === 'motel' ? 'works' : 'motel';
    const selected = makeCall(practice, district);
    const alternate = makeCall(other, otherDistrict);
    game.calls.push(...(final ? [alternate, selected] : [selected, alternate]));
    game.callIndex = final ? 2 : 1;
    game.curb = practice === 'sabotage'
      ? { ...selected.bay, heading: selected.bay.wide ? Math.PI : Math.PI / 2 }
      : { x: 1200, y: 256, heading: Math.PI };
    game.startHeat = practice === 'escape' ? (final ? 3 : 2) : 0;
  }
  resetCall(game);
  return game;
}

export function currentCall(game) {
  return game.calls[Math.min(game.callIndex, game.calls.length - 1)];
}

export const liveActor = game => game.walker ?? game.player;

export function objective(game) {
  const call = currentCall(game);
  if (call.type !== 'sabotage') return call.bay;
  if (game.flipped || (game.walker && !inBay(call.bay, game.player))) return game.player;
  return game.walker ? call.button : call.bay;
}

function drive(world, player, keys, brake) {
  const throttle = (keys.up ? 1 : 0) - (keys.down ? 1 : 0);
  const turn = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
  if (keys.handbrake) {
    player.speed = Math.sign(player.speed) * Math.max(0, Math.abs(player.speed) - 375 * STEP);
  } else if (throttle) {
    const braking = player.speed * throttle < 0;
    const rate = braking ? brake : throttle > 0 ? 130 : 90;
    player.speed += throttle * rate * STEP;
    if (braking && player.speed * throttle > 0) player.speed = 0;
    player.speed = clamp(player.speed, -65, 190);
  } else {
    player.speed *= Math.exp(-1.65 * STEP);
    if (Math.abs(player.speed) < 1) player.speed = 0;
  }
  const steering = clamp(Math.abs(player.speed) / 90, 0, 1) * (keys.handbrake ? 1.15 : 1);
  player.heading += turn * Math.sign(player.speed) * steering * (150 * Math.PI / 180) * STEP;
  const alignment = 1 - Math.exp(-STEP / (keys.handbrake ? 0.24 : 0.12));
  player.vx = mix(player.vx, Math.cos(player.heading) * player.speed, alignment);
  player.vy = mix(player.vy, Math.sin(player.heading) * player.speed, alignment);
  if (Math.hypot(player.vx, player.vy) < 0.3 && player.speed === 0) player.vx = player.vy = 0;

  const { hitX, hitY } = moveBody(world, player, player.vx * STEP, player.vy * STEP);
  if (hitX) player.vx *= 0.2;
  if (hitY) player.vy *= 0.2;
  if (hitX || hitY) player.speed *= 0.75;
}

function updateReplay(game, activate, events) {
  if (!game.echo) {
    if (game.walker) return;
    if (!activate) {
      record(game.tape, game.player);
      return;
    }
    if (!replayReady(game.tape)) {
      record(game.tape, game.player);
      game.notice = { text: 'Drive to fill a moving 6-second take.', ticks: 105 };
      return;
    }
    const path = readTape(game.tape);
    game.echo = { ...path[0], path, ticks: 0 };
    game.tape = blankTape(transform(game.player));
    if (game.callIndex === 0) game.usedReplay = true;
    const radius = game.upgrade === 'aerial' ? 320 : 240;
    let best = radius;
    for (const tuner of game.tuners) {
      const gap = distance(tuner, game.player);
      if (gap > best || (gap === best && game.echo.tuner)) continue;
      best = gap;
      game.echo.tuner = tuner;
    }
    events.push({ type: 'replay', caption: game.echo.tuner ? 'Tape sweep / Tuner diverted' : 'Tape sweep / Echo on air' });
    return;
  }
  const echo = game.echo;
  echo.ticks++;
  if (echo.ticks >= REPLAY_SAMPLES * SAMPLE_TICKS) {
    game.echo = null;
    game.tape = blankTape(transform(game.player));
    return;
  }
  const index = Math.floor(echo.ticks / SAMPLE_TICKS);
  const fraction = (echo.ticks % SAMPLE_TICKS) / SAMPLE_TICKS;
  const a = echo.path[index];
  const b = echo.path[index + 1];
  echo.x = mix(a.x, b.x, fraction);
  echo.y = mix(a.y, b.y, fraction);
  echo.heading = a.heading + angleGap(a.heading, b.heading) * fraction;
}

function summon(game) {
  const player = liveActor(game);
  const tutorial = game.callIndex === 0;
  const angle = player.heading + Math.PI + (tutorial ? 0 : game.tuners.length * 1.5);
  const offset = tutorial ? 156 : 260;
  const point = { x: player.x + offset * Math.cos(angle), y: player.y + offset * Math.sin(angle) };
  const eligible = game.world.roadNodes.filter(node =>
    distance(node, player) >= 120 && missionBays.every(bay => distance(node, bay) >= 48) &&
    game.tuners.every(tuner => distance(tuner, node) >= 65) &&
    game.traffic.every(car => distance(car, node) >= 26));
  const { x, y } = game.camera;
  const outside = eligible.filter(node =>
    node.x < x - 18 || node.x > x + VIEW_WIDTH + 18 || node.y < y - 18 || node.y > y + VIEW_HEIGHT + 18);
  const entrances = !tutorial && outside.length ? outside : eligible;
  const start = entrances.reduce((nearest, node) =>
    distance(node, point) < distance(nearest, point) ? node : nearest, entrances[0]);
  game.tuners.push({ x: start.x, y: start.y, heading: player.heading, target: 'live', waypoint: null, contact: 0 });
}

function addHeat(game, stars) {
  const wanted = Math.min(3, game.wanted + stars);
  if (wanted > game.wanted) game.cool = 0;
  while (game.wanted < wanted) {
    summon(game);
    game.wanted++;
  }
}

function checkGate(game, events) {
  if (game.callIndex !== 0 || game.gates) return;
  const { x, y } = game.player;
  if (x < 1272 || Math.abs(y - 256) >= 32) return;
  game.gates = 1;
  addHeat(game, 1);
  events.push({ type: 'heat', caption: 'Ratings gate / Tuner on your signal' });
}

function moveTuner(game, tuner, signal, rank) {
  const { world } = game;
  let target = signal;
  const range = distance(tuner, signal);
  // The tuner stops one car-length short. A wall behind the signal needn't clear its body.
  const approach = Math.max(0, 1 - 12 / Math.max(1, range));
  const stop = { x: mix(tuner.x, signal.x, approach), y: mix(tuner.y, signal.y, approach) };
  const direct = range < 176 && clearPath(world, tuner, stop);
  if (direct) {
    tuner.waypoint = null;
  } else {
    if (!tuner.waypoint || distance(tuner, tuner.waypoint) <= 5) {
      let origin = nearestRoad(world, tuner);
      if (!clearPath(world, tuner, origin)) {
        const visible = world.roadNodes.filter(node => distance(tuner, node) < 160 && clearPath(world, tuner, node));
        origin = visible.reduce((a, b) => distance(tuner, b) < distance(tuner, a) ? b : a, visible[0] ?? origin);
      }
      tuner.waypoint = origin;
      if (distance(tuner, origin) <= 6) {
        const field = roadField(world, nearestRoad(world, signal));
        const next = origin.neighbors.find(id => field[id] >= 0 && field[id] < field[origin.id]);
        if (next !== undefined) tuner.waypoint = world.roads[next];
      }
    }
    target = tuner.waypoint;
  }
  const gap = distance(tuner, target);
  if (gap < (direct ? 12 : 2)) return;
  const heading = Math.atan2(target.y - tuner.y, target.x - tuner.x);
  tuner.heading += clamp(angleGap(tuner.heading, heading), -0.12, 0.12);
  const stride = Math.min((108 + rank * 7) * STEP, gap);
  moveBody(world, tuner, Math.cos(heading) * stride, Math.sin(heading) * stride);
}

function updateTuners(game, events) {
  let hot = false;
  game.contact = 0;
  const player = liveActor(game);
  for (let rank = 0; rank < game.tuners.length; rank++) {
    const tuner = game.tuners[rank];
    const nextTarget = game.echo?.tuner === tuner ? 'echo' : 'live';
    if (nextTarget !== tuner.target) {
      tuner.waypoint = null;
      tuner.target = nextTarget;
    }
    moveTuner(game, tuner, tuner.target === 'echo' ? game.echo : player, rank);
    const gap = distance(tuner, player);
    const live = tuner.target === 'live';
    tuner.contact = live && gap <= 23 ? tuner.contact + 1 : 0;
    game.contact = Math.max(game.contact, tuner.contact);
    hot ||= live && gap <= 96;
  }
  if (game.contact >= CONTACT_TICKS) {
    retryCall(game, 'bust', 'Busted / Back on air from the call start', events);
    return true;
  }
  game.cool = game.wanted > 0 && !hot ? game.cool + 1 : 0;
  if (game.cool >= COOL_TICKS) {
    game.wanted--;
    // Preserve a diverted tuner as the visible payoff when another is still live.
    const liveIndex = game.tuners.findIndex(tuner => tuner.target === 'live');
    const [removed] = game.tuners.splice(Math.max(0, liveIndex), 1);
    if (game.echo?.tuner === removed) game.echo.tuner = null;
    game.cool = 0;
    events.push({ type: 'cool', caption: game.wanted ? 'Signal fading / One star cleared' : 'Tuner lost / Dial COLD' });
  }
  return false;
}

function retryCall(game, type, caption, events) {
  game.recoveries++;
  resetCall(game);
  events.push({ type, caption });
}

function completeCall(game, events) {
  const call = currentCall(game);
  game.fees += call.fee;
  game.cash += call.fee;
  game.playlist.push({ ...call, ticks: game.callTicks });
  if (game.callIndex === 0) game.calls.push(...chooseLineup(game.world.seed, game.usedReplay));
  game.callIndex++;
  events.push({ type: 'ident', notes: call.notes, caption: call.signoff });
  game.phase = game.callIndex === game.calls.length ? 'results' : !game.upgradeOffered ? 'upgrade' : 'offer';
}

export function chooseUpgrade(game, key) {
  if (game.phase !== 'upgrade') return;
  if (key !== 'bank' && (!Object.hasOwn(UPGRADES, key) || game.cash < UPGRADE_COST)) return;
  game.upgradeReceipt = key === 'bank' ? 'Banked the fee'
    : `${UPGRADES[key].name} installed / ${UPGRADES[key].change}`;
  if (key !== 'bank') {
    game.upgrade = key;
    game.cash -= UPGRADE_COST;
  }
  game.upgradeOffered = true;
  game.phase = 'offer';
}

export function acceptCall(game) {
  if (game.phase !== 'offer') return [];
  const call = currentCall(game);
  const departure = game.playlist.at(-1).bay;
  // Start from the last socket, facing the through street.
  let heading = Math.PI;
  if (departure.id === 'motel') heading = departure === BILLBOARDS.motel.bay ? Math.PI / 2 : -Math.PI / 2;
  game.curb = { x: departure.x, y: departure.y, heading };
  const carriedHeat = game.playlist.at(-1).type === 'sabotage' ? game.wanted : 0;
  game.startHeat = Math.max(carriedHeat, call.type === 'escape' ? (game.callIndex === 2 ? 3 : 2) : 0);
  game.phase = 'active';
  game.upgradeReceipt = null;
  resetCall(game);
  const events = game.wanted ? [{ type: 'heat', caption: `${game.wanted} stars / Tuners inbound` }] : [];
  showCaption(game, events);
  return events;
}

function walk(game, keys) {
  const dx = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
  const dy = (keys.down ? 1 : 0) - (keys.up ? 1 : 0);
  const length = Math.hypot(dx, dy);
  if (!length) return;
  game.walker.heading = Math.atan2(dy, dx);
  const stride = 78 * STEP / length;
  moveBody(game.world, game.walker, dx * stride, dy * stride, WALK_RADIUS);
}

export function byButton(game) {
  const button = currentCall(game).button;
  return button && game.walker && distance(game.walker, button) <= BUTTON_RADIUS;
}

export function driverDoor(player) {
  return { x: player.x + Math.sin(player.heading) * 10, y: player.y - Math.cos(player.heading) * 10 };
}

export function byDoor(game) {
  const { player, walker } = game;
  const door = driverDoor(player);
  return walker && distance(walker, door) <= 24 && clearPath(game.world, walker, player, WALK_RADIUS);
}

function interact(game, keys, events) {
  const car = game.player;
  if (!game.walker) {
    if (!keys.interactPressed) return false;
    if (!stopped(car)) {
      game.notice = { text: 'Stop the coupe before getting out', ticks: 105 };
      return false;
    }
    const exit = sidewalkExit(game.world, car);
    if (!exit) {
      game.notice = { text: 'Pull up by a curb', ticks: 105 };
      return false;
    }
    game.walker = { ...exit, speed: 0, heading: car.heading };
    car.speed = car.vx = car.vy = 0;
    game.tape = blankTape(transform(car));
    return false;
  }
  if (!game.flipped && byButton(game) && inBay(currentCall(game).bay, car)) {
    game.buttonHeld = keys.interact ? game.buttonHeld + 1 : 0;
    if (game.buttonHeld >= BUTTON_TICKS) {
      game.flipped = true;
      addHeat(game, 2);
      events.push({ type: 'squawk', caption: 'Pelican squawk / Signal traced' });
    }
    return false;
  }
  game.buttonHeld = 0;
  if (!keys.interactPressed || !byDoor(game)) return false;
  game.walker = null;
  return game.flipped;
}

function showCaption(game, events) {
  const cue = events.at(-1);
  if (cue) game.notice = { text: cue.caption, ticks: 180 };
}

export function stepGame(game, keys) {
  const events = [];
  if (game.phase !== 'active') return events;
  game.ticks++;
  game.callTicks++;
  if (game.notice && --game.notice.ticks <= 0) game.notice = null;
  if (game.walker) walk(game, keys);
  else {
    const previous = transform(game.player);
    drive(game.world, game.player, keys, game.upgrade === 'tires' ? 299 : 230);
    bumpTraffic(game, previous);
  }
  moveStreetActors(game, STEP, liveActor(game));
  const returned = interact(game, keys, events);
  updateReplay(game, keys.replay && !game.walker, events);
  checkGate(game, events);
  if (!updateTuners(game, events)) {
    const call = currentCall(game);
    const canPark = !game.walker && call.type !== 'sabotage' && (call.type !== 'escape' || game.wanted === 0);
    game.parked = canPark && stopped(game.player) && inBay(call.bay, game.player) ? game.parked + 1 : 0;
    if (returned || game.parked >= PARK_TICKS) completeCall(game, events);
    else if (call.type === 'escape' && game.callTicks >= ESCAPE_TICKS) {
      retryCall(game, 'timeout', 'Time expired / Escape restarted', events);
    }
  }
  followCamera(game.camera, liveActor(game), STEP);
  showCaption(game, events);
  return events;
}

export function replayPath(game) {
  return game.echo?.path ?? readTape(game.tape);
}
