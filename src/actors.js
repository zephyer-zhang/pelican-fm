import { clamp, distance, randomStream } from './util.js';
import { BILLBOARDS, DECK, PAVEMENT, TILE, clearPath, missionBays } from './world.js';

const NETWORK = [
  [[288, 256], [736, 256], [1152, 256], [1152, 544], [1152, 864], [736, 864], [288, 864], [288, 544]],
  [[288, 256], [736, 256], [736, 544], [1152, 544], [1152, 864], [736, 864], [288, 864], [288, 544]],
  [[288, 544], [736, 544], [1152, 544], [1152, 256], [736, 256], [288, 256]],
  [[288, 544], [736, 544], [736, 256], [1152, 256], [1152, 544], [1152, 864], [736, 864], [288, 864]],
];

const SIDEWALKS = [
  [[368, 208], [560, 208]], [[432, 304], [704, 304]], [[805, 208], [1072, 208]],
  [[804, 304], [1072, 304]], [[1185, 207], [1334, 207]], [[1228, 303], [1418, 303]],
  [[336, 478], [464, 478]], [[368, 614], [479, 614]], [[620, 498], [702, 498]],
  [[804, 496], [1090, 496]], [[973, 816], [1102, 816]], [[805, 914], [1090, 914]],
  [[336, 818], [678, 818]], [[234, 636], [234, 832]],
];

function loop(points) {
  return points.map(([x, y], index) => {
    const previous = points[(index + points.length - 1) % points.length];
    const next = points[(index + 1) % points.length];
    const incoming = [Math.sign(x - previous[0]), Math.sign(y - previous[1])];
    const outgoing = [Math.sign(next[0] - x), Math.sign(next[1] - y)];
    const junction = { x, y, id: `${x},${y}` };
    return {
      x: x - 16 * (incoming[1] || outgoing[1]),
      y: y + 16 * (incoming[0] || outgoing[0]),
      junction,
    };
  });
}

export function makeStreetActors(world) {
  const random = randomStream(world.seed ^ 0xB44175);
  const lanes = NETWORK.map(loop);
  const traffic = Array.from({ length: 8 }, (_, id) => {
    const path = lanes[id % lanes.length];
    const index = (id + (id >= 4 ? 2 : 0)) % path.length;
    const start = path[index];
    const next = (index + 1) % path.length;
    const dx = path[next].x - start.x;
    const dy = path[next].y - start.y;
    const offset = 0.28 + random() * 0.44;
    return {
      id, path, next, x: start.x + dx * offset, y: start.y + dy * offset,
      heading: Math.atan2(dy, dx), pace: 62 + random() * 22,
      speed: 0, arrived: null, junction: null, color: Math.floor(random() * 4),
    };
  });
  const footPaths = SIDEWALKS.map(path => path.map(([x, y]) => ({ x, y }))).filter(([a, b]) => {
    if (!clearPath(world, a, b)) return false;
    const length = distance(a, b);
    for (let t = 0; t <= 1; t += 1 / Math.ceil(length / 6)) {
      const point = { x: a.x + t * (b.x - a.x), y: a.y + t * (b.y - a.y) };
      const tile = world.tileAt(Math.floor(point.x / TILE), Math.floor(point.y / TILE));
      if ((tile !== PAVEMENT && tile !== DECK) ||
          missionBays.some(bay => distance(point, bay) < 52) ||
          Object.values(BILLBOARDS).some(sign => distance(point, sign) < 37)) return false;
    }
    return true;
  });
  if (!footPaths.length) throw new Error('No clear sidewalk paths.');
  const walkers = Array.from({ length: 12 }, (_, id) => {
    const [a, b] = footPaths[id % footPaths.length];
    const length = distance(a, b);
    const along = length * (0.1 + random() * 0.8);
    const ux = (b.x - a.x) / length;
    const uy = (b.y - a.y) / length;
    return { id, a, length, along, ux, uy, x: a.x + along * ux, y: a.y + along * uy,
      direction: random() < 0.5 ? 1 : -1, pace: 27 + random() * 13, aside: 0, hop: 0 };
  });
  return { traffic, walkers };
}

const APPROACH_RADIUS = 84;
const STOP_RADIUS = 70;

function junctionPriority(traffic, tick) {
  const owners = new Map();
  const arrivals = new Map();
  for (const car of traffic) {
    if (car.junction && distance(car, car.junction) > 47) car.junction = null;
    if (car.junction) owners.set(car.junction.id, car);
    const junction = car.path[car.next].junction;
    if (distance(car, junction) > APPROACH_RADIUS || car.junction?.id === junction.id) continue;
    car.arrived ??= tick;
    const first = arrivals.get(junction.id);
    if (!first || car.arrived < first.arrived || (car.arrived === first.arrived && car.id < first.id)) {
      arrivals.set(junction.id, car);
    }
  }
  for (const [id, car] of arrivals) if (!owners.has(id)) owners.set(id, car);
  return owners;
}

export function moveStreetActors(game, dt, player) {
  const { traffic, walkers, player: coupe, world } = game;
  const owners = junctionPriority(traffic, game.callTicks);
  const obstacles = [...traffic, coupe];
  for (const car of traffic) {
    const target = car.path[car.next];
    const gap = distance(car, target);
    const heading = Math.atan2(target.y - car.y, target.x - car.x);
    const ux = Math.cos(heading);
    const uy = Math.sin(heading);
    let speed = car.pace;
    for (const other of obstacles) {
      if (other === car) continue;
      const dx = other.x - car.x;
      const dy = other.y - car.y;
      const ahead = dx * ux + dy * uy;
      const across = Math.abs(dx * uy - dy * ux);
      const laneWidth = other === coupe ? 8 : 17;
      if (ahead > 0 && ahead < 65 && across < laneWidth) speed = Math.min(speed, Math.max(0, (ahead - 29) * 2.8));
    }
    // Measure from the shared crossing; turn waypoints are offset by one lane.
    const junctionGap = distance(car, target.junction);
    const waiting = junctionGap <= APPROACH_RADIUS && owners.get(target.junction.id) !== car;
    car.speed = waiting ? Math.min(speed, Math.max(0, (junctionGap - STOP_RADIUS) * 5)) : speed;
    const stride = Math.min(gap, car.speed * dt);
    car.x += ux * stride;
    car.y += uy * stride;
    car.heading = heading;
    if (gap <= 0.01 || stride === gap) {
      car.junction = target.junction;
      car.next = (car.next + 1) % car.path.length;
      car.arrived = null;
    }
  }

  for (const walker of walkers) {
    walker.along += walker.direction * walker.pace * dt;
    if (walker.along <= 0 || walker.along >= walker.length) {
      walker.direction *= -1;
      walker.along = clamp(walker.along, 0, walker.length);
    }
    const x = walker.a.x + walker.ux * walker.along;
    const y = walker.a.y + walker.uy * walker.along;
    const near = distance(walker, player);
    if (near < 13 && walker.hop === 0) walker.hop = 22;
    const side = (player.x - x) * -walker.uy + (player.y - y) * walker.ux;
    const desired = (near < 32 || walker.hop ? 9 : 0) * (side > 0 ? -1 : 1);
    walker.aside += clamp(desired - walker.aside, -1.8, 1.8);
    const aside = { x: x - walker.uy * walker.aside, y: y + walker.ux * walker.aside };
    const tile = world.tileAt(Math.floor(aside.x / TILE), Math.floor(aside.y / TILE));
    walker.x = tile === PAVEMENT || tile === DECK ? aside.x : x;
    walker.y = tile === PAVEMENT || tile === DECK ? aside.y : y;
    if (walker.hop) walker.hop--;
  }
}

export function bumpTraffic(game, previous) {
  if (game.bumpCooldown > 0) {
    game.bumpCooldown--;
    return;
  }
  const car = game.player;
  for (const civilian of game.traffic) {
    const gap = distance(car, civilian);
    if (gap >= 15 || gap >= distance(previous, civilian)) continue;
    car.speed *= 0.65;
    car.vx *= 0.6;
    car.vy *= 0.6;
    game.bumpCooldown = 20;
    break;
  }
}
