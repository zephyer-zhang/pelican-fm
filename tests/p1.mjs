import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdtemp } from 'node:fs/promises';
import { browserChecks, capture } from './p2-browser.mjs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { ESCAPE_TICKS } from '../src/calls.js';
import { acceptCall, chooseUpgrade, currentCall, newGame, replayReady, stepGame } from '../src/sim.js';
import { createWorld } from '../src/world.js';

// Drive through the authored streets using the same inputs as a player.
function runShift(api, useReplay, upgrade, busts = 0, retryContracts = false) {
  const length = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  const angleDelta = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a));
  const checkpoints = [];
  let replayAt = null;
  const positions = [];

  function step(keys) {
    const events = api.step(keys);
    const state = api.state();
    if (state.ticks % 60 === 0) {
      const actor = state.walker ?? state.player;
      positions.push([state.ticks, Math.round(actor.x * 100), Math.round(actor.y * 100), state.wanted, state.cash]);
    }
    if (events.some(event => event.type === 'replay') && state.call.type === 'delivery') {
      if (state.targets[0] !== 'echo') throw new Error('Opening tuner did not divert');
      replayAt = state.ticks;
    }
    return state;
  }

  for (let attempt = 0; attempt < busts; attempt++) {
    for (let tick = 0; tick < 1200 && api.state().recoveries === attempt; tick++)
      step({ up: true });
    if (api.state().recoveries !== attempt + 1) throw new Error('Expected a pier bust');
  }
  for (let i = 0; api.state().phase === 'active' && i < 1800; i++) {
    const { player, wanted, usedReplay, tapeSamples } = api.state();
    step({ up: player.x < 1290, handbrake: player.x >= 1290,
      replay: useReplay && wanted > 0 && !usedReplay && tapeSamples === 60 });
  }
  if (api.state().phase !== 'upgrade' || api.state().fees !== 60) throw new Error('Delivery incomplete');
  if (useReplay && (replayAt === null || replayAt > 1800)) throw new Error('Replay lesson missed');
  api.purchase(upgrade);

  function approach(departure) {
    const { player, call } = api.state();
    const bay = call.bay;
    const points = [[player.x, player.y]];
    const northOfBay = bay.y < 544;
    if (departure === 'pier') {
      if (call.type === 'escape' && bay.id === 'works') points.push(
        [320, 256], [288, 288], [288, 830], [320, 864], [1165, 864], [1202, 839]);
      else if (call.type === 'escape') points.push(
        [318, 256], [288, 286], [288, 512], [320, 544], [448, 544], [500, 565]);
      else if (bay.id === 'works') points.push([1173, 256], [1152, 283], [1152, bay.y - 95], [1167, bay.y - 53]);
      else points.push([759, 256], [735, 283], [736, 516], [703, 544], [624, 544], [580, northOfBay ? 524 : 567]);
    } else if (departure === 'works') {
      points.push([1171, player.y - 6], [1152, player.y - 34], [1152, 575], [1120, 544]);
      if (call.type === 'escape') points.push([318, 544], [288, 512], [288, 286], [320, 256], [706, 256],
        [736, 286], [736, 515], [703, 544]);
      points.push([624, 544], [580, northOfBay ? 524 : 567]);
    } else {
      points.push([548, player.y + (player.y < 544 ? 24 : -24)], [572, 544], [1120, 544], [1152, 574]);
      if (call.type === 'escape') points.push(
        [1152, 833], [1120, 864], [321, 864], [288, 831], [288, 576], [320, 544], [1118, 544], [1152, 576]);
      if (bay.y > 700) points.push([1152, bay.y - 100]);
      points.push([1167, bay.y - 53]);
    }
    points.push([bay.x, bay.y]);
    const path = points.map(([x, y]) => ({ x, y }));
    let next = 1;
    let arrived = false;
    let replayed = false;
    const baseline = api.state().recoveries;
    const samples = [];
    for (let tick = 0; tick < 3400; tick++) {
      const s = api.state();
      if (s.phase !== 'active') return;
      if (tick % 75 === 0) samples.push([tick, Math.round(s.player.x), Math.round(s.player.y), s.wanted, s.cooling, s.contact]);
      if (s.recoveries !== baseline) throw new Error(`Recovery on ${call.type} at ${tick}: ${JSON.stringify(samples)}`);
      const car = s.player;
      const start = path[next - 1];
      const goal = path[next];
      const span = length(start, goal);
      const projection = ((car.x - start.x) * (goal.x - start.x) + (car.y - start.y) * (goal.y - start.y)) / span;
      const final = next === path.length - 1;
      if (final && length(car, goal) < 11) arrived = true;
      if (arrived && call.type === 'sabotage' && Math.abs(car.speed) < 2 && Math.hypot(car.vx, car.vy) < 3) return;
      if (!final && (projection >= span - 13 || length(car, goal) < 21)) next++;
      const target = path[next];
      const heading = Math.atan2(target.y - car.y, target.x - car.x);
      const error = angleDelta(car.heading, heading);
      const gap = length(car, target);
      const ending = next === path.length - 1;
      const wantedSpeed = ending ? Math.min(155, Math.max(34, (gap - 8) * 2.1))
        : gap < 62 ? 98 : 185;
      const replay = !replayed && s.wanted > 0 && s.tapeSamples === 60 &&
        s.tuners.some(tuner => length(tuner, car) < 180);
      replayed ||= replay;
      step({ up: !arrived && car.speed < (Math.abs(error) > 0.63 ? Math.min(wantedSpeed, 61) : wantedSpeed) - 3,
        handbrake: arrived || car.speed > wantedSpeed + 13,
        left: !arrived && error < -0.024, right: !arrived && error > 0.024, replay });
    }
    const s = api.state();
    throw new Error(`Route stalled on ${call.type} ${bay.id} after waypoint ${next}: ${JSON.stringify({
      car: s.player, target: path[next], wanted: s.wanted, cooling: s.cooling, arrived,
    })}`);
  }

  function sabotage(waitForBust = false) {
    let s = step({ interactPressed: true });
    if (!s.walker) throw new Error('Could not exit at billboard bay');
    const button = s.call.button;
    const walkToward = target => {
      const dx = target.x - s.walker.x;
      const dy = target.y - s.walker.y;
      s = step({ up: dy < -1, down: dy > 1, left: dx < -1, right: dx > 1 });
    };
    for (let n = 0; n < 160 && length(s.walker, button) > 12; n++) walkToward(button);
    for (let n = 0; n < 59; n++) s = step({ interact: true, interactPressed: n === 0 });
    if (s.flipped || s.buttonHeld !== 59) throw new Error('Billboard hold ended early');
    s = step({ interact: true });
    if (!s.flipped || s.wanted !== 2) throw new Error('Billboard did not flip and add two stars');
    if (waitForBust) {
      const start = s.recoveries;
      for (let n = 0; n < 1800 && s.recoveries === start; n++) s = step({});
      if (s.recoveries !== start + 1 || s.flipped || s.walker) throw new Error('Sabotage bust failed to reset');
      return;
    }
    const door = { x: s.player.x + 10 * Math.sin(s.player.heading), y: s.player.y - 10 * Math.cos(s.player.heading) };
    for (let n = 0; n < 160 && length(s.walker, door) > 16; n++) walkToward(door);
    s = step({ interactPressed: true });
    if (s.walker || s.phase === 'active') throw new Error('Could not finish by re-entering');
  }

  for (let index = 1; index <= 2; index++) {
    const previous = api.state().playlist.at(-1).district;
    api.accept();
    const { call, wanted, targets, walkers, traffic } = api.state();
    if (walkers !== 12 || traffic.length !== 8) throw new Error('Missing ambient actors');
    if (call.type === 'escape' && (wanted !== index + 1 || targets.length !== wanted)) throw new Error('Wrong starting heat');
    if (retryContracts) {
      const before = api.state();
      if (call.type === 'escape') {
        for (let i = 0; i < 4500; i++) step({ up: true });
        if (api.state().callTicks !== 0) throw new Error('Escape did not time out');
      } else {
        approach(previous);
        sabotage(true);
      }
      const after = api.state();
      if (after.cash !== before.cash || after.fees !== before.fees || after.upgrade !== before.upgrade ||
          after.recoveries !== before.recoveries + 1) throw new Error('Retry lost earned progress');
    }
    approach(previous);
    if (call.type === 'sabotage') sabotage();
    checkpoints.push(api.state().fees);
  }
  const { playlist, ticks, fees, cash, recoveries, phase } = api.state();
  if (phase !== 'results' || fees !== 230 || cash !== (upgrade === 'bank' ? 230 : 180)) throw new Error('Incorrect shift totals');
  return { playlist, ticks, fees, cash, recoveries, replayAt, checkpoints, positions };
}

function simApi(seed) {
  const game = newGame(createWorld(seed));
  return {
    step: keys => stepGame(game, keys),
    accept: () => acceptCall(game),
    purchase: key => chooseUpgrade(game, key),
    state: () => ({
      ...game, call: currentCall(game), cooling: game.cool, tapeSamples: game.tape.count,
      targets: game.tuners.map(tuner => tuner.target), walkers: game.walkers.length,
      playlist: game.playlist.map(({ type, fee, ticks, bay }) => ({ type, fee, ticks, district: bay.id })),
    }),
  };
}

const fixtures = [
  { seed: 7, replay: true, upgrade: 'aerial' },
  { seed: 3, replay: false, upgrade: 'tires' },
];

function checkRecovery() {
  const world = createWorld(7);
  const game = newGame(world, { practice: 'escape' });
  game.cash = 10;
  game.fees = 60;
  game.upgrade = 'aerial';
  const departure = { ...game.player };
  for (const tuner of game.tuners) Object.assign(tuner, departure);
  for (let i = 0; i < 119; i++) assert.equal(stepGame(game, {}).some(event => event.type === 'bust'), false);
  assert.equal(game.contact, 119);
  assert.equal(stepGame(game, {}).at(-1).type, 'bust');
  assert.deepEqual(game.player, departure);
  assert.equal(game.recoveries, 1);
  assert.equal(game.wanted, 2);
  assert.equal(game.tape.count, 0);
  game.callTicks = ESCAPE_TICKS - 2;
  assert.equal(stepGame(game, {}).some(event => event.type === 'timeout'), false);
  assert.equal(stepGame(game, {}).at(-1).type, 'timeout');
  assert.equal(game.recoveries, 2);
  assert.equal(game.callTicks, 0);
  assert.equal(game.cash, 10);
  assert.equal(game.fees, 60);
  assert.equal(game.upgrade, 'aerial');

  const parked = newGame(world);
  Object.assign(parked.player, { x: 736, y: 256 });
  stepGame(parked, { interactPressed: true });
  assert.equal(parked.walker, null);
  assert.equal(parked.notice.text, 'Pull up by a curb');
  Object.assign(parked.player, { x: 880, y: 242 });
  const exited = stepGame(parked, { interactPressed: true });
  assert.equal(exited.length, 0);
  assert.ok(parked.walker);
  assert.equal(parked.tape.count, 0);
  const before = { ...parked.walker };
  stepGame(parked, { down: true, right: true });
  assert.ok(Math.abs(Math.hypot(parked.walker.x - before.x, parked.walker.y - before.y) - 78 / 60) < 1e-8);
}

async function withEdge(run) {
  const edge = process.env.PELICAN_EDGE ?? 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
  const profile = await mkdtemp(join(tmpdir(), 'pelican-p1-test-'));
  const browser = spawn(edge, ['--headless=new', '--disable-gpu', '--no-first-run',
    '--remote-debugging-port=0', `--user-data-dir=${profile}`, 'about:blank'], { windowsHide: true });
  let socket;
  try {
    const port = await new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error('Edge DevTools did not start')), 10000);
      browser.on('error', reject);
      browser.stderr.on('data', data => {
        const match = String(data).match(/DevTools listening on ws:\/\/127\.0\.0\.1:(\d+)/);
        if (match) {
          clearTimeout(timer);
          resolve(match[1]);
        }
      });
    });
    const targets = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
    socket = new WebSocket(targets.find(target => target.type === 'page').webSocketDebuggerUrl);
    await new Promise((resolve, reject) => {
      socket.addEventListener('open', resolve, { once: true });
      socket.addEventListener('error', reject, { once: true });
    });
    const pending = new Map();
    const errors = [];
    let id = 0;
    socket.addEventListener('message', ({ data }) => {
      const message = JSON.parse(data);
      if (message.method === 'Runtime.exceptionThrown') errors.push(message.params.exceptionDetails.text);
      if (message.method === 'Runtime.consoleAPICalled' && message.params.type === 'error') errors.push(message.params.args);
      if (message.method === 'Log.entryAdded' && message.params.entry.level === 'error') errors.push(message.params.entry.text);
      const callback = pending.get(message.id);
      if (!callback) return;
      pending.delete(message.id);
      if (message.error) callback.reject(new Error(message.error.message));
      else callback.resolve(message.result);
    });
    function send(method, params) {
      return new Promise((resolve, reject) => {
        pending.set(++id, { resolve, reject });
        socket.send(JSON.stringify({ id, method, params }));
      });
    }
    async function evaluate(expression) {
      const response = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
      if (response.exceptionDetails) throw new Error(response.result.description);
      return response.result.value;
    }
    async function open(query) {
      const url = `http://localhost:8000/${query}`;
      await send('Page.navigate', { url });
      for (let attempt = 0; attempt < 100; attempt++) {
        try {
          if (await evaluate(`location.href === ${JSON.stringify(url)} && document.documentElement.dataset.ready === 'true'`)) return;
        } catch (error) {
          if (!error.message.includes('context')) throw error;
        }
        await new Promise(resolve => setTimeout(resolve, 40));
      }
      throw new Error(`Page did not start: ${url}`);
    }
    await send('Page.enable');
    await send('Runtime.enable');
    await send('Log.enable');
    await run({ evaluate, open, send });
    assert.deepEqual(errors, []);
    console.log('Edge reported zero exceptions, console errors, or error-level logs.');
  } finally {
    socket?.close();
    browser.kill();
  }
}

checkRecovery();
if (process.argv.includes('--matrix')) {
  for (let seed = 0; seed < 10; seed++) fixtures.push({ seed, replay: seed % 2 === 0, upgrade: 'bank' });
  fixtures.push({ seed: 7, replay: true, upgrade: 'aerial', busts: 1 },
    { seed: 3, replay: false, upgrade: 'tires', retryContracts: true });
}
const references = fixtures.map(({ seed, replay, upgrade, busts = 0, retryContracts = false }) => {
  const result = runShift(simApi(seed), replay, upgrade, busts, retryContracts);
  assert.deepEqual(runShift(simApi(seed), replay, upgrade, busts, retryContracts), result);
  assert.equal(result.recoveries, retryContracts ? 2 : busts);
  console.log({ seed, upgrade, ticks: result.ticks, fees: result.fees, recoveries: result.recoveries });
  return result;
});

if (process.argv.includes('--edge')) await withEdge(async ({ evaluate, open, send }) => {
  await send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 720, deviceScaleFactor: 1, mobile: false });
  await browserChecks({ open, send, evaluate });
  for (const [query, condition] of [
    ['', '!document.querySelector("#title").hidden'],
    ['?debug=1&seed=7&scene=delivery', '__pelican().call.type === "delivery" && __pelican().ticks === 345'],
    ['?debug=1&seed=7&call=sabotage&scene=billboard', '__pelican().walker && __pelican().buttonHeld === 35'],
    ['?debug=1&seed=7&call=escape&scene=chase', '__pelican().wanted === 2'],
    ['?debug=1&seed=7&call=escape&scene=replay', '__pelican().echoTicks === 121 && __pelican().targets.includes("echo")'],
    ['?debug=1&seed=7&results=1', '__pelican().mode === "results" && document.querySelector("#fees").textContent === "$230"'],
  ]) {
    await open(query);
    assert.ok(await evaluate(condition), query);
    const shot = { delivery: 'delivery', billboard: 'sabotage', chase: 'escape' }[new URLSearchParams(query).get('scene')];
    if (shot && process.argv.includes('--shots')) await capture(send, evaluate, shot);
    assert.deepEqual(await evaluate('window.__errors'), [], query);
  }
  for (const [index, { seed, replay, upgrade, busts = 0, retryContracts = false }] of fixtures.entries()) {
    await open(`?debug=1&manual=1&seed=${seed}`);
    const result = await evaluate(`(${runShift.toString()})({
      state: window.__pelican,
      step: window.__step,
      purchase: key => document.getElementById(key).click(),
      accept: () => document.getElementById('accept').click(),
    }, ${replay}, ${JSON.stringify(upgrade)}, ${busts}, ${retryContracts})`);
    assert.deepEqual(result, references[index]);
    assert.equal(await evaluate('document.querySelector("#grade").textContent'), ['Gold', 'Silver', 'Bronze'][result.recoveries]);
    if (busts === 1 && process.argv.includes('--shots')) await capture(send, evaluate, 'results');
    assert.equal(await evaluate('document.querySelector("#fees").textContent'), '$230');
    await send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Enter', code: 'Enter' });
    await send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Enter', code: 'Enter' });
    assert.ok(await evaluate('__pelican().fees === 0 && __pelican().upgrade === null && __pelican().call.type === "delivery"'));
    assert.deepEqual(await evaluate('window.__errors'), []);
    console.log(`Edge seed ${seed} matched the shift and restarted from the station.`);
  }
  await open('?debug=1&autodrive=1&seed=7');
  let lesson;
  for (let check = 0; check < 200; check++) {
    const state = await evaluate('__pelican()');
    if (state.targets.includes('echo')) lesson ??= state.ticks;
    if (state.mode === 'upgrade') break;
    await new Promise(resolve => setTimeout(resolve, 80));
  }
  assert.ok(lesson < 1800 && lesson >= 360);
  assert.ok(await evaluate('__pelican().mode === "upgrade" && __pelican().fees === 60'));
  assert.deepEqual(await evaluate('window.__errors'), []);
  console.log(`Edge real-time opening showed the diversion at tick ${lesson} and paid $60.`);
});
