# Harmony | Hear the same starting chord take two paths

This is a deterministic instrument for Chord Ecology, not a change to its equations. Start with **Six-Voice Slip A/B**. The first half uses the discovered relationships; the second starts at the same state with the same oscillator rates, graph, and multiset of strength/preference pairs, reassigned to different edges. No click track is scheduled. The layered version uses the same no-normalization render settings on both sides.

| Fixture, 24 model units | Relative-phase ticks A → B | Low pulses A → B | What to hear |
|---|---:|---:|---|
| Six-Voice Slip | 30 → 13 | 2 → 2 | First tick 0.515 s vs. 0.889 s; fewer ticking events in B |
| Cluster Orbit | 31 → 19 | 3 → 3 | Same rendering, thinner groove in B |
| Frustrated | 1 → 5 | 2 → 4 | Both sparse; B retains more early motion |
| Drift | 35 → 35 | 2 → 2 | Count is unchanged, individual tick times move |
| Splay (negative control) | 0 → 0 | 1 → 1 | All edge settings already equal; A and B WAV bytes match |

Observations refer to this frozen render, not a musical preference test. Changing playback speed changes wall-clock times, not model-time events. Main demo uses 0.46 seconds per model unit, the API default is 0.34. Timing evidence is the saved **event list**, and the A/B separately has a percussion-only option. Tick event counts include overlap; not every event is necessarily perceptually distinguishable. In that option the low bass events become unpitched kick transients; no continuous harmony or mallet is mixed in.

## Which choices came from where?

- **Dynamics:** input phase trajectories, actual crossing directions and interpolated times, changes in the quantized notes, and changes in inter-voice spacing. No score, target song, artificial beat grid, or timing alignment.
- **Readout / sound design:** voice 0 as the reference, relative crossings every π/2 for hats, reference crossings every π for bass, D-minor pentatonic mapping, note glide, octave placement, per-lane panning, envelopes, mallet, synthesized noise and sub sound, stereo tap, nonlinear headroom cap, model-time playback scaling. Reference crossings are not evidence that a macroscopic clock appeared. Relative crossings can occur at zero total mean angular velocity.
- **Causal control:** no per-variant normalization or edits. A/B uses the original engine shuffler and fixed instrument parameters. In Splay, reassigning identical pairs is inert. Code validates the sample cadence; a custom trajectory must ensure no hidden full turns between samples.

## Integration

Load `harmony.js` as an ordinary script or `require` it. From unchanged baseline `ChordEngine`, take `createState(config)` and fixed `step(state, config, 1/120)` frames. The scoring function accepts wrapped radians in `{t, theta}` with monotone model time, spacing ≤1/120, and 3–6 voices. It returns `[{t,kind,voice,tone,accent,direction}]` sorted by model time. Crossings use local shortest-angle lifts and linear interpolation on a half-open frame interval. The frame bound is safe for the baseline: max angular speed ≤ 16 + 12·3·(1+2) = 124 rad/model-time because maximum weighted degree/normalizer ≤ n/2 ≤ 3. At 120 samples/model unit the maximum per-voice travel is ≤ 1.034 rad; no aliasing of the per-voice local lift. Same-cell even recrossings between samples cannot be inferred; no continuous-time root-count claim is made. Frames with a jump >1.04 rad are rejected.

`ChordHarmony.render(frames,{secondsPerModel:.46,sampleRate:24000,rootMidi:50,percussionOnly:false})` returns `{wav,events,peak,rms,seconds,secondsPerModel,sampleRate}`. WAV is stereo little-endian 16-bit PCM with a fixed fade/tail. Use `new Blob([wav],{type:'audio/wav'})` for an offline browser player. This is a bounded offline clip renderer (≤32 seconds of score plus tail), not a stream or browser audio engine. For integration, preserve the same render settings across A/B. Do not route baseline oscillators and this renderer simultaneously unless intentionally demonstrating layers.

## Reproduce

From the candidate root (the unchanged engine is pinned to the accepted baseline):

```sh
node --test harmony.test.cjs
node research/harmony/render-harmony.cjs research/harmony/harmony-presets.json audio
```

PCM outputs are deterministic for repeated runs on the verified Node 24 build. JavaScript transcendental implementations need not produce cross-engine byte identity. Runtime inputs and source engine were not modified. No pre-window audio, copied sounds, fonts, packages or network services are required. Not a claim of aesthetic superiority.
