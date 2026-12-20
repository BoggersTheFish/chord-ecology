# GENESIS | Search, selection and validation

Immutable source: BoggersTheFish/chord-ecology, commit `212e569cb942859a37f6911f3ebf3b04381d3f3c`. The staged engine is byte-identical to the public commit's `engine.js` (SHA-256 `7084adf83513736a2d724ad92ecbe4f8143702a70a91c01018f0bdb408982c1b`). No equation, engine, solver controls, published repo, or original contest entry were changed. n=3–6 remains the engine's range. Private evidence, not submitted.

## Results you can demo

| Exhibit | Observation | Scope/control |
|---|---|---|
| Cluster Orbit | Four voices form two close pairs. Within-pair RMS angle 0.175 rad; the groups wind past one another once in each 8.2-unit return, with relative configuration RMS return residue 0.00155 rad at s=48. Repeat checks s=64/80/96 each stay below 0.0015. | Matched shuffle loosens the *specified* pairs (1.075 rad) and leads to a different 15.8-unit recurrence; it does **not** eliminate all recurrence. Coupling-off best short return is 0.274 rad. |
| Six-Voice Slip | Two triplets with 0.04776 rad internal RMS; matched shuffle 0.51297 rad. At the fixed 15.4-unit lag their relative configurations recur within 0.00209 rad at s=48 and 0.00493 rad through s=96. Across the last 15.4 units, the two group mean phases move 1.0022 turns relative to one another, while the largest change in a within-group interval is <0.00029 turns. | Same endpoints, initial phases, frequencies, harmonic, coupling and multiset of (weight, lag), changed assignments only. For the shuffled control the best tested return residue is ≥0.148 rad in all checked windows; for uncoupled it is 0.161 rad. Cluster labels were specified by the graph construction, not inferred afterward. |
| Rewired Resolution | Same initial notes, topology and multisets, with 2.009 rad pairwise RMS A/B separation over s=0–8. Both relative states become stationary. First-harmonic triangle preferences are incompatible when their oriented sum is nonzero modulo one turn. | The published Frustrate/2718 comparator gives 1.559 rad over the same sampled interval; this is not an aggregate improvement or musical quality claim. Both Splay identical-parameter shuffle and coupling-off A/B give exactly zero gap. |
| Open Drift | 0.862 rad/model-unit RMS pairwise speed proxy; tested short-return gaps 1.554, 0.587, 0.981 and 0.689 rad at endpoints s=48/64/80/96, even when optimizing lag within each held-out window. | This is a finite-window negative result, not evidence for chaos or aperiodicity. |
| Nudge / Recovery | +1 semitone on voice 2 at s=8; gap 0.285 rad at s=8.2, declining to 0.00428 rad over the window 3–5 units after nudge; uncoupled gap 0.37024 rad throughout. All 24 ±1-semitone trials over four voices and s=6/8/10 had exact four-unit gap ≤0.00832 rad. | The nudge is an external event, not a change to the ODE. Comparison is in relative angles, so persistent common phase translation is intentionally not penalized. Equal/opposite edge torques imply the mean unwrapped phase velocity is set by the mean intrinsic rate; a single one-semitone nudge shifts that mean by 1/n semitones. This is not global stability. |

## Reproduction

```sh
node sweep.cjs > screen-summary.txt
node replay.cjs > replay-summary.txt
node integration.cjs
python independent.py  # NumPy 2.x + SciPy 1.17.0 used
sha256sum -c SHA256SUMS   # expected byte equality on the verified runtime, Node 24.24, same numerical environment
```

`screen.json` logs all 480 deterministic proposals (96 each of two triplet families, one two-pair family, frustration and drift), including generator index and uint32 seed, full configs, shuffle seed, perturbations and measured outcomes. Family generators deliberately bias parameter ranges toward interpretability. Seed is `(2718 + imul(0x9e3779b9, index + 1)) >>> 0`. The shuffle is the public engine's Fisher–Yates reassignment seeded by `(seed ^ 0x9e3779b9) >>> 0`, including its nonidentity guard when parameter tuples differ; not permutation of vertex indices. Selected fixtures are exploratory / post-selection; counts are not unbiased rates for arbitrary graphs. Some candidates meet more than one goal. No single claim of dynamical class is based on screen labels.

The pair distance between two snapshots is the RMS of principal angular differences across *all* labeled voice-pair intervals. This removes global rotation but not voice relabeling. Recurrence minimizes RMS pair-distance across 24 samples ending at the given late checkpoint (last 4.6 units sampled every 0.2) over grid lags 2.0–19.0 model units. Compare the fixed lag from s=48 against independent later checkpoints at s=64/80/96, not new parameter draws. Speed is mean pair distance across adjacent last-120-sample snapshots divided by 0.2, not physical momentum. Internal RMS uses within specified first and second halves of the voice index. Kick RMS windows and exact stress checkpoints are explicit in code. Angles in radians; multiply by (12/(2\pi)) for semitones. "Model unit" refers to the simulation clock, not wall-clock time.

Verification: 42 labeled (including duplicated nulls) trajectories across 7 fixtures with 6 variants, all traced to s=48, including no-coupling and matching controls. Largest discrepancy at sampled points: 5.55e-7 rad vs the public RK4 run with 31 externally forced subdivisions per sample versus its default built-in substeps; 5.67e-7 rad versus a separately implemented unwrapped SciPy DOP853 integration (`rtol=atol=3e-13`). DOP853 was independently coded directly from the RHS, not from browser outputs. Bounds are observed numerical agreement, not an interval proof. Absolute audio, listener taste, physical analogies and engine performance are outside this lane. No model output or data from external services are required for replay.

## Use these files

- `observatory-presets.json`: ready to import. Has complete configs + matched comparisons, descriptive copy and small numeric summaries.
- `presets.json`: canonical recipe for all five discoveries.
- `screen.json`: complete exploratory ledger.
- `replay.json`: exact test configs and JS angular snapshots at fixed checkpoints; `replay-metrics.json`: compressed console-friendly quantitative results.
- `independent.json`: independent cross-integrator and chronological checks.
