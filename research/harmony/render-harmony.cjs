'use strict';
const fs=require('node:fs'), path=require('node:path'), assert=require('node:assert/strict');
const E=require(process.env.CHORD_ENGINE || '../../engine.js'), H=require('../../harmony.js');
const presets=JSON.parse(fs.readFileSync(process.argv[2],'utf8'));
const out=process.argv[3] || 'audio'; fs.mkdirSync(out,{recursive:true});
const report={baseline:'212e569cb942859a37f6911f3ebf3b04381d3f3c',options:{sampleRate:24000,secondsPerModel:.46,rootMidi:50},renders:{}};
for(const [id,a,shuffleSeed] of [
 ['frustrated',E.makeConfig('frustrated',2718),(2718^0x9e3779b9)>>>0],
 ['drift',E.makeConfig('drift',2718),(2718^0x9e3779b9)>>>0],
 ['splay',E.makeConfig('splay',2718),(2718^0x9e3779b9)>>>0],
 ...presets.filter(p=>['cluster-orbit','six-voice-slip'].includes(p.id)).map(p=>[p.id,p.config,p.shuffleSeed])
]){
 const b=E.shuffleConfig(a,shuffleSeed);
 report.renders[id]={};
 for(const [version,c] of [['A',a],['B',b]]){
   let s=E.createState(c); const frames=[s];
   for(let k=0;k<2880;k++) frames.push(s=E.step(s,c,1/120));
   for(const percussionOnly of id==='six-voice-slip'?[false,true]:[false]){
     const r=H.render(frames,{...report.options,percussionOnly});
     assert.deepEqual(r.wav,H.render(frames,{...report.options,percussionOnly}).wav);
     const name=id+'-'+version+(percussionOnly?'-ticks':'');
     fs.writeFileSync(path.join(out,name+'.wav'),r.wav);
     report.renders[id][version+(percussionOnly?'-ticks':'')]={peak:r.peak,rms:r.rms,seconds:r.seconds,events:r.events};
   }
 }
}
assert.deepEqual(fs.readFileSync(path.join(out,'splay-A.wav')),fs.readFileSync(path.join(out,'splay-B.wav')));
fs.writeFileSync(path.join(out,'harmony-report.json'),JSON.stringify(report,null,2)+'\n');
for(const [k,variants] of Object.entries(report.renders))
  console.log(k,Object.entries(variants).map(([name,v])=>({name,ticks:v.events.filter(e=>e.kind==='tick').length,bass:v.events.filter(e=>e.kind==='bass').length,peak:v.peak.toFixed(4),rms:v.rms.toFixed(4),firstTick:v.events.find(e=>e.kind==='tick')?.t.toFixed(4)})));
