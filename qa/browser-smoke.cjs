'use strict';
const { chromium }=require('playwright');
const assert=require('node:assert/strict');
const { pathToFileURL }=require('node:url');
const path=require('node:path');
const fs=require('node:fs/promises');

(async()=>{
 const browser=await chromium.launch({...(process.env.CHROMIUM_PATH ? {executablePath:process.env.CHROMIUM_PATH} : {}),headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});
 try {
  for(const [filename,viewport] of [
   ['index.html',{width:1365,height:900}],
   ['dist/Chord_Ecology.html',{width:390,height:844}]
  ]) {
   const context=await browser.newContext({viewport,acceptDownloads:true,offline:true});
   const page=await context.newPage();
   const errors=[],external=[];
   page.on('pageerror',e=>errors.push(e.message));
   page.on('request',r=>{if(/^https?:/.test(r.url()))external.push(r.url())});
   await page.goto(pathToFileURL(path.resolve(filename)).href);
   await page.waitForFunction(()=>!!globalThis.ChordEngine && document.querySelector('#voice')?.options.length>0);
   assert.equal(await page.locator('h1').innerText(),'Chord Ecology');
   assert.equal(await page.locator('#play').getAttribute('aria-pressed'),'false');
   await page.locator('#play').click();
   assert.equal(await page.locator('#play').getAttribute('aria-pressed'),'true');
   await page.waitForTimeout(275);
   await page.locator('#play').click();
   await page.locator('[data-preset=splay]').click();
   assert.equal(await page.locator('[data-preset=splay]').getAttribute('aria-pressed'),'true');
   await page.locator('#monitorB').click();
   assert.equal(await page.locator('#monitorB').getAttribute('aria-pressed'),'true');
   await page.locator('#nudge').click();
   await page.locator('#listen').click();
   await page.waitForFunction(()=>document.querySelector('#listen').getAttribute('aria-pressed')==='true');
   await page.locator('#listen').click();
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
   console.log(JSON.stringify({file:filename,viewport,geometry,sessionKeys:Object.keys(exported),wavBytes:bytes.length,errors,external}));
   await context.close();
  }
 } finally { await browser.close() }
})().catch(e=>{console.error(e);process.exitCode=1});
