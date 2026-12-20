'use strict';
const {test}=require('node:test'), a=require('node:assert/strict');
const H=require('./harmony.js');
const E=require(process.env.CHORD_ENGINE || './engine.js');
const TAU=2*Math.PI;
const frames=c=>{let s=E.createState(c), f=[s];for(let i=0;i<2160;i++) f.push(s=E.step(s,c,1/120));return f};
test('crossing interpolation covers wrap and obeys half-open convention',()=>{
  const a0={t:0,theta:[TAU-.1,1,2]}, b={t:.008,theta:[.1,1,2]}, c={t:.016,theta:[.2,1,2]};
  const ev=H.score([a0,b,c]).filter(e=>e.kind==='bass');a.equal(ev.length,1);a.ok(Math.abs(ev[0].t-.004)<1e-12);
  const exact={t:.008,theta:[0,1,2]};a.equal(H.score([a0,exact,c]).filter(e=>e.kind==='bass').length,1);
});
test('relative movement is heard as a tick without an absolute clock hit',()=>{
  const ev=H.score([{t:0,theta:[.2,1.6,3]},{t:.008,theta:[.2,1.9,3]}]);
  a.ok(ev.some(x=>x.kind==='tick'));a.ok(!ev.some(x=>x.kind==='bass'));
});
test('malformed, oversized and under-sampled clips fail',()=>{
  a.throws(()=>H.score([{t:0,theta:[0,1,2]}, {t:.01,theta:[NaN,1,2]}]));
  a.throws(()=>H.score([{t:0,theta:[0,1,2]}, {t:.2,theta:[0,1,2]}]),/frame spacing/);
  a.throws(()=>H.render([{t:0,theta:[0,1,2]}, {t:.008,theta:[0,1,2]}],{sampleRate:0}));
});
test('matched drift changes audio; matched Splay negative is bit-identical',()=>{
  const pair=p=>{const c=E.makeConfig(p,2718);return [c,E.shuffleConfig(c,(2718^0x9e3779b9)>>>0)].map(x=>H.render(frames(x),{sampleRate:8000}));};
  const [da,db]=pair('drift'), [sa,sb]=pair('splay');
  a.notDeepEqual(da.events.filter(x=>x.kind==='tick').map(x=>x.t),db.events.filter(x=>x.kind==='tick').map(x=>x.t));
  a.notDeepEqual(da.wav,db.wav);a.deepEqual(sa.wav,sb.wav);
  for(const r of [da,db,sa,sb]){a.ok(r.peak>0.02 && r.peak<.85);a.ok(r.wav.length>100000);a.equal(Buffer.from(r.wav).subarray(0,4).toString(),'RIFF');}
});
test('output bytes repeat exactly and input is unchanged',()=>{
  const f=frames(E.makeConfig('drift',199)), before=JSON.stringify(f);
  a.deepEqual(H.render(f,{sampleRate:8000}).wav,H.render(f,{sampleRate:8000}).wav);
  a.equal(JSON.stringify(f),before);
});
