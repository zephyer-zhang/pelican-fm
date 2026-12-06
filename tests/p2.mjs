import assert from 'node:assert/strict';
import { moveStreetActors } from '../src/actors.js';
import { ESCAPE_TICKS, inBay } from '../src/calls.js';
import { acceptCall, chooseUpgrade, currentCall, newGame, replayReady, stepGame } from '../src/sim.js';
import { BAYS, collides, createWorld, missionBays, roadField } from '../src/world.js';

const world = createWorld(7);
function ticks(game, count, keys = {}) {
  let events = [];
  for (let i = 0; i < count; i++) events = stepGame(game, keys);
  return events;
}

// Overshoot the pier and pin the nose against the sea wall. The patrol can still reach us.
const jam = newGame(world);
while (jam.player.x < 1462 && jam.ticks < 900) stepGame(jam, { up: true });
const wallX = jam.player.x;
assert.ok(wallX >= 1462 && !collides(world, wallX, jam.player.y));
ticks(jam, 45, { down: true });
assert.ok(jam.player.x < wallX - 9);
const chase = newGame(world);
while (!chase.recoveries && chase.ticks < 1200) stepGame(chase, { up: true });
assert.equal(chase.recoveries, 1);
assert.equal(chase.tape.count, 0);
assert.equal(chase.gates, 0);

// Door faces into the station building. Walk back from the exit on the free side.
const curb = newGame(world);
Object.assign(curb.player, { x: 450, y: 169, heading: 0 });
ticks(curb, 366);
assert.equal(replayReady(curb.tape), false);
assert.equal(ticks(curb, 1, { replay: true }).length, 0);
stepGame(curb, { interactPressed: true });
assert.ok(curb.walker);
assert.equal(curb.tape.count, 0);
stepGame(curb, { interactPressed: true, replay: true });
assert.ok(curb.walker);
assert.equal(curb.echo, null);
for (let i = 0; i < 60 && curb.walker; i++)
  stepGame(curb, { up: true, interactPressed: i % 2 === 0 });
assert.equal(curb.walker, null);
Object.assign(curb.player, { speed: 90, vx: 90 });
stepGame(curb, { interactPressed: true });
assert.equal(curb.walker, null);

// Capture on the last safe tick. Only the diverted tuner's contact gets reset.
const take = newGame(world);
ticks(take, 365, { up: true });
assert.ok(replayReady(take.tape) && take.tuners.length === 1);
Object.assign(take.tuners[0], { x: take.player.x, y: take.player.y, contact: 119 });
const copy = { ...take.tuners[0], x: take.player.x - 6, contact: 2 };
take.tuners.push(copy);
take.wanted = 2;
take.contact = 119;
stepGame(take, { replay: true });
assert.ok(take.echo);
assert.equal(take.tape.count, 0);
assert.equal(take.echo.tuner.contact, 0);
assert.equal(copy.contact, 3);
assert.equal(take.contact, 3);
assert.equal(take.recoveries, 0);
assert.equal(take.usedReplay, true);
Object.assign(copy, { x: take.player.x, y: take.player.y, contact: 119 });
assert.equal(stepGame(take, {}).at(-1).type, 'bust');
assert.equal(take.usedReplay, false);
assert.equal(take.echo, null);
assert.equal(take.tape.count, 0);

// Run the whole take with a single diverted patrol. Cooling removes the target
// at 240 ticks, playback ends at 360, and recording starts with a fresh sample.
const echo = newGame(world);
ticks(echo, 365, { up: true });
echo.cool = 0;
stepGame(echo, { replay: true });
ticks(echo, 238, { up: true });
assert.equal(echo.wanted, 1);
stepGame(echo, {});
assert.equal(echo.wanted, 0);
assert.equal(echo.echo.tuner, null);
ticks(echo, 120);
assert.equal(echo.echo.ticks, 359);
stepGame(echo, {});
assert.equal(echo.echo, null);
assert.equal(echo.tape.count, 0);
ticks(echo, 6);
assert.equal(echo.tape.count, 1);

// Same valid take, with the tuner on either side of each purchase's range.
for (const [upgrade, radius] of [[null, 240], ['aerial', 320]]) {
  for (const extra of [0, 0.01]) {
    const g = newGame(world);
    ticks(g, 365, { up: true });
    g.upgrade = upgrade;
    Object.assign(g.player, { vx: 0, vy: 0, speed: 0 });
    Object.assign(g.tuners[0], { x: g.player.x - radius - extra, y: g.player.y });
    stepGame(g, { replay: true });
    assert.equal(g.tuners[0].target, extra ? 'live' : 'echo');
  }
}
for (const [purchase, deceleration] of [['tires', 299], ['bank', 230]]) {
  const g = newGame(world);
  Object.assign(g.player, BAYS.pier);
  ticks(g, 29);
  assert.equal(g.fees, 0);
  stepGame(g, {});
  assert.equal(g.fees, 60);
  ticks(g, 300);
  chooseUpgrade(g, 'bogus');
  assert.equal(g.phase, 'upgrade');
  chooseUpgrade(g, purchase);
  const balance = g.cash;
  chooseUpgrade(g, 'aerial');
  assert.equal(g.cash, balance);
  acceptCall(g);
  stepGame(g, {});
  acceptCall(g);
  assert.equal(g.callTicks, 1);
  Object.assign(g.player, { speed: 100, vx: -100 });
  stepGame(g, { down: true });
  assert.ok(Math.abs(g.player.speed - (100 - deceleration / 60)) < 1e-9);
}
for (const heading of [0, Math.PI / 2, Math.PI, -Math.PI / 2]) {
  const g = newGame(world);
  Object.assign(g.player, { x: 1275, y: 256, heading });
  stepGame(g, {});
  assert.ok(missionBays.every(bay => Math.hypot(g.tuners[0].x - bay.x, g.tuners[0].y - bay.y) >= 46));
}

// Sabotage can't be done with the coupe still at the departure curb.
const sign = newGame(world, { practice: 'sabotage' });
const button = currentCall(sign).button;
sign.walker = { x: button.x, y: button.y, heading: 0, speed: 0 };
sign.player.x -= 100;
ticks(sign, 60, { interact: true });
assert.equal(sign.flipped, false);
sign.player.x += 100;
ticks(sign, 59, { interact: true });
stepGame(sign, {});
assert.equal(sign.buttonHeld, 0);
ticks(sign, 60, { interact: true });
assert.ok(sign.flipped);
assert.equal(sign.wanted, 2);
const actorStart = newGame(world, { practice: 'sabotage' });
Object.assign(sign.tuners[0], { x: sign.walker.x, y: sign.walker.y });
ticks(sign, 119);
assert.equal(sign.contact, 119);
assert.equal(stepGame(sign, {}).at(-1).type, 'bust');
for (const field of ['wanted', 'contact', 'cool', 'parked', 'buttonHeld', 'flipped', 'callTicks',
  'walker', 'player', 'tuners', 'tape', 'traffic', 'walkers']) assert.deepEqual(sign[field], actorStart[field], field);

// Escape deadline includes the final playable tick. Heat or an incomplete hold prevents payment.
for (const [wanted, hold, outcome] of [[0, 29, 'ident'], [0, 28, 'timeout'], [2, 29, 'timeout']]) {
  const g = newGame(world, { practice: 'escape' });
  Object.assign(g.player, currentCall(g).bay);
  g.callTicks = ESCAPE_TICKS - 1;
  g.parked = hold;
  g.wanted = wanted;
  if (!wanted) g.tuners = [];
  assert.equal(stepGame(g, {}).at(-1).type, outcome);
  assert.equal(g.fees, outcome === 'ident' ? 90 : 0);
  ticks(g, 30);
  assert.equal(g.fees, outcome === 'ident' ? 90 : 0);
}

for (let seed = 0; seed < 10; seed++) {
  const city = createWorld(seed);
  const field = roadField(city, city.roadNodes[0]);
  assert.ok(city.roadNodes.every(node => field[node.id] >= 0));
  for (const district of ['motel', 'works']) {
    const start = newGame(city, { practice: 'escape', district, final: true });
    for (const tuner of start.tuners) {
      assert.ok(missionBays.every(bay => Math.hypot(tuner.x - bay.x, tuner.y - bay.y) >= 48));
      assert.ok(Math.hypot(tuner.x - start.player.x, tuner.y - start.player.y) >= 120);
    }
  }
  const g = newGame(city);
  g.player.x = 100;
  const travel = Array(8).fill(0);
  for (let tick = 0; tick < 24000; tick++) {
    g.callTicks++;
    moveStreetActors(g, 1 / 60, g.player);
    for (const car of g.traffic) {
      if (tick >= 22000) travel[car.id] += car.speed / 60;
      assert.ok(!missionBays.some(bay => inBay(bay, car)));
    }
  }
  assert.ok(travel.every(length => length > 100), 'Traffic stalled on seed ' + seed);
}
console.log('P2 adversarial simulation checks passed.');

