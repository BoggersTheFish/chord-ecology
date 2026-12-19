# Chord Ecology: mathematical engine

The engine holds 3–6 points on a circle. One complete turn is twelve
semitones; the directed angular difference determines a musical interval
modulo an octave. Moving all points together transposes the pitch classes
without changing their intervals. Pitch class is not the phase of the
speaker's audio waveform. Register and timbre are rendering decisions.

## What actually moves the notes

An undirected connection has endpoints `i,j`, weight `w`, and an oriented
preference `lag` in radians. Swapping the endpoints negates its lag.
For each edge, evaluate:

```text
d = theta[j] - theta[i] - lag
force = (K/Z) * w * (sin(d) + h*sin(3*d))
theta'[i] += force
theta'[j] -= force
Z = max(1, 2*sum(weights)/n)
```

Each voice starts with its own drift rate `omega[i]`, to which the paired
edge contributions are added. Positive `K` with zero lag and `h=0` attracts;
negative `K` repels. The third harmonic `h` changes the interval landscape
without adding notes or a score. A single graph-wide normalizer preserves
equal-and-opposite edge effects even if the degrees differ. In unwrapped
coordinates the total rate is exactly the sum of the imposed drift rates.

The graph potential is

```text
U = -(K/Z) * sum_edges w * (cos(d) + (h/3)*cos(3*d)).
```

The edge contribution is `-gradient(U)`. When all drifts are identical,
the system in the rotating frame is a gradient flow, so U does not increase
in exact arithmetic. Detuning supplies relative drift; in that case U need
not decrease and is not a conservation law. The displayed order is
`abs(mean(exp(i*theta)))`, from 0 for a balanced spread to 1 for exact
phase agreement. Spread is the mean shortest circular separation divided
by pi. A low order parameter alone is not a proof of evenly spaced notes.

The preset labelled Splay is one special case where the interpretation is
exact: three equal-weight repulsive connections with no lags or harmonic
part minimize the squared order. This follows from
`abs(sum(exp(i*theta)))^2 = n + 2*sum_{i<j} cos(theta[j]-theta[i])`.
Three unit vectors sum to zero only if they are 120 degrees apart, so
equilateral organization sounds as pitch classes 0, 4, 8 semitones apart.
The program does not schedule that chord; its interval preferences and
aesthetic interpretation are nevertheless deliberate choices.

## Compare regimes

- **Lock:** attractive graph. The phases draw together into unison.
- **Splay:** repulsive triangle. The phases settle near equal spacing.
- **Frustrated:** the preferred lags around a cycle do not add to a whole
  octave. The network settles on a compromise not specified note by note.
- **Drift:** relative drift is strong compared with the coupling. The
  intervals evolve; the preset does not claim deterministic chaos.

For seed 2026 at model progression 8 (120 steps per unit), observed order
was 1.000000, 0.000000012, 0.137815, and 0.661456, respectively. These are
reproducible model readouts at one horizon, not universal conclusions.
The Frustrated intervals relative to voice 0 were about
`[0, 2.502, 6.506, 9.352]` semitones. Shuffling edge parameters with
seed 731 gives `[0, 1.900, 3.423, 7.290]` under identical initial phases and
drifts, demonstrating that **which voices are connected by which
preferences** affects the result, not just the parameter histogram.
Uniformly configured edges, such as in Splay, are unchanged by that control.

## Build and replay

`engine.js` is a dependency-free script: load it before the browser app for
`ChordEngine`, or require it with Node. `makeConfig` builds a fresh seeded
graph; `createState` creates the starting phases and zero progression.
`step` uses classical fourth-order Runge–Kutta. Bounded, deterministic
substeps limit large slider changes; phases are wrapped after each substep.
State/config inputs are validated and are never mutated. External parameters
must be finite, n=3–6, seed uint32, K in [-12,12], h in [0,2], and dt in (0,1].
The engine keeps simulation progression separate from the browser's sound
and animation clocks.

Reproduce with `node --test engine.test.js`. Tests compare to the analytic
two-voice solution, independently finite-difference the potential gradient,
test transposition and orientation equivariance, compare browser-global and
CommonJS output, check deterministic seeds, reject invalid input, and test the
arrangement shuffle.

Observed during the contest window, UTC:
- 2026-12-18 19:55:04: first engine contract test failed as expected before
  engine implementation.
- 2026-12-18 19:56:01: original engine source written, syntax check clean,
  16 tests passed.
- 2026-12-18 19:56:26: preset and edge-shuffle replay recorded above.

This is an original contest-window software prototype generated with AI
assistance, not a claim about physical structures or a reuse of private
research code.
