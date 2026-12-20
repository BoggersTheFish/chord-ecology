const fs=require('node:fs'), E=require('./engine.js');
const T=E.TAU, wrap=x=>Math.atan2(Math.sin(x),Math.cos(x)), rel=x=>x.slice(1).map(y=>wrap(y-x[0])), d=(x,y)=>Math.hypot(...x.map((a,i)=>wrap(a-y[i])))/Math.sqrt(x.length);
function phaseDistance(x,y) {let sq=0,k=0;for(let i=0;i<x.length;i++)for(let j=i+1;j<x.length;j++){sq+=wrap((x[j]-x[i])-(y[j]-y[i]))**2;k++}return Math.sqrt(sq/k);}
function rng(seed){ let s=seed;return ()=>((s=(Math.imul(1664525,s)+1013904223)>>>0)/2**32); }
function make(family,seed,k) {
 const r=rng(seed), j=(a,w)=>a.map(v=>v+w*(2*r()-1)), cfg={seed,harmonic:[0,0.25,0.6,1.1][k%4]};
 let theta,omega,edges=[],coupling;
 function complete(n,weights,lags){for(let i=0;i<n;i++) for(let j=i+1;j<n;j++)edges.push({i,j,w:weights(i,j),lag:lags(i,j)});}
 switch(family){
 case 'module': case 'slip': {
 const speed = family==='module'? .24:.47;
 const split=(family==='module'? .15:.27) + .11*Math.floor(k/4);
 theta=j([0,.22,-.12,2.55,2.64,2.46],.48); omega=j([-speed,-speed,-speed,speed,speed,speed],.035);
 complete(6,(i,j)=>i<3===j<3 ? 1+.4*r(): split*(.6+.8*r()),(i,j)=>i<3===j<3?0:(2*r()-1)*1.1);
 coupling=[.9,1.4,1.95,2.6][Math.floor(k/4)%4];
 break;
 }
 case 'frustration':
 theta=j([.2,1,2.6,5.2],.7); omega=j([.11,.11,.11,.11],.12);
 complete(4,(i,j)=>.2+1.6*r(),(i,j)=>(2*r()-1)*Math.PI);
 coupling=[.8,1.25,1.9,2.7][Math.floor(k/4)%4];
 break;
 case 'drift':
 theta=j([.2,1,2.6,5.2],.7); omega=j([-.65,-.2,.24,.72],.22);
 complete(4,(i,j)=>.35+1.4*r(),(i,j)=>(2*r()-1)*Math.PI);
 coupling=[.18,.38,.65,1][Math.floor(k/4)%4];
 break;
 case 'cycle':
 theta=j([.2,1,2.6,5.2],.7); omega=j([-.42,-.42,.42,.42],.04);
 complete(4,(i,j)=>i<2===j<2?1+.5*r():.07+.13*r(),(i,j)=>(2*r()-1)*.45);
 coupling=[.8,1.25,1.9,2.7][Math.floor(k/4)%4];
 break;
 }
 return E.validateConfig({...cfg,n:theta.length,theta,omega,edges,coupling});
}
function trajectory(c,seconds=48,dt=.2,kick=null,res=1) {
 let s=E.createState(c), states=[s.theta];
 for(let a=0;a<Math.round(seconds/dt);a++) {if(kick&&a===kick.index)s={...s,theta:s.theta.map((p,i)=>i===kick.voice?p+kick.amount:p)};
 for(let j=0;j<res;j++)s=E.step(s,c,dt/res);
 states.push(s.theta); }
 return states;
}
function diag(c,a) {
 const n=c.n,t=a.length-1,tail=a.slice(-120),r=tail.map(rel);
 let speed=0,internal=0,between=0;
 for(let k=1;k<r.length;k++)speed+=phaseDistance(tail[k-1],tail[k])/.2/(r.length-1);
 for(const x of tail){
 for(let i=0;i<n;i++)for(let j=i+1;j<n;j++){
 const same=(i<n/2)===(j<n/2), q=wrap(x[j]-x[i]);
 if(same)internal+=q*q; else between+=q*q;
 }}
 internal=Math.sqrt(internal/(n*(n-2)/4*tail.length));between=Math.sqrt(between/(n*n/4*tail.length));
 let peak=0;for(let i=1;i<r.length;i++)peak=Math.max(peak,phaseDistance(tail[i],tail[0]));
 let ret={gap:Infinity,period:null};
 for(let k=10;k<=95;k++) {
 let err=0;for(let i=0;i<24;i++)err+=phaseDistance(tail[tail.length-1-i],tail[tail.length-1-i-k])**2;
 err=Math.sqrt(err/24);if(err<ret.gap)ret={gap:err,period:.2*k};
 }
 // Full-window eight second A/B and hold-start continuity; not just terminal state.
 return {speed,internal,between,peak,...ret};
}
function paired(a,b) {let a8=a.slice(0,41);return {initial:phaseDistance(a[0],b[0]),rms8:Math.sqrt(a8.reduce((v,x,i)=>v+phaseDistance(x,b[i])**2,0)/a8.length),max8:Math.max(...a8.map((x,i)=>phaseDistance(x,b[i])))};}
function kickMetrics(a,b) {
  const dist=a.slice(0,b.length).map((x,i)=>phaseDistance(x,b[i])), rms=(lo,hi)=>Math.sqrt(dist.slice(lo,hi).reduce((s,v)=>s+v*v,0)/(hi-lo));
  return {immediateAfter:dist[41],after2:rms(45,56),after4:rms(55,66),after8:rms(75,86),after12:rms(95,106),after24:rms(155,166)};
}
function run(){
 const rows=[];
 for(const f of ['module','slip','frustration','drift','cycle'])for(let k=0;k<96;k++){
 const seed=(2718+Math.imul(0x9e3779b9,k+1))>>>0, c=make(f,seed,k), a=trajectory(c), shuffleSeed=(seed^0x9e3779b9)>>>0, b=trajectory(E.shuffleConfig(c,shuffleSeed),8), kick={index:40,voice:1,amount:T/12}, kicked=trajectory(c,34,.2,kick);
 rows.push({f,k,seed,shuffleSeed,c,kick,metrics:diag(c,a),a_b:paired(a,b),recovery:kickMetrics(a,kicked)});
 }
 fs.writeFileSync('screen.json',JSON.stringify(rows,null,2)+'\n');
 let baseline=E.makeConfig('frustrated',2718), bsa=trajectory(baseline), bsb=trajectory(E.shuffleConfig(baseline,(2718^0x9e3779b9)>>>0),8);
 const inits=rows.filter(r=>r.metrics.internal<.18&&r.metrics.speed>.2&&r.metrics.peak>1&&r.metrics.period>3&&r.metrics.gap<.08).sort((a,b)=>a.metrics.gap-b.metrics.gap);
 const pair=rows.filter(r=>r.f==='frustration'&&r.a_b.rms8>1&&r.metrics.speed<.005).sort((a,b)=>b.a_b.rms8-a.a_b.rms8);
 const kick=rows.filter(r=>r.f==='frustration'&&r.recovery.immediateAfter>.23&&r.recovery.after4<.005&&r.metrics.speed<.005).sort((a,b)=>b.recovery.immediateAfter-a.recovery.immediateAfter);
 const drift=rows.filter(r=>r.f==='drift'&&r.metrics.speed>.8&&r.metrics.gap>.45).sort((a,b)=>b.metrics.gap-a.metrics.gap);
 for(const [name,group] of Object.entries({inits,pair,kick,drift}))console.log(name,group.length,JSON.stringify(group.slice(0,4).map(({f,k,seed,metrics,a_b,recovery})=>({f,k,seed,metrics,a_b,recovery})),null,1));
 console.log('benchmark',paired(bsa,bsb));
}
if(require.main===module)run();
module.exports={diag,trajectory,make,paired,kickMetrics,phaseDistance};
