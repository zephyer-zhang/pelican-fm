import { currentCall, newGame, replayReady, STEP, stepGame } from './sim.js';
import { makeSound } from './sound.js';
import { makeUi } from './ui.js';
import { makeView } from './view.js';
import { createWorld } from './world.js';

const params = new URLSearchParams(location.search);
const seedParam = params.get('seed');
const seed = seedParam && /^-?\d+$/.test(seedParam) ? Number(seedParam) >>> 0 : 87;
const debug = params.get('debug') === '1';
const autodrive = debug && params.get('autodrive') === '1';
const world = createWorld(seed);
const sound = makeSound();
const view = makeView(document.getElementById('game'), world);
const held = new Set();
const drivingKeys = new Set(['KeyW', 'KeyS', 'KeyA', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space']);

let mode = 'title';
let controlsFrom = 'title';
let game;
let replayPressed = false;
let muted = false;
let audioUnlocked = false;
let last = null;
let lag = 0;
let demoReplay = false;
let needsRedraw = true;

const ui = makeUi({ start, resume, mute, back, controls });

function switchTo(next, focusId) {
  mode = next;
  held.clear();
  replayPressed = false;
  last = null;
  lag = 0;
  needsRedraw = true;
  ui.show(mode, focusId);
}

function unlockAudio() {
  audioUnlocked = true;
  sound.unlock();
}

function start() {
  unlockAudio();
  beginShift();
}

function beginShift() {
  // Restart uses the normal garage start even after a debug spawn.
  game = newGame(world, { debug: !game && debug, autodrive });
  demoReplay = false;
  switchTo('play');
  ui.announce(`Deliver to ${currentCall(game).bay.name}.`);
}

function pause() {
  sound.setEnabled(false);
  switchTo('pause');
}

function resume() {
  if (!audioUnlocked) unlockAudio();
  sound.setEnabled(true);
  switchTo('play');
}

function mute() {
  muted = !muted;
  sound.setMuted(muted);
  ui.setMuted(muted);
  needsRedraw = true;
}

function controls() {
  controlsFrom = mode;
  switchTo('controls');
}

function back() {
  switchTo(controlsFrom, controlsFrom === 'pause' ? 'pause-controls' : 'title-controls');
}

window.addEventListener('keydown', event => {
  const { code } = event;
  if (!event.repeat && code === 'Escape') {
    if (mode === 'controls') back();
    else if (mode === 'play') pause();
    else if (mode === 'pause') resume();
    return;
  }
  if (!event.repeat && code === 'KeyM') {
    mute();
    return;
  }
  if (!event.repeat && code === 'Enter') {
    const button = event.target instanceof HTMLButtonElement ? event.target.id : '';
    if (mode === 'results' || (mode === 'title' && (!button || button === 'start'))) {
      event.preventDefault();
      start();
    } else if (mode === 'pause' && (!button || button === 'resume')) {
      event.preventDefault();
      resume();
    }
    return;
  }
  if (mode !== 'play') return;
  if (drivingKeys.has(code) || code === 'KeyR') event.preventDefault();
  if (!audioUnlocked && event.isTrusted && (drivingKeys.has(code) || code === 'KeyR')) unlockAudio();
  if (drivingKeys.has(code)) held.add(code);
  if (code === 'KeyR' && !event.repeat) replayPressed = true;
});
window.addEventListener('keyup', event => held.delete(event.code));

function lostFocus() {
  if (mode === 'play' && !autodrive) pause();
}

window.addEventListener('blur', lostFocus);
document.addEventListener('visibilitychange', () => {
  if (document.hidden) lostFocus();
});

function getInputs() {
  const inputs = {
    up: held.has('KeyW') || held.has('ArrowUp'),
    down: held.has('KeyS') || held.has('ArrowDown'),
    left: held.has('KeyA') || held.has('ArrowLeft'),
    right: held.has('KeyD') || held.has('ArrowRight'),
    handbrake: held.has('Space'),
    replay: replayPressed,
  };
  replayPressed = false;
  if (autodrive && game.callIndex === 0) {
    inputs.up = game.player.x < 1290;
    inputs.handbrake = !inputs.up;
    if (!demoReplay && game.wanted && replayReady(game.tape)) {
      demoReplay = true;
      inputs.replay = true;
    }
  }
  return inputs;
}

function update() {
  for (const event of stepGame(game, getInputs())) {
    sound.cue(event);
    if (event.type === 'delivery' && !game.finished) {
      ui.announce(`60 dollars earned. Deliver to ${currentCall(game).bay.name}.`);
    } else if (event.type === 'heat') {
      ui.announce(`Wanted level ${game.wanted}. A tuner is on your signal.`);
    } else if (event.type === 'replay') {
      ui.announce('Replay is on air.');
    } else if (event.type === 'bust') {
      ui.announce('Busted. Retry the delivery from its start.');
    }
  }
  if (game.finished) {
    sound.engine(null);
    ui.results(game);
    switchTo('results');
  }
}

function frame(now) {
  if (mode === 'play') {
    if (last !== null) lag = Math.min(lag + (now - last) / 1000, STEP * 4);
    last = now;
    for (let i = 0; i < 4 && lag >= STEP - 1e-8 && mode === 'play'; i++) {
      lag = Math.max(0, lag - STEP);
      update();
    }
    if (mode === 'play') sound.engine(game.player.speed);
  }
  if (needsRedraw || mode === 'play') {
    if (game) view.play(game, muted);
    else view.title();
    needsRedraw = false;
  }
  requestAnimationFrame(frame);
}

if (debug) {
  beginShift();
  window.__pelican = () => ({
    mode, seed, muted, ticks: game.ticks, player: { ...game.player }, cash: game.cash,
    call: currentCall(game).bay.id, wanted: game.wanted, cooling: game.cool,
    recoveries: game.recoveries, echoTicks: game.echo?.ticks ?? null,
    targets: game.tuners.map(tuner => tuner.target), tapeSamples: game.tape.count,
  });
}

frame(performance.now());
document.documentElement.dataset.ready = 'true';
