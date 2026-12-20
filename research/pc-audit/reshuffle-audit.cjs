'use strict';
const fs=require('fs'),vm=require('vm'),path=require('path'),assert=require('assert/strict'),crypto=require('crypto');
const root=path.resolve(__dirname,'../..'),E=require(root+'/engine.js'),H=require(root+'/harmony.js');
const ctx={};ctx.window=ctx;vm.runInNewContext(fs.readFileSync(root+'/championship-presets.js','utf8'),ctx);
const preset=Object.values(ctx).filter(v=>v!==ctx).flatMap(v=>Array.isArray(v)?v:Object.values(v??{})).find(x=>x?.id==='six-voice-slip' || x?.config?.seed===3189642073);
assert.ok(preset);const cfg=JSON.parse(JSON.stringify(preset.config));const baseSeed=(cfg.seed^0x9e3779b9)>>>0;
const bag=c=>c.edges.map(e=>JSON.stringify([e.w,e.lag])).sort();
const slots=c=>c.edges.map(e=>e.i+':'+e.j);
const recipe=c=>JSON.stringify(c.edges);
let highestJump=0;
function tick(c) {let s=E.createState(c);const states=[s];for(let i=0;i<2880;i++)states.push(s=E.step(s,c,1/120));return H.score(states).filter(x=>x.kind==='tick').length;}
const base=tick(cfg);const fixed=tick(E.shuffleConfig(cfg,baseSeed));assert.deepEqual([base,fixed],[30,13]);
const seen=new Set(),rows=[];
for(let i=0;i<96;i++){const seed=(0x85a308d3+Math.imul(0x9e3779b9,i))>>>0;const c=E.shuffleConfig(cfg,seed);
for(const k of ['n','theta','omega','harmonic','coupling'])assert.deepEqual(c[k],cfg[k]);assert.deepEqual(bag(c),bag(cfg));assert.deepEqual(slots(c),slots(cfg));
const signature=recipe(c);if(seen.has(signature))continue;seen.add(signature);rows.push({seed,ticks:tick(c)});}
const ts=rows.map(x=>x.ticks).sort((a,b)=>a-b);const hist={};for(const n of ts)hist[n]=(hist[n]||0)+1;
const out={base,fixed,distinct:ts.length,median:(ts[Math.floor((ts.length-1)/2)]+ts[Math.floor(ts.length/2)])/2,range:[ts.at(0),ts.at(-1)],fewer:ts.filter(x=>x<base).length,tied:ts.filter(x=>x===base).length,more:ts.filter(x=>x>base).length,atOrBelowDemo:ts.filter(x=>x<=fixed).length,hist,scope:'Fixed six-voice fixture, 24 model units with h=1/120, exact graph slots and paired settings, deterministic seeds; compares mathematical tick counts, not significance or listening quality.',rows};
const dest=path.join(__dirname,'RESHUFFLE_AUDIT.json');fs.writeFileSync(dest+'.tmp',JSON.stringify(out,null,2)+'\n');fs.renameSync(dest+'.tmp',dest);const {rows:_,...summary}=out;console.log(JSON.stringify(summary));
