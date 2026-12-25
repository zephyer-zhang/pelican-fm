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
- **ElevenLabs** — 24 pre-generated voice clips (`eleven_multilingual_v2`) + 5 Sound Effects (`/v1/sound-generation`) for the 87.9 FM broadcast layer.

The shipped build makes **no model calls**. A seeded JavaScript rules engine picks each night's calls and city layout. Web Audio synthesizes the engine and radio cues at runtime. Artwork is drawn procedurally. See [docs/DESIGN.md](docs/DESIGN.md), [docs/P2-QA.md](docs/P2-QA.md) and [docs/P2-POLISH.md](docs/P2-POLISH.md).

### Voice (ElevenLabs) — the station talks back

**Full demo video (1:45 — ElevenLabs voice + SFX + 87.9 FM radio mix):** https://youtu.be/nTRNk5-_oZM · **Short voice cut (0:42):** https://youtu.be/9jlsd-pkIWM · **Pitch deck v2 (5 pages, PDF):** [docs/pelican-fm-slides-v2.pdf](docs/pelican-fm-slides-v2.pdf)

> *Last Call on Pelican FM* is a retro pirate-radio getaway where your coupe records six seconds of road and broadcasts a pink echo to lure the signal police. Built through a multi-agent AI coding and QA pipeline under human direction, it runs offline in any browser. Six ElevenLabs-voiced characters (late-night DJ, three callers, pursuing tuners, and a loud pelican) turn every gameplay cue into a live radio-drama broadcast layer.

**The cast — 24 clips · 6 stock voices · 839 characters · 52.2 s (`eleven_multilingual_v2`)**

| Role | Stock voice | What they say |
| --- | --- | --- |
| Night DJ | Brian (`nPczCjzI2devNBz1zQrb`) | Station ident, ratings gate, replay/tuner cues, results, outro |
| Dot (Pier) | Jessica (`cgSgspJ2msm6clMCkdW9`) | Delivery intro and sign-off |
| Val (Motel) | Lily (`pFZP5JQG7iQjIQuC4Bku`) | Escape / sabotage intros and sign-offs |
| June (Works) | Sarah (`EXAVITQu4vr4xnSDxMaL`) | Escape-works intro and sign-off |
| Signal Tuner | Daniel (`onwK4e9ZLuTAKqWW03F9`) | "Tuners inbound." · "Dead air. Back to the top." |
| Pelican | Harry (`SOYHLrjzK2X1ezoPC6cr`) | "Scram! Signal's hot!" |

**How the cast was chosen.** The first pass was reviewed by ChatGPT and Gemini; 西风 then listened to candidate takes and picked **Brian** for the Night DJ and **Harry** for the Pelican — Dot, Val, June and the Tuner stayed as cast. Gemini's two line rewrites (`cue_squawk` → "Scram! Signal's hot!" and `cue_bust` → "Dead air. Back to the top.") were adopted; everything else kept its original script. Stock voices only — no voice cloning.

**How it ships.** Clips are baked once with `tools/voice/generate.mjs` (API key never committed; voice map in `tools/voice/voices.json`) from the ElevenLabs Creator code won at the Ultimate AI Game Hackathon, and ship as static MP3s in `assets/voice/` with a manifest. That means zero runtime API latency and cost, no client-side keys, and offline play after first load. If a file is missing, the voice channel fails quiet: every spoken line keeps its on-screen caption and the synthesized radio cues still play. Full casting notes and the 24-line script are in [docs/VOICE-PLAN.md](docs/VOICE-PLAN.md).

**Sound Effects & 87.9 FM Radio Mix (Dec 25 upgrade).** Five additional ElevenLabs Sound Effects (`tools/voice/generate-sfx.mjs`, manifest `assets/voice/sfx-manifest.json`, 257 KB total) layer authentic station texture onto gameplay: `sfx_squelch.mp3` (VHF mic click on Tuner cut-ins), `sfx_tape_click.mp3` (cassette deck engage on REPLAY), `sfx_pelican_squawk.mp3` (outdoor pier PA alert on sabotage), `sfx_tuning_static.mp3` (FM dial lock on heat), and a subtle looping `sfx_night_radio_bed.mp3` ambience. At runtime, `src/voice.js` routes each speaker through a tailored Web Audio filter chain (Tuner VHF bandpass, callers phone-in bandpass, Pelican pier PA peaking, DJ Brian warm FM lowshelf) while `src/sound.js` smoothly ducks the engine/synth bus (`0.55 → 0.32`) whenever speech plays.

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
