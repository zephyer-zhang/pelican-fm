import { BUTTON_TICKS, ESCAPE_TICKS, PARK_TICKS, inBay } from './calls.js';
import { byButton, byDoor, currentCall, liveActor, objective, replayPath, replayReady } from './sim.js';
import { clamp, distance } from './util.js';
import { COLS, ROWS, TILE, WIDTH, HEIGHT, VIEW_WIDTH, VIEW_HEIGHT, ROAD, WATER, DECK, BAYS, BILLBOARDS } from './world.js';

const INK = '#192535';
const SHELL = '#EDCDA5';
const WATER_COLOR = '#226F72';
const PINK = '#FF5394';
const YELLOW = '#FFD166';
const CYAN = '#8FEDF5';
const WHITE = '#FFF2DA';
const MUTED = '#AAB9C5';
const PANEL = '#101B28';

function rect(ctx, x, y, w, h, color) {
  ctx.fillStyle = color;
  ctx.fillRect(x, y, w, h);
}

function round(ctx, x, y, w, h, radius, color) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, radius);
  ctx.fillStyle = color;
  ctx.fill();
}

function line(ctx, pts, color, width = 1) {
  ctx.beginPath();
  ctx.moveTo(...pts[0]);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(...pts[i]);
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.stroke();
}

function circle(ctx, x, y, radius, color) {
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.fillStyle = color;
  ctx.fill();
}

const buildingColors = {
  bungalow: ['#B79175', '#C7A38A', '#CBAA86'],
  station: ['#C68E83', '#D5A598', '#CB9A92'],
  pier: ['#D6AB86', SHELL, '#E4BEA0'],
  motel: ['#C38E8A', '#D5A79B', '#D6ABA5'],
  works: ['#A69D91', '#B9A495', '#BEB09A'],
};

function paintRoof(ctx, building) {
  const { kind, variant } = building;
  const x = building.x + 9;
  const y = building.y + 9;
  const w = building.w - 18;
  const h = building.h - 18;
  const palette = buildingColors[kind];
  rect(ctx, x + 9, y + 13, w + 10, h + 12, '#252A34');
  rect(ctx, x + 2, y + 8, w + 5, h + 8, '#574A4D');
  rect(ctx, x, y, w, h, palette[Math.floor(variant * palette.length)]);
  rect(ctx, x, y, w, 2, '#F5D8AA');
  rect(ctx, x, y + 3, 2, h - 3, '#ECD0A7');
  rect(ctx, x + 3, y + h - 4, w - 3, 4, '#906D63');
  if (kind === 'works') {
    for (let dx = 9; dx < w - 8; dx += 12) {
      rect(ctx, x + dx, y + 5, 2, h - 12, '#DDC6AD');
      rect(ctx, x + dx + 2, y + 5, 2, h - 12, '#938983');
    }
  } else if (kind === 'motel' && w > 100 && h > 65) {
    rect(ctx, x + 10, y + 11, w - 20, h - 24, '#A97577');
    round(ctx, x + 39, y + 22, w - 54, h - 44, 10, '#F6D6B2');
    round(ctx, x + 42, y + 25, w - 60, h - 50, 8, '#438F92');
    rect(ctx, x + 46, y + 29, 17, 2, '#9AC7BD');
    for (let dx = 14; dx < 34; dx += 9) rect(ctx, x + dx, y + 20, 5, 16, '#F4CEA0');
  } else {
    rect(ctx, x + 7, y + h / 2, w - 15, 2, '#F0CFA8');
    rect(ctx, x + 7, y + h / 2 + 2, w - 15, 4, '#A47D70');
    for (let dx = 9; dx < w - 18; dx += 15) rect(ctx, x + dx, y + h + 2, 7, 4, '#403C46');
  }
  if (kind === 'pier') {
    for (let dx = 10; dx < w - 12; dx += 10) {
      rect(ctx, x + dx, y + h - 11, 8, 13, Math.floor(dx / 10) % 2 ? '#A85E70' : '#F1D7AA');
    }
  }
  if (kind === 'station') {
    rect(ctx, x + w - 33, y + 13, 18, 15, '#876D68');
    line(ctx, [[x + w - 24, y + 27], [x + w - 24, y - 20]], '#F2C7AD', 2);
    circle(ctx, x + w - 24, y - 20, 3, PINK);
  }
}

function paintPalm(ctx, palm) {
  ctx.save();
  ctx.translate(palm.x, palm.y);
  line(ctx, [[0, 0], [14, 16]], '#282F39', 5);
  ctx.rotate(palm.angle);
  for (let i = 0; i < 6; i++) {
    ctx.rotate(Math.PI / 3);
    ctx.beginPath();
    ctx.moveTo(0, 2);
    ctx.quadraticCurveTo(3, -8, 14, -3);
    ctx.quadraticCurveTo(9, -2, 7, 2);
    ctx.closePath();
    ctx.fillStyle = i % 2 ? '#577669' : '#71927A';
    ctx.fill();
  }
  circle(ctx, 0, 0, 2.5, '#E0BC86');
  ctx.restore();
}

function paintBooth(ctx, { x, y, kind }) {
  const fade = ctx.createRadialGradient(x, y, 2, x, y, 48);
  fade.addColorStop(0, '#FFD16645');
  fade.addColorStop(1, '#FFD16600');
  rect(ctx, x - 48, y - 48, 96, 96, fade);
  rect(ctx, x - 11, y - 8, 32, 25, '#202632');
  rect(ctx, x - 15, y - 13, 30, 22, kind === 'works' ? '#89A0A2' : SHELL);
  rect(ctx, x - 13, y - 11, 26, 2, '#FFE7B4');
  rect(ctx, x - 11, y - 5, 22, 7, '#644C52');
  rect(ctx, x - 9, y - 4, 18, 3, YELLOW);
  line(ctx, [[x + 9, y - 8], [x + 9, y - 21], [x + 13, y - 25]], '#E7BCA0');
  circle(ctx, x + 13, y - 25, 1.5, PINK);
}

function paintBoat(ctx, x, y, angle, body) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  round(ctx, -10, -26, 24, 58, 12, '#194D56');
  for (let i = 0; i < 3; i++) line(ctx, [[-6 + i * 5, 24], [-8 + i * 7, 43 + i * 5]], '#75B6AD52');
  round(ctx, -9, -28, 18, 51, 8, body);
  round(ctx, -6, -14, 12, 29, 3, '#394A58');
  rect(ctx, -5, -12, 10, 4, '#93BFC1');
  rect(ctx, -7, 17, 14, 2, '#E1B59B');
  ctx.restore();
}

function paintGround(world) {
  const surface = document.createElement('canvas');
  surface.width = WIDTH;
  surface.height = HEIGHT;
  const ctx = surface.getContext('2d');
  rect(ctx, 0, 0, WIDTH, HEIGHT, WATER_COLOR);
  for (let row = 0; row < ROWS; row++) {
    for (let col = 0; col < COLS; col++) {
      const x = col * TILE;
      const y = row * TILE;
      const type = world.tileAt(col, row);
      const grain = ((row * 19 + col * 37 + world.seed) >>> 0) % 23;
      if (type === WATER) {
        if (grain % 3 === 0) {
          line(ctx, [[x + grain, y + 9], [x + grain + 8, y + 9], [x + grain + 12, y + 7]], '#64A7A57A');
          rect(ctx, x + 4, y + 23, grain % 9 + 4, 1, '#174F5970');
        }
        if (world.tileAt(col - 1, row) !== WATER) rect(ctx, x, y, 4, TILE, '#83B2A2');
        if (row && world.tileAt(col, row - 1) !== WATER) rect(ctx, x, y, TILE, 4, '#83B2A2');
        continue;
      }
      rect(ctx, x, y, TILE, TILE, type === ROAD ? INK : type === DECK ? '#6E6668' : '#474752');
      rect(ctx, x + grain + 3, y + 21 - grain / 2, 2, 1, type === ROAD ? '#374553' : '#6E6768');
      if (type === DECK) {
        for (let dy = 3; dy < TILE; dy += 5) rect(ctx, x, y + dy, TILE, 1, '#57545B');
      }
      if (type !== ROAD) {
        if (row % 2 === 0) rect(ctx, x, y, TILE, 1, '#3D404B');
        continue;
      }
      const n = world.tileAt(col, row - 1) === ROAD;
      const s = world.tileAt(col, row + 1) === ROAD;
      const w = world.tileAt(col - 1, row) === ROAD;
      const e = world.tileAt(col + 1, row) === ROAD;
      if (!n) rect(ctx, x, y, TILE, 2, '#8C827A');
      if (!s) rect(ctx, x, y + 30, TILE, 2, '#807574');
      if (!w) rect(ctx, x, y, 2, TILE, '#8C827A');
      if (!e) rect(ctx, x + 30, y, 2, TILE, '#807574');
      if (w && e && !n && s && col !== 44) rect(ctx, x + 8, y + 31, 14, 2, '#91837A');
      if (n && s && !w && e) rect(ctx, x + 31, y + 8, 2, 14, '#91837A');
    }
  }
  for (const [col, row, horizontal] of [[10, 7, false], [21, 7, false], [24, 7, false],
    [34, 7, false], [37, 7, false], [8, 9, true], [22, 9, true], [35, 9, true],
    [8, 15, true], [22, 15, true], [35, 15, true], [10, 16, false], [21, 16, false],
    [24, 16, false], [34, 16, false], [8, 25, true], [22, 25, true], [35, 25, true]]) {
    for (let i = 0; i < 8; i++) {
      rect(ctx, col * TILE + (horizontal ? 5 + i * 7 : 13), row * TILE + (horizontal ? 13 : 5 + i * 7),
        horizontal ? 3 : 6, horizontal ? 6 : 3, '#65737B');
    }
  }
  for (const [x, y] of [[1240, 201], [1250, 303], [1336, 306], [1427, 299], [1404, 202], [1124, 687], [1182, 691], [516, 518], [570, 518]]) {
    const light = ctx.createRadialGradient(x, y, 0, x, y, 58);
    light.addColorStop(0, '#FFE1A751');
    light.addColorStop(1, '#FFE1A700');
    rect(ctx, x - 58, y - 58, 116, 116, light);
    rect(ctx, x, y, 5, 5, '#2E333F');
    rect(ctx, x, y, 2, 2, '#F7CC96');
  }
  for (const building of world.buildings) paintRoof(ctx, building);
  for (const palm of world.palms) paintPalm(ctx, palm);
  for (const booth of world.booths) paintBooth(ctx, booth);
  for (const [x, y] of [[1326, 212], [1337, 212], [1410, 295], [1398, 298], [1228, 755], [1225, 766], [569, 494]]) {
    rect(ctx, x + 3, y + 4, 9, 9, '#32323B');
    rect(ctx, x, y, 9, 9, '#AD8065');
    rect(ctx, x + 1, y + 1, 7, 1, '#E8BA86');
    line(ctx, [[x + 2, y + 7], [x + 7, y + 2]], '#866051');
  }
  paintBoat(ctx, 1469, 251, 0.19, '#E2AE8D');
  paintBoat(ctx, 1417, 353, -1.24, '#A3C9B5');
  paintBoat(ctx, 1355, 984, 0.8, '#DEA79A');
  return surface;
}

function label(ctx, text, x, y, { size = 9, color = WHITE, align = 'left', weight = 600 } = {}) {
  ctx.fillStyle = color;
  ctx.font = `${weight} ${size}px Consolas, 'Courier New', monospace`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(text, x, y);
}

function cassette(ctx, x, y, color = YELLOW) {
  round(ctx, x - 7, y - 5, 14, 10, 2, color);
  rect(ctx, x - 4, y - 2, 8, 3, INK);
  circle(ctx, x - 2.5, y - 0.5, 0.8, color);
  circle(ctx, x + 2.5, y - 0.5, 0.8, color);
  rect(ctx, x - 3, y + 3, 6, 1, INK);
}

function arc(ctx, x, y, radius, progress, color, width = 2) {
  ctx.beginPath();
  ctx.arc(x, y, radius, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * clamp(progress, 0, 1));
  ctx.lineWidth = width;
  ctx.strokeStyle = color;
  ctx.stroke();
}

function paintBay(ctx, bay, progress, type = 'delivery') {
  ctx.save();
  ctx.translate(bay.x, bay.y);
  const angle = bay.wide ? 0 : Math.PI / 2;
  ctx.rotate(angle);
  rect(ctx, -28, -23, 56, 46, '#705B3A9C');
  ctx.strokeStyle = YELLOW;
  ctx.lineWidth = 1.5;
  ctx.strokeRect(-27, -22, 54, 44);
  for (let x = -24; x <= 21; x += 7) {
    const color = '#FFD166B0';
    line(ctx, [[x, -16], [x + 4, -21]], color);
    line(ctx, [[x, 21], [x + 4, 16]], color);
  }
  ctx.rotate(-angle);
  objectiveIcon(ctx, 0, 0, type);
  if (progress) arc(ctx, 0, 0, 31, progress, YELLOW, 3);
  ctx.restore();
}

function paintGate(ctx, used) {
  for (let y = 226; y < 284; y += 7) {
    rect(ctx, 1270, y, 4, 4, used ? '#7F536B' : '#FF5394A8');
  }
  for (const y of [218, 291]) {
    round(ctx, 1267, y - 4, 10, 8, 2, '#202836');
    rect(ctx, 1270, y - 1, 4, 2, used ? '#7F536B' : PINK);
  }
}

function paintCar(ctx, car, type) {
  const echo = type === 'echo';
  const tuner = type === 'tuner';
  const civilian = type === 'civilian';
  const body = civilian ? ['#9DBBB1', '#CF967C', '#B9A4C4', '#D8BA7E'][car.color] : SHELL;
  ctx.save();
  ctx.translate(car.x, car.y);
  if (!echo) round(ctx, -14, -7, 34, 19, 5, '#0D17246E');
  ctx.rotate(car.heading);
  const lights = echo ? PINK : tuner ? SHELL : CYAN;
  if (!echo && !civilian) {
    const cone = ctx.createLinearGradient(12, 0, 72, 0);
    cone.addColorStop(0, tuner ? '#EDCDA560' : '#8FEDF55A');
    cone.addColorStop(1, '#8FEDF500');
    ctx.fillStyle = cone;
    ctx.beginPath();
    ctx.moveTo(11, -7);
    ctx.lineTo(72, -29);
    ctx.lineTo(72, 29);
    ctx.lineTo(11, 7);
    ctx.closePath();
    ctx.fill();
  }
  for (const x of [-10, 7]) {
    round(ctx, x, -10, 6, 4, 1, echo ? '#AA3C70' : '#0D1521');
    round(ctx, x, 6, 6, 4, 1, echo ? '#AA3C70' : '#0D1521');
  }
  round(ctx, -16, -8, 32, 16, 4, echo ? PINK : tuner ? '#A7B3B8' : body);
  round(ctx, -10, -6, 18, 12, 2, echo ? '#8A305B' : '#273849');
  rect(ctx, 4, -5, 3, 10, echo ? '#FFD0E4' : '#76A8AE');
  rect(ctx, -8, -5, 2, 10, echo ? '#D46899' : '#66858E');
  rect(ctx, -4, -4, 6, 8, echo ? PINK : tuner ? '#C0CCD3' : civilian ? body : '#DDAB84');
  if (tuner) {
    line(ctx, [[-3, 0], [0, -3], [3, 0], [0, 3], [-3, 0]], '#172635', 1.3);
    rect(ctx, 9, -7, 3, 14, '#475A6D');
  }
  if (echo) {
    line(ctx, [[9, -6], [15, 0]], '#FFC5DD', 1.4);
    line(ctx, [[9, 0], [15, 6]], '#FFC5DD', 1.4);
    line(ctx, [[-13, -5], [-10, 0], [-13, 5]], '#FFC5DD', 1.4);
  }
  rect(ctx, 14, -6, 2, 4, lights);
  rect(ctx, 14, 2, 2, 4, lights);
  rect(ctx, -15, -6, 2, 3, PINK);
  rect(ctx, -15, 3, 2, 3, PINK);
  ctx.restore();
}

function paintWalker(ctx, person, player) {
  ctx.save();
  ctx.translate(person.x, person.y);
  circle(ctx, 1, 3, player ? 8 : 6, '#0B14218C');
  ctx.rotate(person.heading ?? Math.atan2(person.uy * person.direction, person.ux * person.direction));
  const hop = person.hop ? Math.sin(person.hop / 22 * Math.PI) * 4 : 0;
  const stride = player ? 2 : Math.sin(person.along / 3.5) * 2;
  rect(ctx, -5 + stride, -4, 5, 2.5, INK);
  rect(ctx, -5 - stride, 1.5, 5, 2.5, INK);
  round(ctx, -4, -5 - hop, 9, 10, 3, player ? CYAN : ['#BC8E95', '#D8B49E', '#8BACA1'][person.id % 3]);
  circle(ctx, 2, -hop, 3, SHELL);
  if (player) {
    arc(ctx, 2, 0, 4.5, 0.8, INK, 1.6);
    arrow(ctx, 13, 0, 0, CYAN, 3.5);
  }
  ctx.restore();
}

function paintBillboard(ctx, button, flipped, active, progress) {
  const { x, y } = button;
  rect(ctx, x - 35, y - 54, 77, 32, '#222932');
  round(ctx, x - 37, y - 59, 74, 30, 3, flipped ? '#59374F' : '#5F6452');
  rect(ctx, x - 35, y - 57, 70, 2, flipped ? PINK : YELLOW);
  label(ctx, flipped ? 'PELICAN FM' : 'GULF GULP', x, y - 50,
    { align: 'center', size: 10, color: flipped ? '#FFC6DB' : '#FFF0BF', weight: 800 });
  if (flipped) line(ctx, [[x - 12, y - 38], [x, y - 37], [x + 12, y - 38]], PINK, 2);
  else round(ctx, x - 12, y - 42, 24, 8, 4, '#2A2732');
  for (const leg of [-28, 28]) rect(ctx, x + leg, y - 29, 4, 15, '#97867A');
  round(ctx, x - 7, y - 7, 14, 14, 4, PANEL);
  circle(ctx, x, y, 4, flipped ? PINK : active ? YELLOW : MUTED);
  if (active) arc(ctx, x, y, 13, 1, '#FFD16680', 1);
  if (progress) arc(ctx, x, y, 15, progress, YELLOW, 3);
}

function objectiveIcon(ctx, x, y, type) {
  if (type === 'delivery') cassette(ctx, x, y);
  else if (type === 'escape') diamond(ctx, x, y, 6, YELLOW);
  else {
    round(ctx, x - 6, y - 6, 12, 12, 3, YELLOW);
    circle(ctx, x, y, 2.5, INK);
  }
}

function drawTrace(ctx, path) {
  if (path.length < 2) return;
  ctx.setLineDash([3, 5]);
  line(ctx, path.map(({ x, y }) => [x, y]), '#FF539488', 1.3);
  ctx.setLineDash([]);
}

function tether(ctx, from, to, tuner = false) {
  ctx.setLineDash(tuner ? [2, 3] : [7, 5]);
  line(ctx, [[from.x, from.y], [to.x, to.y]], tuner ? '#FFA2C7' : '#FF5394B8', tuner ? 2 : 1.5);
  ctx.setLineDash([]);
}

function arrow(ctx, x, y, heading, color, radius) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(heading);
  ctx.beginPath();
  ctx.moveTo(radius, 0);
  ctx.lineTo(-radius * 0.7, radius * 0.67);
  ctx.lineTo(-radius * 0.36, 0);
  ctx.lineTo(-radius * 0.7, -radius * 0.67);
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
  ctx.restore();
}

function diamond(ctx, x, y, r, color) {
  line(ctx, [[x, y - r], [x + r, y], [x, y + r], [x - r, y], [x, y - r]], color, 1.3);
}

function star(ctx, x, y, filled) {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const angle = -Math.PI / 2 + i * Math.PI / 5;
    const radius = i % 2 ? 2.4 : 5.5;
    const px = x + Math.cos(angle) * radius;
    const py = y + Math.sin(angle) * radius;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.strokeStyle = filled ? YELLOW : '#8C9BA8';
  ctx.lineWidth = 0.8;
  ctx.stroke();
  if (filled) {
    ctx.fillStyle = YELLOW;
    ctx.fill();
  }
}

function panel(ctx, x, y, w, h) {
  round(ctx, x, y, w, h, 5, '#0B1421F2');
  line(ctx, [[x + 5, y + 0.5], [x + w - 5, y + 0.5]], '#6574898A');
}

function makeMiniGround(world) {
  const map = document.createElement('canvas');
  map.width = 240;
  map.height = 180;
  const ctx = map.getContext('2d');
  rect(ctx, 0, 0, 240, 180, '#205A64');
  for (let row = 0; row < ROWS; row++) {
    for (let col = 0; col < COLS; col++) {
      const kind = world.tileAt(col, row);
      if (kind !== WATER) rect(ctx, col * 5, row * 5, 5, 5, kind === ROAD ? '#76838A' : '#253442');
    }
  }
  return map;
}

function paintMini(ctx, game, miniGround) {
  const x = 506;
  const y = 244;
  const w = 120;
  const h = 90;
  const sx = value => x + value / WIDTH * w;
  const sy = value => y + value / HEIGHT * h;
  panel(ctx, x - 4, y - 16, w + 8, h + 21);
  label(ctx, 'PELICAN PARISH', x + 4, y - 7, { size: 8 });
  label(ctx, 'N ↑', x + w - 4, y - 7, { color: CYAN, align: 'right' });
  ctx.drawImage(miniGround, x, y, w, h);
  const actor = liveActor(game);
  if (game.echo) {
    const echo = game.echo;
    line(ctx, [[sx(actor.x), sy(actor.y)], [sx(echo.x), sy(echo.y)]], PINK);
    arrow(ctx, sx(echo.x), sy(echo.y), echo.heading, PINK, 4);
  }
  for (const tuner of game.tuners) diamond(ctx, sx(tuner.x), sy(tuner.y), 3.5, tuner.target === 'echo' ? PINK : WHITE);
  const bay = objective(game);
  rect(ctx, sx(bay.x) - 3, sy(bay.y) - 3, 6, 6, YELLOW);
  rect(ctx, sx(bay.x) - 1, sy(bay.y) - 1, 2, 2, INK);
  if (game.walker) diamond(ctx, sx(game.player.x), sy(game.player.y), 3, CYAN);
  arrow(ctx, sx(actor.x), sy(actor.y), actor.heading, CYAN, 5);
}

function paintHud(ctx, game, muted, miniGround) {
  const call = currentCall(game);
  const target = objective(game);
  panel(ctx, 10, 10, 247, 54);
  objectiveIcon(ctx, 23, 24, call.type);
  label(ctx, `${call.type.toUpperCase()} ${Math.min(game.callIndex + 1, 3)} / 3`, 36, 23, { color: YELLOW });
  label(ctx, `${Math.round(distance(target, liveActor(game)) / 3.2)} m`, 246, 23, { align: 'right', color: YELLOW });
  let task = `Deliver to ${call.bay.name}`;
  let hint = game.parked ? 'Hold still to go on air' : call.intro;
  if (call.type === 'delivery' && !game.parked && game.callTicks > 180) hint = 'Stop in the striped bay for half a second';
  if (call.type === 'escape') {
    task = game.wanted ? 'Lose the tuners' : `Stop at ${call.bay.name}`;
    const seconds = Math.max(0, Math.ceil((ESCAPE_TICKS - game.callTicks) / 60));
    const action = game.walker ? (byDoor(game) ? 'Press E to get in' : 'Walk back to the coupe')
      : game.wanted ? 'Park with a COLD dial' : 'Dial COLD';
    hint = `${seconds}s left / ${action}`;
  } else if (call.type === 'sabotage') {
    task = game.flipped ? 'Return to the coupe' : game.walker ? 'Flip the sponsor button' : 'Park at the billboard';
    if (game.flipped) hint = byDoor(game) ? 'Press E to get in' : 'Walk to the driver’s door';
    else if (game.walker && !inBay(call.bay, game.player)) {
      task = 'Park the coupe in the striped bay';
      hint = byDoor(game) ? 'Press E to get in' : 'Walk back to the coupe';
    } else if (byButton(game)) hint = 'Hold E for 1 second';
    else if (!game.walker && inBay(call.bay, game.player)) hint = 'Stop and press E to get out';
    else if (!game.walker && distance(game.player, call.bay) < 82) hint = 'Pull into the striped bay';
  }
  if (game.walker && call.type === 'delivery') hint = byDoor(game) ? 'Press E to get in' : 'On foot / Walk back to the coupe';
  label(ctx, task, 18, 39, { size: 13 });
  label(ctx, hint, 18, 54, { size: 9, color: MUTED });
  panel(ctx, 503, 10, 127, 52);
  label(ctx, 'FEES', 512, 23, { color: MUTED });
  label(ctx, `$${game.fees}`, 622, 23, { align: 'right', size: 15, color: WHITE });
  label(ctx, 'WANTED', 512, 43, { size: 8.5 });
  for (let i = 0; i < 3; i++) star(ctx, 552 + i * 13, 43, i < game.wanted);
  arc(ctx, 617, 43, 7, 1, '#536272');
  if (game.wanted) arc(ctx, 617, 43, 7, 1 - game.cool / 240, YELLOW);
  if (game.contact) arc(ctx, 617, 43, 9.8, game.contact / 120, PINK);
  if (game.wanted) label(ctx, game.contact ? 'BUST RISK' : game.cool ? 'COOLING' : 'TUNER IN RANGE', 622, 55,
    { size: 7, align: 'right', color: game.contact ? PINK : MUTED });
  else label(ctx, 'COLD', 622, 55, { size: 7, align: 'right', color: CYAN });

  const ready = !game.echo && replayReady(game.tape);
  const bars = game.echo ? 6 - Math.floor(game.echo.ticks / 60) : Math.floor(game.tape.count / 10);
  panel(ctx, 208, 301, 224, 48);
  round(ctx, 217, 308, 18, 15, 3, PINK);
  label(ctx, 'R', 226, 316, { size: 11, align: 'center', color: PANEL, weight: 800 });
  label(ctx, 'REPLAY', 241, 316, { size: 11, weight: 800 });
  for (let i = 0; i < 6; i++) {
    const x = 300 + i * 20;
    round(ctx, x, 311, 16, 9, 2, i < bars ? PINK : '#374657');
    if (game.echo && i < bars) line(ctx, [[x + 4, 318], [x + 8, 313]], WHITE);
  }
  const diverted = game.tuners.some(tuner => tuner.target === 'echo');
  const reelText = game.echo ? (diverted ? 'ON AIR / TUNER DIVERTED' : 'ON AIR / ECHO PLAYING')
    : game.walker ? 'ON FOOT / DRIVE TO RECORD'
      : ready ? (game.wanted ? 'PRESS R / SEND A DECOY' : 'READY / SIX SECONDS ON TAPE') : 'RECORDING / DRIVE TO FILL';
  label(ctx, reelText, 217, 337, { size: 8.5, color: game.echo || ready ? PINK : MUTED });

  if (game.notice) {
    const w = Math.max(144, game.notice.text.length * 6 + 22);
    panel(ctx, (VIEW_WIDTH - w) / 2, 269, w, 23);
    label(ctx, game.notice.text, VIEW_WIDTH / 2, 281, { align: 'center', size: 10, color: YELLOW });
  }
  panel(ctx, 10, 322, 164, 27);
  label(ctx, 'ESC Pause  ·  M ' + (muted ? 'Unmute' : 'Mute'), 18, 336, { size: 9, color: MUTED });
  paintMini(ctx, game, miniGround);
}

function pinObjective(ctx, game) {
  const bay = objective(game);
  const tx = bay.x - game.camera.x;
  const ty = bay.y - game.camera.y;
  if (tx >= 29 && tx <= 610 && ty >= 83 && ty <= 225) {
    if (distance(liveActor(game), bay) > 26) {
      const y = ty - 34;
      round(ctx, tx - 21, y - 7, 42, 15, 3, '#201E22EC');
      const name = bay === game.player ? 'CAR' : bay === currentCall(game).button ? 'BUTTON' : 'BAY';
      label(ctx, name + ' ↓', tx, y + 1, { color: YELLOW, align: 'center' });
    }
    return;
  }
  const dx = tx - 320;
  const dy = ty - 155;
  const amount = Math.min(1, 287 / Math.abs(dx), (dy < 0 ? 75 : 77) / Math.abs(dy));
  const x = 320 + dx * amount;
  const y = 155 + dy * amount;
  round(ctx, x - 17, y - 10, 34, 20, 4, PANEL);
  objectiveIcon(ctx, x - 5, y, currentCall(game).type);
  arrow(ctx, x + 9, y, Math.atan2(dy, dx), YELLOW, 6);
}

export function makeView(canvas, world) {
  const ctx = canvas.getContext('2d', { alpha: false });
  const terrain = paintGround(world);
  const miniGround = makeMiniGround(world);
  const titleShade = ctx.createLinearGradient(0, 0, 640, 0);
  titleShade.addColorStop(0, '#0D1724');
  titleShade.addColorStop(0.38, '#101B28F0');
  titleShade.addColorStop(0.56, '#101B2861');
  titleShade.addColorStop(0.7, '#101B2826');
  titleShade.addColorStop(1, '#101B2824');
  const titlePath = [{ x: 1137, y: 421 }, { x: 1147, y: 350 }, { x: 1151, y: 294 },
    { x: 1166, y: 264 }, { x: 1201, y: 250 }, { x: 1278, y: 250 }, { x: 1380, y: 250 }];
  const coupe = { x: 1305, y: 250, heading: 0 };
  const echo = { x: 1201, y: 250, heading: -0.28 };
  const tuner = { x: 1155, y: 342, heading: -Math.PI / 2 };
  return {
    title() {
      ctx.setTransform(canvas.width / VIEW_WIDTH, 0, 0, canvas.height / VIEW_HEIGHT, 0, 0);
      ctx.save();
      ctx.translate(-894, -75);
      ctx.drawImage(terrain, 0, 0);
      paintBay(ctx, BAYS.pier, 0);
      drawTrace(ctx, titlePath);
      tether(ctx, echo, coupe);
      tether(ctx, tuner, echo, true);
      paintCar(ctx, tuner, 'tuner');
      paintCar(ctx, echo, 'echo');
      paintCar(ctx, coupe, 'live');
      ctx.restore();
      rect(ctx, 0, 0, VIEW_WIDTH, VIEW_HEIGHT, titleShade);
    },
    play(game, muted) {
      ctx.setTransform(canvas.width / VIEW_WIDTH, 0, 0, canvas.height / VIEW_HEIGHT, 0, 0);
      ctx.save();
      ctx.translate(-Math.round(game.camera.x), -Math.round(game.camera.y));
      ctx.drawImage(terrain, 0, 0);
      const call = currentCall(game);
      paintBay(ctx, call.bay, game.parked / PARK_TICKS, call.type);
      for (const button of Object.values(BILLBOARDS)) {
        const active = button === call.button;
        const flipped = (active && game.flipped) || game.playlist.some(entry => entry.button === button);
        paintBillboard(ctx, button, flipped, active && !flipped, active && !flipped ? game.buttonHeld / BUTTON_TICKS : 0);
      }
      if (game.callIndex === 0) paintGate(ctx, game.gates > 0);
      drawTrace(ctx, replayPath(game));
      if (game.echo) tether(ctx, game.echo, game.player);
      const visible = ({ x, y }) => x >= game.camera.x - 25 && x <= game.camera.x + VIEW_WIDTH + 25 &&
        y >= game.camera.y - 25 && y <= game.camera.y + VIEW_HEIGHT + 25;
      for (const car of game.traffic) if (visible(car)) paintCar(ctx, car, 'civilian');
      for (const walker of game.walkers) if (visible(walker)) paintWalker(ctx, walker, false);
      for (const tuner of game.tuners) {
        if (tuner.target === 'echo' && game.echo) tether(ctx, tuner, game.echo, true);
        if (!visible(tuner)) continue;
        paintCar(ctx, tuner, 'tuner');
        diamond(ctx, tuner.x, tuner.y - 17, 4, tuner.target === 'echo' ? PINK : WHITE);
      }
      if (game.echo) paintCar(ctx, game.echo, 'echo');
      paintCar(ctx, game.player, 'live');
      if (game.walker) paintWalker(ctx, game.walker, true);
      const actor = liveActor(game);
      if (game.contact) arc(ctx, actor.x, actor.y, 18, game.contact / 120, PINK);
      ctx.restore();
      if (game.phase !== 'results') {
        pinObjective(ctx, game);
        paintHud(ctx, game, muted, miniGround);
      }
    },
  };
}
