# Submission copy

Editorial note for the team: the player-facing fields below describe the target release. Check every feature against the recorded build before pasting them into the submission form.

## Title

Last Call on Pelican FM

## Short description

Your getaway car is a radio station. Broadcast the last six seconds of your drive as a pink decoy, slip past the signal police and keep Pelican FM on air for one more shift.

## Long description

The weather tape is late, a billboard has bought a minute of silence, and the signal police are closing in on the pier. You're the overnight driver for Pelican FM. Your dashboard recorder has six seconds of memory. Hit REPLAY on a corner and a pink copy of your coupe follows the line you just drove. Watch the patrol tune in to the recording while you take the next turn.

We designed this game for players who have a few minutes and for the small arcade sites that want to give them a reason to come back. Each shift fits three calls into one coastal town. Deliver a tape, step out to take a sponsor off the air and bring a lucky listener home with a cold wanted dial. Spend your first fee on the car, then take home a playlist of the shift you actually played.

We use generative AI during production to draft local callers and create source art. We edit the lines for each caller's voice and turn the art into readable overhead sprites. A seeded rules engine picks from the finished calls using what happened on your drive. Everything needed for a shift loads with the game, so the station can stay on air even when your connection drops.

## Track and technologies

- Suggested category if the form offers one: AI-assisted game development. Match the exact track name displayed at submission.
- Used for design: OpenAI Codex. Record the exact model label from the session or production log before listing a model-specific tag such as GPT-6.2.
- Intended release credits, to confirm against the repository: Codex for mission copy and development, Codex image generation for original sprite masters and cover art, vanilla JavaScript ES modules, HTML Canvas 2D, Web Audio API, localStorage and GitHub Pages. List each tool only after it contributes to the release. The director runs seeded JavaScript rules.

## Cover brief

**Image prompt**

> Compose a 1920 × 1080, 16:9 cover for an original coastal pirate-radio arcade game. Strict overhead view of a faded-shell coupe midway through a hard right turn at a moonlit pier junction. Its cyan headlights pick out the empty side street. Behind it, a translucent striped hot-pink copy of that same coupe retraces a six-beat ribbon on the boulevard. One small marked radio patrol follows the pink copy. Clearly separate the three silhouettes. Ink-blue asphalt, sun-bleached motel paint, dark teal water, one pool of sodium yellow beneath the pier booth. Crisp chunky pixel clusters, hard-edged shadows pointing southeast, restrained arcade print texture. Concentrate the junction and cars in the right two-thirds. Leave the upper left quiet and dark for typesetting. No text, logos, stars, recognizable franchises or borrowed city landmarks.

Typeset “Last Call on Pelican FM” in warm ivory after export. At 320 × 180 the title, live car and pink double should all remain legible. Keep the marked patrol smaller than either coupe.

## Public repo README outline

1. **Title, pitch and Play button.** Add the actual GitHub Pages URL and a still of the replay turn with descriptive alt text.
2. **Your first thirty seconds.** Start the shift, follow the cassette, fill the six bars and press R near a tuner. Include controls, mute, pause and reduced motion.
3. **The shift.** Explain three contracts, fees, the single upgrade purchase and the grade. Give one reproducible showcase seed and the matching release ID.
4. **Local play.** Download the release, serve its root with a local static HTTP server and open the localhost URL. Explain offline play after preload and the local save format.
5. **How the station was made.** Link prompt samples, caller edits, image masters and finished assets; credit the tools actually used. Show the seeded director decision for one recorded run.
6. **Inside the build.** Summarize the road graph, six-second buffer, fixed simulation step, replay checks and browser test results.
7. **Credits and submission.** Identify contributors, asset/code licenses, public video, PDF slides and build version.

## Submission assets to attach at release

Provide the signed-out public repository and live Pages URL. Upload the captioned MP4 (target 2:35, maximum 5:00 and 300 MB), the 16:9 cover and a short PDF deck. Use four slides: the replay turn, a shift in three calls, one real prompt-to-play example, and the static-hosting use case with the Play URL. Use measured payload, verified browser results and final footage in the deck.
