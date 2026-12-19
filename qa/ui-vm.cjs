const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = path.resolve(__dirname,'..');
const standalone=process.argv.includes('--standalone');
const html = fs.readFileSync(path.join(root,standalone?'dist/Chord_Ecology.html':'index.html'),'utf8');
const css = standalone ? html.match(/<style>([\s\S]*?)<\/style>/)[1] : fs.readFileSync(path.join(root,'style.css'),'utf8');
let id = 0, raf = null, timers = [], draws = 0, currentBlob, downloads = [];
const ctx2d = new Proxy({}, {get:(obj,p)=>p==='measureText'?()=>({width:24}):()=>{++draws;}});
class Element {
  constructor(tag='',id='') {
    Object.assign(this,{tag,id,attrs:{},listeners:{},children:[],disabled:false,dataset:{},value:'',textContent:'',innerText:'',style:{setProperty:()=>{}},clientWidth:500,clientHeight:id==='trace'?91:320});
  }
  addEventListener(e,f){this.listeners[e]=f;}
  setAttribute(k,v){this.attrs[k]=v;}
  get valueAsNumber(){return this.value===''?NaN:Number(this.value);}
  getContext(){return ctx2d;}
  append(...items){this.children.push(...items);}
  remove(){}
  replaceChildren(...items){this.children=items.slice();}
  getBoundingClientRect(){return {left:0,top:0,width:this.clientWidth,height:this.clientHeight};}
  setPointerCapture(i){this.captured=i;}
  async dispatch(e,other={}){return this.listeners[e]?.({preventDefault(){},...other});}
  click(){if(this.tag==='a') downloads.push({name:this.download,blob:currentBlob}); return this.dispatch('click');}
}
const ids=Object.fromEntries(Array.from(html.matchAll(/id="([^"]+)"/g),m=>[m[1],new Element('',m[1])]));
const presetButtons=Array.from(html.matchAll(/data-preset="([^"]+)"/g),m=>{const b=new Element('button');b.dataset.preset=m[1];return b;});
const document={readyState:'complete',hidden:false,body:new Element('body'),listeners:{},
  getElementById:k=>ids[k],querySelectorAll:k=>k==='[data-preset]'?presetButtons:[],
  createElement:k=>new Element(k),addEventListener(k,v){this.listeners[k]=v;}};
let audioStarts=0, audioStops=0, frequencyUpdates=0;
class AudioContext {
  constructor(){this.state='suspended';this.currentTime=0;this.destination={};}
  resume(){this.state='running';return Promise.resolve();}
  createGain(){return {gain:{value:0,setTargetAtTime:(x)=>assert.ok(Number.isFinite(x)&&x>=0)},connect(node){return node;}};}
  createPeriodicWave(){return {};}
  createOscillator(){return {frequency:{value:1,setTargetAtTime:(v)=>{assert.ok(v>0&&v<2000);frequencyUpdates++;}},
    setPeriodicWave(){},connect(node){return node;},start(){++audioStarts;},stop(){++audioStops;}};}
}
const context={console,Blob,AudioContext,devicePixelRatio:2,document,
  URL:{createObjectURL(blob){currentBlob=blob;return 'blob:private/'+(++id);},revokeObjectURL(){}},
  addEventListener(){},ResizeObserver:class{observe(){}},
  setTimeout(f,ms){if(ms<100)timers.push(f);return ++id;},
  requestAnimationFrame(f){raf=f;return ++id;}};
context.window=context;
vm.createContext(context);
const scripts=standalone ? [...html.matchAll(/<script data-inline="([^"]+)">([\s\S]*?)<\/script>/g)].map(m=>[m[1],m[2]]) : ['engine.js','app.js'].map(f=>[f,fs.readFileSync(path.join(root,f),'utf8')]);
assert.deepEqual(scripts.map(([f])=>f),['engine.js','app.js']);
for(const [file,source] of scripts) vm.runInContext(source,context,{filename:file});
const tick=(t)=>{assert.ok(raf);const callback=raf;raf=null;callback(t);};
async function getSaved(name){
  const d=downloads.pop();
  assert.ok(d.name.endsWith(name),d.name);
  return Buffer.from(await d.blob.arrayBuffer());
}
async function main(){
  tick(0);
  assert.equal(ids.play.innerText,'Start motion');
  assert.equal(ids.listen.attrs['aria-pressed'],'false'); assert.equal(audioStarts,0);
  assert.equal(ids.clock.textContent,'0.00'); assert.ok(draws>=40);
  assert.equal(ids.voices.children.length,4);
  assert.equal(presetButtons.find(x=>x.dataset.preset==='frustrated').attrs['aria-pressed'],'true','land on audible A/B preset');
  await presetButtons.find(x=>x.dataset.preset==='frustrated').click();
  tick(17); assert.equal(ids.voices.children.length,4);
  await ids.play.click();
  for(let i=2;i<55;i++) tick(i*17);
  assert.ok(Number(ids.clock.textContent)>.75);
  await ids.play.click(); tick(960);
  await ids.monitorB.click(); tick(977);
  assert.equal(ids.monitorB.attrs['aria-pressed'],'true'); assert.equal(ids.networkLabel.textContent,'B / SCRAMBLED');
  await ids.save.click(); const before=JSON.parse(await getSaved('.json'));
  assert.ok(before.baseline.state.theta.some((phase,i)=> Math.abs(phase-before.control.state.theta[i])>.01));
  await ids.nudge.click(); tick(994);
  await ids.save.click(); const after=JSON.parse(await getSaved('.json'));
  assert.equal(after.format,'chord-ecology/1');
  assert.equal(after.monitor,'B');
  for(const key of ['baseline','control']){
    const d=after[key].state.theta[0]-before[key].state.theta[0];
    assert.ok(Math.abs(Math.sin(d-Math.PI/6))<1e-12,'same one-semitone nudge in A and B');
  }
  assert.equal(after.baseline.state.t,before.baseline.state.t);
  await ids.listen.click(); tick(1011);
  assert.equal(ids.listen.attrs['aria-pressed'],'true'); assert.ok(audioStarts>0); assert.ok(frequencyUpdates>0);
  await ids.listen.click(); assert.ok(audioStops>0);
  await ids.wav.click(); timers.shift()(); const wave=await getSaved('.wav');
  await ids.wav.click(); timers.shift()(); const wave2=await getSaved('.wav');
  assert.ok(wave.equals(wave2),'paused WAV replay byte-identical');
  assert.equal(wave.toString('ascii',0,4),'RIFF'); assert.equal(wave.toString('ascii',8,12),'WAVE');
  assert.equal(wave.readUInt32LE(24),24000); assert.equal(wave.readUInt32LE(40),384000);
  let peak=0;for(let i=44;i<wave.length;i+=2)peak=Math.max(peak,Math.abs(wave.readInt16LE(i)));
  assert.ok(100<peak&&peak<16384,'audible below clipping');
  function load(obj){const json=JSON.stringify(obj);ids.load.files=[{size:json.length,text:()=>Promise.resolve(json)}];return ids.load.dispatch('change');}
  await presetButtons.find(x=>x.dataset.preset==='splay').click(); tick(1028);
  assert.equal(ids.voices.children.length,3);
  assert.match(ids.presetDescription.textContent,/same links/);
  const tampered=JSON.parse(JSON.stringify(after));
  tampered.control.config.omega[0]+=.125;
  await load(tampered);
  assert.match(ids.notice.textContent,/Could not load session/);
  assert.equal(ids.voices.children.length,3,'failed import leaves existing network intact');
  await load(after); tick(1045);
  assert.match(ids.notice.textContent,/Session loaded/);
  assert.equal(ids.monitorB.attrs['aria-pressed'],'true'); assert.equal(ids.voices.children.length,4);
  await ids.reset.click();tick(1062);assert.equal(ids.clock.textContent,'0.00');
  ids.seed.value='123'; await ids.seedForm.dispatch('submit');tick(1079);
  await ids.save.click();assert.equal(JSON.parse(await getSaved('.json')).seed,123);
  assert.match(css,/#wheel\{[^}]*touch-action:none/);
  console.log(JSON.stringify({status:'passed',kind:'Node VM DOM/canvas/audio-parameter doubles, not a real browser',drawCalls:draws,audioStarts,audioStops,wavBytes:wave.length,wavSeconds:8,wavPeak:peak,byteIdentical:true,invalidControlsRejected:true}));
}
main().catch(e=>{console.error(e);process.exitCode=1;});
