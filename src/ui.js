import { UPGRADE_COST, shiftGrade } from './calls.js';
import { currentCall } from './sim.js';
import { formatTime } from './util.js';

export function makeUi(actions) {
  const get = id => document.getElementById(id);
  const panels = ['title', 'controls', 'pause', 'upgrade', 'offer', 'results'];
  const firstButton = { controls: 'back', pause: 'resume', upgrade: 'bank', offer: 'accept', results: 'restart' };
  const muteButton = get('mute');
  const buttons = {
    start: actions.start,
    restart: actions.start,
    'title-controls': actions.controls,
    'pause-controls': actions.controls,
    back: actions.back,
    resume: actions.resume,
    quit: actions.quit,
    'quit-upgrade': actions.quit,
    'quit-offer': actions.quit,
    mute: actions.mute,
    accept: actions.accept,
    bank: () => actions.purchase('bank'),
    tires: () => actions.purchase('tires'),
    aerial: () => actions.purchase('aerial'),
  };
  for (const [id, action] of Object.entries(buttons)) get(id).addEventListener('click', action);

  return {
    show(mode, focusId = firstButton[mode]) {
      for (const panel of panels) get(panel).hidden = mode !== panel;
      if (focusId) get(focusId).focus({ preventScroll: true });
    },
    setMuted(muted) {
      muteButton.firstChild.textContent = muted ? 'Unmute ' : 'Mute ';
      muteButton.setAttribute('aria-pressed', String(muted));
    },
    announce(message) { get('announcement').textContent = message; },
    upgrade(game) {
      const paid = game.playlist.at(-1);
      get('upgrade-signoff').textContent = `+$${paid.fee} / ${paid.signoff}`;
      get('upgrade-balance').textContent = `$${game.cash} balance · One upgrade per shift · $${UPGRADE_COST} each`;
    },
    offer(game) {
      const call = currentCall(game);
      const paid = game.playlist.at(-1);
      get('offer-district').textContent = `CALL ${game.callIndex + 1} / 3 · ${call.bay.street} · $${call.fee}`;
      get('offer-title').textContent = call.title;
      get('offer-intro').textContent = call.intro;
      get('offer-action').textContent = call.action;
      get('offer-receipt').textContent = game.upgradeReceipt
        ? `${game.upgradeReceipt} · $${game.cash} cash`
        : `+$${paid.fee} / ${paid.signoff}`;
    },
    results(game) {
      get('fees').textContent = `$${game.fees}`;
      get('time').textContent = formatTime(game.ticks);
      get('recoveries').textContent = game.recoveries;
      get('grade').textContent = shiftGrade(game.recoveries);
      get('results-seed').textContent = `Seed ${game.world.seed} · Enter to replay`;
      get('results-signoff').textContent = game.playlist.at(-1).signoff;
      const rows = game.playlist.map(call => {
        const entry = document.createElement('li');
        entry.textContent = `${call.title} · $${call.fee}`;
        return entry;
      });
      get('playlist').replaceChildren(...rows);
    },
  };
}
