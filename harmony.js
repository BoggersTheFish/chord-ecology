/* Chord Ecology / HARMONY: deterministic phase-to-sound instrument. */
(function (factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else globalThis.ChordHarmony = api;
})(function () {
  'use strict';
  const TAU = 2 * Math.PI;
  const SCALE = [0, 3, 5, 7, 10, 12]; // D minor pentatonic at the default root.
  const wrap = x => ((x % TAU) + TAU) % TAU;
  const shortest = x => x >= Math.PI ? x - TAU : (x < -Math.PI ? x + TAU : x);
  const clamp = (x, lo, hi) => Math.max(lo, Math.min(x, hi));
  const hertz = note => 440 * 2 ** ((note - 69) / 12);
  const pitch = x => {
    const s = 12 * wrap(x) / TAU;
    return SCALE.reduce((a, b) => Math.abs(b - s) < Math.abs(a - s) ? b : a);
  };

  function validate(frames) {
    if (!Array.isArray(frames) || frames.length < 2 || frames.length > 30001)
      throw new RangeError('pass 2–30001 frames');
    const count = frames[0]?.theta?.length;
    if (!(count >= 3 && count <= 6)) throw new RangeError('pass 3–6 phase voices');
    for (let k = 0; k < frames.length; k++) {
      const cur = frames[k];
      if (!Number.isFinite(cur?.t) || !Array.isArray(cur.theta) || cur.theta.length !== count)
        throw new TypeError('frames must have finite t and a fixed theta array');
      for (let j = 0; j < count; j++)
        if (!Number.isFinite(cur.theta[j]) || cur.theta[j] < 0 || cur.theta[j] >= TAU)
          throw new TypeError('theta must be finite, wrapped radians [0,2π)');
      if (k && !(cur.t > frames[k - 1].t && cur.t - frames[k - 1].t <= 1 / 120 + 1e-10))
        throw new RangeError('frame spacing must be positive and ≤ 1/120 model units');
    }
    return count;
  }

  // Half-open segment (a,b]; interpolating the nearest per-voice lift is
  // unambiguous under the baseline RK engine limits with dt <= 1/120.
  function emit(a, b, spacing, point) {
    if (a === b) return;
    const dir = Math.sign(b - a);
    let k = dir > 0 ? Math.floor(a / spacing) + 1 : Math.ceil(a / spacing) - 1;
    while (dir > 0 ? k * spacing <= b : k * spacing >= b) {
      point((k * spacing - a) / (b - a), k, dir);
      k += dir;
    }
  }

  function eventScore(frames, n) {
    const events = [];
    for (let k = 1; k < frames.length; k++) {
      const a = frames[k - 1], b = frames[k];
      const d = a.theta.map((v, i) => shortest(b.theta[i] - v));
      if (d.some(x => Math.abs(x) > 1.04)) throw new RangeError('phase jump exceeds baseline frame bound');
      const t = f => a.t + f * (b.t - a.t);
      const note = (i, f) => pitch(a.theta[i] + f * d[i]);
      // Bass: anchor rotations to the two halves of the absolute compass.
      emit(a.theta[0], a.theta[0] + d[0], Math.PI,
        (f, boundary, direction) => events.push({t:t(f), kind:'bass', voice:0, tone:note(0, f), accent:Math.abs(boundary % 2), direction}));
      // Hats: each voice crossing a corner relative to voice 0. Separate
      // lanes remain separate; there is no quantization to elapsed time.
      for (let i = 1; i < n; i++) {
        const from = a.theta[i] - a.theta[0], to = from + d[i] - d[0];
        emit(from, to, Math.PI / 2, (f, boundary, direction) => events.push({
          t:t(f), kind:'tick', voice:i, tone:note(i, f), accent:Math.abs(boundary % 2), direction,
        }));
      }
    }
    return events.sort((a,b) => a.t-b.t || a.voice-b.voice);
  }

  function score(frames) {
    return eventScore(frames, validate(frames));
  }

  function encode(left, right, rate) {
    const bytes = new Uint8Array(44 + 4 * left.length), v = new DataView(bytes.buffer);
    const name = (p,s) => {for(let i=0;i<s.length;i++) bytes[p+i]=s.charCodeAt(i);};
    name(0,'RIFF'); v.setUint32(4,bytes.length-8,true); name(8,'WAVE');
    name(12,'fmt '); v.setUint32(16,16,true); v.setUint16(20,1,true);
    v.setUint16(22,2,true); v.setUint32(24,rate,true); v.setUint32(28,4*rate,true);
    v.setUint16(32,4,true); v.setUint16(34,16,true); name(36,'data'); v.setUint32(40,bytes.length-44,true);
    let peak = 0, energy = 0;
    for (let i = 0; i < left.length; i++) {
      const process = x => 0.82 * Math.tanh(x / .82);
      const a = process(left[i]), b = process(right[i]);
      peak = Math.max(peak,Math.abs(a),Math.abs(b)); energy += (a*a+b*b)/2;
      v.setInt16(44+4*i,Math.round(32767*a),true); v.setInt16(46+4*i,Math.round(32767*b),true);
    }
    return {wav:bytes, peak, rms:Math.sqrt(energy / left.length)};
  }

  function render(frames, {sampleRate=24000, secondsPerModel=.34, rootMidi=50, percussionOnly=false}={}) {
    if (!Number.isInteger(sampleRate) || sampleRate < 8000 || sampleRate > 48000)
      throw new RangeError('sampleRate must be an integer in [8000,48000]');
    if (!Number.isFinite(secondsPerModel) || secondsPerModel < .1 || secondsPerModel > 2)
      throw new RangeError('secondsPerModel is outside [.1,2]');
    if (!Number.isFinite(rootMidi) || rootMidi < 35 || rootMidi > 59)
      throw new RangeError('rootMidi is outside [35,59]');
    const n=validate(frames), events=eventScore(frames,n);
    const t0=frames[0].t, seconds=(frames.at(-1).t-t0)*secondsPerModel;
    const tail=.58;
    if (seconds > 32) throw new RangeError('audio longer than 32s');
    const N=Math.ceil((seconds+tail)*sampleRate), left=new Float64Array(N), right=new Float64Array(N);
    const pan = i => .5 + .65 * (i / (n-1) - .5);
    const add = (k,y,p) => {left[k]+=y*Math.sqrt(1-p); right[k]+=y*Math.sqrt(p);};
    if (!percussionOnly) {
      const synth = Array.from({length:n},()=>({p:0,f:0}));
      const smooth = 1-Math.exp(-1/(.023*sampleRate));
      let k=0;
      for (let m=0;m<N;m++) {
        const time=m/sampleRate, t=t0+Math.min(time,seconds)/secondsPerModel;
        while (k+1<frames.length-1 && frames[k+1].t<t) k++;
        const a=frames[k], b=frames[k+1], frac=clamp((t-a.t)/(b.t-a.t),0,1);
        const envelope=Math.min(1,time/.14)*Math.max(0,1-Math.max(0,time-seconds)/tail);
        for (let i=0;i<n;i++) {
          const x=a.theta[i]+frac*shortest(b.theta[i]-a.theta[i]);
          const j=(i+1)%n;
          const y=a.theta[j]+frac*shortest(b.theta[j]-a.theta[j]);
          const relation=(1+Math.cos(y-x))/2;
          const s=synth[i], target=hertz(rootMidi+pitch(x)+(i<2?0:12));
          s.f=s.f ? s.f+smooth*(target-s.f) : target;
          s.p=wrap(s.p+TAU*s.f/sampleRate);
          const color=.16+.44*relation;
          const tone=Math.sin(s.p)+color*.43*Math.sin(2*s.p)+color*.20*Math.sin(3*s.p);
          add(m,envelope*.075* tone/n,pan(i));
        }
      }
    }
    for (const e of events) {
      const start=Math.round((e.t-t0)*secondsPerModel*sampleRate);
      const bass=e.kind==='bass', dur=bass?.52:(percussionOnly?.12:.41), p=bass?.5:pan(e.voice);
      const f=hertz(rootMidi+e.tone+(bass?-12:12));
      let noiseState=(Math.imul(e.voice+1,0x9e3779b9)+(e.accent?137:0)+(e.direction>0?1:0))>>>0;
      let prev=0;
      for(let j=0;j<Math.ceil(dur*sampleRate) && start+j<N;j++){
        const t=j/sampleRate, fast=Math.min(1,t/.004), release=Math.min(1,(dur-t)/.018);
        if(bass){
          const kick=TAU*(49*t+1.37*(1-Math.exp(-27*t)));
          const body=(Math.sin(kick)*.34*Math.exp(-19*t)+
            (percussionOnly?0:(.24*Math.sin(TAU*f*t)+.045*Math.sin(TAU*2*f*t))*Math.exp(-8*t)));
          add(start+j,body*fast*release*(e.accent?.78:1),p);
        } else {
          noiseState=(Math.imul(noiseState,1664525)+1013904223)>>>0;
          const noise=noiseState / 2**31 - 1, high=noise-prev*.88; prev=noise;
          const hat=(.093*high+.026*Math.sin(TAU*(1100+170*e.voice)*t))*Math.exp(-34*t);
          const mallet=percussionOnly?0:(.13*Math.sin(TAU*f*t)+.018*Math.sin(TAU*f*2.76*t))*Math.exp(-11*t);
          const velocity=e.accent?.58:1;
          add(start+j,(hat+mallet)*fast*release*velocity,p);
          const tap=start+j+Math.round(.087*sampleRate);
          if(!percussionOnly && tap<N) add(tap,mallet*fast*release*velocity*.19,1-p);
        }
      }
    }
    return {...encode(left,right,sampleRate),sampleRate,events,secondsPerModel,seconds:N/sampleRate};
  }
  return Object.freeze({score,render});
});
