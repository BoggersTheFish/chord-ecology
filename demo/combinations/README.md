# Combination reel: 6 matched comparisons

The six eight-second chapters show two four-second passes from the same start. Both panels show the same simulation time; only the highlighted side is heard. The rendering uses the offline instrument's synthesis with identical gain across every pass. The default seed is 2718. The displayed semitone gap is the largest shortest-circle distance between matched voices, not a quality score.

| Start | A | B | Visual |
|---|---|---|---|
| 0:00 | positive pull | negative pull | wheels + coherence |
| 0:08 | original edge assignment | shuffled assignment | wheels + pitch ribbons |
| 0:16 | frustrated, third harmonic off | frustrated, third harmonic at 1.9 | wheels + interval matrices |
| 0:24 | detuned drift + weak links | identical detuning + stronger links | wheels + pitch ribbons |
| 0:32 | frustrated, unperturbed | one-semitone nudge of voice 1 at model time 1.2 | wheels + interval matrices |
| 0:40 | equal-link splay | shuffle those equal settings | wheels + coherence |

The Splay audio is byte-identical before video encoding (negative control). The nudge is an intervention on a single run; it is not the effect of a normal app nudge action, which changes both A and B by design. Short clips do not establish an asymptotic attractor, human listening preference, or new physics.

Rebuild in a scratch directory with Node, Python/Pillow, DejaVu fonts and FFmpeg. Starting in the candidate repo:
```sh
repo="$PWD"
cd "$(mktemp -d)"
node "$repo/demo/combinations/replay.cjs" > verification.json
python "$repo/demo/combinations/render_reel.py"
```
The render script reuses the existing offline synthesizer and checks that unmodified Frustrate audio is byte-identical to the CLI. The instrument itself needs none of the optional video tooling.
