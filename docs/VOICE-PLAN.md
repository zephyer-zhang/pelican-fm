# VOICE-PLAN — "The station talks back" (ElevenLabs upgrade)

Status: **Phase A + B done — voice infrastructure, offline tests, and 24 clips generated 2026-12-21** with the ElevenLabs Creator plan (Creator code won at the Ultimate AI Game Hackathon). All clips ship in `assets/voice/`. The game stays playable with or without voice.

## Why

On 2026-12-16 Starfield Labs announced ElevenLabs as an official partner of the Ultimate AI
Game Hackathon: a **Best Project Built with ElevenLabs** prize (3 months of Scale for the team),
plus 100 Creator codes (1 month, 121k credits, voice cloning, all tools). *Last Call on Pelican FM*
is a pirate-radio getaway — the one game in the field where a voice is not a garnish but the
station itself. Adding a small cast of ElevenLabs voices turns every caption the game already
prints into a broadcast: callers pitch the shift, the DJ calls the tape sweeps, the signal police
cut in, and the station signs off.

Constraints: no runtime model calls (the page must still run offline), no build step, no
dependencies; every voice clip is pre-generated into `assets/voice/` and shipped with the repo.
Voice is additive: captions stay, existing synthesised engine/radio cues stay, mute (M) mutes all.

## Casting (ElevenLabs voice library; final voice ids picked at generation time)

| Voice | Role | Suggested character |
|---|---|---|
| **Dot** | Pier-booth weather clerk, delivery caller | bright, warm young woman |
| **Val** | Motel caller (escape / sabotage) | low, late-night, amused woman |
| **June** | Works caller (escape / sabotage) | dry, road-worn woman |
| **The Night DJ** | Station voice: idents, callouts, results | smooth late-night radio host (male) |
| **Tuner** | Signal police cut-ins (short, processed) | clipped, official male (light radio filter) |
| **Pelican** | Squawk and signal warning | short, sharp interruption |

Voice cloning is *not* used (no real-person consent to rely on); all voices come from the
ElevenLabs voice library / stock voices.

### Final casting (2026-12-22 — after ChatGPT/Gemini review and 西风 listening)

| Voice | ElevenLabs stock voice | Voice ID |
|---|---|---|
| Dot | Jessica — Playful, Bright, Warm | `cgSgspJ2msm6clMCkdW9` |
| Val | Lily — Velvety Actress | `pFZP5JQG7iQjIQuC4Bku` |
| June | Sarah — Mature, Reassuring, Confident | `EXAVITQu4vr4xnSDxMaL` |
| The Night DJ | Brian — Deep, Resonant and Comforting | `nPczCjzI2devNBz1zQrb` |
| Tuner | Daniel — Steady Broadcaster | `onwK4e9ZLuTAKqWW03F9` |
| Pelican | Harry — Fierce Warrior | `SOYHLrjzK2X1ezoPC6cr` |

24 clips / 839 characters (`mp3_44100_128`, `eleven_multilingual_v2`). Voice map: `tools/voice/voices.json`. 2026-12-22: after a three-way voice review (ChatGPT + Gemini + DSH, logged in `D:\智库\04-方法论\AI协作台.md`), 西风 picked DJ→Brian and Pelican→Harry; Val/Dot/June/Tuner unchanged; adopted Gemini's two line rewrites (`cue_squawk`, `cue_bust`); no voice cloning.

### Sound Effects, 87.9 FM Radio Filters & Ducking (2026-12-25)

Approved by 西风 on 2026-12-25 to deepen the ElevenLabs broadcast layer while keeping zero runtime model calls and offline play:

- **5 ElevenLabs SFX clips** generated via `tools/voice/generate-sfx.mjs` (`/v1/sound-generation`, `mp3_44100_128`, metadata in `assets/voice/sfx-manifest.json`, 15.8 s / 257,259 bytes total):
  - `sfx_squelch.mp3` (0.5 s) — VHF mic click on Tuner cut-ins (`cue_heat`, `cue_bust`, `cue_timeout`)
  - `sfx_tape_click.mp3` (0.6 s) — cassette play button engage on `replay`
  - `sfx_pelican_squawk.mp3` (1.2 s) — pier loudspeaker squawk on `squawk`
  - `sfx_tuning_static.mp3` (1.5 s) — FM dial sweep/lock on `heat`
  - `sfx_night_radio_bed.mp3` (12.0 s loop) — subtle night-radio ambience while actively playing
- **Per-speaker Web Audio EQ (`src/voice.js`)**: shares `sound.getContext()` and routes `createMediaElementSource(audio)` through tailored `BiquadFilterNode` chains (`Tuner` VHF bandpass, `Dot`/`Val`/`June` phone-in bandpass, `Pelican` pier PA peaking, `DJ` warm FM lowshelf). Fails quiet back to dry audio when HTTP/Web Audio is unavailable.
- **Auto-ducking (`src/sound.js`)**: smoothly lowers Web Audio master gain from `0.55` to `0.32` while speech is active (`35 ms` attack / `180 ms` release).

## Lines (24 clips)

Caller intros/signoffs are the captions already written in `src/calls.js`; the caller name is
dropped from the spoken take (the `announce` caption keeps it).

| Clip id | Speaker | Spoken text | Trigger |
|---|---|---|---|
| `ident_open` | DJ | "You're listening to Pelican FM, eighty-seven point nine. Last call of the night." | first `start()` after audio unlock |
| `intro_delivery` | Dot | "Pier booth. Before the weather report." | `beginShift` / delivery `intro` |
| `signoff_delivery` | Dot | "If it rains indoors, turn the tape over." | `ident` cue for delivery |
| `intro_escape_motel` | Val | "Lose the tuners. I have a dedication." | escape/motel `intro` |
| `signoff_escape_motel` | Val | "For the night clerk who kept the light on." | escape/motel signoff |
| `intro_escape_works` | June | "Get us there with a cold dial." | escape/works `intro` |
| `signoff_escape_works` | June | "For the crew that kept the floodlights on." | escape/works signoff |
| `intro_sabotage_motel` | Val | "The sign bought our weather slot." | sabotage/motel `intro` |
| `signoff_sabotage_motel` | Val | "The forecast is commercial-free." | sabotage/motel signoff |
| `intro_sabotage_works` | June | "My forklift wants that minute back." | sabotage/works `intro` |
| `signoff_sabotage_works` | June | "One minute back for the night crew." | sabotage/works signoff |
| `cue_gate` | DJ | "Ratings gate: tuner on your signal." | `heat` cue from the ratings gate |
| `cue_heat` | Tuner | "Tuners inbound." | any other `heat` cue |
| `cue_replay` | DJ | "Tape sweep. Echo on air." | `replay` cue (no tuner captured) |
| `cue_replay_tuner` | DJ | "Tape sweep. Tuner diverted!" | `replay` cue with `echo.tuner` |
| `cue_cool` | DJ | "Dial's going cold." | `cool` cue while wanted > 0 |
| `cue_cold` | DJ | "Tuner lost. Dial cold." | `cool` cue when the last star clears |
| `cue_squawk` | Pelican | "Scram! Signal's hot!" | `squawk` cue |
| `cue_bust` | Tuner | "Dead air. Back to the top." | `bust` retry |
| `cue_timeout` | Tuner | "Time expired. Escape restarted." | `timeout` retry |
| `results_gold` | DJ | "Gold shift. Clean tape, cold dial. Sign off." | results, grade Gold |
| `results_silver` | DJ | "Silver shift. One recovery. Sign off." | results, grade Silver |
| `results_bronze` | DJ | "Bronze shift. You got on air. Sign off." | results, grade Bronze |
| `outro` | DJ | "That's all for tonight. This was Last Call on Pelican FM." | after a results line |

`cue_squawk` can also mix a short ElevenLabs sound effect (optional, `sfx_squawk.mp3`) if the
sound-effects endpoint is available on the plan; if not, the existing Web Audio squawk stays.

## Architecture (additive, fail-quiet)

- `assets/voice/manifest.json` — `{ "version": 1, "clips": { "<id>": { "file": "ident_open.mp3", "speaker": "DJ", "text": "..." } } }`. If the manifest is missing, the voice layer is a no-op (the game behaves exactly as today).
- `src/voice.js` — `makeVoice()`:
  - `unlock()` — called from the existing first-gesture `unlockAudio()`; enables playback (autoplay policy).
  - `setEnabled(next)` — pause/resume with the pause menu (mirrors `sound.setEnabled`).
  - `setMuted(next)` — mirrors M / mute button.
  - `say(key)` — one voice channel: stop whatever is speaking, play the clip. Unknown key / missing file / blocked play → silently ignored.
  - The module also exports `clipForEvent(event)`, `clipForCall(call, phase)` and `resultClip(grade)` for selecting clip IDs.
  - Never throws; every promise is caught.
- `src/main.js` wiring (small):
  - `unlockAudio()` calls `voice.unlock()`.
  - `start()` plays `ident_open` once per page.
  - `beginShift()` and `accept()` play the caller intro after any opening ident or inbound warning in the same frame.
  - `playCues(events)` selects a signoff from `game.playlist.at(-1)` for `ident` and uses `clipForEvent` for other cues.
  - `showIntermission()` gives the grade priority over the final signoff. The outro follows after 2.8 seconds unless the player leaves results.
  - Pause and resume use `voice.setEnabled(...)`. Mute uses `voice.setMuted(...)` and quitting calls `voice.stop()`.
- Mix: voice plays through `HTMLAudioElement` (safer for pre-generated files, streams from GitHub Pages, no decode cost); duck the Web Audio master only if trivial — otherwise voice at 0.9 and the engine is quiet enough (it is: master 0.55, engine gain ≤ 0.07).
- Every voice line also keeps its caption: `ui.announce` still runs; no text is removed.
- No network calls beyond fetching the static manifest + mp3 files that live in this repo. **No API key in the client.**

## Generation pipeline

`tools/voice/lines.json` — the script (ids, speaker, text).
`tools/voice/generate.mjs` (Node 22 `fetch`, no deps):

1. reads `lines.json`; reads `ELEVENLABS_API_KEY` from the environment (never from the repo);
2. for each line, POST `https://api.elevenlabs.io/v1/text-to-speech/{voice_id}?output_format=mp3_44100_128`
   with `{ text, model_id: "eleven_multilingual_v2", voice_settings: {...} }`;
3. saves `assets/voice/<id>.mp3`, checks size, spools a `manifest.json` with the same ids/text;
4. `--only id1,id2` to regenerate a subset; `--dry` to print the script; a `--list-voices` helper to pick voice ids.

The script totals 839 characters. Target total payload ≤ 2.5 MB
(mono 64–128 kbps; all clips are short). No voice cloning.

## Implementation notes

Phase A shipped `assets/voice/manifest.json` without MP3s; Phase B (2026-12-21) added all 24 MP3s. The single-speaker script assigns the full squawk line to Pelican. The existing synthesized squawk still plays. Run the tests from the repo root with Node 22 or newer.

```sh
node tests/voice.mjs
node tests/p2.mjs
node tests/p1.mjs --matrix
```

The generator requires `ELEVENLABS_API_KEY` in the environment for all modes. For offline checks, a non-secret placeholder in the test process is sufficient. Dry runs only read the script.

```sh
node tools/voice/generate.mjs --dry
node tools/voice/generate.mjs --dry --only ident_open,intro_delivery
```

For Phase B, set the real API key and run `node tools/voice/generate.mjs --list-voices`. Supply a local JSON file outside the repo mapping Dot, Val, June, DJ, Tuner and Pelican to voice IDs. Environment variables such as `ELEVENLABS_VOICE_DOT` override the corresponding entry. Run `node tools/voice/generate.mjs --voices <json>` to generate the clips, or append `--only intro_delivery` for a single retake.

## Phases

- **A — done.** The player, wiring, script, manifest and generator are in place. `tests/voice.mjs` uses in-memory playback stubs and requires no audio files.
- **B — when the Creator code arrives:** pick voices, generate the 24 clips, check loudness/trim, drop the manifest + mp3s into `assets/voice/`, listen through a browser session; if any line is weak, regenerate just that one.
- **C — resubmit:** update `README.md` / `docs/SUBMISSION-COPY.md` (ElevenLabs voice line, AI usage note: "Voice lines generated with ElevenLabs (Creator plan)"), refresh the demo video with the voices (the video is required and already uploaded — replace or add a second one), verify online demo, then re-submit on Starfield Labs before **2027-01-31 23:59 CET**.

## Rollback

If the code does not arrive (or generation fails), the game ships exactly as submitted: the voice
layer is silent when `manifest.json`/mp3s are absent. Nothing in the simulation or tests depends on it.
