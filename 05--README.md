# Chord Ecology

**Code Olympics Winter Championship 2026 | Freestyle**

An offline instrument for hearing what changes when you reassign the links in a chord. Both runs start from the same pitches and drift rates. Only the assignment of link strengths and interval preferences changes. No sampled or prerecorded melody.

## Try it

**[Watch the 48-second combination reel](demo/combinations/Chord_Ecology_Combination_Reel.mp4)** · [Visual atlas](demo/combinations/Chord_Ecology_Combination_Atlas.png) · [Chapter list and replay](demo/combinations/README.md). For one clean test, [watch the 19-second matched A/B demonstration](demo/matched/Chord_Ecology_Matched_AB.mp4).

Open `index.html` in a modern browser, or serve the folder with `python3 -m http.server 8000` and open http://localhost:8000. Tap the sound control to enable audio; browsers intentionally block autoplay. No package installation, login, or internet service is required.

Start on **Frustrate**, already selected. Enable sound at low volume; start motion, wait about four seconds, pause, then switch A/B to compare at the same progression. Both runs keep the same voice pairs and the same inventory of (strength, preference) pairs. B reassigns that inventory to the links. Try **Splay** as a negative control: its identical link settings make A and B match.

For the default seed 2718 at model progression 4, intervals from voice 0 are **0, 2.50, 6.51, 9.35** semitones in A and **0, 3.21, 5.93, 1.40** in B (directed modulo the octave, in voice order). The largest same-voice separation is **3.00 semitones**. Both configurations began with identical phase vectors. These are one reproducible demonstration, not a claim about musical taste or every seed.

## Why the pitch geometry matters

A phase at θ is a pitch class 12θ/(2π) modulo 12. The distance around this circle directly represents the directed musical interval in semitones modulo the octave. Rotation of every voice together is transposition, not a change in the interval pattern. This is why the graphic and audio share a real mathematical relationship.

The browser sound uses octave-periodic weighted partials. It preserves pitch-class continuity rather than forcing a sudden octave jump when a phase wraps. Relative pitches, motion, and their graph ties are the experiment; timbre design is a separate engineering choice.

## Source tour

- `engine.js`: standalone mathematical state evolution, seeded initialization, validation, and metrics.
- `index.html`, `style.css`, `app.js`: interface, plot, sound controls and export.
- `render.js`: independent offline audio renderer using the same dynamical engine.
- Test scripts: run `node --test engine.test.js render.test.js`. For a single-file app run `node build.js`, then open `dist/Chord_Ecology.html`.
- `DESIGN.md` and `ENGINE.md`: tradeoffs and mathematical design.
- `AI_USAGE.md`: implementation disclosure and human review requirement.
- `VERIFICATION.md`: engine, offline output and real Chromium acceptance results; Safari is not yet verified.
- `WALKTHROUGH.md`: a short guide to the code and its limitations.

## Reproducible listening example

[Watch the secondary 26-second preset sampler](demo/Chord_Ecology_preview.mp4), or open [the standalone build](dist/Chord_Ecology.html) locally. To hear the effect of changing links on their own, select **Frustrate**, enable sound and start motion, then switch from A to B.

Run `node render.js demo demo/example.wav` from the project folder (choose a new output name). The 26-second demo uses seed 1729: 0–8 seconds lock, 9–17 seconds splay, 18–26 seconds drift. The phase-lock order at progression 8 was 1.000 for the lock preset and below 0.000001 for the splay preset. A high order is clustering, not musical quality.

## AI use and contest status

ChatGPT helped design the experiment, write the engine and interface, implement synthesis, and develop and run tests. There is no runtime AI dependency. See [AI_USAGE.md](AI_USAGE.md) for details.

The [official contest rules](https://codeolympics.com/winter-2026/) allow AI tools but require a registered human entrant who can explain all code. The project implementation was created within the contest build window. See the commit history for its timeline.
