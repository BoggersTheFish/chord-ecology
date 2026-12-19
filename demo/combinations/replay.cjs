'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),{createRequire}=require('node:module');
const home=path.resolve(process.argv[2]||path.join(__dirname,'../..')), rp=path.join(home,'render.js'), req=createRequire(rp), E=req('./engine.js'), S=2718, FPS=24, DUR=4, RATE=120;
const source=fs.readFileSync(rp,'utf8');let altered=source.slice(source.indexOf('\n')+1);
function change(a,b){assert.equal(altered.split(a).length,2);altered=altered.replace(a,b)}
change('function renderPreset(preset, seed, seconds)','function renderPreset(preset, seed, seconds, cfg, tweak)');
change('const config = engine.makeConfig(preset, seed);','const config = cfg;');
change('state = engine.step(state, config, 1 / SIM_RATE);','state = tweak(state, tick-1); state = engine.step(state, config, 1 / SIM_RATE);');
const mod={exports:{}};new Function('require','module',altered)(req,mod);
const get=(p)=>E.makeConfig(p,S), hz=get('frustrated'), drift=get('drift'), lock=get('lock'), splay=get('splay');
const same=(state)=>state;
const nudge=(state,tick)=>tick===144?{...state,theta:state.theta.map((v,i)=>i===0?E.wrap(v+E.TAU/12):v)}:state;
const make=(label,spec,c,tweak=same)=>({label,spec,c,tweak});
const scenes=[
 {title:'One dial, two worlds',tag:'PULL DIRECTION',sub:'Same four voices. Attraction vs repulsion.',style:'wheel',sides:[make('Attract','Pull +2.25',lock),make('Repel','Pull −2.25',{...lock,coupling:-2.25})]},
 {title:'Swap the link settings',tag:'MATCHED A/B',sub:'Same notes and links. Reassign the same settings.',style:'ribbon',sides:[make('Original','Frustrate',hz),make('Shuffled','Frustrate + shuffled links',E.shuffleConfig(hz,(S^0x9e3779b9)>>>0))]},
 {title:'Layer a third harmonic',tag:'PULL × HARMONIC',sub:'Keep the frustrated graph. Turn up the extra pull.',style:'matrix',sides:[make('Fundamental','Frustrate + harmonic 0',{...hz,harmonic:0}),make('Layered','Frustrate + harmonic 1.9',{...hz,harmonic:1.9})]},
 {title:'Can drift pull free?',tag:'DRIFT × COUPLING',sub:'Different natural speeds. The links fight back.',style:'ribbon',sides:[make('Free-moving','Detune + weak pull',drift),make('Pulled back','Detune + strong pull',{...drift,coupling:2.9})]},
 {title:'Kick one voice',tag:'FRUSTRATE × NUDGE',sub:'At 1.2s, nudge the mint voice one semitone.',style:'matrix',sides:[make('Untouched','Frustrate + no input',hz),make('Nudged','Frustrate + one semitone',hz,nudge)]},
 {title:'Shuffle that does nothing',tag:'SPLAY × NEGATIVE CONTROL',sub:'All links match. Rearranging them changes nothing.',style:'wheel',sides:[make('Splay','Repel + equal links',splay),make('Shuffled','Same settings reassigned',E.shuffleConfig(splay,(S^0x9e3779b9)>>>0))]}
];
const hash=(b)=>require('node:crypto').createHash('sha256').update(b).digest('hex');
const audio=[],stats=[];
for(const scene of scenes){
 const inputs=scene.sides.map(a=>mod.exports.renderPreset('frustrated',S,DUR,a.c,a.tweak));
 if(scene.tag.startsWith('SPLAY'))assert.ok(inputs[0].equals(inputs[1])); else assert.ok(!inputs[0].equals(inputs[1]));
 assert.equal(inputs[0].length,44+44100*4*DUR);
 assert.deepEqual(scene.sides[0].c.theta,scene.sides[1].c.theta);
 const out=scene.sides.map(({label,spec,c,tweak})=>{
  let s=E.createState(c),frames=[];
  for(let tick=0;tick<=(DUR*RATE);tick++){
   s=tweak(s,tick);
   if(tick%(RATE/FPS)===0){const q=E.metrics(s,c);frames.push({x:s.theta,t:s.t,o:q.order,spread:q.spread})}
   if(tick<DUR*RATE)s=E.step(s,c,1/RATE);
  }
  return {label,spec,frames,edges:c.edges};
 });
 const gap=out[0].frames.at(-1).x.map((x,i)=>Math.abs(Math.atan2(Math.sin(x-out[1].frames.at(-1).x[i]),Math.cos(x-out[1].frames.at(-1).x[i])))*12/E.TAU);
 stats.push({tag:scene.tag,maxFinalSameVoiceSemitoneGap:Math.max(...gap),shaA:hash(inputs[0]),shaB:hash(inputs[1])});
 scene.sides=out;
 for(const wav of inputs)audio.push(wav.subarray(44));
}
const header=Buffer.alloc(44);
const base=mod.exports.renderPreset('frustrated',S,DUR,hz,same); const control=req('./render.js').renderPreset('frustrated',S,DUR);
assert.ok(base.equals(control),'visualization injection leaves the original run byte-identical');
base.copy(header,0,0,44);
const length=audio.reduce((s,b)=>s+b.length,0);
header.writeUInt32LE(36+length,4);header.writeUInt32LE(length,40);
fs.writeFileSync('score.wav',Buffer.concat([header,...audio]));
fs.writeFileSync('score.json',JSON.stringify({scenes,stats,fps:FPS,secondsPerPass:DUR,seed:S}));
console.log(JSON.stringify(stats,null,2));
