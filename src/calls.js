import { BAYS } from './world.js';
import { randomStream } from './util.js';

const broadcasts = {
  pier: ['Weather on Wax', 'Dot has the weather slot.', 'The weather is on air.', [392, 523.25]],
  motel: ['Messages After Midnight', 'Val has a dedication queued.', 'Dedication on the air.', [440, 587.33]],
  works: ['The Graveyard Request', 'June has a tape for the night crew.', 'Night crew is on the air.', [349.23, 466.16]],
};

export function makeCalls(seed) {
  const random = randomStream(seed ^ 0x9F4D21);
  const ids = random() < 0.5 ? ['pier', 'motel', 'works'] : ['pier', 'works', 'motel'];
  return ids.map(id => {
    const [title, intro, signoff, notes] = broadcasts[id];
    return { bay: BAYS[id], title, intro, signoff, notes, fee: 60 };
  });
}

export function inBay(bay, point) {
  const along = bay.wide ? point.x - bay.x : point.y - bay.y;
  const across = bay.wide ? point.y - bay.y : point.x - bay.x;
  return Math.abs(along) <= 25 && Math.abs(across) <= 20;
}

export function parkTick(call, player, held) {
  const stopped = Math.hypot(player.vx, player.vy) <= 12 && Math.abs(player.speed) <= 12;
  return inBay(call.bay, player) && stopped ? held + 1 : 0;
}

export function shiftGrade(recoveries) {
  if (recoveries === 0) return 'Gold';
  if (recoveries === 1) return 'Silver';
  return 'Bronze';
}
