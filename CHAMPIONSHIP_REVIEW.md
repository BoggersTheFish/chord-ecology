# Championship Edition: private review before release

**Status:** private candidate, not a replacement submission. Submitted baseline:
`212e569cb942859a37f6911f3ebf3b04381d3f3c`. The original app and its original evidence remain available.

## What to try

1. In **PLAY**, select **Hear why wiring matters**. It plays a 23.24-second A/B from the saved starting pitches, with no live edits carried over. Try stopping, or drag the audio to 0:12 to jump to B. The original and the other run start at the same phases with the same drift and graph endpoints. The same (weight, lag) pairs are reassigned to edges. Neither the topology nor the individual parameter values change.
2. In **LAB**, edit a connection and watch the two phase portraits. A graph edit is a new trial: don't compare it to an arbitrarily resumed old state as if it had the same starting point.
3. In **DISCOVERY**, compare the circulating clusters, the locked interval compromise, and open drift. Selected configurations are examples found by search, not estimates of how often the phenomenon occurs.
4. Repeat **Splay** with matching settings. Its assignment-only shuffle is the null: equal parameter pairs leave the configurations and PCM unchanged.

## Explain the four moving parts

1. **Model:** a circle is an octave in the pitch-class map, not the oscillator's instantaneous waveform phase. Each edge acts with opposite signs at its two endpoints; the original RK4 engine advances phases. Common drift is prescribed by the input, not discovered.
2. **Probe:** compare from a reset, with only assignment changed. Divergence after an identical start is evidence of sensitivity to assignment for that case. No universal claim about any graph or any listener follows.
3. **Synth:** event crossings are interpolated from phase frames; instruments, thresholds, sample clock and pitch quantization are designed. Event times/counts depend on the dynamics. This demonstrates emergent variation in those readouts, not emergent musical taste or physical time.
4. **Test:** baseline and candidate Node suites, optional real Chromium checks, deterministic WAV replay, and independent integration cross-checks. Browser autoplay is deliberately not assumed. Test physical listening and browser of choice during human review.

## Release decision

[Official brief](https://codeolympics.com/winter-2026/brief/) and [official submission form](https://tally.so/r/YjOzrd): replacement before 21 December, 18:00 UTC; latest qualifying entry judged. Use the same team and contact email if an approved replacement proceeds. The organizers don't specify non-default branch handling. All submitted code must be from the contest window. Never incorporate earlier private TS code or reference recordings, and verify that all judge-facing assets are intentional and public-accessible. No AI disclosure should imply the entrant personally approved anything before actual review.

Before choosing a replacement: open the standalone, play a matched A/B and its null, run the verification command, and confirm you can explain the four components above and the source walkthrough. Approve the exact candidate and disclosure only if it is stronger and the results hold.
