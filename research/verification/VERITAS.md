# Independent release gate: Chord Ecology

## Baseline control

Detached local clone of public 212e569cb942859a37f6911f3ebf3b04381d3f3c.
No changes to the submitted branch/repository or BoggersThePC. Rebuild in
separate scratch matched checked-in standalone HTML byte-for-byte (SHA256
89b8059ffdb9993bed7f117610c275ecbddeb75f62b82e1c884ffc2305a9423b).

- `node --test`: 22 passed, no failures. VM smoke split and standalone:
  pass, 8s 384,044-byte WAV byte-identical on replay, PCM16 peak 1724.
- Native Chromium 131 offline: split desktop 1365 px, standalone narrow
  390 and 320 px. Login not used. Launch, playback pause, A/B switching,
  both live outputs nonzero, mute, nudge, session export/import and WAV
  download all passed. No page exceptions, HTTP(S) requests or width
  overflow. Browser emulation does not establish iOS Safari/device playback.
- Independent `node gate.cjs /path/to/checkout`: 16 preset/seed pairs, both
  sides replay deterministically; ordered topology slots, complete
  strength/lag pairs, seed, start, drift and global coefficients match.
  Splay is exactly equal (negative control). Matched Frustrate 2718 t=8:
  closest interval A 2.502424 vs B 0.415295 semitones; maximum shortest-arc
  same-voice gap 4.687093 semitones. Independent unwrapped midpoint
  reference differs by at most 5e-9 radians for flagship checkpoints.
- Six-voice legal star network (max gain/weight/harmonic/drifts; extreme
  lag/phase and seam cases): finite horizon-8 run and circular aggregate
  preserved. Early 0.025-time transient at 120 then 1920 fps against
  144000-fps midpoint: worst error 1.153e-6 then 8.46e-9 rad. These are
  bounded fixtures, not a theorem of global numerical accuracy.
- Bundle integrity checks; earliest internal history commit 18 Dec 19:54:34Z.
  That is consistent with the contest window, not independent evidence
  that no earlier source was reused. Check new files and asset provenance.

## Candidate release rules

1. Diff against baseline, enumerate additions and provenance. Preserve
   original history; do not upload/publish/resubmit without permission.
   Build from a clean copy and compare standalone artifact bytes.
2. Apply the math gate and existing tests; if APIs change, port the
   gate without weakening semantics. Compare circularly, not by raw
   wrapped subtraction. Measure tightness/accuracy at action and replay
   horizons. Stress bounded size, discontinuous schedules, bad numeric
   fields, duplicate edges, empty graphs and deterministic event ties.
3. A/B must hold initial phases, drift, seed, oriented slots, controls,
   step/hold and renderer constant; shuffle complete edge parameter pairs.
   Alongside positive contrast use the exact Splay negative control.
   Histories must share time; a saved session with arbitrary current
   phases is a continuation, not proof of matched origin. Replays offered
   as causal evidence must reset both configurations or replay the same
   intervention log. A/B should ideally begin at t=0 on one click.
4. In fixed undirected networks, the population mean phase velocity is
   mean(omega): imposed, not emergent. A relative-phase threshold is a
   deliberately designed event detector; timings can depend on the
   evolving network. Substantiate clocks or synchronization with a
   coupling-off comparison, event onset rule, fixed analysis window,
   counts, inter-event median/CV and numerical refinement. Check
   threshold/sign orientation, seam, skipped events and minimum retrigger;
   distinguish exact-period claims from finite-window recurrence.
   Rendering envelopes, timbres, scales, quantization, BPM/grid (if any)
   are engineered. Coherence/WAV peaks/listenability are different
   notions; never label coherence or a favorable demo as objective taste.
5. App runs offline split and standalone with no external requests.
   Test desktop and 320/390 mobile widths plus touch where possible,
   no audio until activation, predictable view transitions, rapid toggles,
   muted/background state, equal A/B listen gain, standalone session
   import/export, exact fixed-config replay, stale and oversized file
   rejection, and healthy UI after rejected import. Distinguish synthetic
   browser checks from real listening and iOS Safari.
6. WAV: parse PCM header/rate/frame/channel lengths; finite non-silent
   expected signal, silence at volume=0, no clipped full-scale sample
   at max supported settings, attack/release and orderly stop. Capture
   live output independently in browser; verify audible A/B with loudness
   matched and confirm routes fall silent. If flagship video differs
   from UI, disclose cut timing and rendering pipeline.
