'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { createHash } = require('node:crypto');
const { spawnSync } = require('node:child_process');

const rendererPath = path.join(__dirname, 'render.js');
const renderer = fs.existsSync(rendererPath) ? require(rendererPath) : {};
const hash = bytes => createHash('sha256').update(bytes).digest('hex');

test('one second renders as non-silent, faded stereo PCM without hard clipping', () => {
  assert.equal(typeof renderer.renderPreset, 'function', 'renderer has not been implemented');
  const wav = renderer.renderPreset('drift', 1729, 1);
  assert.equal(wav.toString('ascii', 0, 4), 'RIFF');
  assert.equal(wav.toString('ascii', 8, 12), 'WAVE');
  assert.equal(wav.readUInt16LE(20), 1);
  assert.equal(wav.readUInt16LE(22), 2);
  assert.equal(wav.readUInt32LE(24), 44100);
  assert.equal(wav.readUInt16LE(34), 16);
  assert.equal(wav.readUInt32LE(40), 176400);
  assert.equal(wav.length, 176444);
  let peak = 0;
  for (let i = 44; i < wav.length; i += 2) {
    peak = Math.max(peak, Math.abs(wav.readInt16LE(i)));
  }
  assert.ok(peak > 300 && peak < 16384, `unexpected peak ${peak}`);
  assert.equal(wav.readUInt32LE(44), 0);
  assert.equal(wav.readUInt32LE(wav.length - 4), 0);
});

test('seeded synth is reproducible and changing regime or seed changes the sound', () => {
  assert.equal(typeof renderer.renderPreset, 'function', 'renderer has not been implemented');
  const a = hash(renderer.renderPreset('lock', 1729, 1));
  assert.equal(hash(renderer.renderPreset('lock', 1729, 1)), a);
  assert.notEqual(hash(renderer.renderPreset('splay', 1729, 1)), a);
  assert.notEqual(hash(renderer.renderPreset('lock', 1730, 1)), a);
});

test('an octave rotation preserves the actual weighted Shepard pitch set', () => {
  assert.equal(typeof renderer.shepardTones, 'function', 'octave stack has not been implemented');
  const a = renderer.shepardTones(0.317);
  const b = renderer.shepardTones(1.317);
  assert.ok(a.length >= 3);
  assert.equal(a.length, b.length);
  for (let i = 0; i < a.length; ++i) {
    assert.ok(Math.abs(a[i].hz - b[i].hz) < 1e-9);
    assert.ok(Math.abs(a[i].weight - b[i].weight) < 1e-10);
  }
});

test('demo renders three eight-second passages separated by actual silence', () => {
  assert.equal(typeof renderer.renderDemo, 'function', 'demo renderer has not been implemented');
  const bytes = renderer.renderDemo(1729);
  assert.equal(bytes.readUInt32LE(40), 26 * 44100 * 4);
  for (const at of [8.5, 17.5]) {
    const offset = 44 + Math.floor(at * 44100) * 4;
    assert.ok(bytes.subarray(offset, offset + 4096).every(byte => byte === 0));
  }
});

test('CLI rejects malformed or unbounded numeric inputs', () => {
  assert.equal(typeof renderer.parseArgs, 'function', 'CLI argument validation has not been implemented');
  const p = (seed, seconds) => renderer.parseArgs(['lock', seed, seconds, 'test.wav']);
  for (const seed of ['-1', 'Infinity', '4294967296', '10e1']) {
    assert.throws(() => p(seed, '2'), /seed/i);
  }
  for (const seconds of ['0', '61', 'NaN', '1e99', ' 2']) {
    assert.throws(() => p('1729', seconds), /seconds/i);
  }
  assert.throws(() => renderer.parseArgs(['unknown', '1729', '1', 'test.wav']), /preset/i);
  assert.deepEqual(p('4294967295', '1.5'), {
    preset: 'lock', seed: 4294967295, seconds: 1.5, output: 'test.wav',
  });
});

test('CLI produces a WAV through the entry point and refuses to overwrite it', t => {
  assert.ok(fs.existsSync(rendererPath), 'CLI has not been implemented');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'chord-ecology-render-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const output = path.join(dir, 'lock.wav');
  const run = () => spawnSync(process.execPath, [rendererPath, 'lock', '1729', '1', output], {
    encoding: 'utf8',
  });
  const first = run();
  assert.equal(first.status, 0, first.stderr);
  const saved = fs.readFileSync(output);
  assert.equal(saved.length, 176444);
  const duplicate = run();
  assert.notEqual(duplicate.status, 0);
  assert.match(duplicate.stderr, /already exists/i);
  assert.deepEqual(fs.readFileSync(output), saved);
});
