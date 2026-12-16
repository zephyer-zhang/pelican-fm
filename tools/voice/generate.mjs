import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { parseArgs } from 'node:util';

const assets = new URL('../../assets/voice/', import.meta.url);
const api = 'https://api.elevenlabs.io/v1';
const key = process.env.ELEVENLABS_API_KEY;

async function request(path, body) {
  const response = await fetch(api + path, {
    method: body ? 'POST' : 'GET',
    headers: { 'xi-api-key': key, 'Content-Type': 'application/json' },
    body: body && JSON.stringify(body),
    redirect: 'error',
  });
  if (!response.ok) throw new Error(`ElevenLabs returned HTTP ${response.status}.`);
  return response;
}

async function main() {
  const { values } = parseArgs({
    options: {
      dry: { type: 'boolean' },
      only: { type: 'string' },
      voices: { type: 'string' },
      'list-voices': { type: 'boolean' },
    },
  });
  if (values['list-voices'] && Object.keys(values).length > 1) {
    throw new Error('Use --list-voices on its own.');
  }
  if (!key?.trim()) throw new Error('Set ELEVENLABS_API_KEY before running the voice tool.');
  if (values['list-voices']) {
    const response = await request('/voices');
    const { voices } = await response.json();
    for (const voice of voices) console.log(`${voice.name}  ${voice.voice_id}`);
    return;
  }

  const lines = JSON.parse(await readFile(new URL('lines.json', import.meta.url), 'utf8'));
  const ids = values.only === undefined ? Object.keys(lines)
    : [...new Set(values.only.split(',').map(id => id.trim()))];
  for (const id of ids) {
    if (!/^\w+$/.test(id) || !Object.hasOwn(lines, id)) throw new Error(`Unknown clip in --only: ${id}`);
  }
  if (values.dry) {
    let total = 0;
    for (const id of ids) {
      const { speaker, text } = lines[id];
      total += text.length;
      console.log(`${id} (${speaker}, ${text.length} chars) ${text}`);
    }
    console.log(`${ids.length} clips, ${total} chars`);
    return;
  }

  const voices = values.voices ? JSON.parse(await readFile(values.voices, 'utf8')) : {};
  // Check the whole selection before spending credits on the first clip.
  const jobs = ids.map(id => {
    const { speaker, text } = lines[id];
    const variable = 'ELEVENLABS_VOICE_' + speaker.toUpperCase();
    const voice = process.env[variable] || voices[speaker];
    if (typeof voice !== 'string' || !voice.trim()) {
      throw new Error(`Set ${variable} or supply ${speaker} in --voices <json>.`);
    }
    return { id, voice: voice.trim(), text };
  });

  await mkdir(assets, { recursive: true });
  for (const { id, voice, text } of jobs) {
    console.log(`Generating ${id}`);
    const response = await request(`/text-to-speech/${encodeURIComponent(voice)}?output_format=mp3_44100_128`, {
      text,
      model_id: 'eleven_multilingual_v2',
      voice_settings: { stability: 0.45, similarity_boost: 0.75, style: 0.25, use_speaker_boost: true },
    });
    const audio = new Uint8Array(await response.arrayBuffer());
    if (!audio.length || !response.headers.get('content-type')?.startsWith('audio/')) {
      throw new Error(`No audio returned for ${id}.`);
    }
    await writeFile(new URL(id + '.mp3', assets), audio);
  }

  const clips = {};
  for (const [id, { speaker, text }] of Object.entries(lines)) {
    clips[id] = { file: id + '.mp3', speaker, text };
  }
  await writeFile(new URL('manifest.json', assets), JSON.stringify({ version: 1, clips }, null, 2) + '\n');
}

main().catch(error => {
  const message = key ? error.message.replaceAll(key, '[redacted]') : error.message;
  console.error('Voice generation failed:', message);
  process.exitCode = 1;
});
