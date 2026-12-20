const assert=require('node:assert/strict'), fs=require('node:fs'), E=require('./engine.js'), M=require('./sweep.cjs');
const screen=JSON.parse(fs.readFileSync('screen.json'));
const presets=[
 ['cluster-orbit','Cluster Orbit','cycle',4],
 ['six-voice-slip','Six-Voice Slip','slip',18],
 ['rewired-resolution','Rewired Resolution','frustration',40],
 ['open-drift','Open Drift','drift',33],
 ['nudge-recover','Nudge / Recovery','frustration',68],
].map(([id,name,f,k])=>{
 const r=screen.find(r=>r.f===f&&r.k===k);
 return {id,name,family:f,index:k,seed:r.seed,shuffleSeed:r.shuffleSeed,config:r.c,kick:{modelTime:8,voice:1,semitones:1}};
});
const control=E.makeConfig('splay',2718);
const baseline=E.makeConfig('frustrated',2718);
const angular=(a,b)=>Math.abs(Math.atan2(Math.sin(a-b),Math.cos(a-b)));
const pairDistance=M.phaseDistance;
const supremum=(a,b)=>Math.max(...a.map((p,i)=>pairDistance(p,b[i])));
function make(a) {
 const shuffled=E.shuffleConfig(a.config,a.shuffleSeed);
 const uncoupled={...a.config,coupling:0};
 const kick={index:40,voice:1,amount:E.TAU/12};
 for(const k of ['omega','theta','coupling','harmonic'])assert.deepEqual(shuffled[k],a.config[k]);
 assert.deepEqual(shuffled.edges.map(({i,j})=>[i,j]),a.config.edges.map(({i,j})=>[i,j]));
 const edgeMultiset=c=>c.edges.map(({w,lag})=>JSON.stringify([w,lag])).sort();
 assert.deepEqual(edgeMultiset(a.config),edgeMultiset(shuffled));
 const cases={nominal:{config:a.config},shuffled:{config:shuffled},uncoupled:{config:uncoupled},shuffledUncoupled:{config:{...shuffled,coupling:0}},kick:{config:a.config,kick},uncoupledKick:{config:uncoupled,kick}};
 const robustKick=[];
 if(a.id==='nudge-recover') {
  for(const time of [6,8,10])for(const voice of [0,1,2,3])for(const semitones of [-1,1]) {
   const c=M.trajectory(a.config,24), run=M.trajectory(a.config,24,.2,{index:time/.2,voice,amount:semitones*E.TAU/12});
   robustKick.push({time,voice,semitones,gap4:pairDistance(c[time/.2+20],run[time/.2+20]),gap8:pairDistance(c[time/.2+40],run[time/.2+40])});
  }
 }
 const t={};
 for(const [id,{config,kick}] of Object.entries(cases)) {
 const nominal=M.trajectory(config,48,.2,kick), fine=M.trajectory(config,48,.2,kick,31);
 t[id]={config,kick,dt:.2,states:nominal,maxRelativeFinerGap:supremum(nominal,fine),endRelativeGap:pairDistance(nominal.at(-1),fine.at(-1)),late:M.diag(config,nominal)};
 }
 return {...a,t,metrics:{
  matching:M.paired(t.nominal.states,t.shuffled.states),uncoupledMatching:M.paired(t.uncoupled.states,t.shuffledUncoupled.states),
  kicks:M.kickMetrics(t.nominal.states,t.kick.states),uncoupledKicks:M.kickMetrics(t.uncoupled.states,t.uncoupledKick.states),
  robustKick
 }};
}
const res=[...presets,{id:'splay-shuffle-null',config:control,shuffleSeed:(2718^0x9e3779b9)>>>0},{id:'published-frustrate-2718',config:baseline,shuffleSeed:(2718^0x9e3779b9)>>>0}].map(make);
assert.ok(res[5].metrics.matching.max8<1e-12);
for(const p of res)assert.ok(p.metrics.uncoupledMatching.max8<1e-12);
fs.writeFileSync('presets.json',JSON.stringify(presets,null,2)+'\n');
fs.writeFileSync('replay.json',JSON.stringify(res,null,2)+'\n');
const brief=res.map(({id,t,metrics})=>({id,metrics,
 variants:Object.fromEntries(Object.entries(t).map(([k,{late,maxRelativeFinerGap}])=>[k,{late,maxRelativeFinerGap}]))}));
fs.writeFileSync('replay-metrics.json',JSON.stringify(brief,null,2)+'\n');
for(const p of brief)console.log(p.id,p.variants.nominal.late,p.variants.shuffled.late,p.metrics.kicks,p.metrics.uncoupledKicks,
 p.metrics.robustKick.length&&[Math.max(...p.metrics.robustKick.map(v=>v.gap4)),Math.max(...p.metrics.robustKick.map(v=>v.gap8))]);
