const E=require('../engine');
process.stdout.write(JSON.stringify(['lock','splay','drift'].map(preset=>{
 const c=E.makeConfig(preset,1729),frames=[];
 let s=E.createState(c);
 for(let i=0;i<192;i++){
  frames.push({theta:s.theta,order:E.metrics(s,c).order});
  for(let j=0;j<5;j++)s=E.step(s,c,1/120);
 }
 return {edges:c.edges,frames};
})));
