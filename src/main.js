import { chooseLineup, shiftGrade } from './calls.js';
import { acceptCall, byButton, chooseUpgrade, currentCall, newGame, replayReady, STEP, stepGame } from './sim.js';
import { makeSound } from './sound.js';
import { makeUi } from './ui.js';
import { makeView } from './view.js';
import { makeVoice, clipForCall, clipForEvent, resultClip } from './voice.js';
import { createWorld, followCamera } from './world.js';

const params = new URLSearchParams(location.search);
const seedParam = params.get('seed');
const seed = seedParam && /^-?\d+$/.test(seedParam) ? Number(seedParam) >>> 0 : 87;
const debug = params.get('debug') === '1';
const autodrive = debug && params.get('autodrive') === '1';
const manual = debug && params.get('manual') === '1';
const world = createWorld(seed);
const sound = makeSound();
const voice = makeVoice({ onDuck: active => sound.duck(active), getContext: () => sound.getContext() });
const view = makeView(document.getElementById('game'), world);
const held = new Set();
const drivingKeys = new Set(['KeyW', 'KeyS', 'KeyA', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space']);

let mode = 'title';
let controlsFrom = 'title';
let game;
let replayPressed = false;
let interactPressed = false;
let muted = false;
let audioUnlocked = false;
let opened = false;
let outroTimer;
let last = null;
let lag = 0;
let demoReplay = false;
let frozenScene = false;
let needsRedraw = true;

const ui = makeUi({ start, quit, resume, mute, back, controls, accept, purchase });

function switchTo(next, focusId) {
  if (mode === 'results') clearTimeout(outroTimer);
  mode = next;
  held.clear();
  replayPressed = false;
  interactPressed = false;
  last = null;
  lag = 0;
  needsRedraw = true;
  ui.show(mode, focusId);
}

function unlockAudio() {
  audioUnlocked = true;
  sound.unlock();
  voice.unlock();
}

function start() {
  unlockAudio();
  if (!opened) {
    opened = true;
    voice.say('ident_open');
  }
  beginShift();
}

function beginShift(preview = false) {
  frozenScene = preview && params.has('scene');
  game = newGame(world, {
    practice: preview ? params.get('call') : '',
    nearPier: preview && !autodrive && !manual && !params.has('call') && !params.has('scene'),
    district: params.get('district') === 'works' ? 'works' : 'motel',
    final: preview && params.get('final') === '1',
  });
  demoReplay = false;
  switchTo('play');
  if (!frozenScene) voice.setBed(true);
  ui.announce(currentCall(game).intro);
  voice.say(clipForCall(currentCall(game), 'intro'), { after: 'ident_open' });
}

function quit() {
  voice.stop();
  voice.setBed(false);
  sound.engine(null);
  sound.setEnabled(false);
  game = null;
  switchTo('title', 'start');
}

function accept() {
  if (mode !== 'offer') return;
  playCues(acceptCall(game));
  switchTo('play');
  voice.setBed(true);
  ui.announce(currentCall(game).intro);
  voice.say(clipForCall(currentCall(game), 'intro'), { after: 'cue_heat' });
}

function purchase(key) {
  if (mode !== 'upgrade') return;
  chooseUpgrade(game, key);
  if (game.phase === 'offer') showIntermission();
}

function pause() {
  sound.setEnabled(false);
  voice.setEnabled(false);
  voice.setBed(false);
  switchTo('pause');
}

function resume() {
  if (!audioUnlocked) unlockAudio();
  sound.setEnabled(true);
  voice.setEnabled(true);
  voice.setBed(true);
  switchTo('play');
}

function mute() {
  muted = !muted;
  sound.setMuted(muted);
  voice.setMuted(muted);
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
  if (event.repeat && code === 'Enter') {
    event.preventDefault();
    return;
  }
  if (code === 'Enter') {
    const button = event.target instanceof HTMLButtonElement ? event.target.id : '';
    if (mode === 'results' || (mode === 'title' && (!button || button === 'start'))) {
      event.preventDefault();
      start();
    } else if (mode === 'pause' && (!button || button === 'resume')) {
      event.preventDefault();
      resume();
    } else if (!button && (mode === 'upgrade' || mode === 'offer')) {
      event.preventDefault();
      if (mode === 'upgrade') purchase('bank');
      else accept();
    }
    return;
  }
  if (mode === 'upgrade' && ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(code)) {
    event.preventDefault();
    const choices = ['bank', 'tires', 'aerial'];
    const index = choices.indexOf(document.activeElement?.id);
    const shift = code === 'ArrowLeft' || code === 'ArrowUp' ? -1 : 1;
    document.getElementById(choices[(index + shift + choices.length) % choices.length]).focus();
    return;
  }
  if (mode !== 'play') return;
  const bound = drivingKeys.has(code) || code === 'KeyR' || code === 'KeyE';
  if (bound) event.preventDefault();
  if (!audioUnlocked && event.isTrusted && bound) unlockAudio();
  if (drivingKeys.has(code) || code === 'KeyE') held.add(code);
  if (code === 'KeyR' && !event.repeat) replayPressed = true;
  if (code === 'KeyE' && !event.repeat) interactPressed = true;
});
window.addEventListener('keyup', event => held.delete(event.code));

function lostFocus() {
  if (mode === 'play' && !autodrive && !manual && !frozenScene) pause();
}

window.addEventListener('blur', lostFocus);
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    lostFocus();
    if (mode !== 'pause') voice.stop();
  }
  voice.syncBed?.();
});

function getInputs() {
  const inputs = {
    up: held.has('KeyW') || held.has('ArrowUp'),
    down: held.has('KeyS') || held.has('ArrowDown'),
    left: held.has('KeyA') || held.has('ArrowLeft'),
    right: held.has('KeyD') || held.has('ArrowRight'),
    handbrake: held.has('Space'),
    replay: replayPressed,
    interact: held.has('KeyE'),
    interactPressed,
  };
  replayPressed = false;
  interactPressed = false;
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

function playCues(events) {
  for (const event of events) {
    sound.cue(event);
    ui.announce(event.caption);
    if (event.type === 'replay') voice.playSfx('sfx_tape_click', { volume: 0.45 });
    else if (event.type === 'heat') voice.playSfx('sfx_tuning_static', { volume: 0.30 });
    else if (event.type === 'squawk') voice.playSfx('sfx_pelican_squawk', { volume: 0.48 });
    const clip = event.type === 'ident'
      ? clipForCall(game.playlist.at(-1), 'signoff')
      : clipForEvent(event);
    if (clip === 'cue_heat' || clip === 'cue_bust' || clip === 'cue_timeout') {
      voice.playSfx('sfx_squelch', { volume: 0.28 });
    }
    if (clip) voice.say(clip);
  }
}

function showIntermission() {
  sound.engine(null);
  voice.setBed(false);
  ui[game.phase](game);
  switchTo(game.phase);
  if (game.phase === 'results') {
    voice.say(resultClip(shiftGrade(game.recoveries)));
    outroTimer = setTimeout(() => voice.say('outro'), 2800);
  }
}

function update(inputs = getInputs()) {
  const events = stepGame(game, inputs);
  playCues(events);
  if (game.phase !== 'active') showIntermission();
  return events;
}

function frame(now) {
  if (mode === 'play' && !manual && !frozenScene) {
    if (last !== null) lag = Math.min(lag + (now - last) / 1000, STEP * 4);
    last = now;
    for (let i = 0; i < 4 && lag >= STEP - 1e-8 && mode === 'play'; i++) {
      lag = Math.max(0, lag - STEP);
      update();
    }
    if (mode === 'play') sound.engine(game.walker ? null : game.player.speed);
  }
  if (needsRedraw || mode === 'play') {
    if (game) view.play(game, muted);
    else view.title();
    needsRedraw = false;
  }
  requestAnimationFrame(frame);
}

if (debug) {
  beginShift(true);
  const scene = params.get('scene');
  if (scene === 'delivery') {
    for (let i = 0; i < 345; i++) update({ up: true });
  }
  if (scene === 'chase' && currentCall(game).type === 'escape') {
    for (let i = 0; i < 154; i++) update({ up: true });
  }
  if (scene === 'billboard' && currentCall(game).type === 'sabotage') {
    update({ interactPressed: true });
    while (game.walker && !byButton(game) && game.callTicks < 120) {
      const { button } = currentCall(game);
      const dx = button.x - game.walker.x;
      const dy = button.y - game.walker.y;
      update({ up: dy < -1, down: dy > 1, left: dx < -1, right: dx > 1 });
    }
    for (let i = 0; i < 35; i++) update({ interact: true });
  }
  if (scene === 'replay' && currentCall(game).type === 'escape') {
    for (let i = 0; i < 520 && !game.echo; i++) {
      const ready = replayReady(game.tape);
      const tunerClose = game.tuners.some(tuner => Math.hypot(tuner.x - game.player.x, tuner.y - game.player.y) <= 240);
      update({ up: i < 185, handbrake: i >= 185, replay: ready && tunerClose });
    }
    if (game.echo) for (let i = 0; i < 121; i++) update({});
  }
  if (params.get('results') === '1') {
    game.playlist = [game.calls[0], ...chooseLineup(seed, true)];
    game.calls = game.playlist;
    game.fees = game.cash = game.playlist.reduce((fees, call) => fees + call.fee, 0);
    game.ticks = 1885;
    game.callIndex = 3;
    game.phase = 'results';
    Object.assign(game.player, currentCall(game).bay);
    followCamera(game.camera, game.player, STEP, true);
    showIntermission();
  }
  window.__pelican = () => game ? ({
    mode, seed, muted, ticks: game.ticks, player: { ...game.player }, cash: game.cash,
    phase: game.phase, call: currentCall(game), wanted: game.wanted, cooling: game.cool,
    fees: game.fees, upgrade: game.upgrade, callTicks: game.callTicks, usedReplay: game.usedReplay,
    contact: game.contact, buttonHeld: game.buttonHeld, flipped: game.flipped, walker: game.walker,
    recoveries: game.recoveries, echoTicks: game.echo?.ticks ?? null,
    targets: game.tuners.map(tuner => tuner.target), tapeSamples: game.tape.count,
    tuners: game.tuners.map(({ x, y, target }) => ({ x, y, target })),
    traffic: game.traffic.map(({ id, x, y, heading, speed }) => ({ id, x, y, heading, speed })),
    walkers: game.walkers.length,
    playlist: game.playlist.map(({ type, fee, ticks, bay }) => ({ type, fee, ticks, district: bay.id })),
  }) : { mode, seed, muted };
  if (manual) window.__step = keys => mode === 'play' ? update(keys) : [];
  window.__voice = voice; // debug/demo hook (harmless; only when ?debug=1)
}

frame(performance.now());
document.documentElement.dataset.ready = 'true';
