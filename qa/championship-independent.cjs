'use strict';
const { chromium }=require('playwright-core'), binary=require('@sparticuz/chromium'), assert=require('node:assert/strict'), fs=require('node:fs/promises'), {resolve}=require('node:path'), {pathToFileURL}=require('node:url');
const file=resolve(process.argv[2]);
(async()=>{
 const browser=await chromium.launch({executablePath:await binary.executablePath(),headless:true,args:binary.args.filter(x=>x!=='--mute-audio' && x!=='--single-process')});
 try {
  for(const width of [1365,390,320]) {
   const context=await browser.newContext({viewport:{width,height:900},acceptDownloads:true,offline:true,isMobile:width<500,hasTouch:width<500});
   const page=await context.newPage(), errors=[], http=[];
   page.setDefaultTimeout(8000);
   const q=(s)=>page.locator(s), click=(s)=>width<500?q(s).tap():q(s).click();
   const mode=(s)=>click('[data-mode-button='+s+']');
   page.on('pageerror',e=>errors.push(e.message)); page.on('request',r=>{if(/^https?:/.test(r.url()))http.push(r.url());});
   await page.addInitScript(()=>{
    const connect=AudioNode.prototype.connect;
    AudioNode.prototype.connect=function(destination,...rest){
     if(destination===this.context.destination && this instanceof GainNode){
      window.veritasAnalyser=this.context.createAnalyser();connect.call(this,window.veritasAnalyser);
     }
     return connect.call(this,destination,...rest);
    };
    window.veritasRms=()=>{const a=window.veritasAnalyser;if(!a)return 0;
      const samples=new Float32Array(a.fftSize);a.getFloatTimeDomainData(samples);return Math.sqrt(samples.reduce((s,x)=>s+x*x,0)/samples.length);};
   });
   await page.goto(pathToFileURL(file).href);
   await page.waitForFunction(()=>!!window.ChordHarmony && document.querySelector('#voice')?.options.length);
   const widths={};
   async function widthCheck(m){let geo=await page.evaluate(()=>[innerWidth,document.documentElement.scrollWidth]); widths[m]=geo;assert.ok(width>=Math.max(...geo)-1,JSON.stringify({m,geo}));}
   await widthCheck('play');
   assert.equal(await page.evaluate(()=>veritasRms()),0);
   await click('#start-session'); await page.waitForFunction(()=>veritasRms()>.0001 && Number(document.querySelector('#clock').textContent)>0);
   await click('#monitorB'); await page.waitForFunction(()=>document.querySelector('#monitorB').ariaPressed==='true');
   await click('#start-session'); await page.waitForFunction(()=>veritasRms()<.00001);
   await mode('lab'); await widthCheck('laboratory');
   await click('#run-proof'); assert.match(await q('#proof').innerText(),/2\.50 st.*0\.42 st.*4\.69 st/);
   async function save(){const [d]=await Promise.all([page.waitForEvent('download'),click('#save')]);return JSON.parse(await fs.readFile(await d.path(),'utf8'));}
   async function load(data){await q('#load').setInputFiles({name:'fixture.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(data))});}
   await q('#edge-pair').selectOption('0:1'); await q('#edge-w').fill('3.5'); await q('#edge-lag').fill('-1.5');
   await click('#edge-form button[type=submit]'); assert.match(await q('#edge-status').innerText(),/A and B restarted together/);
   let data=await save();
   assert.deepEqual(data.baseline.state, data.control.state);
   const updated=data.baseline.config.edges.find(e=>e.i===0&&e.j===1);
   assert.equal(updated.w,3.5); assert.ok(Math.abs(updated.lag+Math.PI/4)<1e-12);
   const bag=(d)=>d.edges.map(e=>JSON.stringify([e.w,e.lag])).sort();
   assert.deepEqual(bag(data.baseline.config),bag(data.control.config));
   await click('#nudge'); const nudged=await save();
   assert.deepEqual(nudged.baseline.state,nudged.control.state);
   assert.notDeepEqual(nudged.baseline.state,data.baseline.state);
   await click('#reset'); assert.deepEqual((await save()).baseline.state,data.baseline.state);
   await click('#remove-edge'); const removed=await save();
   assert.ok(!removed.baseline.config.edges.some(e=>e.i===0&&e.j===1)); assert.deepEqual(removed.baseline.state,removed.control.state);
   await load(nudged); await page.waitForFunction(()=>/Session loaded/.test(document.querySelector('#notice').textContent));
   assert.deepEqual(await save(),nudged);
   const invalid=JSON.parse(JSON.stringify(nudged));invalid.control.config.edges[0].w=900;
   await load(invalid); await page.waitForFunction(()=>/Could not load/.test(document.querySelector('#notice').textContent));
   assert.deepEqual(await save(),nudged);
   const [download]=await Promise.all([page.waitForEvent('download'),click('#wav')]); const wav=await fs.readFile(await download.path());
   assert.equal(wav.toString('ascii',0,4),'RIFF'); assert.equal(wav.length,384044);
   let peak=0;for(let i=44;i<wav.length;i+=2)peak=Math.max(peak,Math.abs(wav.readInt16LE(i)));
   assert.ok(peak>0&&peak<32767);
   await mode('discovery'); await widthCheck('discovery');
   let cards=await q('[data-combo]').count(); assert.ok(cards>3);
   await q('#recipes details').first().locator('summary').click(); await widthCheck('discoveryExpanded');
   if(width<500) await q('[data-combo]').first().tap(); else await q('[data-combo]').first().click();
   await page.waitForFunction(()=>document.querySelector('.championship').dataset.mode==='play');
   for(let i=0;i<3;i++){await mode('lab');await mode('discovery');await mode('play');}
   if (await q('#listen-rhythm').isHidden() && await q('.sound-design summary').isVisible()) await click('.sound-design summary'); await click('#listen-rhythm'); await page.waitForFunction(()=>!document.querySelector('#rhythm-preview').hidden && document.querySelector('#rhythm-preview').readyState>=2);
   const rhythm=await page.evaluate(async()=>{const a=document.querySelector('#rhythm-preview');const buf=await(await fetch(a.src)).arrayBuffer();const decoded=await new AudioContext().decodeAudioData(buf);let peak=0;for(let i=0;i<decoded.numberOfChannels;i++){for(const x of decoded.getChannelData(i))peak=Math.max(peak,Math.abs(x));}return {paused:a.paused,t:a.currentTime,peak,duration:decoded.duration,rate:decoded.sampleRate,channels:decoded.numberOfChannels};});
   assert.ok(rhythm.peak>0&&rhythm.peak<1); assert.equal(rhythm.paused,false);
   await widthCheck('withRhythmPlayer');
   const result = await q('#rhythm-result').innerText(); assert.match(result,/threshold events/);
   await click('#monitorB'); assert.ok(await q('#rhythm-preview').isHidden());
   await mode('lab'); await click('[data-preset=splay]'); await click('#run-proof');
   assert.match(await q('#proof').innerText(),/Largest A\/B difference for the same voice: 0\.00 st/);
   await click('#start-session'); await page.waitForFunction(()=>Number(document.querySelector('#clock').textContent)>.15);
   await click('#start-session'); const livePair=await save();
   assert.ok(livePair.baseline.state.t>.15); assert.deepEqual(livePair.baseline.state,livePair.control.state);
   assert.deepEqual(errors,[]); assert.deepEqual(http,[]);
   console.log(JSON.stringify({file,width,widths,cards,peak,rhythm,errors,http}));
   await context.close();
  }
 } finally {await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
