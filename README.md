# Chord Ecology
**Code Olympics Winter Championship 2026 · Freestyle · Championship Edition**

**Same notes. Same links. Different chord.** Chord Ecology is an offline instrument for hearing what changes when the same link strengths and interval preferences are reassigned to different voice pairs.

[Watch the 34-second flagship reel](demo/championship/Chord_Ecology_Championship.mp4) · [Explore the six-panel visual atlas](demo/championship/Visual_Atlas.png) · [Replay the evidence](demo/championship/README.md) · [Original six-comparison reel](demo/combinations/Chord_Ecology_Combination_Reel.mp4)

## Play it in under a minute

Download [the standalone HTML](dist/Chord_Ecology_Championship.html) and open it locally, or open `championship.html` from the checkout. No install, account or internet required. Choose **Hear why wiring matters** to hear the frozen 23-second A/B from the same start. Then try **Start audio & motion** to play the live instrument. Keep the volume low the first time.

- **PLAY:** explore the voice geometry and hear A or B, with both systems at the same model progression. Render a groove excerpt for a separate, phase-crossing instrument.
- **LABORATORY:** adjust the links, reset the matched experiment, nudge the system, inspect measured intervals and replay a saved session.
- **DISCOVERY:** play recurring clusters, competing interval preferences, open drift and perturbation examples found in a seeded search.

## What changed, and what didn't?

Six voices can organize into two groups of three that slip past each other. In one matched 24-unit experiment, only the assignment of the existing link settings changes: relative-phase percussion events go from **30 to 13**, with the same two low pulses. Timbres, trigger rules and playback rate are human-readable design decisions. Event timings come from the trajectories. An equal-link Splay shuffle yields exactly identical PCM, not just similar-sounding results. [Audio method and replay](HARMONY.md) · [PC stress audit and 96 reshuffles](research/pc-audit/README.md)

In a separate fixed-window measurement, the six-voice configuration returned to nearly the same **relative** angles after roughly 15.4 model units, with close returns at four late checkpoints. The reassigned control did not have a comparably close sampled return. This is a scoped numerical observation, not a proof of periodicity or a claim about all graphs. [480-configuration search and numerical controls](research/phase-gallery/GENESIS.md)

## Source and checks

- `engine.js`: original bounded RK4 phase dynamics. [Model and proof scopes](ENGINE.md)
- `championship-engine.js`: validated edge edits and diagnostic phase readouts. [Adapter contract](CHAMPIONSHIP_ENGINE.md)
- `harmony.js`: phase frames to event times and deterministic PCM. [What is and isn't composed](HARMONY.md)
- `championship.html`, `championship.js`, `championship-presets.js`: offline interactive interface and replay cards.
- `node --test engine.test.js render.test.js championship-engine.test.js harmony.test.cjs build-championship.test.js`
- `node build-championship.js` reproduces the single-file HTML. `node build.js` builds the original-mode app.

[AI-use disclosure](AI_USAGE.md) · [Human review guide](CHAMPIONSHIP_REVIEW.md) · [Original entry walkthrough](WALKTHROUGH.md) · [Original verification report](VERIFICATION.md) · [Championship verification](CHAMPIONSHIP_VERIFICATION.md)
