'use strict';
const fs = require('node:fs'), p = require('node:path'), assert = require('node:assert/strict');
const hash = b => require('node:crypto').createHash('sha256').update(b).digest('hex');
const [repo, synth, out] = process.argv.slice(2).map(x=>p.resolve(x));
const E = require(p.join(repo,'engine.js')), H = require(synth);
const presets = Object.fromEntries(require('./flagship-presets.json').map(x=>[x.id,x]));
const rate=120, fps=24, sampleRate=24000, secondsPerModel=.4, gain=1;
const cc=presets['six-voice-slip'], co=presets['cluster-orbit'], od=presets['open-drift'], rr=presets['rewired-resolution'];
const s=2718, nul=E.makeConfig('splay',s), nulB=E.shuffleConfig(nul,(s^0x9e3779b9)>>>0);
const specs=[
 ['COMMUNITY CYCLE','Two groups of three move past each other.',8,0,[cc.config],cc.seed],
 ['CLUSTER ORBIT','Two linked pairs keep their shape as the gap between them changes.',5,0,[co.config],co.seed],
 ['OPEN DRIFT','Relative pitches keep moving. No close return was found in the tested window.',5,0,[od.config],od.seed],
 ['SAME START / A','Original assignment. Listen, then watch the same run from the start.',6,0,[rr.config,rr.comparisonConfig],rr.seed],
 ['SAME START / B','Same notes, same edge settings. Only their assignment changes.',6,1,[rr.config,rr.comparisonConfig],rr.seed],
 ['SPLAY / NULL','All links are identical. Swapping their settings changes nothing.',4,0,[nul,nulB],s]
];
const all=[], timeline=[];let header;
function replay(c, seconds){
 const n=Math.round(seconds/secondsPerModel*rate), f=[];let x=E.createState(c);
 for(let k=0;k<=n;k++){f.push(x);if(k<n)x=E.step(x,c,1/rate);}
 const a=H.render(f,{sampleRate,secondsPerModel,rootMidi:50});
 const wav=Buffer.from(a.wav); header ??=Buffer.from(wav.subarray(0,44));
 assert.ok(wav.length>=44+seconds*sampleRate*4);
 const marks=[];for(let k=0;k<seconds*fps;k++){
   const z=k*rate/(secondsPerModel*fps), i=Math.floor(z), g=z-i;
   const x=f[i].theta.map((v,j)=>v+g*Math.atan2(Math.sin(f[i+1].theta[j]-v),Math.cos(f[i+1].theta[j]-v)));
   marks.push(x);
 }
 const data=Buffer.from(wav.subarray(44,44+seconds*sampleRate*4));let peak=0;
 const taper=Math.round(.08*sampleRate);
 for(let k=0;k<data.length/4;k++)for(let j=0;j<2;j++){
   const ptr=4*k+2*j, mul=gain*Math.min(1,(data.length/4-1-k)/taper);
   const val=Math.round(data.readInt16LE(ptr)*mul);data.writeInt16LE(val,ptr);peak=Math.max(peak,Math.abs(val)/32768);
 }
 return {data, marks, peak,events:a.events,stamp:hash(data)};
}
function invariant(a,b){
 for(const k of ['theta','omega','n','seed','harmonic','coupling'])assert.deepEqual(a[k],b[k]);
 assert.deepEqual(a.edges.map(e=>[e.i,e.j]),b.edges.map(e=>[e.i,e.j]));
 const bag=c=>c.edges.map(e=>JSON.stringify([e.w,e.lag])).sort();
 assert.deepEqual(bag(a),bag(b));
}
for(const [title,caption,seconds,active,configs,seed] of specs){
 if(configs.length===2)invariant(...configs);
 const rendered=configs.map(c=>replay(c,seconds));
 if(title==='SPLAY / NULL'){
  assert.equal(rendered[0].stamp,rendered[1].stamp);
  assert.deepEqual(rendered[0].marks,rendered[1].marks);
 }
 if(title.startsWith('SAME START'))assert.notEqual(rendered[0].stamp,rendered[1].stamp);
 all.push(rendered[active].data);
 timeline.push({title,caption,seconds,active,seed,sides:rendered.map(({data,...r},i)=>({...r,edges:configs[i].edges}))});
}
const len=all.reduce((a,b)=>a+b.length,0);
header.writeUInt32LE(36+len,4);header.writeUInt32LE(len,40);
fs.writeFileSync(p.join(out,'flagship.wav'),Buffer.concat([header,...all]));
fs.writeFileSync(p.join(out,'flagship-timeline.json'),JSON.stringify({timeline,fps,rate,sampleRate,secondsPerModel,gain}));
console.log(JSON.stringify({duration:len/sampleRate/4,gain,presets:hash(fs.readFileSync(p.join(__dirname,'flagship-presets.json'))),engine:hash(fs.readFileSync(p.join(repo,'engine.js'))),audio:hash(fs.readFileSync(synth)),shots:timeline.map(s=>({title:s.title,seed:s.seed,sides:s.sides.map(r=>({peak:r.peak,events:r.events.filter(e=>e.t*secondsPerModel<s.seconds).length,sha256:r.stamp}))}))},null,2));
