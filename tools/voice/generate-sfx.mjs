import { mkdir, writeFile } from 'node:fs/promises';
import { parseArgs } from 'node:util';

const assets = new URL('../../assets/voice/', import.meta.url);
const api = 'https://api.elevenlabs.io/v1/sound-generation?output_format=mp3_44100_128';
const key = process.env.ELEVENLABS_API_KEY;

export const SFX_CLIPS = {
  sfx_squelch: {
    duration_seconds: 0.5,
    prompt_influence: 0.65,
    text: 'Short analog VHF police radio squelch burst and mic key click, crisp lo-fi static tail, dry vintage handheld transceiver sound, clean start and stop, no voice.',
  },
  sfx_tape_click: {
    duration_seconds: 0.6,
    prompt_influence: 0.7,
    text: 'Tactile vintage car dashboard cassette deck mechanical play button press and magnetic tape engage click, subtle warm analog motor whirr for half a second, close-mic foley.',
  },
  sfx_pelican_squawk: {
    duration_seconds: 1.2,
    prompt_influence: 0.6,
    text: 'Single sharp coastal pelican squawk and startled wing flap heard through an old outdoor pier loudspeaker, slight slapback echo over humid night harbor air, punchy and clear.',
  },
  sfx_tuning_static: {
    duration_seconds: 1.5,
    prompt_influence: 0.65,
    text: 'Analog FM radio dial sweeping rapidly across stations then locking onto a carrier signal, warm white noise static with a brief rising heterodyne whistle, retro 1980s car stereo texture.',
  },
  sfx_night_radio_bed: {
    duration_seconds: 12.0,
    prompt_influence: 0.5,
    text: 'Subtle seamless late-night Gulf Coast pirate FM radio background ambience, very gentle warm vinyl hiss, distant low analog synth pad drone, calm humid midnight mood, low volume underscore with plenty of headroom for spoken voice.',
  },
};

async function main() {
  const { values } = parseArgs({
    options: {
      dry: { type: 'boolean' },
      only: { type: 'string' },
    },
  });

  const ids = values.only === undefined
    ? Object.keys(SFX_CLIPS)
    : [...new Set(values.only.split(',').map(s => s.trim()))];

  for (const id of ids) {
    if (!Object.hasOwn(SFX_CLIPS, id)) throw new Error(`Unknown SFX id in --only: ${id}`);
  }

  if (values.dry) {
    for (const id of ids) {
      const c = SFX_CLIPS[id];
      console.log(`${id} (${c.duration_seconds}s, influence ${c.prompt_influence}): ${c.text}`);
    }
    return;
  }

  if (!key?.trim()) throw new Error('Set ELEVENLABS_API_KEY before running generate-sfx.mjs.');
  await mkdir(assets, { recursive: true });

  const sfxManifest = { version: 1, endpoint: '/v1/sound-generation', clips: {} };
  for (const id of ids) {
    const c = SFX_CLIPS[id];
    console.log(`Generating ${id}.mp3 (${c.duration_seconds}s)...`);
    const res = await fetch(api, {
      method: 'POST',
      headers: { 'xi-api-key': key, 'Content-Type': 'application/json' },
      body: JSON.stringify(c),
      redirect: 'error',
    });
    if (!res.ok) throw new Error(`ElevenLabs SFX returned HTTP ${res.status} for ${id}.`);
    const audio = new Uint8Array(await res.arrayBuffer());
    if (!audio.length) throw new Error(`Empty audio payload returned for ${id}.`);
    await writeFile(new URL(`${id}.mp3`, assets), audio);
    sfxManifest.clips[id] = {
      file: `${id}.mp3`,
      duration_seconds: c.duration_seconds,
      prompt_influence: c.prompt_influence,
      bytes: audio.length,
      prompt: c.text,
    };
  }
  if (values.only === undefined) {
    await writeFile(new URL('sfx-manifest.json', assets), JSON.stringify(sfxManifest, null, 2) + '\n');
  }
  console.log(`Done: generated ${ids.length} ElevenLabs SFX clip(s).`);
}

main().catch(err => {
  const msg = key ? err.message.replaceAll(key, '[redacted]') : err.message;
  console.error('SFX generation failed:', msg);
  process.exitCode = 1;
});
