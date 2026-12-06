import { makeCalls, parkTick } from './calls.js';
import { angleGap, clamp, distance, mix } from './util.js';
import { BAYS, STATION, clearPath, followCamera, moveBody, nearestRoad, roadField } from './world.js';

export const STEP = 1 / 60;
export const REPLAY_SAMPLES = 60;
const SAMPLE_TICKS = 6;
const COOL_TICKS = 240;
const CONTACT_TICKS = 120;
const TUNE_RADIUS = 240;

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
  game.tape = blankTape(transform(pose));
  game.echo = null;
  game.tuners = [];
  game.wanted = 0;
  game.cool = 0;
  game.contact = 0;
  game.parked = 0;
  game.travel = 0;
  game.gates = 0;
  followCamera(game.camera, game.player, STEP, true);
}

export function newGame(world, { debug = false, autodrive = false } = {}) {
  const curb = debug && !autodrive ? { x: BAYS.pier.x - 39, y: BAYS.pier.y, heading: 0 } : STATION;
  const game = {
    world, calls: makeCalls(world.seed), callIndex: 0, curb, camera: { x: 0, y: 0 },
    cash: 0, ticks: 0, recoveries: 0, finished: false, player: null, notice: null,
  };
  resetCall(game);
  return game;
}

export function currentCall(game) {
  return game.calls[Math.min(game.callIndex, game.calls.length - 1)];
}

function drive(world, player, keys) {
  const throttle = (keys.up ? 1 : 0) - (keys.down ? 1 : 0);
  const turn = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
  if (keys.handbrake) {
    player.speed = Math.sign(player.speed) * Math.max(0, Math.abs(player.speed) - 375 * STEP);
  } else if (throttle) {
    const braking = player.speed * throttle < 0;
    const rate = braking ? 230 : throttle > 0 ? 130 : 90;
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
    game.notice = { text: 'Recording on air.', ticks: 110 };
    events.push({ type: 'replay' });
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
  const player = game.player;
  let point;
  if (game.callIndex === 0) {
    const tail = game.tape.before;
    // Start the opening tuner near the beginning of the broadcast path.
    point = { x: tail.x + 144 * Math.cos(tail.heading), y: tail.y + 144 * Math.sin(tail.heading) };
  } else {
    const motion = Math.hypot(player.vx, player.vy) > 5 ? Math.atan2(player.vy, player.vx) : player.heading;
    const angle = motion + Math.PI + (game.gates % 2 ? 0 : 0.6);
    point = { x: player.x + 190 * Math.cos(angle), y: player.y + 190 * Math.sin(angle) };
  }
  const eligible = game.world.roadNodes.filter(node =>
    distance(node, player) >= 120 && game.tuners.every(tuner => distance(tuner, node) >= 55));
  const start = eligible.reduce((nearest, node) =>
    distance(node, point) < distance(nearest, point) ? node : nearest, eligible[0]);
  game.tuners.push({ ...transform({ ...start, heading: player.heading }), target: 'live', touch: 0, waypoint: null });
}

function checkGates(game, events) {
  const gate = game.gates;
  const thresholds = game.callIndex === 0 ? [1050] : game.callIndex === 1 ? [300, 610] : [265, 510, 755];
  const acrossPier = game.callIndex === 0 && game.travel >= 48 &&
    game.player.x >= 1272 && Math.abs(game.player.y - 256) < 32;
  if (gate >= thresholds.length || (game.travel < thresholds[gate] && !acrossPier)) return;
  game.gates++;
  if (game.wanted >= 3) return;
  game.wanted++;
  game.cool = 0;
  summon(game);
  events.push({ type: 'heat' });
}

function moveTuner(game, tuner, signal, rank, fields) {
  const { world } = game;
  let target = signal;
  const direct = clearPath(world, tuner, signal);
  if (direct) {
    tuner.waypoint = null;
  } else {
    const goal = nearestRoad(world, signal);
    if (!fields.has(goal.id)) fields.set(goal.id, roadField(world, goal));
    const field = fields.get(goal.id);
    if (!tuner.waypoint || distance(tuner, tuner.waypoint) <= 5) {
      let origin = nearestRoad(world, tuner);
      if (!clearPath(world, tuner, origin)) {
        const visible = world.roadNodes.filter(node => distance(tuner, node) < 160 && clearPath(world, tuner, node));
        origin = visible.reduce((a, b) => distance(tuner, b) < distance(tuner, a) ? b : a, visible[0] ?? origin);
      }
      tuner.waypoint = origin;
      if (distance(tuner, origin) <= 6) {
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
  const stride = Math.min((140 + rank * 8) * STEP, gap);
  moveBody(world, tuner, Math.cos(heading) * stride, Math.sin(heading) * stride);
}

function updateTuners(game, events) {
  const fields = new Map();
  let hot = false;
  game.contact = 0;
  for (let rank = 0; rank < game.tuners.length; rank++) {
    const tuner = game.tuners[rank];
    const nextTarget = game.echo && distance(tuner, game.echo) <= TUNE_RADIUS ? 'echo' : 'live';
    if (nextTarget !== tuner.target) {
      tuner.waypoint = null;
      tuner.target = nextTarget;
    }
    moveTuner(game, tuner, tuner.target === 'echo' ? game.echo : game.player, rank, fields);
    const gap = distance(tuner, game.player);
    const live = tuner.target === 'live';
    tuner.touch = live && gap <= 23 ? tuner.touch + 1 : 0;
    game.contact = Math.max(game.contact, tuner.touch);
    hot ||= live && gap <= 96;
  }
  if (game.contact >= CONTACT_TICKS) {
    game.recoveries++;
    resetCall(game);
    game.notice = { text: 'BUSTED / Back on air from the call start.', ticks: 180 };
    events.push({ type: 'bust' });
    return true;
  }
  game.cool = game.wanted > 0 && !hot ? game.cool + 1 : 0;
  if (game.cool >= COOL_TICKS) {
    game.wanted--;
    // Preserve a diverted tuner as the visible payoff when another is still live.
    const liveIndex = game.tuners.findIndex(tuner => tuner.target === 'live');
    game.tuners.splice(Math.max(0, liveIndex), 1);
    game.cool = 0;
  }
  return false;
}

function payDelivery(game, events) {
  const call = currentCall(game);
  game.cash += call.fee;
  game.callIndex++;
  events.push({ type: 'delivery', notes: call.notes });
  if (game.callIndex === game.calls.length) {
    game.finished = true;
    return;
  }
  game.curb = transform(game.player);
  game.notice = { text: `+$${call.fee} / ${call.signoff}`, ticks: 180 };
  game.parked = 0;
  game.travel = 0;
  game.gates = 0;
}

export function stepGame(game, keys) {
  const events = [];
  if (game.finished) return events;
  game.ticks++;
  if (game.notice && --game.notice.ticks <= 0) game.notice = null;
  const x = game.player.x;
  const y = game.player.y;
  drive(game.world, game.player, keys);
  game.travel += Math.hypot(game.player.x - x, game.player.y - y);
  updateReplay(game, keys.replay, events);
  checkGates(game, events);
  if (!updateTuners(game, events)) {
    game.parked = parkTick(currentCall(game), game.player, game.parked);
    if (game.parked >= 30) payDelivery(game, events);
  }
  followCamera(game.camera, game.player, STEP);
  return events;
}

export function replayPath(game) {
  return game.echo?.path ?? readTape(game.tape);
}
