/* Additive graph editing and phase observations. The submitted solver remains unchanged. */
(function expose(factory) {
  "use strict";
  if (typeof module === "object" && module.exports) module.exports = factory(require("./engine"));
  else globalThis.ChampionshipEngine = factory(globalThis.ChordEngine);
})(function createChampionshipEngine(E) {
  "use strict";
  const { TAU } = E;
  const toSemitones = x => 12 * x / TAU;
  const fromSemitones = x => TAU * x / 12;

  function signed(angle) {
    const d = angle % TAU;
    return d > Math.PI ? d - TAU : d < -Math.PI ? d + TAU : d || 0;
  }

  function editEdge(config, i, j, patch) {
    E.validateConfig(config);
    if (!Number.isInteger(i) || !Number.isInteger(j) || i < 0 || j < 0 || i >= config.n || j >= config.n || i === j) {
      throw new RangeError("edit needs two different existing voice indices");
    }
    if (patch !== null && (!patch || typeof patch !== "object" || Array.isArray(patch) ||
        Object.getPrototypeOf(patch) !== Object.prototype && Object.getPrototypeOf(patch) !== null ||
        Object.keys(patch).some(key => key !== "w" && key !== "lag"))) {
      throw new TypeError("edge patch must be {w, lag} (keys optional) or null");
    }
    const edges = config.edges.map(({i,j,w,lag}) => ({i,j,w,lag}));
    const index = edges.findIndex(e => (e.i === i && e.j === j) || (e.i === j && e.j === i));
    if (patch === null) {
      if (index !== -1) edges.splice(index, 1);
    } else {
      const edge = index >= 0 ? edges[index] : {i: Math.min(i, j), j: Math.max(i, j), w:1, lag:0};
      if (Object.hasOwn(patch, "w")) edge.w = patch.w;
      if (Object.hasOwn(patch, "lag")) {
        if (typeof patch.lag !== "number") throw new TypeError("edge lag must be numeric radians");
        edge.lag = i === edge.i ? patch.lag : -patch.lag;
        if (edge.lag === 0) edge.lag = 0;
      }
      if (index < 0) edges.push(edge);
    }
    return E.validateConfig({...config, theta:config.theta.slice(), omega:config.omega.slice(), edges});
  }

  function graph(config) {
    const degrees = Array(config.n).fill(0);
    let sum = 0;
    for (const {i,j,w} of config.edges) {
      degrees[i] += w;
      degrees[j] += w;
      sum += w;
    }
    return { degrees, scale: config.coupling / Math.max(1, 2 * sum / config.n) };
  }

  function signals(state, config) {
    const metrics = E.metrics(state, config);
    const {scale} = graph(config);
    const theta = state.theta.map(E.wrap);
    const velocity = config.omega.slice();
    const edges = config.edges.map(({i,j,w,lag}) => {
      const interval = theta[j] - theta[i];
      const error = interval - lag;
      const torque = scale * w * (Math.sin(error) + config.harmonic * Math.sin(3*error)) || 0;
      velocity[i] += torque;
      velocity[j] -= torque;
      return {i,j,w,lag,intervalSemitones:toSemitones(E.wrap(interval)),errorSemitones:toSemitones(signed(error)),torque};
    });
    for (const edge of edges) edge.relativeRate = velocity[edge.j] - velocity[edge.i];
    return {...metrics, velocity, edges};
  }

  // Interpolate the observed directed interval on (previous.t, current.t].
  // A rate bound rules out full-wrap ambiguity, but cannot rule out an unobserved recrossing
  // of the same threshold between samples. Call with successive steps under one fixed graph.
  function crossings(previous, current, config, thresholdSemitones = 0) {
    E.metrics(previous, config);
    E.metrics(current, config);
    if (typeof thresholdSemitones !== "number" || !Number.isFinite(thresholdSemitones)) {
      throw new TypeError("crossing threshold must be finite");
    }
    if (thresholdSemitones < 0 || thresholdSemitones >= 12) throw new RangeError("crossing threshold must be in [0,12)");
    const dt = current.t - previous.t;
    if (!(dt > 0)) throw new RangeError("crossing times must increase");
    const {degrees, scale} = graph(config);
    const threshold = fromSemitones(thresholdSemitones);
    const result = [];
    for (const {i,j,w} of config.edges) {
      if (!w) continue;
      const rateBound = Math.abs(config.omega[j] - config.omega[i]) +
        Math.abs(scale) * (1 + config.harmonic) * (degrees[i] + degrees[j]);
      if (dt * rateBound >= Math.PI) throw new RangeError("crossings require a smaller sampling interval");
      const a = previous.theta[j] - previous.theta[i];
      const b = current.theta[j] - current.theta[i];
      const delta = signed(b - a);
      if (!delta) continue;
      const direction = Math.sign(delta);
      const distance = E.wrap(direction * (threshold - a));
      if (distance > 0 && distance <= Math.abs(delta)) {
        result.push({ i, j, t: previous.t + dt * (distance / Math.abs(delta)), thresholdSemitones, direction });
      }
    }
    return result.sort((a,b) => a.t - b.t || a.i - b.i || a.j - b.j);
  }

  return Object.freeze({editEdge,signals,crossings});
});
