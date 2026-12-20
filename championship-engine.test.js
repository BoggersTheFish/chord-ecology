'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const E = require('./engine');
const C = require("./championship-engine");
const pi = Math.PI, turn = 2*pi;
function fixture(extra={}) {
  return {n:3,seed:54,theta:[0,pi/2,0],omega:[1,-1,0.125],coupling:2,harmonic:0,
    edges:[{i:0,j:1,w:1,lag:0}], ...extra};
}
const approx = (x,y,eps=1e-12) => assert.ok(Math.abs(x-y)<eps, `${x} not within ${eps} of ${y}`);
test('edit preserves requested orientation, slots, values and original identity isolation', () => {
  const a = fixture(), before = structuredClone(a);
  const b = C.editEdge(a,1,0,{lag:pi/2});
  assert.deepEqual(b.edges,[{i:0,j:1,w:1,lag:-pi/2}]);
  const c = C.editEdge(b,2,1,{});
  assert.deepEqual(c.edges[1],{i:1,j:2,w:1,lag:0});
  const d = C.editEdge(c,1,0,null);
  assert.deepEqual(d.edges,[c.edges[1]]);
  d.theta[0] = 99; d.omega[0] = 4; d.edges[0].w = 4;
  assert.deepEqual(a,before); assert.equal(c.edges[1].w,1);
});
test('reject edits outside bounds and unsupported keys',()=>{
  const a = fixture();
  for (const [i,j,p] of [[0,0,{}],[0,3,{}],[0,1,{w:NaN}],[0,1,{lag:Infinity}],
    [0,1,{w:4.1}],[0,1,{omega:1}],[0,1,undefined],[0,1,[]]]) {
      assert.throws(()=>C.editEdge(a,i,j,p),{name:/RangeError|TypeError/});
    }
});
test('signals match equal-opposite torque and finite-difference trajectory derivative', ()=>{
  const a = fixture(), s=E.createState(a), d=C.signals(s,a), q=E.step(s,a,1e-6);
  assert.equal(d.edges.length,1);
  assert.deepEqual(d.edges[0],{...a.edges[0],intervalSemitones:3,errorSemitones:3,torque:2,relativeRate:-6});
  assert.deepEqual(d.velocity,[3,-3,.125]);
  for(let i=0;i<3;i++) approx((q.theta[i]-s.theta[i])/1e-6,d.velocity[i],1e-5);
  assert.deepEqual({order:d.order,energy:d.energy,spread:d.spread},E.metrics(s,a));
});
test('empty graph and zero edge have no torque, phase shift does not change relative readings',()=>{
  const a=fixture({edges:[]}), d=C.signals(E.createState(a),a);
  assert.deepEqual(d.velocity,a.omega); assert.deepEqual(d.edges,[]);
  const b=fixture({edges:[{i:1,j:0,w:0,lag:8*pi}]});
  const v=C.signals(E.createState(b),b), w=C.signals({t:1,theta:b.theta.map(x=>x+12*pi+.2)},b);
  assert.deepEqual(v.velocity,b.omega); assert.equal(v.edges[0].torque,0);
  approx(v.edges[0].intervalSemitones,w.edges[0].intervalSemitones);
  approx(v.edges[0].errorSemitones,w.edges[0].errorSemitones);
});
test('crossing follows wrapped relative phase, computed time and direction',()=>{
  const a=fixture({coupling:0});
  const x={theta:[0,.2,0],t:0}, y={theta:[.2,0,0],t:.2}, z={theta:[.4,turn-.2,0],t:.4};
  assert.deepEqual(C.crossings(x,y,a),[{i:0,j:1,t:.1,thresholdSemitones:0,direction:-1}]);
  assert.deepEqual(C.crossings(y,z,a),[]);
  const b=fixture({coupling:0,omega:[-1,1,0]});
  assert.deepEqual(C.crossings({...y,t:0},{...x,t:.2},b),[{i:0,j:1,t:.1,thresholdSemitones:0,direction:1}]);
});
test('underresolved samples conservatively throw; exact start/end counted once',()=>{
  const a=fixture({coupling:0}), x={theta:[0,.2,0],t:0}, y={theta:[0,0,0],t:.1}, z={theta:[.1,0,0],t:.2};
  assert.throws(()=>C.crossings(x,{...y,t:2},a),RangeError);
  assert.throws(()=>C.crossings(y,x,a),RangeError);
  assert.throws(()=>C.crossings(y,z,a,12),RangeError);
  assert.equal(C.crossings(x,y,a)[0].t,.1);
  assert.deepEqual(C.crossings(y,z,a),[]);
});
test('repeat deterministically under hostile yet valid graph parameters',()=>{
  const a=fixture({omega:[16,-16,0],coupling:-12,harmonic:2,edges:[{i:0,j:1,w:4,lag:-1e6},{i:1,j:2,w:4,lag:1e6}]});
  const s=E.createState(a), t=E.step(s,a,1/240), r=C.signals(t,a);
  assert.ok(r.velocity.every(Number.isFinite));
  assert.deepEqual(r,C.signals(E.step(s,a,1/240),a));
  approx(r.velocity.reduce((x,y)=>x+y,0),0);
});
test('same scripts and smoke experiment run as browser globals',()=>{
  const vm = require('node:vm');
  const fs = require('node:fs');
  const start = vm.createContext({});
  for (const file of ['./engine.js','./championship-engine.js']) vm.runInContext(fs.readFileSync(require.resolve(file),'utf8'),start);
  const result = vm.runInContext(`(() => {
    const E = ChordEngine, C = ChampionshipEngine;
    const cfg = C.editEdge(E.makeConfig('frustrated',2718),0,1,{w:3});
    const alt = E.shuffleConfig(cfg,99);
    let a = E.createState(cfg), b = E.createState(alt);
    for (let i = 0; i < 120; ++i) { a = E.step(a,cfg,1/120); b = E.step(b,alt,1/120); }
    return JSON.stringify({ equal:JSON.stringify(a.theta)===JSON.stringify(b.theta), diagnostic:C.signals(a,cfg).edges[0] });
  })()`,start);
  const parsed = JSON.parse(result);
  assert.equal(parsed.equal,false);
  assert.equal(parsed.diagnostic.w,3);
  assert.ok(Number.isFinite(parsed.diagnostic.torque));
});
test('reversing edge orientation flips signed torque but leaves all physical rates unchanged',()=>{
  const a=fixture({theta:[0,pi/2,1.7],harmonic:.72,edges:[{i:0,j:1,w:.77,lag:.67},{i:0,j:2,w:1.3,lag:-1.2}]});
  const b={...a,edges:a.edges.map(({i,j,w,lag})=>({i:j,j:i,w,lag:-lag}))};
  const u=C.signals(E.createState(a),a), v=C.signals(E.createState(b),b);
  for(let i=0;i<3;i++) approx(u.velocity[i],v.velocity[i]);
  for(let i=0;i<2;i++){
    approx(u.edges[i].torque,-v.edges[i].torque);
    approx(u.edges[i].relativeRate,-v.edges[i].relativeRate);
    approx(u.edges[i].intervalSemitones+v.edges[i].intervalSemitones,12,1e-12);
  }
});
