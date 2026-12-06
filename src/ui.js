import { shiftGrade } from './calls.js';
import { formatTime } from './util.js';

export function makeUi(actions) {
  const get = id => document.getElementById(id);
  const panels = ['title', 'controls', 'pause', 'results'];
  const firstButton = { controls: 'back', pause: 'resume', results: 'restart' };
  const muteButton = get('mute');
  const buttons = {
    start: actions.start,
    restart: actions.start,
    'title-controls': actions.controls,
    'pause-controls': actions.controls,
    back: actions.back,
    resume: actions.resume,
    mute: actions.mute,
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
    results(game) {
      get('fees').textContent = `$${game.cash}`;
      get('time').textContent = formatTime(game.ticks);
      get('recoveries').textContent = game.recoveries;
      get('grade').textContent = shiftGrade(game.recoveries);
      const rows = game.calls.map(call => {
        const entry = document.createElement('li');
        entry.textContent = call.title;
        return entry;
      });
      get('playlist').replaceChildren(...rows);
    },
  };
}
