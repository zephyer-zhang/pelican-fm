import { clamp, distance, mix, randomStream } from './util.js';

export const TILE = 32;
export const COLS = 48;
export const ROWS = 36;
export const WIDTH = COLS * TILE;
export const HEIGHT = ROWS * TILE;
export const VIEW_WIDTH = 640;
export const VIEW_HEIGHT = 360;
export const RADIUS = 9;

export const WATER = 0;
export const PAVEMENT = 1;
export const ROAD = 2;
export const BUILDING = 3;
export const DECK = 4;

export const STATION = { x: 286, y: 256, heading: 0 };
export const BAYS = {
  pier: { id: 'pier', name: 'Pier Booth', street: 'PIER ROW', x: 1380, y: 256, wide: true },
  motel: { id: 'motel', name: 'Motel Booth', street: 'MOTEL MILE', x: 544, y: 544, wide: true },
  works: { id: 'works', name: 'Works Booth', street: 'SALT WORKS', x: 1152, y: 726, wide: false },
};
export const SIGNOFFS = {
  motel: { id: 'motel', name: 'Motel Sign-off', street: 'MOTEL MILE', x: 544, y: 592, wide: true },
  works: { id: 'works', name: 'Works Sign-off', street: 'SALT WORKS', x: 1208, y: 812, wide: false },
};
export const BILLBOARDS = {
  motel: {
    x: 544, y: 450,
    bay: { id: 'motel', name: 'Motel Billboard', street: 'MOTEL MILE', x: 544, y: 497, wide: true },
  },
  works: {
    x: 1254, y: 642,
    bay: { id: 'works', name: 'Works Billboard', street: 'SALT WORKS', x: 1208, y: 642, wide: false },
  },
};
export const missionBays = [BAYS.pier, ...Object.values(SIGNOFFS), ...Object.values(BILLBOARDS).map(sign => sign.bay)];

const lots = [
  [2, 3, 4, 3, 'bungalow'], [12, 2, 5, 3, 'station'], [26, 2, 6, 3, 'bungalow'],
  [36, 3, 3, 3, 'pier'], [2, 9, 4, 5, 'bungalow'],
  [11, 10, 5, 4, 'motel'], [18, 10, 3, 4, 'bungalow'],
  [25, 10, 5, 3, 'pier'], [32, 11, 2, 3, 'pier'], [38, 11, 2, 3, 'pier'],
  [3, 17, 3, 5, 'bungalow'], [11, 19, 4, 4, 'motel'], [18, 20, 3, 4, 'bungalow'],
  [25, 19, 4, 5, 'works'], [31, 20, 3, 4, 'works'], [38, 21, 3, 4, 'works'],
  [2, 25, 4, 3, 'bungalow'], [10, 29, 5, 2, 'motel'], [18, 29, 4, 2, 'bungalow'],
  [26, 29, 6, 2, 'works'], [36, 29, 3, 1, 'pier'],
];

export function createWorld(seed) {
  const random = randomStream(seed ^ 0xC052A1);
  const grid = new Uint8Array(COLS * ROWS);
  const tileAt = (x, y) => x < 0 || y < 0 || x >= COLS || y >= ROWS ? WATER : grid[y * COLS + x];
  const fill = (x, y, w, h, kind) => {
    for (let row = y; row < y + h; row++) grid.fill(kind, row * COLS + x, row * COLS + x + w);
  };

  for (let row = 0; row < ROWS; row++) {
    const coast = row < 10 ? 41 : row < 19 ? 40 : row < 27 ? 41 : 39;
    if (row < 32) fill(0, row, coast, 1, PAVEMENT);
  }
  fill(40, 6, 6, 4, DECK);
  fill(41, 11, 4, 1, DECK);
  fill(39, 29, 4, 2, DECK);
  fill(8, 7, 37, 2, ROAD);
  fill(8, 26, 29, 2, ROAD);
  fill(8, 7, 2, 21, ROAD);
  fill(35, 7, 2, 21, ROAD);
  fill(22, 7, 2, 21, ROAD);
  fill(8, 16, 29, 2, ROAD);

  const buildings = lots.map(([x, y, w, h, kind]) => {
    fill(x, y, w, h, BUILDING);
    return { x: x * TILE, y: y * TILE, w: w * TILE, h: h * TILE, kind, variant: random() };
  });
  const booths = [
    { x: 1380, y: 219, kind: 'pier' },
    { x: 594, y: 496, kind: 'motel' },
    { x: 1199, y: 726, kind: 'works' },
  ];
  const palms = [
    [6, 6], [6, 8], [7, 14], [7, 23], [10, 15], [16, 11], [20, 15], [24, 15],
    [31, 14], [34, 9], [38, 6], [39, 5], [40, 9], [12, 18], [16, 18],
    [19, 24], [24, 23], [29, 24], [38, 17], [38, 18], [39, 26], [34, 29],
    [7, 29], [16, 30], [24, 30], [33, 30],
  ].map(([x, y]) => ({ x: x * TILE + 16, y: y * TILE + 16, angle: random() * 6.28 }));
  const roads = [];
  for (let id = 0; id < grid.length; id++) {
    if (grid[id] !== ROAD) continue;
    const col = id % COLS;
    const row = Math.floor(id / COLS);
    const neighbors = [[col - 1, row], [col + 1, row], [col, row - 1], [col, row + 1]]
      .filter(([x, y]) => tileAt(x, y) === ROAD).map(([x, y]) => y * COLS + x);
    roads[id] = { id, x: col * TILE + 16, y: row * TILE + 16, neighbors };
  }
  const roadNodes = roads.filter(Boolean);
  const world = { seed, grid, tileAt, buildings, booths, palms, roads, roadNodes, roadFields: new Map() };
  const stationNode = nearestRoad(world, STATION);
  const route = roadField(world, stationNode);
  if (missionBays.some(bay => collides(world, bay.x, bay.y) || route[nearestRoad(world, bay).id] < 0 ||
      !clearPath(world, bay, nearestRoad(world, bay))) ||
      !clearPath(world, BAYS.pier, booths[0]) ||
      Object.values(BILLBOARDS).some(sign => !clearPath(world, sign.bay, sign) || !sidewalkExit(world, { ...sign.bay, heading: 0 }))) {
    throw new Error('A mission socket is disconnected.');
  }
  return world;
}

export function collides(world, x, y, radius = RADIUS) {
  const minX = Math.floor((x - radius) / TILE);
  const maxX = Math.floor((x + radius) / TILE);
  const minY = Math.floor((y - radius) / TILE);
  const maxY = Math.floor((y + radius) / TILE);
  for (let row = minY; row <= maxY; row++) {
    for (let col = minX; col <= maxX; col++) {
      const kind = world.tileAt(col, row);
      if (kind !== WATER && kind !== BUILDING) continue;
      const dx = x - clamp(x, col * TILE, (col + 1) * TILE);
      const dy = y - clamp(y, row * TILE, (row + 1) * TILE);
      if (dx * dx + dy * dy < radius * radius) return true;
    }
  }
  return false;
}

export function moveBody(world, body, dx, dy, radius = RADIUS) {
  const passes = Math.max(1, Math.ceil(Math.hypot(dx, dy) / (radius / 2)));
  let hitX = false;
  let hitY = false;
  for (let i = 0; i < passes; i++) {
    const x = body.x + dx / passes;
    const y = body.y + dy / passes;
    if (!collides(world, x, body.y, radius)) body.x = x;
    else hitX = true;
    if (!collides(world, body.x, y, radius)) body.y = y;
    else hitY = true;
  }
  return { hitX, hitY };
}

export function sidewalkExit(world, car) {
  const col = Math.floor(car.x / TILE);
  const row = Math.floor(car.y / TILE);
  const sides = [[0, -1], [1, 0], [0, 1], [-1, 0]];
  const driverSide = (Math.round(car.heading / (Math.PI / 2)) % 4 + 4) % 4;
  for (let i = 0; i < 4; i++) {
    const [dx, dy] = sides[(driverSide + i) % 4];
    const c = col + dx;
    const r = row + dy;
    const kind = world.tileAt(c, r);
    const point = { x: c * TILE + TILE / 2, y: r * TILE + TILE / 2 };
    if ((kind === PAVEMENT || kind === DECK) && clearPath(world, car, point)) return point;
  }
  return null;
}

export function clearPath(world, from, to, radius = RADIUS + 2) {
  const steps = Math.max(1, Math.ceil(distance(from, to) / 12));
  for (let i = 1; i <= steps; i++) {
    if (collides(world, mix(from.x, to.x, i / steps), mix(from.y, to.y, i / steps), radius)) return false;
  }
  return true;
}

export function nearestRoad(world, point) {
  const onRoad = world.roads[Math.floor(point.y / TILE) * COLS + Math.floor(point.x / TILE)];
  if (onRoad) return onRoad;
  let nearest = world.roadNodes[0];
  let best = Infinity;
  for (const node of world.roadNodes) {
    const length = (node.x - point.x) ** 2 + (node.y - point.y) ** 2;
    if (length >= best) continue;
    nearest = node;
    best = length;
  }
  return nearest;
}

export function roadField(world, goal) {
  if (world.roadFields.has(goal.id)) return world.roadFields.get(goal.id);
  const hops = new Int16Array(world.grid.length).fill(-1);
  const queue = [goal.id];
  hops[goal.id] = 0;
  for (let i = 0; i < queue.length; i++) {
    const id = queue[i];
    for (const next of world.roads[id].neighbors) {
      if (hops[next] !== -1) continue;
      hops[next] = hops[id] + 1;
      queue.push(next);
    }
  }
  world.roadFields.set(goal.id, hops);
  return hops;
}

export function followCamera(camera, player, dt, snap = false) {
  const lead = clamp(player.speed / 190, 0, 1) * 48;
  const x = clamp(player.x + Math.cos(player.heading) * lead - VIEW_WIDTH / 2, 0, WIDTH - VIEW_WIDTH);
  const y = clamp(player.y + Math.sin(player.heading) * lead - VIEW_HEIGHT / 2, 0, HEIGHT - VIEW_HEIGHT);
  const ease = snap ? 1 : 1 - Math.exp(-7 * dt);
  camera.x = mix(camera.x, x, ease);
  camera.y = mix(camera.y, y, ease);
}
