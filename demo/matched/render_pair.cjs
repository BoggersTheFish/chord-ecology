'use strict';
// Use the checked-in renderer unmodified except for an injected config
// choice. The A run must remain byte-identical to the built-in preset.
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const {createRequire} = require('node:module');
const {createHash} = require('node:crypto');
const repo = path.resolve(process.argv[2] || path.join(__dirname,'../..'));
const entry = path.join(repo,'render.js');
const localRequire = createRequire(entry);
const E = localRequire('./engine.js');
const original = fs.readFileSync(entry,'utf8');
const replacements = [
  ['function renderPreset(preset, seed, seconds)', 'function renderPreset(preset, seed, seconds, control = false)'],
  ['const config = engine.makeConfig(preset, seed);', 'const primary = engine.makeConfig(preset, seed);\n  const config = control ? engine.shuffleConfig(primary, (seed ^ 0x9e3779b9) >>> 0) : primary;']
];
let adjusted = original.substring(original.indexOf('\n')+1);
for (const [before,after] of replacements) {
  assert.equal(adjusted.split(before).length, 2);
  adjusted = adjusted.replace(before, after);
}
const m = { exports: {} };
new Function('require','module',adjusted)(localRequire, m);
const SEED = 2718, passSeconds = 8, sampleRate = 44100, fps = 24;
const primitive = E.makeConfig('frustrated',SEED);
const secondary = E.shuffleConfig(primitive,(SEED ^ 0x9e3779b9) >>> 0);
const settings = c => c.edges.map(({w,lag})=>JSON.stringify([w,lag])).sort();
assert.deepEqual(primitive.theta,secondary.theta);
assert.deepEqual(primitive.omega,secondary.omega);
for (const key of ['n','coupling','harmonic','seed']) assert.equal(primitive[key],secondary[key]);
assert.deepEqual(primitive.edges.map(({i,j})=>[i,j]),secondary.edges.map(({i,j})=>[i,j]));
assert.deepEqual(settings(primitive),settings(secondary));
assert.notDeepEqual(primitive.edges,secondary.edges);
const a=m.exports.renderPreset('frustrated',SEED,passSeconds);
const b=m.exports.renderPreset('frustrated',SEED,passSeconds,true);
assert.deepEqual(a,localRequire('./render.js').renderPreset('frustrated',SEED,passSeconds));
assert.notDeepEqual(a,b);
const endPad=3*sampleRate*4;
const wav=Buffer.concat([a,b.subarray(44),Buffer.alloc(endPad)]);
wav.writeUInt32LE(wav.length-8,4);
wav.writeUInt32LE(wav.length-44,40);
fs.writeFileSync('paired.wav',wav);
const frames=[primitive,secondary].map(config=>{
  const out=[]; let state=E.createState(config);
  for(let i=0;i<=fps*passSeconds;i++){
    const metric=E.metrics(state,config);
    out.push({theta:state.theta,order:metric.order,spread:metric.spread});
    for(let j=0;j<120/fps;j++)state=E.step(state,config,1/120);
  }
  return out;
});
const interval=(a,b)=>Math.abs(E.wrap(a-b+Math.PI)-Math.PI)*12/E.TAU;
const measurements=[0,1,2,4,8].map(time=>{
  const [A,B]=frames.map(s=>s[time*fps]);
  const pairs=(state)=>{
    const res=[];
    for(let i=0;i<state.theta.length;i++)for(let j=i+1;j<state.theta.length;j++)
      res.push(interval(state.theta[i],state.theta[j]));
    return res.sort((a,b)=>a-b);
  };
  return {time,A:{coherence:A.order,intervals:pairs(A)},B:{coherence:B.order,intervals:pairs(B)},
     maxSameVoiceSemitones:Math.max(...A.theta.map((x,k)=>interval(x,B.theta[k])))};
});
function levels(buf){
  let sum=0,peak=0,n=0;
  for(let i=44;i<buf.length;i+=2){const x=buf.readInt16LE(i)/32768;sum+=x*x;peak=Math.max(peak,Math.abs(x));n++;}
  return {rmsDb:20*Math.log10(Math.sqrt(sum/n)),peakDb:20*Math.log10(peak)};
}
const sha=x=>createHash('sha256').update(x).digest('hex');
const info={fps,seed:SEED,passSeconds,sourceRenderSha256:sha(original),aOriginalRendererIdentical:true,
  synthesis:'Identical offline Shepard-pitch synthesis settings; only link parameters reassigned.',
  audio:{A:levels(a),B:levels(b),shaA:sha(a),shaB:sha(b)},measurements,frames,
  edges:[primitive.edges,secondary.edges]};
fs.writeFileSync('matched.json',JSON.stringify(info));
console.log(JSON.stringify({audio:info.audio,measurements},null,2));
