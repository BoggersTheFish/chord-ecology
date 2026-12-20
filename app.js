(() => {
  "use strict";

  const byId = (id) => document.getElementById(id);
  const PHASE_COLORS = ["#a9f2ce","#ffae9e","#c8abff","#f2db92","#8ed9f0","#fca7d4"];
  const PITCH_NAMES = ["C","C♯","D","E♭","E","F","F♯","G","A♭","A","B♭","B"];
  const PRESETS = {
    custom: "A loaded recipe supplies the starting graph, offsets and rates.",
    lock: "Positive links tend to hold voices together. Try nudging a voice and listen to what the network does next.",
    splay: "Repulsive links favour separation, making it possible to hear an arrangement spread out around the octave.",
    frustrated: "The links disagree on where to settle. Listen for the result of balancing incompatible interval preferences.",
    drift: "Voices move at different rates. Try stronger link pull and see which relationships hold."
  };
  const DT = 1 / 120;
  const FORMAT = "chord-ecology/1";
  const DEFAULT_SEED = 2718;
  const TAU = 2 * Math.PI;
  const clamp = (x, lo, hi) => Math.min(hi, Math.max(lo, x));
  const signedAngle = (x) => ((x + Math.PI) % TAU + TAU) % TAU - Math.PI;
  const wrap = (x) => (x % TAU + TAU) % TAU;
  const hz = (midi) => 440 * 2 ** ((midi - 69) / 12);
  const octaveWeight = (midi) => Math.abs(midi - 60) < 18 ? Math.cos(Math.PI * (midi - 60) / 36) ** 2 : 0;
  const voiceName = (i) => String.fromCharCode(65 + i);
  const bounded = (v, lo, hi) => typeof v === "number" && Number.isFinite(v) && v >= lo && v <= hi;

  function pitchText(midi) {
    const nearest = Math.round(midi);
    const cents = Math.round(100 * (midi - nearest));
    return { note: PITCH_NAMES[((nearest % 12) + 12) % 12], cents: cents === 0 ? "0¢" : (cents > 0 ? "+" : "−") + Math.abs(cents) + "¢" };
  }

  // Both rendering paths use the same compact three-octave amplitude envelope.
  // The integer octave index changes only when that partial has zero gain.
  function eachPartial(midi, visit) {
    for (let k = Math.ceil((42 - midi) / 12); k <= Math.floor((78 - midi) / 12); k++) {
      const pitch = midi + 12 * k, weight = octaveWeight(pitch);
      if (weight > 1e-8) visit(k, pitch, weight);
    }
  }

  function createAudio() {
    let ac = null, master = null, wave = null, banks = [], previous = [], unwrapped = [];
    let enabled = false;
    const normalizer = 1.5;
    function retire(partial) {
      const now = ac.currentTime;
      partial.gain.gain.setTargetAtTime(0, now, 0.025);
      partial.osc.stop(now + 0.16);
    }
    function clear() {
      if (ac) for (const bank of banks) for (const partial of bank.values()) retire(partial);
      banks = []; previous = []; unwrapped = [];
    }
    async function start() {
      if (!ac) {
        const Context = window.AudioContext || window.webkitAudioContext;
        if (!Context) throw new Error("This browser does not support Web Audio.");
        ac = new Context();
        master = ac.createGain();
        master.gain.value = 0;
        master.connect(ac.destination);
        wave = ac.createPeriodicWave(new Float32Array(3), new Float32Array([0, 0.82, 0.18]), { disableNormalization: true });
      }
      await ac.resume();
      if (ac.state !== "running") throw new Error("Audio was not activated. Try tapping again.");
      enabled = true;
    }
    function stop() {
      enabled = false;
      if (master) master.gain.setTargetAtTime(0, ac.currentTime, 0.025);
      clear();
    }
    function update(angles, tonic, volume) {
      if (!enabled || !ac || ac.state !== "running") return;
      if (banks.length !== angles.length) {
        clear();
        banks = angles.map(() => new Map());
        previous = angles.slice();
        unwrapped = angles.slice();
      }
      const now = ac.currentTime;
      master.gain.setTargetAtTime(0.20 * volume, now, 0.026);
      angles.forEach((theta, i) => {
        unwrapped[i] += signedAngle(theta - previous[i]);
        previous[i] = theta;
        // Bring unusually long-lived sessions back into a bounded octave
        // index range; discarded partials ramp out and restart quietly.
        if (Math.abs(unwrapped[i]) > 10000 * TAU) unwrapped[i] = wrap(unwrapped[i]);
        const midi = tonic + 12 * unwrapped[i] / TAU;
        const bank = banks[i], used = new Set();
        eachPartial(midi, (k, pitch, weight) => {
          used.add(k);
          let v = bank.get(k);
          if (!v) {
            const osc = ac.createOscillator(), gain = ac.createGain();
            osc.setPeriodicWave(wave);
            osc.frequency.value = hz(pitch);
            gain.gain.value = 0;
            osc.connect(gain).connect(master);
            osc.start(now);
            v = { osc, gain };
            bank.set(k, v);
          }
          v.osc.frequency.setTargetAtTime(hz(pitch), now, 0.026);
          v.gain.gain.setTargetAtTime(weight / (normalizer * angles.length), now, 0.028);
        });
        for (const [k, partial] of bank) {
          if (!used.has(k)) {
            retire(partial);
            bank.delete(k);
          }
        }
      });
    }
    return { start, stop, update, clear };
  }

  function renderWav(engine, config, start, tonic, pace, volume) {
    const rate = 24000, seconds = 8, count = seconds * rate;
    const steps = Math.ceil(seconds * pace / DT) + 1, n = config.n;
    const frames = [start.theta.slice()];
    let state = { theta: start.theta.slice(), t: start.t };
    for (let j = 1; j <= steps; j++) {
      const next = engine.step(state, config, DT);
      frames.push(next.theta.map((value, i) => frames[j - 1][i] + signedAngle(value - state.theta[i])));
      state = next;
    }

    // A phase per octave layer gives reproducible, click-free synthesis.
    const phases = Array.from({ length: n }, () => new Map());
    const out = new ArrayBuffer(44 + count * 2), d = new DataView(out);
    const chars = (offset, value) => {
      for (let j = 0; j < value.length; j++) d.setUint8(offset + j, value.charCodeAt(j));
    };
    chars(0, "RIFF"); d.setUint32(4, 36 + count * 2, true); chars(8, "WAVE");
    chars(12, "fmt "); d.setUint32(16, 16, true); d.setUint16(20, 1, true);
    d.setUint16(22, 1, true); d.setUint32(24, rate, true); d.setUint32(28, rate * 2, true);
    d.setUint16(32, 2, true); d.setUint16(34, 16, true); chars(36, "data");
    d.setUint32(40, count * 2, true);

    for (let s = 0; s < count; s++) {
      const frame = s * pace / (rate * DT), index = Math.floor(frame), fraction = frame - index;
      const left = frames[index], right = frames[index + 1];
      let mix = 0;
      for (let i = 0; i < n; i++) {
        const midi = tonic + (12 / TAU) * (left[i] + fraction * (right[i] - left[i]));
        eachPartial(midi, (k, pitch, gain) => {
          let phase = (phases[i].get(k) || 0) + TAU * hz(pitch) / rate;
          if (phase >= TAU) phase -= TAU;
          phases[i].set(k, phase);
          mix += gain * (0.82 * Math.sin(phase) + 0.18 * Math.sin(2 * phase));
        });
      }
      const fade = Math.min(1, s / (0.08 * rate), (count - 1 - s) / (0.23 * rate));
      const sample = clamp(mix * fade * 0.20 * volume / (1.5 * n), -1, 1);
      d.setInt16(44 + 2 * s, Math.round(32767 * sample), true);
    }
    return out;
  }

  function triggerDownload(name, payload, mime) {
    const url = URL.createObjectURL(new Blob([payload], { type: mime }));
    const link = document.createElement("a");
    link.href = url;
    link.download = name;
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 15000);
  }

  // Canvas sizes are in CSS pixels; the capped scale keeps text sharp
  // without allocating enormous textures on high-DPI phones.
  function canvasFrame(canvas) {
    const width = canvas.clientWidth, height = canvas.clientHeight, scale = Math.min(devicePixelRatio || 1, 2);
    if (canvas.width !== Math.round(width * scale) || canvas.height !== Math.round(height * scale)) {
      canvas.width = Math.round(width * scale);
      canvas.height = Math.round(height * scale);
    }
    const ctx = canvas.getContext("2d");
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    ctx.clearRect(0, 0, width, height);
    return { ctx, width, height };
  }
  function circle(ctx, x, y, radius) {
    ctx.beginPath(); ctx.arc(x, y, radius, 0, TAU);
  }
  function line(ctx, ax, ay, bx, by) {
    ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bx, by); ctx.stroke();
  }
  function layoutVoices(theta, cx, cy, radius) {
    // A radial lane is only for legibility when voices converge. Angle,
    // never radius, represents pitch class.
    const children = theta.map((_, i) => i);
    const head = (i) => children[i] === i ? i : head(children[i]);
    for (let i = 0; i < theta.length; i++) for (let j = 0; j < i; j++) {
      if (Math.abs(signedAngle(theta[i] - theta[j])) < 0.19) children[head(i)] = head(j);
    }
    return theta.map((angle, i) => {
      const group = children.map((_, j) => j).filter((j) => head(j) === head(i));
      const lane = group.length === 1 ? 0.78 : 0.34 + 0.56 * group.indexOf(i) / (group.length - 1);
      const phi = angle - Math.PI / 2;
      return { x: cx + radius * lane * Math.cos(phi), y: cy + radius * lane * Math.sin(phi) };
    });
  }

  function drawWheel(canvas, state, config, root, selected, compare) {
    const { ctx, width, height } = canvasFrame(canvas);
    if (!width || !height) return null;
    const cx = width / 2, cy = height / 2 - 7, radius = Math.min(width, height) / 2 - 25;
    const ink = compare ? "#c8a9ff" : "#a9f2ce";
    ctx.lineWidth = 1;
    for (const lane of [0.40, 0.62, 0.78, 1]) {
      ctx.strokeStyle = lane === 1 ? "#59496c" : "#30283e";
      circle(ctx, cx, cy, lane * radius); ctx.stroke();
    }
    for (let i = 0; i < 12; i++) {
      const a = i * TAU / 12 - Math.PI / 2, cos = Math.cos(a), sin = Math.sin(a);
      ctx.strokeStyle = "#30283e";
      line(ctx, cx + 0.24 * radius * cos, cy + 0.24 * radius * sin, cx + radius * cos, cy + radius * sin);
      ctx.strokeStyle = i === 0 ? ink : "#6f5e81";
      ctx.lineWidth = i === 0 ? 2 : 1;
      line(ctx, cx + radius * cos, cy + radius * sin, cx + (radius + 5) * cos, cy + (radius + 5) * sin);
      ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.font = (i === 0 ? "700 " : "500 ") + (width < 410 ? "10px" : "12px") + " system-ui,sans-serif";
      ctx.fillStyle = i === 0 ? ink : "#cbbad7";
      ctx.fillText(PITCH_NAMES[(root + i) % 12], cx + (radius + 14) * cos, cy + (radius + 14) * sin);
    }

    const dots = layoutVoices(state.theta, cx, cy, radius);
    const maxW = Math.max(...config.edges.map((e) => e.w), 1);
    const selectedEdges = config.edges.filter((e) => e.w > 0 && (e.i === selected || e.j === selected))
      .slice().sort((a, b) => b.w - a.w).slice(0, width < 420 ? 1 : 2);
    for (const edge of config.edges) {
      if (edge.w <= 0) continue;
      const a = dots[edge.i], b = dots[edge.j], highlight = selectedEdges.includes(edge);
      ctx.strokeStyle = highlight ? ink : "#8b70ac";
      ctx.globalAlpha = (highlight ? 0.72 : 0.30) * (0.42 + 0.58 * (edge.w / maxW));
      ctx.lineWidth = (highlight ? 1.4 : 0.9) + 2.5 * edge.w / maxW;
      line(ctx, a.x, a.y, b.x, b.y);
    }
    ctx.globalAlpha = 1;
    for (const edge of selectedEdges) {
      const a = dots[edge.i], b = dots[edge.j];
      if (Math.hypot(a.x - b.x, a.y - b.y) < 50) continue;
      const t = edge.i === selected ? 0.53 : 0.47, x = a.x + (b.x - a.x) * t, y = a.y + (b.y - a.y) * t;
      const semitones = Math.abs(signedAngle(state.theta[edge.i] - state.theta[edge.j])) * 12 / TAU;
      const label = semitones.toFixed(1) + " st";
      ctx.font = "600 10px ui-monospace,monospace";
      ctx.textBaseline = "middle"; ctx.textAlign = "center";
      const w = ctx.measureText(label).width + 9;
      ctx.fillStyle = "#151023"; ctx.fillRect(x - w / 2, y - 8, w, 16);
      ctx.fillStyle = ink; ctx.fillText(label, x, y);
    }
    for (let i = 0; i < dots.length; i++) {
      const { x, y } = dots[i], color = PHASE_COLORS[i];
      if (i === selected) {
        ctx.lineWidth = 1.3; ctx.strokeStyle = color;
        circle(ctx, x, y, 14); ctx.stroke();
      }
      ctx.fillStyle = color;
      circle(ctx, x, y, 10); ctx.fill();
      ctx.textBaseline = "middle"; ctx.textAlign = "center";
      ctx.font = "750 11px ui-monospace,monospace"; ctx.fillStyle = "#160e20";
      ctx.fillText(voiceName(i), x, y + 0.2);
    }
    return { dots, cx, cy };
  }

  function drawTrace(canvas, history, current) {
    const { ctx, width, height } = canvasFrame(canvas);
    if (!width || !height) return;
    const top = 8, bottom = height - 9, left = 27, right = width - 5;
    const horizon = 12, x0 = Math.max(0, current - horizon), x1 = Math.max(horizon, current);
    const projectX = (s) => left + (right - left) * clamp((s - x0) / (x1 - x0), 0, 1);
    const projectY = (v) => bottom - (bottom - top) * clamp(v, 0, 1);
    ctx.lineWidth = 1; ctx.strokeStyle = "#3a2f4e"; ctx.fillStyle = "#aa9abf";
    ctx.font = "10px ui-monospace,monospace"; ctx.textAlign = "left"; ctx.textBaseline = "middle";
    for (const mark of [0, 0.5, 1]) {
      const y = projectY(mark);
      line(ctx, left, y, right, y);
      ctx.fillText(mark.toFixed(1), 1, y);
    }
    for (const [key, color] of [["a", "#a9f2ce"], ["b", "#c8a9ff"]]) {
      let started = false;
      ctx.beginPath(); ctx.lineWidth = 1.8; ctx.strokeStyle = color;
      if (key === "b") ctx.setLineDash([4, 3]);
      for (const point of history) {
        if (point.t < x0) continue;
        const x = projectX(point.t), y = projectY(point[key]);
        if (started) ctx.lineTo(x, y);
        else { ctx.moveTo(x, y); started = true; }
      }
      ctx.stroke(); ctx.setLineDash([]);
      const last = history[history.length - 1];
      if (last) {
        ctx.fillStyle = color;
        circle(ctx, projectX(last.t), projectY(last[key]), 2.6); ctx.fill();
      }
    }
  }

  function init() {
    const engine = window.ChordEngine;
    if (!engine) {
      byId("notice").textContent = "The dynamics engine could not load. Open the self-contained build, or keep all source files in the same folder.";
      for (const id of ["play", "listen", "reset", "save", "wav", "nudge"]) byId(id).disabled = true;
      return;
    }

    const el = Object.fromEntries([
      "wheel", "trace", "clock", "networkLabel", "monitorA", "monitorB", "voices", "voice",
      "nudge", "play", "listen", "reset", "seedForm", "seed", "tonic", "coupling", "couplingVal",
      "harmonic", "harmonicVal", "pace", "paceVal", "volume", "volumeVal", "presetDescription",
      "readNetwork", "order", "spread", "energy", "save", "load", "wav", "notice"
    ].map((id) => [id, byId(id)]));
    const presetButtons = Array.from(document.querySelectorAll("[data-preset]"));
    const audio = createAudio();
    let championship = null;
    const extensions = window.ChampionshipEngine;
    const selectionSeed = () => (seed ^ 0x9e3779b9) >>> 0;

    let preset = "frustrated", seed = DEFAULT_SEED, tonic = 48, pace = 1, volume = 0.35, monitor = "A";
    let aConfig, bConfig, aState, bState, history, voiceFields, selected = 0, lastSample = 0;
    let running = false, listening = false, busyAudio = false, dirty = true, soundDirty = true, lastPaint = 0;
    let lastTick = null, accumulator = 0, hit = null, drag = null;
    const notice = (value) => { el.notice.textContent = value; };
    const current = () => monitor === "A" ? [aConfig, aState] : [bConfig, bState];

    function controls() {
      el.play.innerText = running ? "Pause motion" : "Start motion";
      el.play.setAttribute("aria-pressed", String(running));
      el.listen.innerText = listening ? "Mute sound" : "Enable sound";
      el.listen.setAttribute("aria-pressed", String(listening));
      el.monitorA.setAttribute("aria-pressed", String(monitor === "A"));
      el.monitorB.setAttribute("aria-pressed", String(monitor === "B"));
      el.networkLabel.textContent = monitor === "A" ? "A / ORIGINAL" : "B / SCRAMBLED";
      el.readNetwork.textContent = monitor;
      const sameWiring = aConfig.edges.every((edge, i) => edge.w === bConfig.edges[i]?.w && edge.lag === bConfig.edges[i]?.lag);
      el.presetDescription.textContent = PRESETS[preset] + (sameWiring ? " A and B have the same links here." : "");
      for (const button of presetButtons) button.setAttribute("aria-pressed", String(button.dataset.preset === preset));
      el.seed.value = String(seed);
      el.tonic.value = String(tonic);
      el.coupling.value = String(aConfig.coupling);
      el.harmonic.value = String(aConfig.harmonic);
      el.pace.value = String(pace);
      el.volume.value = String(Math.round(volume * 100));
      updateSliderValues();
      championship?.transport(running, listening);
    }
    function updateSliderValues() {
      el.couplingVal.value = aConfig.coupling.toFixed(2);
      el.harmonicVal.value = aConfig.harmonic.toFixed(2);
      el.paceVal.value = pace.toFixed(2) + "×";
      el.volumeVal.value = Math.round(volume * 100) + "%";
    }
    function makeVoiceFields(n) {
      el.voice.replaceChildren();
      el.voices.replaceChildren();
      el.voices.style.setProperty("--voice-count", n);
      voiceFields = [];
      selected = clamp(selected, 0, n - 1);
      for (let i = 0; i < n; i++) {
        const option = document.createElement("option");
        option.value = String(i); option.textContent = "Voice " + voiceName(i);
        el.voice.append(option);
        const card = document.createElement("div");
        card.className = "voice-card"; card.style.setProperty("--voice-color", PHASE_COLORS[i]);
        const badge = document.createElement("span"), note = document.createElement("strong"), cents = document.createElement("span");
        badge.textContent = voiceName(i);
        card.append(badge, note, cents); el.voices.append(card);
        voiceFields.push({ note, cents });
      }
      el.voice.value = String(selected);
    }
    function sample() {
      const entry = { t: aState.t, a: engine.metrics(aState, aConfig).order, b: engine.metrics(bState, bConfig).order };
      if (history.length && Math.abs(history.at(-1).t - entry.t) < 1e-8) history[history.length - 1] = entry;
      else history.push(entry);
      if (history.length > 300) history.shift();
      lastSample = aState.t;
    }
    function resetHistory() { history = []; sample(); }
    function install(nextPreset, nextSeed) {
      const primary = engine.makeConfig(nextPreset, nextSeed);
      const control = engine.shuffleConfig(primary, (nextSeed ^ 0x9e3779b9) >>> 0);
      preset = nextPreset; seed = nextSeed;
      aConfig = primary; bConfig = control;
      resetBoth();
    }
    function installConfig(primary, label) {
      engine.validateConfig(primary);
      aConfig = primary; seed = primary.seed; preset = "custom";
      bConfig = engine.shuffleConfig(primary, selectionSeed());
      monitor = "A";
      resetBoth();
      notice(label + " loaded. Both networks start from the same pitches.");
    }
    function editLink(i, j, patch) {
      if (!extensions) throw new Error("The link editor module is unavailable.");
      const changed = extensions.editEdge(aConfig, i, j, patch);
      aConfig = changed;
      bConfig = engine.shuffleConfig(changed, selectionSeed());
      resetBoth();
      notice("Link " + (patch ? "updated" : "removed") + ". Matched A and B restarted.");
    }
    function snapshot() {
      return { aConfig, bConfig, aState, bState, monitor, tonic, volume };
    }
    async function stageTransport() {
      if (busyAudio) return;
      busyAudio = true;
      try {
        if (running || listening) {
          running = false; listening = false; lastTick = null; audio.stop(); sample();
        } else {
          await audio.start();
          running = true; listening = true; lastTick = null; soundDirty = true;
        }
      } catch (error) { audio.stop(); listening = false; notice(error.message); }
      finally { busyAudio = false; controls(); dirty = true; }
    }
    function resetBoth() {
      aState = engine.createState(aConfig); bState = engine.createState(bConfig);
      // A meaningful wiring control shares exactly the same initial phases.
      bState = { ...bState, theta: aState.theta.slice(), t: aState.t };
      running = false; lastTick = null; accumulator = 0;
      if (championship && listening) { audio.stop(); listening = false; }
      audio.clear(); makeVoiceFields(aConfig.n); resetHistory(); controls();
      championship?.reset(aConfig);
      dirty = true;
    }
    function refresh(now) {
      const [cfg, st] = current();
      hit = drawWheel(el.wheel, st, cfg, tonic, selected, monitor === "B");
      drawTrace(el.trace, history, st.t);
      if (now - lastPaint > 66 || !running) {
        const value = engine.metrics(st, cfg);
        el.clock.textContent = st.t.toFixed(2);
        el.order.textContent = value.order.toFixed(2);
        el.spread.textContent = value.spread.toFixed(2);
        el.energy.textContent = value.energy.toFixed(2);
        st.theta.forEach((theta, i) => {
          const p = pitchText(engine.note(theta, tonic));
          voiceFields[i].note.textContent = p.note;
          voiceFields[i].cents.textContent = p.cents;
        });
        lastPaint = now;
      }
      championship?.paint(cfg, st, monitor);
      dirty = false;
    }
    function frame(now) {
      if (lastTick !== null && running) {
        accumulator += Math.min(0.10, (now - lastTick) / 1000) * pace;
        while (accumulator >= DT) {
          const previous = monitor === "A" ? aState : bState;
          aState = engine.step(aState, aConfig, DT); bState = engine.step(bState, bConfig, DT);
          if (championship) championship.step(previous, ...current());
          accumulator -= DT;
          if (aState.t - lastSample >= 0.066) sample();
        }
        dirty = true;
      }
      const changed = dirty;
      if (changed) refresh(now);
      if (listening && (changed || soundDirty)) audio.update(current()[1].theta, tonic, volume);
      soundDirty = false;
      lastTick = now;
      requestAnimationFrame(frame);
    }
    function selectNetwork(next) {
      if (monitor === next) return;
      monitor = next;
      // Keep the oscillator banks when A/B changes. They ramp to the
      // new pitches without an abrupt stop or reload of the simulation.
      championship?.clearTrails();
      controls(); dirty = true;
    }
    function changeVoice(i, delta) {
      championship?.clearTrails();
      for (const st of [aState, bState]) st.theta[i] = engine.wrap(st.theta[i] + delta);
      sample();
      dirty = true;
    }
    function pointerPosition(event) {
      const rect = el.wheel.getBoundingClientRect();
      return { x: event.clientX - rect.left, y: event.clientY - rect.top };
    }
    function setSelected(i) {
      selected = i; el.voice.value = String(i); dirty = true;
    }
    function validState(raw, n) {
      if (!raw || !bounded(raw.t, 0, 1e8) || !Array.isArray(raw.theta) || raw.theta.length !== n ||
          !raw.theta.every((phase) => bounded(phase, -1e6, 1e6))) throw new Error("Invalid phase state.");
      return { t: raw.t, theta: raw.theta.map(engine.wrap) };
    }
    function cleanConfig(raw) {
      if (!raw || typeof raw !== "object") throw new Error("Missing network.");
      const { n, theta, omega, edges, coupling, harmonic, seed: cfgSeed } = raw;
      const config = { n, theta, omega, edges, coupling, harmonic, seed: cfgSeed };
      engine.validateConfig(config);
      return { ...config, edges: edges.map(({ i, j, w, lag }) => ({ i, j, w, lag })) };
    }
    function isMatched(primary, control, seed) {
      if (primary.n !== control.n || primary.seed !== seed || control.seed !== seed ||
          primary.coupling !== control.coupling || primary.harmonic !== control.harmonic ||
          !primary.theta.every((phase, i) => Math.abs(signedAngle(phase - control.theta[i])) < 1e-9) ||
          !primary.omega.every((rate, i) => rate === control.omega[i])) return false;
      // Graph topology stays fixed. The control only reassigns whole
      // (strength, offset) pairs to the same oriented slots.
      const topology = ({ edges }) => JSON.stringify(edges.map(({ i, j }) => i + ":" + j).sort());
      const parameters = ({ edges }) => JSON.stringify(edges.map(({ w, lag }) => JSON.stringify([w, lag])).sort());
      return topology(primary) === topology(control) && parameters(primary) === parameters(control);
    }

    el.play.addEventListener("click", () => {
      running = !running; lastTick = null; controls(); dirty = true;
      if (!running) sample();
    });
    el.listen.addEventListener("click", async () => {
      if (busyAudio) return;
      busyAudio = true;
      el.listen.disabled = true;
      try {
        if (listening) { audio.stop(); listening = false; }
        else { await audio.start(); listening = true; soundDirty = true; }
      } catch (error) { audio.stop(); listening = false; notice(error.message); }
      finally { busyAudio = false; el.listen.disabled = false; controls(); }
    });
    el.reset.addEventListener("click", () => { notice(""); resetBoth(); });
    el.monitorA.addEventListener("click", () => selectNetwork("A"));
    el.monitorB.addEventListener("click", () => selectNetwork("B"));
    for (const button of presetButtons) button.addEventListener("click", () => { notice(""); install(button.dataset.preset, seed); });
    el.seedForm.addEventListener("submit", (event) => {
      event.preventDefault();
      const next = el.seed.valueAsNumber;
      if (!Number.isInteger(next) || !bounded(next, 0, 0xffffffff)) { notice("Use a whole-number seed between 0 and 4,294,967,295."); return; }
      if (preset === "custom") installConfig({ ...aConfig, seed: next }, "Current recipe");
      else install(preset, next);
      notice("Both networks reset to seed " + next + ".");
    });
    for (const parameter of ["coupling", "harmonic"]) {
      el[parameter].addEventListener("input", () => {
        const value = el[parameter].valueAsNumber;
        aConfig = { ...aConfig, [parameter]: value }; bConfig = { ...bConfig, [parameter]: value };
        championship?.clearTrails();
        updateSliderValues(); sample(); dirty = true;
      });
    }
    for (let i = 0; i < 12; i++) {
      const option = document.createElement("option");
      option.value = String(48 + i); option.textContent = PITCH_NAMES[i];
      el.tonic.append(option);
    }
    el.tonic.addEventListener("change", () => { tonic = Number(el.tonic.value); dirty = true; });
    el.pace.addEventListener("input", () => { pace = el.pace.valueAsNumber; updateSliderValues(); });
    el.volume.addEventListener("input", () => { volume = el.volume.valueAsNumber / 100; updateSliderValues(); soundDirty = true; });
    el.voice.addEventListener("change", () => setSelected(Number(el.voice.value)));
    el.nudge.addEventListener("click", () => changeVoice(selected, TAU / 12));
    el.wheel.addEventListener("pointerdown", (event) => {
      if (!hit || event.button !== 0) return;
      const point = pointerPosition(event);
      let i = -1, best = 23;
      hit.dots.forEach((dot, j) => {
        const d = Math.hypot(point.x - dot.x, point.y - dot.y);
        if (d < best) { i = j; best = d; }
      });
      if (i < 0) return;
      const angle = Math.atan2(point.y - hit.cy, point.x - hit.cx);
      drag = { i, pointer: event.pointerId, angle };
      setSelected(i);
      el.wheel.setPointerCapture(event.pointerId);
    });
    el.wheel.addEventListener("pointermove", (event) => {
      if (!drag || drag.pointer !== event.pointerId || !hit) return;
      const point = pointerPosition(event), dx = point.x - hit.cx, dy = point.y - hit.cy;
      if (Math.hypot(dx, dy) < 13) return;
      const next = Math.atan2(dy, dx);
      changeVoice(drag.i, signedAngle(next - drag.angle));
      drag.angle = next;
    });
    for (const event of ["pointerup", "pointercancel", "lostpointercapture"]) el.wheel.addEventListener(event, () => { drag = null; });
    window.addEventListener("resize", () => { dirty = true; });
    document.addEventListener("visibilitychange", () => {
      lastTick = null;
      if (document.hidden && listening) {
        audio.stop(); listening = false; controls();
      }
    });
    if ("ResizeObserver" in window) new ResizeObserver(() => { dirty = true; }).observe(el.wheel);

    el.save.addEventListener("click", () => {
      const data = {
        format: FORMAT, preset, seed, tonic, pace, volume, monitor,
        baseline: { config: aConfig, state: aState }, control: { config: bConfig, state: bState }
      };
      triggerDownload("chord-ecology-" + seed + ".json", JSON.stringify(data, null, 2) + "\n", "application/json");
      notice("Session saved. Load it later to continue from this exact state.");
    });
    el.load.addEventListener("change", async () => {
      const file = el.load.files?.[0];
      if (!file) return;
      try {
        if (file.size > 65536) throw new Error("Session files must be under 64 KB.");
        const raw = JSON.parse(await file.text());
        if (!raw || raw.format !== FORMAT || !Object.hasOwn(PRESETS, raw.preset) || !Number.isInteger(raw.seed) ||
            !bounded(raw.seed, 0, 0xffffffff) || !Number.isInteger(raw.tonic) || !bounded(raw.tonic, 48, 59) ||
            !bounded(raw.pace, 0.25, 2) || !bounded(raw.volume, 0, 1) || !["A", "B"].includes(raw.monitor)) {
          throw new Error("This is not a supported session file.");
        }
        const primary = cleanConfig(raw.baseline?.config), control = cleanConfig(raw.control?.config);
        const first = validState(raw.baseline.state, primary.n), second = validState(raw.control.state, control.n);
        if (Math.abs(first.t - second.t) > 1e-7 || !isMatched(primary, control, raw.seed)) {
          throw new Error("The saved control must match the original except for link assignment and current phases.");
        }
        aConfig = primary; bConfig = control; aState = first; bState = second;
        ({ preset, seed, tonic, pace, volume, monitor } = raw);
        running = false; lastTick = null; accumulator = 0;
        if (championship && listening) { audio.stop(); listening = false; }
        audio.clear(); makeVoiceFields(aConfig.n); resetHistory(); controls(); dirty = true;
        championship?.reset(aConfig);
        notice("Session loaded. Start motion to continue.");
      } catch (error) { notice("Could not load session. " + (error.message || "The file is invalid.")); }
      finally { el.load.value = ""; }
    });
    el.wav.addEventListener("click", () => {
      const [cfg, state] = current();
      const snapshot = { theta: state.theta.slice(), t: state.t };
      const capture = { name: "chord-ecology-" + monitor.toLowerCase() + "-" + seed + ".wav", tonic, pace, volume };
      el.wav.disabled = true; notice("Rendering eight seconds from the selected network…");
      setTimeout(() => {
        try {
          const wav = renderWav(engine, cfg, snapshot, capture.tonic, capture.pace, capture.volume);
          triggerDownload(capture.name, wav, "audio/wav");
          notice(capture.volume === 0 ? "WAV saved at zero volume." : "WAV saved from the selected state.");
        } catch (error) { notice("Could not render the WAV. " + (error.message || "")); }
        finally { el.wav.disabled = false; }
      }, 15);
    });

    if (window.ChampionshipUI) {
      championship = window.ChampionshipUI.mount({
        snapshot, installConfig, editLink, stageTransport, notice,
        stopStage() {
          running = false; listening = false; lastTick = null;
          audio.stop(); controls(); dirty = true;
        },
        redraw() { dirty = true; }
      });
    }
    install(preset, seed);
    requestAnimationFrame(frame);
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init, { once: true });
  else init();
})();
