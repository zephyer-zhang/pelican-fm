import assert from 'node:assert/strict';
import { readFile, stat } from 'node:fs/promises';
import { makeCall, shiftGrade } from '../src/calls.js';
import { clipForCall, clipForEvent, makeVoice, resultClip, speakerProfile } from '../src/voice.js';

const readJson = async path => JSON.parse(await readFile(new URL(path, import.meta.url), 'utf8'));
const manifest = await readJson('../assets/voice/manifest.json');
const lines = await readJson('../tools/voice/lines.json');
const ids = new Set(['ident_open', 'outro']);
for (const name of ['delivery', 'escape_motel', 'escape_works', 'sabotage_motel', 'sabotage_works']) {
  const call = makeCall(...name.split('_'));
  for (const phase of ['intro', 'signoff']) {
    const id = clipForCall(call, phase);
    assert.equal(id, phase + '_' + name);
    assert.equal(call[phase], `${lines[id].speaker}: ${lines[id].text}`);
    ids.add(id);
  }
}
for (const [type, caption, expected] of [
  ['heat', 'Ratings gate / Tuner on your signal', 'cue_gate'],
  ['heat', '2 stars / Tuners inbound', 'cue_heat'],
  ['replay', 'Tape sweep / Echo on air', 'cue_replay'],
  ['replay', 'Tape sweep / Tuner diverted', 'cue_replay_tuner'],
  ['cool', 'Signal fading / One star cleared', 'cue_cool'],
  ['cool', 'Tuner lost / Dial COLD', 'cue_cold'],
  ['squawk', "Pelican squawk / Signal's hot!", 'cue_squawk'],
  ['bust', 'Busted / Dead air. Back to the top.', 'cue_bust'],
  ['timeout', 'Time expired / Escape restarted', 'cue_timeout'],
]) {
  const id = clipForEvent({ type, caption });
  assert.equal(id, expected);
  ids.add(id);
}
assert.equal(clipForEvent({ type: 'ident' }), null);
assert.equal(clipForEvent({ type: 'other' }), null);
for (const [recoveries, grade] of ['gold', 'silver', 'bronze'].entries()) {
  const id = resultClip(shiftGrade(recoveries));
  assert.equal(id, 'results_' + grade);
  ids.add(id);
}
assert.equal(ids.size, 24);
console.log('PASS 24 voice ids including calls, cues and grades');

assert.equal(manifest.version, 1);
assert.deepEqual(new Set(Object.keys(manifest.clips)), ids);
assert.deepEqual(new Set(Object.keys(lines)), ids);
for (const id of ids) {
  const { speaker, text } = lines[id];
  assert.ok(['Dot', 'Val', 'June', 'DJ', 'Tuner', 'Pelican'].includes(speaker));
  assert.ok(text.trim());
  assert.deepEqual(manifest.clips[id], { file: id + '.mp3', speaker, text });
}
console.log('PASS manifest matches script for all 24 clips');

// No server or audio files required.
globalThis.location = { href: 'https://example.invalid/game/index.html?seed=7' };
globalThis.document = { hidden: false };
const played = [];
globalThis.Audio = class {
  constructor(url) { this.url = url; }
  pause() { this.paused = true; }
  async play() {
    this.paused = false;
    played.push(this);
    if (this.url.endsWith('cue_bust.mp3')) throw new Error('Missing MP3');
  }
};
for (const response of [null, { ok: false }, { ok: true, json: () => ({ version: 1 }) }]) {
  globalThis.fetch = async () => {
    if (!response) throw new Error('Offline');
    return response;
  };
  const silent = makeVoice();
  await silent.unlock();
  await silent.say('ident_open');
  assert.equal(silent.isAvailable(), false);
}
let requested;
globalThis.fetch = async url => {
  requested = url.href;
  return { ok: true, json: () => manifest };
};
const voice = makeVoice();
await voice.say('ident_open');
assert.equal(requested, undefined);
voice.unlock();
voice.say('ident_open');
voice.say('intro_delivery', { after: 'ident_open' });
await voice.unlock();
assert.equal(requested, 'https://example.invalid/game/assets/voice/manifest.json');
assert.equal(voice.isAvailable(), true);
assert.equal(played.length, 1);
assert.equal(played[0].url, 'https://example.invalid/game/assets/voice/ident_open.mp3');
played[0].onended();
await Promise.resolve();
assert.ok(played[1].url.endsWith('/intro_delivery.mp3'));
voice.setEnabled(false);
assert.ok(played[1].paused);
await voice.say('cue_gate');
voice.setEnabled(true);
assert.equal(played[2], played[1]);
voice.setMuted(true);
assert.ok(played[2].paused);
await voice.say('cue_gate');
voice.setMuted(false);
document.hidden = true;
await voice.say('cue_gate');
document.hidden = false;
await voice.say('unknown');
assert.equal(played.length, 3);
await voice.say('cue_bust');
await voice.say('cue_heat');
await voice.say('cue_cold');
assert.ok(played[4].paused);
voice.stop();
assert.ok(played[5].paused);
console.log('PASS offline fallback, single channel, playback controls and missing MP3');

voice.say('signoff_escape_works');
await voice.say('results_gold');
assert.equal(played.length, 7);
assert.ok(played.at(-1).url.endsWith('/results_gold.mp3'));
const pending = voice.say('outro');
voice.stop();
await pending;
assert.equal(played.length, 7);
console.log('PASS results priority and cancellation before playback');

// Verify 5 ElevenLabs SFX files & manifest, speaker EQ makeup gain, ducking, and bed mute/unmute lifecycle.
const sfxManifest = await readJson('../assets/voice/sfx-manifest.json');
assert.equal(sfxManifest.version, 1);
for (const [id, entry] of Object.entries(sfxManifest.clips)) {
  assert.equal(entry.file, `${id}.mp3`);
  const info = await stat(new URL(`../assets/voice/${entry.file}`, import.meta.url));
  assert.ok(info.size > 2000, `${entry.file} looks too small: ${info.size}`);
}
assert.equal(Object.keys(sfxManifest.clips).length, 5);
for (const speaker of ['DJ', 'Dot', 'Val', 'June', 'Tuner', 'Pelican']) {
  const profile = speakerProfile(speaker);
  assert.ok(Array.isArray(profile.stages) && profile.stages.length >= 2);
  assert.ok(profile.makeup >= 1);
}
assert.ok(speakerProfile('Tuner').makeup > speakerProfile('DJ').makeup);

const duckEvents = [];
const bedCalls = [];
const prevAudio = globalThis.Audio;
globalThis.Audio = class {
  constructor(url) { this.url = url; this.loop = false; this.volume = 1; }
  pause() { this.paused = true; if (this.loop) bedCalls.push(['pause', this.volume]); }
  async play() {
    this.paused = false;
    if (this.loop) bedCalls.push(['play', this.volume]);
  }
};
const eqVoice = makeVoice({ onDuck: active => duckEvents.push(active) });
await eqVoice.unlock();
eqVoice.setBed(true);
assert.deepEqual(bedCalls.at(-1), ['play', 0.12]);
await eqVoice.say('ident_open');
assert.equal(duckEvents.at(-1), true);
assert.deepEqual(bedCalls.at(-1), ['play', 0.05]);
eqVoice.setMuted(true);
assert.equal(duckEvents.at(-1), false);
assert.equal(bedCalls.at(-1)[0], 'pause');
eqVoice.setMuted(false);
assert.deepEqual(bedCalls.at(-1), ['play', 0.12]);
globalThis.document.hidden = true;
eqVoice.syncBed();
assert.equal(bedCalls.at(-1)[0], 'pause');
globalThis.document.hidden = false;
eqVoice.syncBed();
assert.deepEqual(bedCalls.at(-1), ['play', 0.12]);
eqVoice.setBed(false);
assert.equal(bedCalls.at(-1)[0], 'pause');
globalThis.Audio = prevAudio;
console.log('PASS SFX manifest (5 files), speaker EQ makeup, ducking and bed mute/visibility sync');
