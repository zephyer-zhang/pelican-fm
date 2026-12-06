import { BAYS, SIGNOFFS, BILLBOARDS } from './world.js';
import { randomStream } from './util.js';

export const ESCAPE_TICKS = 75 * 60;
export const PARK_TICKS = 30;
export const BUTTON_TICKS = 60;
export const UPGRADE_COST = 50;
export const UPGRADES = {
  tires: { name: 'Sticky tires', change: 'Brake 230 → 299 px/s²' },
  aerial: { name: 'Long aerial', change: 'Capture 240 → 320 px' },
};

const delivery = {
  type: 'delivery', title: 'Weather on Wax', fee: 60, bay: BAYS.pier,
  intro: 'Dot: Pier booth. Before the weather report.',
  signoff: 'Dot: If it rains indoors, turn the tape over.',
  notes: [392, 523.25],
};

const calls = {
  escape: {
    title: 'Listener Number Nine', fee: 90, action: 'Park with a COLD dial within 75 seconds.',
    motel: ['Val: Lose the tuners. I have a dedication.', 'Val: For the night clerk who kept the light on.', [440, 587.33]],
    works: ['June: Get us there with a cold dial.', 'June: For the crew that kept the floodlights on.', [349.23, 466.16]],
  },
  sabotage: {
    title: 'Sponsored Silence', fee: 80, action: 'Park, walk to the sponsor button, hold E, and return.',
    motel: ['Val: The sign bought our weather slot.', 'Val: The forecast is commercial-free.', [440, 659.25]],
    works: ['June: My forklift wants that minute back.', 'June: One minute back for the night crew.', [349.23, 523.25]],
  },
};

export function makeCall(type, district) {
  if (type === 'delivery') return delivery;
  const { title, fee, action } = calls[type];
  const [intro, signoff, notes] = calls[type][district];
  const button = type === 'sabotage' ? BILLBOARDS[district] : null;
  const bay = button?.bay ?? SIGNOFFS[district];
  return { type, title, fee, action, intro, signoff, notes, button, bay };
}

export function chooseLineup(seed, usedReplay) {
  const random = randomStream(seed ^ 0x9F4D21);
  const first = random() < (usedReplay ? 4 : 1) / 5 ? 'sabotage' : 'escape';
  const second = first === 'sabotage' ? 'escape' : 'sabotage';
  const districts = random() < 0.5 ? ['motel', 'works'] : ['works', 'motel'];
  return [makeCall(first, districts[0]), makeCall(second, districts[1])];
}

export function inBay(bay, point) {
  const along = bay.wide ? point.x - bay.x : point.y - bay.y;
  const across = bay.wide ? point.y - bay.y : point.x - bay.x;
  return Math.abs(along) <= 25 && Math.abs(across) <= 20;
}

export function stopped(car) {
  return Math.hypot(car.vx, car.vy) < 12 && Math.abs(car.speed) < 12;
}

export function shiftGrade(recoveries) {
  if (recoveries === 0) return 'Gold';
  if (recoveries === 1) return 'Silver';
  return 'Bronze';
}
