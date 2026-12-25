import { BUTTON_TICKS, ESCAPE_TICKS, PARK_TICKS, inBay } from './calls.js';
import { byButton, byDoor, currentCall, driverDoor, liveActor, objective, replayPath, replayReady } from './sim.js';
import { clamp, distance } from './util.js';
import { COLS, ROWS, TILE, WIDTH, HEIGHT, VIEW_WIDTH, VIEW_HEIGHT, ROAD, WATER, PAVEMENT, DECK, BAYS, BILLBOARDS } from './world.js';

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

function ellipse(ctx, x, y, rx, ry, color) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fillStyle = color;
  ctx.fill();
}

function softLight(ctx, x, y, radius, inner, outer = '#00000000') {
  const glow = ctx.createRadialGradient(x, y, 0, x, y, radius);
  glow.addColorStop(0, inner);
  glow.addColorStop(1, outer);
  rect(ctx, x - radius, y - radius, radius * 2, radius * 2, glow);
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
  const x = building.x + 7;
  const y = building.y + 7;
  const w = building.w - 14;
  const h = building.h - 20;
  const palette = buildingColors[kind];
  const roof = palette[Math.floor(variant * palette.length)];
  const seed = Math.floor(variant * 97);

  // A shallow southeast facade gives every lot the same moonlit depth.
  rect(ctx, x + 10, y + 13, w + 7, h + 16, '#0B142173');
  rect(ctx, x + 3, y + 7, w + 3, h + 12, '#3D3942');
  rect(ctx, x, y + 5, w, h + 10, '#795F60');
  rect(ctx, x + w, y + 6, 4, h + 7, '#4E4951');
  rect(ctx, x, y, w, h, roof);
  rect(ctx, x, y, w, 2, '#FFE0B4');
  rect(ctx, x, y + 2, 2, h - 2, '#EFCBA4');
  rect(ctx, x + 3, y + h - 4, w - 3, 4, '#8E6C67');
  line(ctx, [[x + 5, y + 6], [x + w - 5, y + 6]], '#FFF0D438');

  // Warm, irregular windows break up the facade without lighting the roadway.
  for (let dx = 10, i = 0; dx < w - 8; dx += 15, i++) {
    const lit = (i + seed) % 4 !== 0;
    rect(ctx, x + dx - 1, y + h + 2, 9, 7, '#3B3540');
    rect(ctx, x + dx, y + h + 3, 7, 4, lit ? '#F7C778' : '#34434D');
    if (lit) rect(ctx, x + dx + 1, y + h + 3, 1, 4, '#FFE7AD');
  }

  if (kind === 'works') {
    for (let dx = 9; dx < w - 8; dx += 11) {
      rect(ctx, x + dx, y + 6, 2, h - 13, '#E2CBB0');
      rect(ctx, x + dx + 2, y + 6, 2, h - 13, '#827C79');
    }
    for (let dx = 22; dx < w - 20; dx += 43) {
      round(ctx, x + dx, y + 15, 18, 10, 2, '#5D6568');
      for (let slit = 2; slit < 16; slit += 4) rect(ctx, x + dx + slit, y + 17, 1, 6, '#A7ABA3');
    }
  } else if (kind === 'motel' && w > 100 && h > 65) {
    rect(ctx, x + 9, y + 10, w - 18, h - 19, '#AA7778');
    rect(ctx, x + 12, y + 13, w - 24, 2, '#DDA799');
    round(ctx, x + 38, y + 22, w - 52, h - 42, 11, '#F3D1AB');
    round(ctx, x + 42, y + 26, w - 60, h - 50, 8, '#347F87');
    round(ctx, x + 45, y + 29, w - 66, h - 56, 6, '#47989A');
    line(ctx, [[x + 49, y + 34], [x + w - 27, y + 34]], '#A4D4C272', 2);
    line(ctx, [[x + 55, y + h - 28], [x + w - 38, y + h - 28]], '#286B7770', 2);
    for (let dx = 14; dx < 34; dx += 10) {
      rect(ctx, x + dx + 2, y + 21, 6, 17, '#6A5359');
      rect(ctx, x + dx, y + 19, 6, 16, '#F2C99D');
      rect(ctx, x + dx + 1, y + 20, 4, 2, '#FFF0C8');
    }
    round(ctx, x + w - 28, y + 15, 14, 9, 2, '#624E55');
    label(ctx, 'MOTEL', x + 17, y + h - 9, { size: 7, color: '#FFE0A6', weight: 800 });
  } else {
    rect(ctx, x + 7, y + h / 2, w - 14, 2, '#F2D2AC');
    rect(ctx, x + 7, y + h / 2 + 2, w - 14, 3, '#9D776E');
    if (w > 75 && h > 48) {
      const ax = x + w - 28;
      const ay = y + 14;
      rect(ctx, ax + 3, ay + 4, 17, 14, '#493F45');
      round(ctx, ax, ay, 17, 13, 2, '#A99C8C');
      rect(ctx, ax + 2, ay + 2, 13, 2, '#D6C3A6');
      circle(ctx, ax + 8.5, ay + 7.5, 4, '#625F60');
      circle(ctx, ax + 8.5, ay + 7.5, 1.5, '#B9AC98');
      line(ctx, [[ax + 8.5, ay + 3.5], [ax + 8.5, ay + 11.5]], '#8B8278');
      line(ctx, [[ax + 4.5, ay + 7.5], [ax + 12.5, ay + 7.5]], '#8B8278');
      line(ctx, [[ax + 17, ay + 9], [ax + 22, ay + 9], [ax + 22, ay + 18]], '#6F6261', 2);
    }
  }

  if (kind === 'pier') {
    for (let dx = 7; dx < w - 9; dx += 10) {
      const color = Math.floor(dx / 10) % 2 ? '#A9586D' : '#F5DBAE';
      rect(ctx, x + dx, y + h - 10, 8, 15, color);
      rect(ctx, x + dx, y + h + 3, 8, 2, '#4A3D45');
    }
    if (w > 65) label(ctx, 'BAIT  •  TACKLE', x + 10, y + 17, { size: 7, color: '#744F55', weight: 800 });
  }
  if (kind === 'bungalow' && seed % 2 === 0 && w > 85) {
    ellipse(ctx, x + 24, y + 25, 10, 6, '#4D4448');
    rect(ctx, x + 16, y + 16, 16, 10, '#80756C');
    ellipse(ctx, x + 24, y + 16, 8, 5, '#C0AE94');
    ellipse(ctx, x + 24, y + 15, 5, 3, '#E3C7A0');
    line(ctx, [[x + 32, y + 20], [x + 38, y + 20], [x + 38, y + 28]], '#71615D', 2);
  }
  if (kind === 'station') {
    round(ctx, x + 9, y + 12, 56, 17, 2, '#694F59');
    label(ctx, 'PELICAN FM', x + 37, y + 21, { size: 8, align: 'center', color: '#FFD5DF', weight: 800 });
    rect(ctx, x + w - 35, y + 13, 20, 16, '#77666A');
    line(ctx, [[x + w - 25, y + 28], [x + w - 25, y - 19]], '#F2C7AD', 2);
    line(ctx, [[x + w - 34, y - 9], [x + w - 25, y - 19], [x + w - 16, y - 9]], '#A5C9C5');
    circle(ctx, x + w - 25, y - 20, 3, PINK);
    softLight(ctx, x + w - 25, y - 20, 15, '#FF539438');
  }
}

function paintPalm(ctx, palm) {
  ctx.save();
  ctx.translate(palm.x, palm.y);
  ellipse(ctx, 9, 11, 17, 8, '#0B14213D');
  line(ctx, [[1, 2], [12, 14]], '#272D35', 5);
  line(ctx, [[0, 1], [10, 12]], '#9A795A', 3);
  ctx.rotate(palm.angle);
  for (let layer = 0; layer < 2; layer++) {
    for (let i = 0; i < 7; i++) {
      ctx.save();
      ctx.rotate(i * Math.PI * 2 / 7 + layer * 0.31);
      const length = layer ? 12 : 17;
      ctx.beginPath();
      ctx.moveTo(-1, 1);
      ctx.quadraticCurveTo(2, -length * 0.72, 5, -length);
      ctx.quadraticCurveTo(8, -length * 0.56, 5, -3);
      ctx.quadraticCurveTo(2, 0, -1, 1);
      ctx.fillStyle = layer ? (i % 2 ? '#7FA07B' : '#658B73') : (i % 2 ? '#355F59' : '#477365');
      ctx.fill();
      line(ctx, [[2, -3], [5, -length + 3]], layer ? '#B3BA8180' : '#6F927060', 0.7);
      ctx.restore();
    }
  }
  circle(ctx, 1, 0, 3.2, '#D5AF79');
  circle(ctx, -1, 1, 1.4, '#6F564B');
  ctx.restore();
}

function paintBooth(ctx, { x, y, kind }) {
  softLight(ctx, x, y, 52, '#FFD16638');
  rect(ctx, x - 9, y - 7, 34, 27, '#111B287A');
  round(ctx, x - 16, y - 14, 32, 23, 3, kind === 'works' ? '#7F9C9D' : SHELL);
  rect(ctx, x - 14, y - 12, 28, 2, '#FFE8B8');
  rect(ctx, x - 16, y + 6, 32, 4, '#9B7168');
  round(ctx, x - 11, y - 6, 22, 9, 1, '#493F4A');
  rect(ctx, x - 9, y - 4, 18, 3, YELLOW);
  rect(ctx, x - 8, y - 4, 5, 1, '#FFF1B7');
  for (const side of [-13, 11]) rect(ctx, x + side, y - 8, 2, 11, '#C28E78');
  line(ctx, [[x + 10, y - 9], [x + 10, y - 22], [x + 14, y - 26]], '#E7BCA0');
  circle(ctx, x + 14, y - 26, 2, PINK);
  circle(ctx, x + 14, y - 26, 4, '#FF539426');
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
  const sea = ctx.createLinearGradient(0, 0, WIDTH, HEIGHT);
  sea.addColorStop(0, '#287C7C');
  sea.addColorStop(0.55, WATER_COLOR);
  sea.addColorStop(1, '#194F60');
  rect(ctx, 0, 0, WIDTH, HEIGHT, sea);
  for (let row = 0; row < ROWS; row++) {
    for (let col = 0; col < COLS; col++) {
      const x = col * TILE;
      const y = row * TILE;
      const type = world.tileAt(col, row);
      const grain = ((row * 19 + col * 37 + world.seed) >>> 0) % 23;
      if (type === WATER) {
        if (grain % 3 === 0) {
          line(ctx, [[x + grain, y + 9], [x + grain + 8, y + 9], [x + grain + 12, y + 7]], '#8AC2B66B');
          rect(ctx, x + 4, y + 23, grain % 9 + 4, 1, '#123F5266');
        }
        const shores = [
          [world.tileAt(col - 1, row) !== WATER, 'w'],
          [world.tileAt(col + 1, row) !== WATER, 'e'],
          [world.tileAt(col, row - 1) !== WATER, 'n'],
          [world.tileAt(col, row + 1) !== WATER, 's'],
        ];
        for (const [edge, side] of shores) {
          if (!edge) continue;
          const vertical = side === 'w' || side === 'e';
          const start = side === 'w' || side === 'n' ? 0 : TILE - 9;
          rect(ctx, x + (vertical ? start : 0), y + (vertical ? 0 : start), vertical ? 9 : TILE, vertical ? TILE : 9, '#73B4A32B');
          const foam = side === 'w' || side === 'n' ? 1 : TILE - 3;
          rect(ctx, x + (vertical ? foam : 0), y + (vertical ? 0 : foam), vertical ? 2 : TILE, vertical ? TILE : 2, '#B8D6B89C');
          for (let i = 5; i < TILE; i += 11) {
            rect(ctx, x + (vertical ? foam + (side === 'w' ? 3 : -2) : i),
              y + (vertical ? i : foam + (side === 'n' ? 3 : -2)), vertical ? 3 : 6, vertical ? 6 : 1, '#D7E3C66B');
          }
        }
        continue;
      }
      const pavement = ['#454651', '#494A55', '#4D4C57'][grain % 3];
      rect(ctx, x, y, TILE, TILE, type === ROAD ? INK : type === DECK ? '#706668' : pavement);
      rect(ctx, x + grain + 3, y + 21 - grain / 2, 2, 1, type === ROAD ? '#344350' : '#797071');
      if (type === PAVEMENT) {
        line(ctx, [[x, y + 31.5], [x + 31.5, y + 31.5], [x + 31.5, y]], '#292F3B80');
        if (grain % 5 === 0) line(ctx, [[x + 4, y + 7], [x + 11, y + 6]], '#72707855');
      }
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
      if (!n) {
        rect(ctx, x, y, TILE, 3, '#A29688');
        rect(ctx, x, y + 3, TILE, 1, '#0D1825');
      }
      if (!s) {
        rect(ctx, x, y + 29, TILE, 3, '#857976');
        rect(ctx, x, y + 28, TILE, 1, '#0D1825');
      }
      if (!w) {
        rect(ctx, x, y, 3, TILE, '#A29688');
        rect(ctx, x + 3, y, 1, TILE, '#0D1825');
      }
      if (!e) {
        rect(ctx, x + 29, y, 3, TILE, '#857976');
        rect(ctx, x + 28, y, 1, TILE, '#0D1825');
      }
      if (w && e && !n && s && col !== 44) {
        rect(ctx, x + 7, y + 31, 16, 2, '#B4A48B');
        rect(ctx, x + 8, y + 30, 14, 1, '#F1D39B38');
      }
      if (n && s && !w && e) {
        rect(ctx, x + 31, y + 7, 2, 16, '#B4A48B');
        rect(ctx, x + 30, y + 8, 1, 14, '#F1D39B38');
      }
      if (grain === 7 && (!n || !s || !w || !e)) {
        rect(ctx, x + 20, y + 4, 7, 3, '#111C28');
        for (let slit = 21; slit < 27; slit += 2) rect(ctx, x + slit, y + 4, 1, 3, '#61707A');
      }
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
  for (const [x, y] of [[1240, 201], [1250, 303], [1336, 306], [1427, 299], [1404, 202], [1124, 687], [1182, 691], [516, 518], [570, 518], [676, 205], [964, 304], [420, 615]]) {
    softLight(ctx, x + 2, y + 2, 62, '#FFD58A42');
    circle(ctx, x + 4, y + 5, 5, '#111B2870');
    rect(ctx, x, y, 5, 5, '#333541');
    rect(ctx, x + 1, y + 1, 3, 3, '#FFE0A0');
    rect(ctx, x + 1, y + 1, 1, 1, '#FFF4CB');
  }
  for (const building of world.buildings) paintRoof(ctx, building);
  for (const palm of world.palms) paintPalm(ctx, palm);
  for (const booth of world.booths) paintBooth(ctx, booth);
  for (const [x, y, angle] of [[1310, 304, 0], [1268, 204, Math.PI], [672, 477, 0]]) {
    line(ctx, [[x - 18, y - 13], [x - 18, y + 13]], '#B2A18670');
    paintCar(ctx, { x, y, heading: angle, color: Math.floor(x + y) % 4 }, 'civilian');
  }
  for (const [x, y] of [[1360, 305], [1215, 207], [600, 613], [980, 494]]) {
    rect(ctx, x - 10, y + 4, 25, 5, '#252C36');
    rect(ctx, x - 12, y - 3, 24, 5, '#B38A6B');
    rect(ctx, x - 12, y + 2, 24, 2, '#E0B384');
    for (const leg of [-8, 8]) rect(ctx, x + leg, y + 5, 2, 5, '#49444A');
  }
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

function label(ctx, text, x, y, { size = 9, color = WHITE, align = 'left', weight = 600, maxWidth } = {}) {
  ctx.fillStyle = color;
  ctx.font = `${weight} ${size}px Consolas, 'Courier New', monospace`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  if (maxWidth) ctx.fillText(text, x, y, maxWidth);
  else ctx.fillText(text, x, y);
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
  const live = type === 'live';
  const body = civilian ? ['#78ADA4', '#D38D78', '#AC9ABB', '#D8B878'][car.color] : SHELL;
  ctx.save();
  ctx.translate(car.x, car.y);
  ctx.rotate(car.heading);
  if (echo) ctx.globalAlpha *= 0.84;
  else round(ctx, -15, -6, 34, 19, 6, '#07111D78');

  if (!echo && !civilian) {
    const cone = ctx.createLinearGradient(13, 0, 82, 0);
    cone.addColorStop(0, tuner ? '#FFF0C94A' : '#8FEDF559');
    cone.addColorStop(0.55, tuner ? '#EDCDA51F' : '#8FEDF526');
    cone.addColorStop(1, '#8FEDF500');
    ctx.fillStyle = cone;
    ctx.beginPath();
    ctx.moveTo(12, -6);
    ctx.lineTo(82, -27);
    ctx.lineTo(82, 27);
    ctx.lineTo(12, 6);
    ctx.closePath();
    ctx.fill();
    line(ctx, [[16, -5], [59, -17]], tuner ? '#EDCDA51C' : '#B8FCFF24');
    line(ctx, [[16, 5], [59, 17]], tuner ? '#EDCDA51C' : '#B8FCFF24');
  }

  for (const x of [-10, 7]) {
    round(ctx, x, -10, 6, 4, 1, echo ? '#853056' : '#09131F');
    round(ctx, x, 6, 6, 4, 1, echo ? '#853056' : '#09131F');
    if (!echo) rect(ctx, x + 1, -9, 4, 1, '#53606A');
  }
  const outer = echo ? '#B93572' : tuner ? '#435664' : live ? '#77D9DF' : '#554E54';
  round(ctx, -17, -9, 34, 18, 5, outer);
  round(ctx, -15.8, -8, 31.6, 16, 4, echo ? PINK : tuner ? '#91A7B0' : body);
  rect(ctx, 8, -7, 6, 14, echo ? '#F874AA' : tuner ? '#829AA6' : body);
  line(ctx, [[-12, -6.7], [11, -6.7]], echo ? '#FFC1DA' : '#FFF0C48C', 1.2);
  line(ctx, [[-10, 7], [12, 7]], echo ? '#9E285B' : '#6B5B6170', 1);

  // Separate glass, roof and hood planes keep the 32 px sprite readable at speed.
  round(ctx, -9, -6.2, 17, 12.4, 2.5, echo ? '#76264E' : '#1B3344');
  rect(ctx, 3.5, -5.2, 3.5, 10.4, echo ? '#FFB4D1' : tuner ? '#B9D2D4' : '#76B9C2');
  rect(ctx, -8, -5.2, 2.2, 10.4, echo ? '#D85A91' : '#527A88');
  rect(ctx, -4.8, -4.7, 7.4, 9.4, echo ? '#C43C78' : tuner ? '#C3D0CF' : civilian ? body : '#D8A67F');
  rect(ctx, -3.8, -3.8, 5.4, 2, echo ? '#F76CA4' : civilian ? '#F0C5A340' : '#F4C99C');
  line(ctx, [[1.5, -4], [1.5, 4]], echo ? '#8C2D58' : '#293C49', 0.8);
  rect(ctx, 10, -4.8, 3.5, 9.6, echo ? '#FF8BB8' : '#F4D6AC70');
  line(ctx, [[11, -3.5], [13, -3.5]], '#FFF4D28C');

  for (const side of [-1, 1]) {
    round(ctx, -1, side * 9 - (side < 0 ? 1 : 0), 5, 1.8, 1, echo ? PINK : '#263746');
    rect(ctx, 14.5, side * 6 - 1.5, 2, 3, echo ? '#FFD2E4' : tuner ? '#FFF0C5' : live ? CYAN : '#F5E4BD');
    rect(ctx, -16, side * 6 - 1.2, 2, 2.5, echo ? '#FFB1CF' : '#FF6E86');
  }
  if (live) {
    rect(ctx, -12, -8.2, 22, 1.2, CYAN);
    rect(ctx, 9, 6.8, 5, 1.2, CYAN);
    circle(ctx, 15.5, -4.5, 2.8, '#8FEDF522');
    circle(ctx, 15.5, 4.5, 2.8, '#8FEDF522');
  }
  if (tuner) {
    diamond(ctx, -1.2, 0, 3.2, '#172635');
    rect(ctx, 0, -7.5, 2.5, 15, '#DBE5DC');
    rect(ctx, 0, -7.5, 2.5, 7.5, PINK);
    rect(ctx, 0, 0, 2.5, 7.5, YELLOW);
    line(ctx, [[-11, -7], [-13, -13]], '#B6C9CA', 0.8);
  }
  if (echo) {
    for (const x of [-11, 7]) {
      line(ctx, [[x, -7], [x + 5, 0], [x, 7]], '#FFD0E4', 1.4);
    }
    rect(ctx, -15, -1, 30, 2, '#FFCAE044');
  }
  ctx.restore();
}

function paintWalker(ctx, person, player) {
  ctx.save();
  ctx.translate(person.x, person.y);
  ellipse(ctx, 2, 4, player ? 8 : 6.5, player ? 6 : 5, '#07111D73');
  ctx.rotate(person.heading ?? Math.atan2(person.uy * person.direction, person.ux * person.direction));
  const hop = person.hop ? Math.sin(person.hop / 22 * Math.PI) * 4 : 0;
  const stride = player ? Math.sin((person.x + person.y) * 0.22) * 2 : Math.sin(person.along / 3.5) * 2;
  const shirt = player ? CYAN : ['#D47F91', '#E0AC75', '#77A99C', '#A791BD'][person.id % 4];
  const skin = ['#EDCDA5', '#C78E6C', '#9A6757'][(person.id ?? 0) % 3];
  round(ctx, -6 + stride, -4.2 - hop, 6, 3, 1, '#152333');
  round(ctx, -6 - stride, 1.2 - hop, 6, 3, 1, '#152333');
  line(ctx, [[-1, -4 - hop], [-4 - stride * 0.4, -7 - hop]], skin, 2.1);
  line(ctx, [[-1, 4 - hop], [-4 + stride * 0.4, 7 - hop]], skin, 2.1);
  round(ctx, -4, -5 - hop, 9, 10, 3, shirt);
  rect(ctx, -2, -4.5 - hop, 2, 9, player ? '#D5FFFF' : '#FFF2DA38');
  circle(ctx, 2.5, -hop, 3.2, player ? SHELL : skin);
  ctx.beginPath();
  ctx.arc(1.4, -hop, 3, Math.PI / 2, Math.PI * 1.5);
  ctx.fillStyle = ['#473A3D', '#2C2932', '#72554A'][(person.id ?? 1) % 3];
  ctx.fill();
  if (player) {
    arc(ctx, 2, -hop, 4.6, 0.82, '#172A3B', 1.7);
    rect(ctx, 1, -5 - hop, 2, 2, PINK);
    rect(ctx, 1, 3 - hop, 2, 2, PINK);
    arrow(ctx, 14, 0, 0, CYAN, 3.8);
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
  const points = path.map(({ x, y }) => [x, y]);
  line(ctx, points, '#FF539419', 4);
  ctx.setLineDash([4, 5]);
  line(ctx, points, '#FF77AAA8', 1.5);
  ctx.setLineDash([]);
  for (let i = 8; i < points.length; i += 12) circle(ctx, ...points[i], 1.5, '#FFC0D767');
}

function paintEchoGhosts(ctx, echo) {
  const index = Math.floor(echo.ticks / 6);
  for (let i = 4; i >= 1; i--) {
    const pose = echo.path[Math.max(0, index - i * 3)];
    if (!pose) continue;
    ctx.save();
    ctx.globalAlpha = (5 - i) * 0.075;
    paintCar(ctx, pose, 'echo');
    ctx.restore();
  }
}

function paintTunerBeam(ctx, tuner, echo) {
  const heading = Math.atan2(echo.y - tuner.y, echo.x - tuner.x);
  const length = Math.min(170, distance(tuner, echo));
  ctx.save();
  ctx.translate(tuner.x, tuner.y);
  ctx.rotate(heading);
  const beam = ctx.createLinearGradient(8, 0, length, 0);
  beam.addColorStop(0, '#FF53942E');
  beam.addColorStop(1, '#FF539405');
  ctx.fillStyle = beam;
  ctx.beginPath();
  ctx.moveTo(8, -5);
  ctx.lineTo(length, -25);
  ctx.lineTo(length, 25);
  ctx.lineTo(8, 5);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  softLight(ctx, echo.x, echo.y, 28, '#FF539426');
}

function tether(ctx, from, to, tuner = false) {
  if (tuner) line(ctx, [[from.x, from.y], [to.x, to.y]], '#FF53942B', 5);
  ctx.setLineDash(tuner ? [2, 3] : [7, 5]);
  line(ctx, [[from.x, from.y], [to.x, to.y]], tuner ? '#FFC0D8' : '#FF5394B8', tuner ? 1.8 : 1.5);
  ctx.setLineDash([]);
  if (tuner) {
    circle(ctx, to.x, to.y, 3, '#FF539440');
    diamond(ctx, from.x, from.y - 18, 5, PINK);
  }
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
  round(ctx, x + 1, y + 3, w, h, 6, '#050B1373');
  round(ctx, x, y, w, h, 5, '#0B1623ED');
  ctx.beginPath();
  ctx.roundRect(x + 0.5, y + 0.5, w - 1, h - 1, 5);
  ctx.strokeStyle = '#8CA0AE45';
  ctx.lineWidth = 1;
  ctx.stroke();
  line(ctx, [[x + 6, y + 1], [x + w - 6, y + 1]], '#D5D9CE36');
}

function makeEffects() {
  const marks = [];
  const particles = [];
  let previous = null;
  let frame = 0;
  let recoveries = 0;
  let flash = 0;

  function addParticle(x, y, color, speed, life) {
    const angle = frame * 2.399 + particles.length * 1.17;
    particles.push({ x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, color, life, max: life });
    if (particles.length > 56) particles.shift();
  }

  return {
    update(game) {
      frame++;
      const car = game.player;
      if (game.recoveries > recoveries) flash = 1;
      recoveries = game.recoveries;
      flash = Math.max(0, flash - 0.055);
      if (previous && game.ticks >= previous.tick && !game.walker) {
        const lateral = Math.abs(car.vx * Math.sin(car.heading) - car.vy * Math.cos(car.heading));
        if (Math.abs(car.speed) > 55 && lateral > 9) {
          const dx = Math.cos(car.heading) * 10;
          const dy = Math.sin(car.heading) * 10;
          const nx = -Math.sin(car.heading) * 6;
          const ny = Math.cos(car.heading) * 6;
          marks.push({ x1: previous.x - dx + nx, y1: previous.y - dy + ny, x2: car.x - dx + nx, y2: car.y - dy + ny, life: 1 });
          marks.push({ x1: previous.x - dx - nx, y1: previous.y - dy - ny, x2: car.x - dx - nx, y2: car.y - dy - ny, life: 1 });
          if (marks.length > 128) marks.splice(0, 2);
          if (frame % 3 === 0) addParticle(car.x - dx, car.y - dy, '#C4B49A', 0.35, 25);
        }
      }
      if (game.contact > 12 && frame % 3 === 0) {
        const actor = liveActor(game);
        addParticle(actor.x, actor.y, PINK, 1.1, 22);
      }
      if (game.echo && frame % 4 === 0) addParticle(game.echo.x, game.echo.y, PINK, 0.45, 28);
      for (let i = marks.length - 1; i >= 0; i--) {
        marks[i].life -= 0.0025;
        if (marks[i].life <= 0) marks.splice(i, 1);
      }
      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.x += p.vx;
        p.y += p.vy;
        p.vx *= 0.96;
        p.vy *= 0.96;
        p.life--;
        if (p.life <= 0) particles.splice(i, 1);
      }
      previous = { x: car.x, y: car.y, tick: game.ticks };
    },
    drawWorld(ctx) {
      for (const mark of marks) line(ctx, [[mark.x1, mark.y1], [mark.x2, mark.y2]], `rgba(7,13,22,${mark.life * 0.42})`, 1.7);
      for (const p of particles) circle(ctx, p.x, p.y, 0.7 + p.life / p.max, p.color);
    },
    drawScreen(ctx) {
      if (flash) rect(ctx, 0, 0, VIEW_WIDTH, VIEW_HEIGHT, `rgba(255,83,148,${flash * 0.3})`);
    },
  };
}

function makeMiniGround(world) {
  const map = document.createElement('canvas');
  map.width = 240;
  map.height = 180;
  const ctx = map.getContext('2d');
  rect(ctx, 0, 0, 240, 180, '#1D626B');
  for (let row = 0; row < ROWS; row++) {
    for (let col = 0; col < COLS; col++) {
      const kind = world.tileAt(col, row);
      const x = col * 5;
      const y = row * 5;
      if (kind === WATER) {
        if (world.tileAt(col + 1, row) !== WATER) rect(ctx, x + 3, y, 2, 5, '#6CA59A');
        if (world.tileAt(col, row + 1) !== WATER) rect(ctx, x, y + 3, 5, 2, '#6CA59A');
        continue;
      }
      const color = kind === ROAD ? '#6D7D84' : kind === DECK ? '#80776E' : kind === PAVEMENT ? '#334550' : '#243441';
      rect(ctx, x, y, 5, 5, color);
      if (kind === ROAD) rect(ctx, x + 1, y + 1, 3, 3, '#52646F');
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
  panel(ctx, x - 5, y - 17, w + 10, h + 23);
  label(ctx, 'PELICAN PARISH', x + 2, y - 8, { size: 8, weight: 800 });
  label(ctx, 'N ↑', x + w - 2, y - 8, { color: CYAN, align: 'right', size: 8 });
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 2);
  ctx.clip();
  ctx.drawImage(miniGround, x, y, w, h);
  rect(ctx, x + game.camera.x / WIDTH * w, y + game.camera.y / HEIGHT * h,
    VIEW_WIDTH / WIDTH * w, VIEW_HEIGHT / HEIGHT * h, '#D6F4EE12');
  ctx.strokeStyle = '#C5E5DF35';
  ctx.lineWidth = 0.7;
  ctx.strokeRect(x + game.camera.x / WIDTH * w, y + game.camera.y / HEIGHT * h,
    VIEW_WIDTH / WIDTH * w, VIEW_HEIGHT / HEIGHT * h);
  const actor = liveActor(game);
  if (game.echo) {
    const echo = game.echo;
    ctx.setLineDash([2, 2]);
    line(ctx, [[sx(actor.x), sy(actor.y)], [sx(echo.x), sy(echo.y)]], PINK);
    ctx.setLineDash([]);
    arrow(ctx, sx(echo.x), sy(echo.y), echo.heading, '#391D37', 5.5);
    arrow(ctx, sx(echo.x), sy(echo.y), echo.heading, PINK, 4);
  }
  for (const tuner of game.tuners) {
    const color = tuner.target === 'echo' ? PINK : WHITE;
    diamond(ctx, sx(tuner.x), sy(tuner.y), 4, '#101A26');
    diamond(ctx, sx(tuner.x), sy(tuner.y), 3.2, color);
  }
  const bay = objective(game);
  circle(ctx, sx(bay.x), sy(bay.y), 4.5, '#101A26');
  rect(ctx, sx(bay.x) - 3, sy(bay.y) - 3, 6, 6, YELLOW);
  rect(ctx, sx(bay.x) - 1, sy(bay.y) - 1, 2, 2, INK);
  if (game.walker) diamond(ctx, sx(game.player.x), sy(game.player.y), 3.5, CYAN);
  arrow(ctx, sx(actor.x), sy(actor.y), actor.heading, '#10202C', 6.5);
  arrow(ctx, sx(actor.x), sy(actor.y), actor.heading, CYAN, 4.8);
  ctx.restore();
  ctx.beginPath();
  ctx.roundRect(x + 0.5, y + 0.5, w - 1, h - 1, 2);
  ctx.strokeStyle = '#A5B9B966';
  ctx.lineWidth = 1;
  ctx.stroke();
}

function paintHud(ctx, game, muted, miniGround) {
  const call = currentCall(game);
  const target = objective(game);
  panel(ctx, 10, 10, 268, 55);
  round(ctx, 10, 15, 2, 44, 1, call.type === 'escape' ? PINK : YELLOW);
  objectiveIcon(ctx, 24, 24, call.type);
  label(ctx, `${call.type.toUpperCase()}  ${Math.min(game.callIndex + 1, 3)} / 3`, 38, 23, { color: YELLOW, size: 9, weight: 800 });
  label(ctx, `${Math.round(distance(target, liveActor(game)) / 3.2)} m`, 267, 23, { align: 'right', color: YELLOW, size: 9 });
  let task = `Deliver to ${call.bay.name}`;
  let hint = game.parked ? 'Hold still to go on air' : call.intro;
  if (call.type === 'delivery' && !game.parked && game.callTicks > 450) hint = 'Stop in the striped bay for half a second';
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
  label(ctx, task, 19, 40, { size: 13, weight: 800, maxWidth: 247 });
  label(ctx, hint, 19, 55, { size: 9, color: MUTED, maxWidth: 248 });
  panel(ctx, 503, 10, 127, 55);
  round(ctx, 629, 15, 1, 44, 1, game.contact ? PINK : '#526575');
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
  const fraction = game.echo ? (game.echo.ticks % 60) / 60 : (game.tape.count % 10) / 10;
  panel(ctx, 208, 300, 224, 50);
  if (ready || game.echo) {
    ctx.beginPath();
    ctx.roundRect(208.5, 300.5, 223, 49, 5);
    ctx.strokeStyle = '#FF539473';
    ctx.lineWidth = 1;
    ctx.stroke();
  }
  round(ctx, 216, 307, 20, 17, 3, ready || game.echo ? PINK : '#78405A');
  label(ctx, 'R', 226, 316, { size: 11, align: 'center', color: ready || game.echo ? PANEL : WHITE, weight: 800 });
  label(ctx, 'REPLAY', 243, 313, { size: 11, weight: 800 });
  label(ctx, '6 SEC', 243, 322, { size: 6.5, color: MUTED });
  for (let i = 0; i < 6; i++) {
    const x = 300 + i * 20;
    round(ctx, x, 309, 16, 13, 2, '#27394A');
    if (i < bars) round(ctx, x + 1, 310, 14, 11, 1.5, game.echo ? '#E94B8B' : PINK);
    else if (i === bars && fraction > 0 && !game.echo) round(ctx, x + 1, 310, 14 * fraction, 11, 1.5, '#B84676');
    rect(ctx, x + 3, 310, 8, 1, i < bars ? '#FFC1D864' : '#8393A125');
    if (game.echo && i < bars) line(ctx, [[x + 4, 319], [x + 9, 312]], '#FFE3EE', 1.2);
  }
  const diverted = game.tuners.some(tuner => tuner.target === 'echo');
  const reelText = game.echo ? (diverted ? 'ON AIR  /  TUNER DIVERTED' : 'ON AIR  /  ECHO PLAYING')
    : game.walker ? 'ON FOOT  /  DRIVE TO RECORD'
      : ready ? (game.wanted ? 'PRESS R  /  SEND A DECOY' : 'TAPE FULL  /  SAVE [R] FOR TUNERS') : 'RECORDING  /  DRIVE TO FILL';
  label(ctx, reelText, 217, 338, { size: 8.5, color: game.echo || ready ? '#FF8FB9' : MUTED, weight: 700 });

  if (game.notice) {
    const w = Math.max(144, game.notice.text.length * 6 + 22);
    panel(ctx, (VIEW_WIDTH - w) / 2, 269, w, 23);
    label(ctx, game.notice.text, VIEW_WIDTH / 2, 281, { align: 'center', size: 10, color: YELLOW });
  }
  panel(ctx, 10, 322, 164, 27);
  label(ctx, 'ESC Pause  ·  M ' + (muted ? 'Unmute' : 'Mute'), 18, 336, { size: 9, color: MUTED });
  paintMini(ctx, game, miniGround);
}

function paintDoorCue(ctx, game) {
  if (!game.walker) return;
  const door = driverDoor(game.player);
  const near = byDoor(game);
  circle(ctx, door.x, door.y, near ? 7 : 5, '#0B1623C9');
  diamond(ctx, door.x, door.y, near ? 6 : 4.5, CYAN);
  if (near) {
    round(ctx, door.x - 5, door.y - 19, 10, 10, 2, CYAN);
    label(ctx, 'E', door.x, door.y - 14, { size: 7, color: PANEL, align: 'center', weight: 800 });
  }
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
  const effects = makeEffects();
  const atmosphere = document.createElement('canvas');
  atmosphere.width = VIEW_WIDTH;
  atmosphere.height = VIEW_HEIGHT;
  const air = atmosphere.getContext('2d');
  const vignette = air.createRadialGradient(320, 170, 105, 320, 180, 385);
  vignette.addColorStop(0, '#02081200');
  vignette.addColorStop(0.72, '#0208120B');
  vignette.addColorStop(1, '#02081270');
  rect(air, 0, 0, VIEW_WIDTH, VIEW_HEIGHT, vignette);
  for (let i = 0; i < 1050; i++) {
    const x = (i * 167 + 31) % VIEW_WIDTH;
    const y = (i * 83 + 17) % VIEW_HEIGHT;
    rect(air, x, y, 1, 1, i % 3 ? '#FFF2DA08' : '#02081212');
  }
  const titleShade = ctx.createLinearGradient(0, 0, 640, 0);
  titleShade.addColorStop(0, '#091320FC');
  titleShade.addColorStop(0.38, '#0D1826F2');
  titleShade.addColorStop(0.56, '#101B2859');
  titleShade.addColorStop(0.72, '#101B2808');
  titleShade.addColorStop(1, '#101B281A');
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
      softLight(ctx, echo.x, echo.y, 50, '#FF53942E');
      softLight(ctx, coupe.x + 16, coupe.y, 42, '#8FEDF51C');
      tether(ctx, echo, coupe);
      paintTunerBeam(ctx, tuner, echo);
      tether(ctx, tuner, echo, true);
      for (const radius of [24, 33]) arc(ctx, echo.x, echo.y, radius, 0.72, '#FF53944D', 1);
      paintCar(ctx, tuner, 'tuner');
      paintCar(ctx, echo, 'echo');
      paintCar(ctx, coupe, 'live');
      ctx.restore();
      rect(ctx, 0, 0, VIEW_WIDTH, VIEW_HEIGHT, titleShade);
      ctx.drawImage(atmosphere, 0, 0);
      label(ctx, 'NIGHT SHIFT  /  GULF COAST', 620, 22, { size: 8, align: 'right', color: '#D9E4D8', weight: 700 });
      line(ctx, [[535, 31], [620, 31]], '#FFD1666B');
    },
    play(game, muted) {
      effects.update(game);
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
      if (call.type === 'sabotage' && !game.flipped && game.walker && byButton(game) && !inBay(call.bay, game.player)) {
        round(ctx, call.button.x - 50, call.button.y - 24, 100, 14, 3, '#201E22EC');
        label(ctx, 'PARK IN BAY FIRST', call.button.x, call.button.y - 16, { align: 'center', size: 8, color: YELLOW, weight: 800 });
      }
      if (game.callIndex === 0) paintGate(ctx, game.gates > 0);
      drawTrace(ctx, replayPath(game));
      effects.drawWorld(ctx);
      if (game.echo) {
        softLight(ctx, game.echo.x, game.echo.y, 30, '#FF539422');
        paintEchoGhosts(ctx, game.echo);
        tether(ctx, game.echo, game.player);
      }
      const visible = ({ x, y }) => x >= game.camera.x - 25 && x <= game.camera.x + VIEW_WIDTH + 25 &&
        y >= game.camera.y - 25 && y <= game.camera.y + VIEW_HEIGHT + 25;
      for (const car of game.traffic) if (visible(car)) paintCar(ctx, car, 'civilian');
      for (const walker of game.walkers) if (visible(walker)) paintWalker(ctx, walker, false);
      for (const tuner of game.tuners) {
        if (tuner.target === 'echo' && game.echo) {
          paintTunerBeam(ctx, tuner, game.echo);
          tether(ctx, tuner, game.echo, true);
        }
        if (!visible(tuner)) continue;
        paintCar(ctx, tuner, 'tuner');
        diamond(ctx, tuner.x, tuner.y - 17, 4, tuner.target === 'echo' ? PINK : WHITE);
      }
      if (game.echo) paintCar(ctx, game.echo, 'echo');
      if (!game.echo && replayReady(game.tape) && game.wanted > 0 && !game.walker) {
        const captureRadius = game.upgrade === 'aerial' ? 320 : 240;
        let best = captureRadius;
        let lock = null;
        for (const tuner of game.tuners) {
          const gap = distance(tuner, game.player);
          if (gap > best || (gap === best && lock)) continue;
          best = gap;
          lock = tuner;
        }
        ctx.save();
        ctx.beginPath();
        ctx.arc(game.player.x, game.player.y, captureRadius, 0, Math.PI * 2);
        ctx.setLineDash([6, 6]);
        ctx.strokeStyle = lock ? '#FF539480' : '#FF539438';
        ctx.lineWidth = lock ? 1.5 : 1;
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();
        if (lock) {
          const pulse = 14 + Math.sin(game.ticks * 0.25) * 2;
          arc(ctx, lock.x, lock.y, pulse, 1, '#FF5394B8', 1.5);
          diamond(ctx, lock.x, lock.y - 23, 3.5, PINK);
        }
      }
      paintCar(ctx, game.player, 'live');
      if (game.walker) paintWalker(ctx, game.walker, true);
      paintDoorCue(ctx, game);
      const actor = liveActor(game);
      if (game.contact) {
        softLight(ctx, actor.x, actor.y, 28, '#FF53942E');
        arc(ctx, actor.x, actor.y, 18, game.contact / 120, PINK, 2.5);
      }
      ctx.restore();
      ctx.drawImage(atmosphere, 0, 0);
      if (game.phase !== 'results') {
        pinObjective(ctx, game);
        paintHud(ctx, game, muted, miniGround);
      }
      effects.drawScreen(ctx);
    },
  };
}
