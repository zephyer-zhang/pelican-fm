# Last Call on Pelican FM

**A top-down pirate-radio getaway.** Your coupe's dashboard recorder holds six seconds of road. Hit REPLAY and a pink echo retraces your line — while the signal police tune into the recording, take the next turn.

**▶ Play now: https://zephyer-zhang.github.io/pelican-fm/**

[![Title screen](shots/p2p-title.png)](https://zephyer-zhang.github.io/pelican-fm/)

Built for the Starfield Labs *Ultimate AI Game Hackathon*.

## Your first thirty seconds

Press **Enter** (or *Go on air*). Follow the cassette pin along the boulevard. The REPLAY meter fills as you drive — once all six bars glow pink, press **R** near a patrol and watch the pink echo take the tail. Then park in the striped bay for half a second to deliver the tape.

| Input | Action |
| --- | --- |
| W / ↑ | Accelerate |
| S / ↓ | Brake, then reverse |
| A / ← and D / → | Steer |
| Space | Handbrake |
| R | Broadcast a full, moving six-second take |
| E | Exit a stopped coupe by a curb, re-enter at the driver's door, hold at the sponsor button |
| Esc | Pause or resume |
| M | Mute or unmute |
| Enter on results | Start a new shift |

## The shift

One shift is three calls worth $230 in total:

1. **Delivery — Weather on Wax ($60).** Stop in the pier booth bay to put the tape on air.
2. **Sabotage — Sponsored Silence ($80).** Park by the billboard, step out with **E**, hold **E** at the sponsor button until the pelican squawks, then get back to the coupe. The stunt adds two stars.
3. **Escape — Listener Number Nine ($90).** Lose the tuners and park in the sign-off bay with a *cold* wanted dial.

Spend the first fee at the pit stop on **sticky tires** (braking +30%) or a **long aerial** (echo capture radius 240 → 320 px), or bank it. Finish with zero recoveries for **Gold**, one for **Silver**, two or more for **Bronze**. Every result ends with a playlist and the seed you played, so you can replay a cleaner run.

REPLAY diverts the closest tuner within 240 px (or 320 px with the aerial). Four seconds clear of live pursuit removes one star. Two continuous seconds of contact with a live tuner restarts the current call and keeps the fees you already earned.

## Play locally

```powershell
python -m http.server 8000
```

Then open http://localhost:8000/ . Any static HTTP server works: the game is plain ES modules, Canvas 2D and Web Audio with no build step. After the page loads a shift runs fully offline.

Debug helpers: `?seed=123` to replay a city/caller draw, `?debug=1&seed=7` to start on the pier approach, `&autodrive=1` to watch the opening delivery and its REPLAY, `&manual=1` to step the fixed simulation from the console.

## How it was made

This game was produced by AI coding agents under human direction:

- **OpenAI Codex (GPT-6.2 Sol / Astra)** — design document, implementation, adversarial QA (14 full-shift runs, boundary cases, 32-seed stress test) and bug fixes.
- **Codex image generation** — key art masters for the cover.
- **Kimi K3.1 Pro** — visual polish pass (city rendering, vehicles, effects, HUD).
- **DeepSeek Harness agent** — orchestration, verification, demo capture and submission packaging.
- **ElevenLabs** — 24 pre-generated voice clips for the broadcast layer (stock voices, `eleven_multilingual_v2`).

The shipped build makes **no model calls**. A seeded JavaScript rules engine picks each night's calls and city layout. Web Audio synthesizes the engine and radio cues at runtime. Artwork is drawn procedurally. See [docs/DESIGN.md](docs/DESIGN.md), [docs/P2-QA.md](docs/P2-QA.md) and [docs/P2-POLISH.md](docs/P2-POLISH.md).

### Voice (ElevenLabs)

**Voice demo video (0:42):** https://youtu.be/9jlsd-pkIWM

The broadcast layer is voiced with **ElevenLabs**: 24 pre-generated MP3 clips (839 characters, 52.2 s) from the stock voice library are shipped in `assets/voice/` with a manifest. Six voices: the Night DJ (Brian), Dot (Jessica), Val (Lily), June (Sarah), the Tuner (Daniel) and Pelican (Harry); model `eleven_multilingual_v2`. Clips were generated with `tools/voice/generate.mjs` from the ElevenLabs Creator code won at the Ultimate AI Game Hackathon (voice map: `tools/voice/voices.json`; the API key is never committed). The game plays local clips when available; missing files leave the voice channel silent, with captions and synthesized cues intact. No runtime model calls.

## Inside the build

| Module | Responsibility |
| --- | --- |
| `src/main.js` | Boot, keyboard input, mode transitions and the fixed-step loop |
| `src/world.js` | Authored 48 × 36 tile city, collision, routing and camera |
| `src/sim.js` | Driving, recording ring, pursuit, heat, retries and progression |
| `src/calls.js` | Seeded call lineup, parking rules and grades |
| `src/actors.js` | Civilian traffic and sidewalk walkers |
| `src/view.js` | Procedural artwork, camera rendering and HUD |
| `src/ui.js` | Menus, focus, announcements and results |
| `src/sound.js` | Synthesized engine and radio cues |
| `src/voice.js` | Caller and station clip selection and optional playback |
| `src/util.js` | Seeded randomness and math |

The simulation runs at a fixed 60 Hz with a 640 × 360 logical view; terrain and the minimap base are painted once per load. Tests: `node tests/p2.mjs` (logic and adversarial checks) and `node tests/p1.mjs --matrix` (full-shift determinism). Browser checks live in `tests/p2-browser.mjs`.

## Credits and license

Code and art code are original work by the Westwind Labs team, produced with the AI tools listed above; synthesised audio is generated at runtime, and the voice clips are ElevenLabs stock-voice generations. Cover art is generated key art. Released under the [MIT License](LICENSE).

[P2 QA report](docs/P2-QA.md) · [Polishing notes](docs/P2-POLISH.md) · [Demo video script](docs/DEMO-SCRIPT.md) · [Submission copy](docs/SUBMISSION-COPY.md)
