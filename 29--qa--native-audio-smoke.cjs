'use strict';
const { chromium }=require('playwright-core');
const assert=require('node:assert/strict');
const { pathToFileURL }=require('node:url');
const path=require('node:path');
const fs=require('node:fs/promises');

(async()=>{
 const binary = require('@sparticuz/chromium');
 const browser=await chromium.launch({executablePath:await binary.executablePath(),headless:true,args:binary.args.filter(x=>x!=='--mute-audio' && x!=='--single-process')});
 try {
  for(const [filename,viewport] of [
   ['index.html',{width:1365,height:900}],
   ['dist/Chord_Ecology.html',{width:390,height:844}],
   ['dist/Chord_Ecology.html',{width:320,height:700}]
  ]) {
   const context=await browser.newContext({viewport,acceptDownloads:true,offline:true});
   const page=await context.newPage();
   const errors=[],external=[];
   page.on('pageerror',e=>errors.push(e.message));
   page.on('request',r=>{if(/^https?:/.test(r.url()))external.push(r.url())});
   await page.addInitScript(() => {
     const connect = AudioNode.prototype.connect;
     AudioNode.prototype.connect = function(destination, ...rest) {
       if(destination === this.context.destination && this instanceof GainNode) {
          const analyser = this.context.createAnalyser();
          connect.call(this, analyser);
          globalThis.capture = analyser;
       }
       return connect.call(this, destination, ...rest);
     };
     globalThis.signal = () => {
       const a = globalThis.capture;
       if (!a) return { rms: 0, running: false };
       const samples = new Float32Array(a.fftSize);
       a.getFloatTimeDomainData(samples);
       return { rms: Math.sqrt(samples.reduce((p,x)=>p+x*x,0)/samples.length), running:a.context.state==='running' };
     };
   });
   await page.goto(pathToFileURL(path.resolve(filename)).href);
   await page.waitForFunction(()=>!!globalThis.ChordEngine && document.querySelector('#voice')?.options.length>0);
   assert.equal(await page.locator('h1').innerText(),'Chord Ecology');
   assert.equal(await page.locator('#play').getAttribute('aria-pressed'),'false');
   await page.locator('#play').click();
   assert.equal(await page.locator('#play').getAttribute('aria-pressed'),'true');
   await page.waitForTimeout(275);
   await page.locator('#play').click();
   await page.locator('[data-preset=frustrated]').click();
   assert.equal(await page.locator('[data-preset=frustrated]').getAttribute('aria-pressed'),'true');
   await page.locator('#monitorB').click();
   assert.equal(await page.locator('#monitorB').getAttribute('aria-pressed'),'true');
   await page.locator('#nudge').click();
   await page.locator('#listen').click();
   await page.waitForFunction(()=>document.querySelector('#listen').getAttribute('aria-pressed')==='true');
   await page.waitForFunction(() => signal().running && signal().rms > 0.0001);
   const soundB = await page.evaluate(()=>signal());
   await page.locator('#monitorA').click();
   await page.waitForFunction(() => signal().rms > 0.0001);
   const soundA = await page.evaluate(()=>signal());
   await page.locator('#listen').click();
   await page.waitForFunction(() => signal().rms < .00001);
   const [json]=await Promise.all([page.waitForEvent('download'),page.locator('#save').click()]);
   const exported=JSON.parse(await fs.readFile(await json.path(),'utf8'));
   assert.ok(exported && Object.keys(exported).length>=3);
   await page.locator('#load').setInputFiles({name:'session.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(exported))});
   const [wav]=await Promise.all([page.waitForEvent('download'),page.locator('#wav').click()]);
   const bytes=await fs.readFile(await wav.path());
   assert.equal(bytes.toString('ascii',0,4),'RIFF');
   assert.equal(bytes.toString('ascii',8,12),'WAVE');
   assert.ok(bytes.length>64000);
   const geometry=await page.evaluate(()=>({screen:innerWidth,body:document.documentElement.scrollWidth}));
   assert.ok(geometry.body<=geometry.screen+1,JSON.stringify(geometry));
   assert.deepEqual(external,[]);
   assert.deepEqual(errors,[]);
   console.log(JSON.stringify({file:filename,viewport,geometry,soundA,soundB,sessionKeys:Object.keys(exported),wavBytes:bytes.length,errors,external}));
   await page.screenshot({path:'observed-' + viewport.width + '.png',fullPage:true});
   await context.close();
  }
 } finally { await browser.close() }
})().catch(e=>{console.error(e);process.exitCode=1});
