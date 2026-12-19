"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const enginePath = path.join(__dirname, "engine.js");
const Engine = fs.existsSync(enginePath) ? require(enginePath) : {};
const TAU = 2 * Math.PI;
const delta = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));

function close(a, b, tolerance = 1e-10) {
  assert.ok(Math.abs(a - b) <= tolerance, `${a} differs from ${b} (tol ${tolerance})`);
}

function advance(config, duration, dt = 1 / 60) {
  let state = Engine.createState(config);
  const count = Math.round(duration / dt);
  for (let i = 0; i < count; ++i) state = Engine.step(state, config, dt);
  return state;
}

const presets = ["lock", "splay", "frustrated", "drift"];

test("public API exposes the agreed executable engine contract", () => {
  assert.equal(Engine.TAU, TAU);
  for (const name of [
    "wrap", "makeConfig", "validateConfig", "createState", "step",
    "metrics", "note", "shuffleConfig",
  ]) assert.equal(typeof Engine[name], "function", name);
});

test("the same script works as a browser global and as CommonJS", () => {
  const sandbox = {};
  vm.runInNewContext(fs.readFileSync(enginePath, "utf8"), sandbox);
  const browser = sandbox.ChordEngine;
  const browserConfig = browser.makeConfig("frustrated", 23);
  const nodeConfig = Engine.makeConfig("frustrated", 23);
  assert.equal(JSON.stringify(browserConfig), JSON.stringify(nodeConfig));
  const b = browser.step(browser.createState(browserConfig), browserConfig, 0.1);
  const n = Engine.step(Engine.createState(nodeConfig), nodeConfig, 0.1);
  assert.equal(JSON.stringify(b), JSON.stringify(n));
});

test("each preset replays deterministically; different seeds vary the initial state", () => {
  for (const preset of presets) {
    const a = Engine.makeConfig(preset, 23);
    const b = Engine.makeConfig(preset, 23);
    assert.notStrictEqual(a, b);
    assert.deepEqual(a, b);
    assert.notDeepEqual(a.theta, Engine.makeConfig(preset, 24).theta);
    assert.equal(Engine.validateConfig(a), a);
    assert.deepEqual(advance(a, 1), advance(b, 1));
  }
});

test("pitch mapping preserves phase difference modulo an octave", () => {
  const a = -0.5;
  const b = 7.8;
  const root = 55;
  close(Engine.wrap(-0.5), TAU - 0.5);
  assert.equal(Engine.wrap(-TAU), 0);
  close(Engine.note(0, root), root);
  close(Engine.note(TAU / 4, root), root + 3);
  close(Engine.note(a, root), Engine.note(a + TAU, root));
  close(delta((Engine.note(a, root) - Engine.note(b, root)) * TAU / 12, a - b), 0);
});

test("uniform phase rotation commutes with evolution and leaves relational metrics unchanged", () => {
  for (const preset of presets) {
    const config = Engine.makeConfig(preset, 41);
    const rotated = { ...config, theta: config.theta.map(x => x + 1.4) };
    const a = advance(config, 2);
    const b = advance(rotated, 2);
    a.theta.forEach((x, i) => close(delta(b.theta[i], x + 1.4), 0));
    const m = Engine.metrics(a, config);
    const r = Engine.metrics(b, rotated);
    for (const key of ["order", "energy", "spread"]) close(m[key], r[key]);
  }
});

test("rewriting an edge in reverse with negated lag leaves its effect unchanged", () => {
  const a = Engine.makeConfig("frustrated", 14);
  const b = {
    ...a, edges: a.edges.map(({i, j, w, lag}) => ({i: j, j: i, w, lag: -lag})),
  };
  const s = advance(a, 1);
  const r = advance(b, 1);
  s.theta.forEach((v, i) => close(delta(v, r.theta[i]), 0));
  close(Engine.metrics(s, a).energy, Engine.metrics(r, b).energy);
});

test("reciprocal coupling does not change the aggregate phase velocity", () => {
  const c = Engine.makeConfig("frustrated", 129);
  c.omega = [-0.8, -0.1, 0.2, 1.4].slice(0, c.n);
  while (c.omega.length < c.n) c.omega.push(0.3);
  const s = advance(c, 3);
  const sum = xs => xs.reduce((a, b) => a + b, 0);
  close(delta(sum(s.theta), sum(c.theta) + 3 * sum(c.omega)), 0);
});

test("without coupling each voice follows its own exact uniform drift", () => {
  const c = { ...Engine.makeConfig("drift", 73), coupling: 0 };
  const s = advance(c, 3);
  close(s.t, 3);
  c.theta.forEach((v, i) => close(delta(v + c.omega[i] * 3, s.theta[i]), 0));
});

test("equal-frequency motion is a descent of the advertised relational potential", () => {
  for (const preset of ["lock", "splay", "frustrated"]) {
    const c = Engine.makeConfig(preset, 101);
    assert.ok(c.omega.every(v => v === c.omega[0]));
    const s = Engine.createState(c);
    const initial = Engine.metrics(s, c).energy;
    const after = Engine.metrics(advance(c, 4), c).energy;
    assert.ok(after < initial - 1e-5, `${preset}: ${initial} -> ${after}`);
    const dt = 1e-5;
    const moved = Engine.step(s, c, dt);
    for (let i = 0; i < c.n; ++i) {
      const left = { ...s, theta: s.theta.map((u, j) => u - (j === i ? dt : 0)) };
      const right = { ...s, theta: s.theta.map((u, j) => u + (j === i ? dt : 0)) };
      const numericGrad = (Engine.metrics(right, c).energy - Engine.metrics(left, c).energy) / (2 * dt);
      const velocity = delta(moved.theta[i], s.theta[i]) / dt;
      close(velocity, c.omega[i] - numericGrad, 1e-4);
    }
  }
});

test("locked and splayed presets have distinguishable phase organization", () => {
  const lock = Engine.makeConfig("lock", 314);
  const splay = Engine.makeConfig("splay", 314);
  const mLock = Engine.metrics(advance(lock, 8), lock);
  const mSplay = Engine.metrics(advance(splay, 8), splay);
  assert.ok(mLock.order > 0.99, `order ${mLock.order}`);
  assert.ok(mSplay.order < 0.02, `order ${mSplay.order}`);
  assert.ok(mSplay.spread > 0.65, `spread ${mSplay.spread}`);
});

test("RK4 tracks the exact isolated two-voice attraction solution and refines", () => {
  const c = {
    n: 3, theta: [0.9, -0.9, 0], omega: [0, 0, 0], coupling: 2,
    harmonic: 0, seed: 1, edges: [{i: 0, j: 1, w: 1, lag: 0}],
  };
  const exactGap = 2 * Math.atan(Math.tan(0.9) * Math.exp(-4));
  const error = dt => {
    const s = advance(c, 1, dt);
    return Math.abs(delta(s.theta[0], s.theta[1]) - exactGap);
  };
  const coarse = error(1 / 60);
  const fine = error(1 / 120);
  assert.ok(coarse < 2e-7, `coarse error ${coarse}`);
  assert.ok(fine < coarse / 10, `refinement ${coarse} -> ${fine}`);
});

test("shuffle preserves graph and edge statistics but disrupts the original relations", () => {
  const original = Engine.makeConfig("frustrated", 812);
  const first = Engine.shuffleConfig(original, 423);
  const second = Engine.shuffleConfig(original, 423);
  assert.deepEqual(first, second);
  assert.deepEqual(first.theta, original.theta);
  assert.notEqual(first.theta, original.theta);
  assert.deepEqual(first.edges.map(e => [e.i, e.j]), original.edges.map(e => [e.i, e.j]));
  const pairs = c => c.edges.map(e => `${e.w}:${e.lag}`).sort();
  assert.deepEqual(pairs(first), pairs(original));
  assert.notDeepEqual(first.edges, original.edges);
  assert.notDeepEqual(advance(first, 1), advance(original, 1));
});

test("step neither mutates nor aliases its inputs", () => {
  const c = Engine.makeConfig("lock", 11);
  const s = Engine.createState(c);
  assert.notEqual(s.theta, c.theta);
  const before = JSON.stringify({c, s});
  const next = Engine.step(s, c, 0.2);
  assert.notEqual(next, s);
  assert.notEqual(next.theta, s.theta);
  assert.equal(JSON.stringify({c, s}), before);
  close(next.t, 0.2);
});

test("invalid preset, seed, dimensions, graph and nonfinite values are rejected", () => {
  const c = Engine.makeConfig("lock", 19);
  assert.throws(() => Engine.makeConfig("missing", 1));
  assert.throws(() => Engine.makeConfig("splay", -1));
  assert.throws(() => Engine.validateConfig(null));
  assert.throws(() => Engine.validateConfig({ ...c, n: 999 }));
  assert.throws(() => Engine.validateConfig({ ...c, theta: [0, 1, 2] }));
  assert.throws(() => Engine.validateConfig({ ...c, theta: Array(c.n) }));
  assert.throws(() => Engine.validateConfig({ ...c, harmonic: Infinity }));
  assert.throws(() => Engine.validateConfig({ ...c, coupling: "3" }));
  assert.throws(() => Engine.validateConfig({ ...c, edges: [{i: 0, j: 0, w: 1, lag: 0}] }));
  assert.throws(() => Engine.validateConfig({ ...c, edges: [{i: 0, j: c.n, w: 1, lag: 0}] }));
  assert.throws(() => Engine.validateConfig({ ...c, edges: [{i: 0, j: 1, w: 1, lag: NaN}] }));
  assert.throws(() => Engine.validateConfig({ ...c, edges: Array(1) }));
  assert.throws(() => Engine.validateConfig({ ...c, edges: [
    {i: 0, j: 1, w: 1, lag: 0}, {i: 1, j: 0, w: 1, lag: 0},
  ]}));
  assert.throws(() => Engine.note(NaN, 55));
  assert.throws(() => Engine.note(0, Infinity));
});

test("bad state and step sizes fail without looping or silently evolving", () => {
  const c = Engine.makeConfig("drift", 0);
  const s = Engine.createState(c);
  for (const dt of [0, -1, 2, NaN, Infinity, "0.02"]) {
    assert.throws(() => Engine.step(s, c, dt));
  }
  assert.throws(() => Engine.step({ theta: [], t: 0 }, c, 0.1));
  assert.throws(() => Engine.metrics({ ...s, t: Infinity }, c));
});

test("legal extreme gains, disconnected networks and wrap boundaries stay finite", () => {
  const c = {
    n: 6, theta: [-TAU, 0, 1e-14, 5.9, 200, -200],
    omega: [-16, 16, -16, 16, -16, 16], coupling: -12, harmonic: 2, seed: 0,
    edges: [1, 2, 3, 4, 5].map(j => ({i: 0, j, w: 4, lag: j - 2})),
  };
  const s = Engine.step(Engine.createState(c), c, 1);
  assert.ok(s.theta.every(x => Number.isFinite(x) && x >= 0 && x < TAU));
  const metrics = Engine.metrics(s, c);
  assert.ok(metrics.order >= 0 && metrics.order <= 1);
  assert.ok(metrics.spread >= 0 && metrics.spread <= 1);
  assert.ok(Number.isFinite(metrics.energy));
  const noEdges = { ...c, edges: [] };
  const r = Engine.step(Engine.createState(noEdges), noEdges, 1);
  noEdges.theta.forEach((x, i) => close(delta(r.theta[i], x + noEdges.omega[i]), 0));
  assert.equal(Engine.metrics(r, noEdges).energy, 0);
});
