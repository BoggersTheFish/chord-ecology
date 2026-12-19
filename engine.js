/* Chord Ecology: the deterministic mathematical engine. No dependencies. */
(function exposeChordEngine(factory) {
  "use strict";
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  else globalThis.ChordEngine = api;
})(function createChordEngine() {
  "use strict";

  const TAU = 2 * Math.PI;
  const MAX_ANGLE = 1e6;
  const MAX_MODEL_TIME = 1e9;
  const MAX_SEED = 0xffffffff;

  function bounded(value, name, low, high) {
    if (typeof value !== "number" || !Number.isFinite(value)) {
      throw new TypeError(name + " must be a finite number");
    }
    if (value < low || value > high) {
      throw new RangeError(name + " is outside [" + low + ", " + high + "]");
    }
    return value;
  }

  function integer(value, name, low, high) {
    bounded(value, name, low, high);
    if (!Number.isInteger(value)) throw new TypeError(name + " must be an integer");
    return value;
  }

  function object(value, name) {
    if (!value || typeof value !== "object" || Array.isArray(value)) {
      throw new TypeError(name + " must be an object");
    }
  }

  function finiteArray(value, name, length, low, high) {
    if (!Array.isArray(value) || value.length !== length) {
      throw new TypeError(name + " must contain exactly " + length + " numbers");
    }
    // Index explicitly so sparse arrays do not skip validation.
    for (let i = 0; i < length; ++i) bounded(value[i], name + "[" + i + "]", low, high);
  }

  function modTurn(angle) {
    const residue = angle % TAU;
    const lifted = residue < 0 ? residue + TAU : residue;
    return lifted === 0 || lifted === TAU ? 0 : lifted;
  }

  function wrap(angle) {
    bounded(angle, "angle", -Number.MAX_VALUE, Number.MAX_VALUE);
    return modTurn(angle);
  }

  function note(theta, rootMidi) {
    bounded(rootMidi, "rootMidi", -128, 127);
    return rootMidi + 12 * wrap(theta) / TAU;
  }

  function validateConfig(config) {
    object(config, "config");
    const n = integer(config.n, "config.n", 3, 6);
    finiteArray(config.theta, "config.theta", n, -MAX_ANGLE, MAX_ANGLE);
    finiteArray(config.omega, "config.omega", n, -16, 16);
    bounded(config.coupling, "config.coupling", -12, 12);
    bounded(config.harmonic, "config.harmonic", 0, 2);
    integer(config.seed, "config.seed", 0, MAX_SEED);
    if (!Array.isArray(config.edges) || config.edges.length > n * (n - 1) / 2) {
      throw new TypeError("config.edges must be an array of unduplicated voice pairs");
    }

    const seen = new Set();
    for (const edge of config.edges) {
      object(edge, "edge");
      const i = integer(edge.i, "edge.i", 0, n - 1);
      const j = integer(edge.j, "edge.j", 0, n - 1);
      const key = n * Math.min(i, j) + Math.max(i, j);
      if (i === j || seen.has(key)) {
        throw new RangeError("each undirected edge must join two different voices and appear once");
      }
      seen.add(key);
      bounded(edge.w, "edge.w", 0, 4);
      bounded(edge.lag, "edge.lag", -MAX_ANGLE, MAX_ANGLE);
    }
    return config;
  }

  function validateState(state, n) {
    object(state, "state");
    finiteArray(state.theta, "state.theta", n, -MAX_ANGLE, MAX_ANGLE);
    bounded(state.t, "state.t", 0, MAX_MODEL_TIME);
  }

  function randomSource(seed) {
    let state = integer(seed, "seed", 0, MAX_SEED);
    return () => {
      state = (Math.imul(1664525, state) + 1013904223) >>> 0;
      return state / 0x100000000;
    };
  }

  function completeGraph(n, weights) {
    const edges = [];
    for (let i = 0; i < n; ++i) {
      for (let j = i + 1; j < n; ++j) {
        edges.push({ i, j, w: weights ? weights[edges.length] : 1, lag: 0 });
      }
    }
    return edges;
  }

  function makeConfig(preset, seed = 1) {
    const random = randomSource(seed);
    const jitter = (base, width) => base.map(v => v + width * (2 * random() - 1));

    let theta, omega, edges, coupling, harmonic;
    switch (preset) {
      case "lock":
        theta = jitter([0.08, 0.90, 1.72, 2.52], 0.18);
        omega = Array(4).fill(0.13);
        edges = completeGraph(4, [0.7, 1.2, 0.95, 0.65, 1.3, 1.05]);
        coupling = 2.25;
        harmonic = 0;
        break;
      case "splay":
        theta = jitter([0.18, 1.80, 4.25], 0.31);
        omega = Array(3).fill(0.14);
        edges = completeGraph(3);
        coupling = -2.75;
        harmonic = 0;
        break;
      case "frustrated":
        theta = jitter([0.15, 0.78, 2.55, 5.35], 0.34);
        omega = Array(4).fill(0.13);
        // The preferred intervals around 0→1→2→3→0 sum to 15.5 semitones,
        // not a whole octave: all four choices cannot hold at once.
        edges = [
          { i: 0, j: 1, w: 1.15, lag: TAU * 2.5 / 12 },
          { i: 1, j: 2, w: 0.90, lag: TAU * 4 / 12 },
          { i: 2, j: 3, w: 1.25, lag: TAU * 3 / 12 },
          { i: 0, j: 3, w: 0.85, lag: -TAU * 6 / 12 },
          { i: 0, j: 2, w: 0.42, lag: TAU * 7 / 12 },
        ];
        coupling = 1.9;
        harmonic = 0.72;
        break;
      case "drift":
        theta = jitter([0.04, 1.0, 2.5, 4.5], 0.35);
        omega = jitter([-0.45, -0.15, 0.35, 0.86], 0.06);
        edges = completeGraph(4, [1, 0.85, 1.2, 0.9, 0.7, 1.05]);
        coupling = 0.26;
        harmonic = 0.35;
        break;
      default:
        throw new RangeError("unknown preset: expected lock, splay, frustrated, or drift");
    }
    return validateConfig({
      n: theta.length,
      theta: theta.map(modTurn),
      omega,
      edges,
      coupling,
      harmonic,
      seed,
    });
  }

  function createState(config) {
    validateConfig(config);
    return { theta: config.theta.map(modTurn), t: 0 };
  }

  function graphScales(config) {
    const degrees = Array(config.n).fill(0);
    let sum = 0;
    for (const { i, j, w } of config.edges) {
      degrees[i] += w;
      degrees[j] += w;
      sum += w;
    }
    return {
      normalizer: Math.max(1, 2 * sum / config.n),
      maxDegree: Math.max(...degrees),
    };
  }

  function velocity(theta, config, scale) {
    const result = config.omega.slice();
    for (const { i, j, w, lag } of config.edges) {
      const d = theta[j] - theta[i] - lag;
      const force = scale * w * (Math.sin(d) + config.harmonic * Math.sin(3 * d));
      // A single edge creates equal and opposite torques even for unequal degrees.
      result[i] += force;
      result[j] -= force;
    }
    return result;
  }

  function step(state, config, dt) {
    validateConfig(config);
    validateState(state, config.n);
    bounded(dt, "dt", Number.MIN_VALUE, 1);
    const t = state.t + dt;
    bounded(t, "next time", 0, MAX_MODEL_TIME);
    const { normalizer, maxDegree } = graphScales(config);
    const scale = config.coupling / normalizer;
    const gain = Math.abs(scale) * maxDegree;

    // Bound both step angle and derivative scale for extreme sliders.
    const maxRate = Math.max(...config.omega.map(Math.abs)) + gain * (1 + config.harmonic);
    const maxSlope = 2 * gain * (1 + 3 * config.harmonic);
    const substeps = Math.max(1, Math.ceil(dt * Math.max(60, maxRate, maxSlope)));
    const h = dt / substeps;
    let theta = state.theta.map(modTurn);
    const offset = (base, slope, amount) => base.map((x, i) => x + amount * slope[i]);

    for (let s = 0; s < substeps; ++s) {
      const k1 = velocity(theta, config, scale);
      const k2 = velocity(offset(theta, k1, h / 2), config, scale);
      const k3 = velocity(offset(theta, k2, h / 2), config, scale);
      const k4 = velocity(offset(theta, k3, h), config, scale);
      theta = theta.map((x, i) => modTurn(
        x + h * (k1[i] + 2 * k2[i] + 2 * k3[i] + k4[i]) / 6
      ));
    }
    return { theta, t };
  }

  function metrics(state, config) {
    validateConfig(config);
    validateState(state, config.n);
    const theta = state.theta.map(modTurn);
    const n = config.n;
    let cosineMean = 0;
    let sineMean = 0;
    let totalDistance = 0;
    let potential = 0;

    for (let i = 0; i < n; ++i) {
      cosineMean += Math.cos(theta[i]) / n;
      sineMean += Math.sin(theta[i]) / n;
      for (let j = i + 1; j < n; ++j) {
        const difference = Math.abs(theta[i] - theta[j]);
        totalDistance += Math.min(difference, TAU - difference);
      }
    }
    for (const { i, j, w, lag } of config.edges) {
      const d = theta[j] - theta[i] - lag;
      potential += w * (Math.cos(d) + config.harmonic / 3 * Math.cos(3 * d));
    }
    const signedEnergy = -config.coupling / graphScales(config).normalizer * potential;
    return {
      order: Math.min(1, Math.hypot(cosineMean, sineMean)),
      energy: signedEnergy || 0,
      spread: totalDistance / (Math.PI * n * (n - 1) / 2),
    };
  }

  function shuffleConfig(config, seed = config?.seed) {
    validateConfig(config);
    const random = randomSource(seed);
    const copy = config.edges.map(({ w, lag }) => ({ w, lag }));

    for (let i = copy.length - 1; i > 0; --i) {
      const j = Math.floor(random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    if (copy.every((v, i) => v.w === config.edges[i].w && v.lag === config.edges[i].lag)) {
      const different = copy.findIndex(v => v.w !== copy[0].w || v.lag !== copy[0].lag);
      if (different > 0) [copy[0], copy[different]] = [copy[different], copy[0]];
    }
    return {
      ...config,
      theta: config.theta.slice(),
      omega: config.omega.slice(),
      edges: config.edges.map(({ i, j }, k) => ({ i, j, ...copy[k] })),
    };
  }

  return Object.freeze({
    TAU, wrap, note, validateConfig, makeConfig, createState, step, metrics, shuffleConfig,
  });
});
