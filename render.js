#!/usr/bin/env node
'use strict';

// A dependency-free offline version of the browser instrument's pitch mapping.
const fs = require('node:fs');

const SAMPLE_RATE = 44100;
const SIM_RATE = 120;
const ROOT_MIDI = 48;
const TAU = 2 * Math.PI;
const MIN_MIDI = 42;
const MAX_MIDI = 78;
const CENTER_MIDI = 60;
const PRESETS = new Set(['lock', 'splay', 'frustrated', 'drift']);
const DEMO_ORDER = ['lock', 'splay', 'drift'];
const DEMO_SEED = 1729;
const FRAMES_PER_PASSAGE = 8 * SAMPLE_RATE;
const BYTES_PER_FRAME = 4;

const help = [
  'Chord Ecology offline renderer (44.1 kHz, 16-bit stereo PCM)',
  '  node render.js <lock|splay|frustrated|drift> <seed> <seconds> <output.wav>',
  '  node render.js demo <output.wav>',
  'Seed: 0–4294967295. Duration: 1–60 seconds. Existing files are not overwritten.',
  'Demo: 8 seconds each of lock, splay and drift, with 1-second gaps (seed 1729).',
].join('\n');

function validateRender(preset, seed, seconds) {
  if (!PRESETS.has(preset)) throw new Error('Unknown preset: choose lock, splay, frustrated or drift.');
  if (!Number.isInteger(seed) || seed < 0 || seed > 0xffffffff) {
    throw new Error('Seed must be an integer from 0 to 4294967295.');
  }
  if (!Number.isFinite(seconds) || seconds < 1 || seconds > 60) {
    throw new Error('Seconds must be a number from 1 to 60.');
  }
}

function parseArgs(args) {
  if (args.length === 1 && ['--help', '-h'].includes(args[0])) return { help: true };
  const isDemo = args[0] === 'demo';
  if (args.length !== (isDemo ? 2 : 4)) throw new Error('Wrong number of arguments.');
  const output = args.at(-1);
  if (!/\.wav$/i.test(output)) throw new Error('Output must have a .wav extension.');
  if (isDemo) return { demo: true, output };

  const [preset, rawSeed, rawSeconds] = args;
  if (!/^\d+$/.test(rawSeed)) throw new Error('Seed must be written as an unsigned integer.');
  if (!/^\d+(?:\.\d+)?$/.test(rawSeconds)) throw new Error('Seconds must be written as a decimal number.');
  const seed = Number(rawSeed);
  const seconds = Number(rawSeconds);
  validateRender(preset, seed, seconds);
  return { preset, seed, seconds, output };
}

function allocateWav(frames) {
  const payloadBytes = frames * BYTES_PER_FRAME;
  const wav = Buffer.alloc(payloadBytes + 44);
  wav.write('RIFF', 0);
  wav.writeUInt32LE(payloadBytes + 36, 4);
  wav.write('WAVEfmt ', 8);
  wav.writeUInt32LE(16, 16); // PCM fmt chunk length.
  wav.writeUInt16LE(1, 20);  // PCM format.
  wav.writeUInt16LE(2, 22);  // Left and right.
  wav.writeUInt32LE(SAMPLE_RATE, 24);
  wav.writeUInt32LE(SAMPLE_RATE * BYTES_PER_FRAME, 28);
  wav.writeUInt16LE(BYTES_PER_FRAME, 32);
  wav.writeUInt16LE(16, 34);
  wav.write('data', 36);
  wav.writeUInt32LE(payloadBytes, 40);
  return wav;
}

function hzFor(midi) {
  return 440 * 2 ** ((midi - 69) / 12);
}

// Integer octave identifiers are relative to the continuous phase, not to a
// wrapped pitch class. After crossing the seam, surviving partials keep phase.
function shepardTones(octaves) {
  if (!Number.isFinite(octaves)) throw new Error('Pitch must be finite.');
  const midi = ROOT_MIDI + 12 * octaves;
  const tones = [];
  const first = Math.floor((MIN_MIDI - midi) / 12) + 1;
  const last = Math.ceil((MAX_MIDI - midi) / 12) - 1;
  // Three octaves are audible. Fixed loop limit also bounds bad direct calls.
  for (let i = 0; i < 3 && first + i <= last; i++) {
    const id = first + i;
    const pitch = midi + 12 * id;
    const weight = Math.cos(Math.PI * (pitch - CENTER_MIDI) / (MAX_MIDI - MIN_MIDI)) ** 2;
    tones.push({ id, hz: hzFor(pitch), weight });
  }
  return tones;
}

function preparePartials(voice, targetOctaves, blockLength) {
  const from = new Map(shepardTones(voice.octaves).map(tone => [tone.id, tone]));
  const to = new Map(shepardTones(targetOctaves).map(tone => [tone.id, tone]));
  return Array.from(new Set([...from.keys(), ...to.keys()]), id => {
    const before = from.get(id) || { hz: hzFor(ROOT_MIDI + 12 * (voice.octaves + id)), weight: 0 };
    const after = to.get(id) || { hz: hzFor(ROOT_MIDI + 12 * (targetOctaves + id)), weight: 0 };
    return {
      id,
      keep: to.has(id),
      phase: voice.phases.get(id) || 0,
      angularStep: before.hz * TAU / SAMPLE_RATE,
      stepChange: (after.hz - before.hz) * TAU / (SAMPLE_RATE * blockLength),
      weight: before.weight,
      weightChange: (after.weight - before.weight) / blockLength,
    };
  });
}

function fade(frame, length) {
  const attack = 0.080 * SAMPLE_RATE;
  const release = 0.230 * SAMPLE_RATE;
  const position = Math.min(1, frame / attack, (length - 1 - frame) / release);
  return position >= 1 ? 1 : 0.5 - 0.5 * Math.cos(Math.PI * position);
}

function renderPreset(preset, seed, seconds) {
  validateRender(preset, seed, seconds);
  // Lazy import keeps argument errors and --help independent from synthesis.
  const engine = require('./engine.js');
  const config = engine.makeConfig(preset, seed);
  let state = engine.createState(config);
  const frames = Math.round(seconds * SAMPLE_RATE);
  const wav = allocateWav(frames);
  const voices = state.theta.map((theta, i) => {
    const fraction = i / Math.max(1, state.theta.length - 1);
    const panAngle = (0.26 + 0.48 * fraction) * Math.PI / 2;
    const wrapped = (engine.note(theta, ROOT_MIDI) - ROOT_MIDI) / 12;
    return {
      wrapped,
      octaves: wrapped,
      left: Math.cos(panAngle),
      right: Math.sin(panAngle),
      phases: new Map(),
    };
  });
  const scale = 0.26 * 32767 / (1.5 * voices.length);
  let start = 0;
  let tick = 1;

  while (start < frames) {
    state = engine.step(state, config, 1 / SIM_RATE);
    const end = Math.min(frames, Math.round(tick * SAMPLE_RATE / SIM_RATE));
    const length = end - start;
    const blocks = voices.map((voice, i) => {
      const nextWrapped = (engine.note(state.theta[i], ROOT_MIDI) - ROOT_MIDI) / 12;
      const delta = nextWrapped - voice.wrapped;
      // Sampling many times faster than phase motion makes the shortest
      // angular increment the unambiguous change of pitch class.
      const fullTarget = voice.octaves + delta - Math.round(delta);
      const fullLength = Math.round(tick * SAMPLE_RATE / SIM_RATE) - start;
      const targetOctaves = voice.octaves + (fullTarget - voice.octaves) * length / fullLength;
      const partials = preparePartials(voice, targetOctaves, length);
      voice.wrapped = nextWrapped;
      voice.octaves = targetOctaves;
      return partials;
    });

    for (let frame = start; frame < end; frame++) {
      let left = 0;
      let right = 0;
      for (let i = 0; i < voices.length; i++) {
        let mono = 0;
        for (const partial of blocks[i]) {
          mono += partial.weight *
            (0.82 * Math.sin(partial.phase) + 0.18 * Math.sin(2 * partial.phase));
          partial.phase += partial.angularStep;
          if (partial.phase >= TAU) partial.phase -= TAU;
          partial.angularStep += partial.stepChange;
          partial.weight += partial.weightChange;
        }
        left += mono * voices[i].left;
        right += mono * voices[i].right;
      }
      const gain = scale * fade(frame, frames);
      const byte = 44 + frame * BYTES_PER_FRAME;
      wav.writeInt16LE(Math.round(left * gain), byte);
      wav.writeInt16LE(Math.round(right * gain), byte + 2);
    }
    for (let i = 0; i < voices.length; i++) {
      const phases = voices[i].phases;
      phases.clear();
      for (const partial of blocks[i]) {
        if (partial.keep) phases.set(partial.id, partial.phase);
      }
    }
    start = end;
    tick++;
  }
  return wav;
}

function renderDemo(seed = DEMO_SEED) {
  const frames = DEMO_ORDER.length * FRAMES_PER_PASSAGE + (DEMO_ORDER.length - 1) * SAMPLE_RATE;
  const wav = allocateWav(frames);
  for (let i = 0; i < DEMO_ORDER.length; i++) {
    const part = renderPreset(DEMO_ORDER[i], seed, FRAMES_PER_PASSAGE / SAMPLE_RATE);
    const offset = 44 + i * (FRAMES_PER_PASSAGE + SAMPLE_RATE) * BYTES_PER_FRAME;
    part.copy(wav, offset, 44);
  }
  return wav;
}

if (require.main === module) {
  try {
    const args = parseArgs(process.argv.slice(2));
    if (args.help) {
      console.log(help);
    } else {
      // Avoid a long synthesis pass for the common accidental overwrite.
      // 'wx' below also protects against any file created during rendering.
      if (fs.existsSync(args.output)) throw new Error('Output already exists; choose a new file.');
      const bytes = args.demo ? renderDemo() : renderPreset(args.preset, args.seed, args.seconds);
      fs.writeFileSync(args.output, bytes, { flag: 'wx' });
      console.log(`Wrote ${args.output} (${((bytes.length - 44) / (4 * SAMPLE_RATE)).toFixed(3)} seconds).`);
    }
  } catch (err) {
    const message = err.code === 'EEXIST' ? 'Output already exists; choose a new file.' : err.message;
    console.error(`${message}\n\n${help}`);
    process.exitCode = 1;
  }
}

module.exports = { parseArgs, shepardTones, renderPreset, renderDemo };
