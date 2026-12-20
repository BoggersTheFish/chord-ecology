'use strict';
const { chromium } = require("playwright");
const assert = require("node:assert/strict");
const { pathToFileURL } = require("node:url");
const path = require("node:path");
(async () => {
  const browser = await chromium.launch({...(process.env.CHROMIUM_PATH ? {executablePath:process.env.CHROMIUM_PATH} : {}),args:['--no-sandbox','--disable-dev-shm-usage']});
  try {
    for (const width of [320,390,1440]) {
      for (const file of process.argv.slice(2).length ? process.argv.slice(2) : ['championship.html']) {
        const context = await browser.newContext({viewport:{width,height:850},isMobile:width<400,hasTouch:width<400,offline:true,acceptDownloads:true,reducedMotion: width===320?'reduce':'no-preference'});
        const page=await context.newPage(),errors=[],network=[];
        page.on('pageerror',e=>errors.push(e.message));
        page.on('request',r=>{if(/^https?:/.test(r.url()))network.push(r.url())});
        await page.goto(pathToFileURL(path.resolve(file)).href);
        const start=page.getByRole('button',{name:'Start audio & motion',exact:true});
        await start.focus({timeout:3000});
        await page.keyboard.press('Enter');
        await page.waitForFunction(()=>document.querySelector('#listen').getAttribute('aria-pressed')==='true' && Number(document.querySelector('#clock').textContent)>0.1,null,{timeout:5000});
        await page.getByRole('button',{name:'Pause & mute',exact:true}).click();
        assert.equal(await page.locator('#listen').getAttribute('aria-pressed'),'false');
        await page.getByRole('button',{name:'Laboratory',exact:true}).click();
        await page.locator('#edge-w').fill('0.75');
        await page.locator('#edge-lag').fill('2.5');
        await page.getByRole('button',{name:'Apply link',exact:true}).click();
        await page.waitForFunction(()=>document.querySelector('#notice').textContent.includes('restarted'));
        const [exported]=await Promise.all([page.waitForEvent('download'),page.locator('#save').click()]);
        const fs=require('node:fs/promises'), data=JSON.parse(await fs.readFile(await exported.path(),'utf8'));
        assert.deepEqual(data.baseline.state.theta,data.control.state.theta);
        assert.equal(data.baseline.config.edges.find(e=>e.i===0&&e.j===1).w,0.75);
        assert.ok(Math.abs(data.baseline.config.edges.find(e=>e.i===0&&e.j===1).lag-2.5*2*Math.PI/12)<1e-12);
        await page.locator('#load').setInputFiles({name:'replay.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(data))});
        await page.waitForFunction(()=>document.querySelector('#notice').textContent.includes('Session loaded'));
        await page.locator('#run-proof').click();
        assert.match(await page.locator('#proof').innerText(),/same starting pitches/i);
        await page.getByRole('button',{name:'Discovery',exact:true}).click();
        await page.locator('#recipes details summary').first().click();
        const expanded=await page.evaluate(()=>({inner:innerWidth,root:document.documentElement.scrollWidth}));
        assert.ok(expanded.inner<=width+1 && expanded.root<=width+1,JSON.stringify(expanded));
        await page.locator('[data-combo=six-voice-slip]').click();
        await page.waitForFunction(()=>document.querySelectorAll('.voice-card').length===6);
        assert.equal(await page.locator('#seed').inputValue(),String(await page.evaluate(()=>ChampionshipPresets.find(r=>r.id==='six-voice-slip').seed)));
        await page.locator('#listen-rhythm').click();
        await page.waitForFunction(()=>document.querySelector('#rhythm-preview').getAttribute('src')?.startsWith('blob:'),null,{timeout:6000});
        assert.match(await page.locator('#rhythm-result').innerText(),/threshold events/);
        await page.getByRole('button',{name:'Discovery',exact:true}).click();
        await page.locator('[data-combo=splay]').click();
        await page.getByRole('button',{name:'Laboratory',exact:true}).click();
        await page.locator('#run-proof').click();
        assert.match(await page.locator('#proof').innerText(),/same voice: 0.00 st/);
        await page.locator('#seed').fill('7');
        await page.locator('#seedForm button').click();
        await page.waitForFunction(()=>document.querySelector('#notice').textContent.includes('seed 7'));
        assert.equal(await page.locator('#clock').innerText(),'0.00');
        const [seeded]=await Promise.all([page.waitForEvent('download'),page.locator('#save').click()]);
        assert.equal(JSON.parse(await fs.readFile(await seeded.path(),'utf8')).seed,7);
        await page.getByRole('button',{name:'Play',exact:true}).click();
        assert.equal(await page.getByRole('button',{name:'Play',exact:true}).getAttribute('aria-current'),'page');
        const geometry=await page.evaluate(w=>innerWidth<=w+1&&document.documentElement.scrollWidth<=w+1,width);
        assert.ok(geometry,file+' '+width+' clips horizontally');assert.deepEqual(errors,[]);assert.deepEqual(network,[]);
        console.log(file+' '+width+'px: keyboard start/audio state, edit/reset, export/import, compare, gallery, zero network/errors');
        await context.close();
      }
    }
  } finally { await browser.close(); }
})().catch(e=>{console.error(e);process.exitCode=1;});
