'use strict';
const { chromium }=require('playwright');
const assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url');
const path=require('node:path');
const fs=require('node:fs/promises');
(async()=>{
  const browser=await chromium.launch({...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),args:['--no-sandbox','--disable-dev-shm-usage']});
  try{
    for(const file of ['championship.html','dist/Chord_Ecology_Championship.html']){
      for(const width of [320,390,1440]){
        const context=await browser.newContext({viewport:{width,height:850},isMobile:width<400,hasTouch:width<400,offline:true,acceptDownloads:true});
        const page=await context.newPage(),errors=[],network=[];
        page.on('pageerror',err=>errors.push(err.message));
        page.on('request',req=>{if(/^https?:/.test(req.url()))network.push(req.url());});
        await page.goto(pathToFileURL(path.resolve(file)).href);
        const click=async(selector)=>page.locator(selector).click({timeout:3000});
        const session=async()=>{const [download]=await Promise.all([page.waitForEvent('download'),click('#save')]);return JSON.parse(await fs.readFile(await download.path(),'utf8'));};
        await click('[data-mode-button=lab]');
        await click('#nudge');
        const prior=await session();
        await click('[data-mode-button=play]');
        await click('#hear-wiring');
        await page.waitForFunction(()=>!document.querySelector('#rhythm-preview').paused);
        assert.match(await page.locator('#rhythm-segment').textContent(),/A · Original/);
        assert.match(await page.locator('#rhythm-result').textContent(),/A: 30 relative ticks; B: 13 relative ticks/);
        const [download]=await Promise.all([page.waitForEvent('download'),click('#download-rhythm')]);
        const wav=await fs.readFile(await download.path());
        assert.equal(wav.toString('ascii',0,4),'RIFF');assert.equal(wav.readUInt32LE(24),24000);
        assert.equal(wav.readUInt32LE(40),wav.length-44);assert.ok(wav.length>2100000&&wav.length<2300000);
        await page.locator('#rhythm-preview').evaluate(a=>a.currentTime=12);
        await page.waitForFunction(()=>document.querySelector('#rhythm-segment').textContent.includes('B · Reassigned'));
        await click('#stop-rhythm');
        assert.equal(await page.locator('#rhythm-preview').getAttribute('src'),null);
        await click('[data-mode-button=lab]');
        assert.deepEqual(await session(),prior);
        await click('[data-mode-button=play]');
        await click('#hear-wiring');
        const [again]=await Promise.all([page.waitForEvent('download'),click('#download-rhythm')]);
        assert.deepEqual(await fs.readFile(await again.path()),wav);
        await page.evaluate(()=>Object.defineProperty(document,'hidden',{configurable:true,value:true}));
        await page.evaluate(()=>document.dispatchEvent(new Event('visibilitychange')));
        assert.equal(await page.locator('#rhythm-preview').getAttribute('src'),null);
        const geometry=await page.evaluate(()=>[innerWidth,document.documentElement.scrollWidth]);
        assert.ok(geometry.every(x=>x===width),JSON.stringify(geometry));
        assert.deepEqual(errors,[]);assert.deepEqual(network,[]);
        console.log(file+' '+width+'px: sequence, seek label, same live state, deterministic WAV, stop + hidden-tab cleanup');
        await context.close();
      }
    }
  } finally{await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
