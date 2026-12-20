# Six-Voice Slip: local PC stress audit

The frozen pair starts at the same six phases and reassigns the same (strength, preferred interval) pairs to the same graph slots. With a 120-step-per-model-unit simulation over 24 model units, the phase-derived relative ticks are **30 vs 13**.

- **Shared jitter:** 16 deterministic offsets at each of three amplitudes (up to 0.05, 0.20, and 0.50 semitones) were added to both starts. A had more ticks in all 48 cases. At the largest amplitude the gap ranged from 12 to 18.
- **Reshuffle distribution:** 96 distinct assignments produced 0–34 ticks, median 15. Compared with the unchanged original, 91 assign fewer ticks and five assign more. The showcase B at 13 is not unique: 35 of the 96 independent shuffles were at or below it.
- **Nulls:** with coupling switched off, both runs produced 43 ticks. The equal-link Splay fixture returned 0 relative ticks on both sides; its full synthesized WAV also matches under the separate audio test.

This is one chosen six-voice fixture and one observation window, not a statement about every network. Tick counts come from the synthetic score, not a listening panel or an emergent physical clock. These audits did not change the simulation, synthesizer, app, or published entry.

From this directory run `node reshuffle-audit.cjs` and `node rhythm-stress.cjs`. The replay code uses the repository engine, synth and frozen discovery preset.
