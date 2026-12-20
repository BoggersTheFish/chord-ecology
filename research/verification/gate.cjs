"use strict";
const assert=require('node:assert/strict');
const {resolve}=require('node:path');
const E=require(resolve(process.argv[2] || __dirname+'/baseline','engine.js'));
const T=2*Math.PI;
const dist=(x,y)=>Math.abs(Math.atan2(Math.sin(x-y),Math.cos(x-y)));
const maxdist=(a,b)=>Math.max(...a.map((x,i)=>dist(x,b[i])));
const pairBag = (g)=>g.edges.map(({w,lag})=>JSON.stringify([w,lag])).sort();
const orientedSlots = (g)=>g.edges.map(({i,j})=>JSON.stringify([i,j])).sort();
const sum=(v)=>v.reduce((a,b)=>a+b,0);
function matched(a,b){
  for(const k of ['n','theta','omega','coupling','harmonic','seed']) assert.deepEqual(a[k],b[k],k);
  assert.deepEqual(orientedSlots(a),orientedSlots(b));
  assert.deepEqual(pairBag(a),pairBag(b));
  assert.deepEqual(E.createState(a),E.createState(b));
}
function run(g,seconds,fps){let s=E.createState(g); for(let j=0;j<seconds*fps;j++)s=E.step(s,g,1/fps);return s;}
// Independently integrate unwrapped midpoint trajectories with a fixed small step and no call to engine.step.
function reference(g,seconds,fps){
  let x=g.theta.map(v=>Math.atan2(Math.sin(v),Math.cos(v)));
  const z=Math.max(1,2*sum(g.edges.map(e=>e.w))/g.n);
  function derivative(v){
    return g.omega.map((rate,i)=>rate+g.edges.reduce((acc,e)=>{
      if(i!==e.i&&i!==e.j)return acc;
      const d=(v[e.j]-v[e.i]-e.lag)%T;
      return acc+(i===e.i?1:-1)*e.w*(Math.sin(d)+g.harmonic*Math.sin(3*d))*g.coupling/z;
    },0))
  }
  for(let s=0;s<seconds*fps;s++){const atHalf=derivative(x).map((d,i)=>x[i]+d/(2*fps)); const k=derivative(atHalf); x=x.map((v,i)=>v+k[i]/fps);}
  return x;
}
function minGap(v){let g=Infinity;for(let i=0;i<v.length;i++)for(let j=i+1;j<v.length;j++)g=Math.min(g,dist(v[i],v[j]));return 12*g/T;}
const presets=['lock','splay','frustrated','drift'];
for(const p of presets)for(const seed of [0,1,2718,0xffffffff]){
  const a=E.makeConfig(p,seed),b=E.shuffleConfig(a,(seed^0x9e3779b9)>>>0);
  matched(a,b);
  for(const g of [a,b]){
    assert.deepEqual(run(g,1,120),run(g,1,120));
    const r=run(g,3,120);
    assert.ok(dist(sum(r.theta),sum(g.theta)+3*sum(g.omega))<1e-10);
    assert.ok(maxdist(r.theta,reference(g,3,12000))<1e-6);
  }
  if(p==='splay') assert.deepEqual(run(a,8,120),run(b,8,120));
}
const a=E.makeConfig('frustrated',2718),b=E.shuffleConfig(a,(2718^0x9e3779b9)>>>0);
const measurements=[1,4,8].map(t=>{
 const A=run(a,t,120),B=run(b,t,120);
 const refA=reference(a,t,18000),refB=reference(b,t,18000);
 return {t,A:minGap(A.theta),B:minGap(B.theta),gap:12*maxdist(A.theta,B.theta)/T,errors:[maxdist(A.theta,refA),maxdist(B.theta,refB)]};
});
assert.ok(measurements[1].gap>3 && measurements[2].A-measurements[2].B>2);
const worst={...a, n:6,theta:[0,-1e-10,1e-9,-1e6,1e6,T],omega:[16,-16,16,-16,16,-16],edges:[1,2,3,4,5].map(i=>({i:0,j:i,w:4,lag:i%2?1e6:-1e6})),coupling:12,harmonic:2};
const extremes=[];
for(const coupling of [12,-12]) {
 const g={...worst,coupling};
 let s=E.createState(g); const x=s.theta.slice();
 for(let i=0;i<8;i++)s=E.step(s,g,1);
 assert.ok(s.theta.every(v=>Number.isFinite(v)&&v>=0&&v<T));
 assert.ok(dist(sum(s.theta),sum(x))<1e-8);
 const duration=0.025;
 const base=run(g,duration,120), finer=run(g,duration,1920), referenceResult=reference(g,duration,144000);
 extremes.push({coupling,errors:[maxdist(base.theta,referenceResult),maxdist(finer.theta,referenceResult)]});
 assert.ok(extremes.at(-1).errors[0]<1e-4 && extremes.at(-1).errors[1]<extremes.at(-1).errors[0]/8);
}
for(const g of [{...a,n:7},{...a,seed:-1},{...a,harmonic:Infinity},{...a,omega:[0,0,,0]},{...a,edges:[...a.edges,{...a.edges[0],i:1,j:0}]},{...a,edges:[{i:0,j:0,w:1,lag:0}]}]) assert.throws(()=>E.createState(g));
for(const dt of [NaN,Infinity,-1,0,1.01,'0.1']) assert.throws(()=>E.step(E.createState(a),a,dt));
assert.ok(Object.is(E.wrap(-T),0));
assert.ok(dist(E.wrap(-.4),T-.4)<1e-12);
console.log(JSON.stringify({presetSeedPairs:16,matchedDynamics:measurements,extremes},null,2));
