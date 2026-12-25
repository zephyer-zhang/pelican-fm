# Submission copy — Last Call on Pelican FM

Final copy for the Starfield Labs "Ultimate AI Game Hackathon" submission form. Paste the fields as-is; check against the recorded build (commit on `main`).

## Title

Last Call on Pelican FM

## Short description (<= 280 chars)

Your getaway car is a radio station. Record the last six seconds of your drive, hit REPLAY and a pink ghost of your coupe broadcasts the same line — watch the signal police tune into the recording while you take the next turn.

## Long description (>= 100 words)

The weather tape is late, a billboard has bought a minute of silence, and the signal police are closing in on the pier. You are the overnight driver for Pelican FM, a pirate radio station running a last shift in Pelican Parish: a flat, humid Gulf Coast town of motels, salt works and pink neon.

Your dashboard recorder holds six seconds of memory. Hit REPLAY on a corner and a pink copy of your coupe follows the exact line you just drove, while the patrol's tuning beam locks onto the recording and not onto you. Use that gap to take the next street, finish the call and collect the fee. A shift is three calls: deliver the weather tape to the pier booth, step out to take a sponsor's billboard off the air, and bring a lucky listener home with a cold wanted dial. Spend your first fee on sticky tires or a longer aerial, then sign off with a playlist, a grade and a seed you can replay for a cleaner run. Twenty-four ElevenLabs-voiced clips turn the captions into a real broadcast — the Night DJ, three callers, the signal police and one very loud pelican.

Everything is drawn procedurally in Canvas 2D with synthesised Web Audio; after the page loads, a shift runs with the network disconnected. The game was built by AI coding agents under human direction: OpenAI Codex (GPT-6.2) for design, implementation and adversarial QA, Codex image generation for key art, and Kimi K3.1 Pro for the visual polish pass. The shipped build makes no model calls — the "broadcast director" that picks each night's calls is a seeded rules engine over an authored pool.

## Tech & tooling (list what applied; adjust to the form)

- Vanilla JavaScript ES modules + HTML Canvas 2D + Web Audio API — no frameworks, no build step, no dependencies.
- Deterministic 60 Hz fixed-step simulation, seeded RNG streams (map / traffic / calls), replayable by seed.
- GitHub Pages static hosting; fully playable offline after load.
- Built with: OpenAI Codex (GPT-6.2 Sol/Astra), Codex image generation (GPT-Image), Kimi K3.1 Pro (visual polish), ElevenLabs Creator (voice clips), human direction and QA.
- ElevenLabs: 24 pre-generated voice clips (6 stock voices, `eleven_multilingual_v2`, 839 characters, 52.2 s) + 5 Sound Effects (`/v1/sound-generation`, 15.8 s, 257 KB) shipped in `assets/voice/`; per-speaker Web Audio 87.9 FM radio EQ filters and automatic engine ducking play offline with no runtime model calls.
- AI usage: design, code, adversarial QA and asset generation happened during production; runtime contains no AI model calls.

## Links

- Play: https://zephyer-zhang.github.io/pelican-fm/
- Code: https://github.com/zephyer-zhang/pelican-fm
- Video (full demo v2, 1:45): https://youtu.be/nTRNk5-_oZM  ·  short cut (0:42): https://youtu.be/9jlsd-pkIWM
- Cover: `shots/cover.jpg` (1920×1080, 16:9)

## Cover image brief (done — for reference)

1920×1080 key art: wet neon coastal boulevard at dusk, faded-shell coupe with cyan headlights in the foreground, translucent pink echo of the same car retracing a dashed pink recording line, one marked patrol with a pink tuning beam, radio tower and pier on the right, teal water, warm motel windows; left third kept dark for the title. Title typeset in warm ivory: LAST CALL ON PELICAN FM, tagline "Deliver the tapes. Send the tuners after your echo."

## Repo README outline (implemented)

1. Title, one-line pitch, Play button + live GitHub Pages URL, cover/key-art image.
2. First 30 seconds: start, follow the cassette, fill six bars, press R near a tuner; controls/mute/pause.
3. The shift: three contracts, fees, one upgrade, grades, seed replay.
4. Local play: `python -m http.server 8000`; offline after load.
5. How the station was made: AI pipeline (Codex + Kimi + image generation), seeded director, prompt/asset provenance.
6. Inside the build: road graph, six-second buffer, fixed step, QA matrix and bug fixes.
7. Credits, license (MIT), build version.

## Judge-facing notes (for our own reference)

- Application of technology: purpose-built deterministic simulation + recording/replay mechanic; AI-agent production pipeline with provenance.
- Originality: the REPLAY broadcast is the core verb, not a GTA clone; pirate-radio framing is authored.
- Business value: a 3-minute complete arcade session, replayable seeds, static hosting cost ≈ 0, easy to embed.
- Presentation: 2–3 min demo video with captions; live Pages URL; screenshots; clean README.
