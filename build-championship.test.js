'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const vm = require('node:vm');
const {spawnSync} = require('node:child_process');
const sourceScript = path.join(__dirname,'build-championship.js');

function setup(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(),'chord-bundle-'));
  t.after(() => fs.rmSync(dir,{recursive:true,force:true}));
  function write(file,body) {fs.writeFileSync(path.join(dir,file),body);}
  write('championship.html','<!doctype html><head><link rel="stylesheet" href="style.css">\n<link href="championship.css" rel="stylesheet">\n<script src="engine.js" defer></script><script defer src="championship-engine.js"></script><script src="championship-presets.js" defer></script><script src="harmony.js" defer></script><script src="championship.js" defer></script><script src="app.js" defer></script></head><body><div id="transport"></div></body></html>');
  write('style.css','body{color:white}');
  write('championship.css','#transport{display:block}');
  write('engine.js','globalThis.marks = ["E"];');
  write('championship-engine.js','marks.push("C");');
  write('championship-presets.js','marks.push("P");');
  write('harmony.js','marks.push("H");');
  write('championship.js','marks.push("</script>");');
  write('app.js','marks.push("A");');
  function run() {return spawnSync(process.execPath,[path.join(dir,'build-championship.js')],{encoding:'utf8',cwd:'/'});}
  function input() {return fs.readFileSync(path.join(dir,'championship.html'),'utf8');}
  function output() {return fs.readFileSync(path.join(dir,'dist','Chord_Ecology_Championship.html'),'utf8');}
  if (fs.existsSync(sourceScript)) fs.copyFileSync(sourceScript,path.join(dir,'build-championship.js'));
  return {dir,run,write,input,output};
}
test('build is deterministic, inlines styles and executes classics after body markup in source order',t=>{
  const p=setup(t), result=p.run(); assert.equal(result.status,0,result.stderr);
  const out=p.output();
  assert.match(out,/body\{color:white\}/); assert.match(out,/#transport\{display:block\}/);
  assert.doesNotMatch(out,/<(?:link|script)\b[^>]+\b(?:src|href)\s*=/i);
  const ctx=vm.createContext({});
  for (const block of out.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi)) {
    assert.ok(block.index > out.indexOf('id="transport"')); vm.runInContext(block[1],ctx);
  }
  assert.equal(JSON.stringify(ctx.marks),'["E","C","P","H","</script>","A"]');
  assert.equal(p.run().status,0); assert.equal(p.output(),out);
});
test('missing listed file refuses build and leaves no output',t=>{
  const p=setup(t); fs.rmSync(path.join(p.dir,'championship-engine.js'));
  const result=p.run(); assert.notEqual(result.status,0); assert.match(result.stderr,/championship-engine\.js/);
  assert.throws(p.output,/ENOENT/);
});
test('refuses undeclared external, path traversal, data CSS fetches and nondeterministic script attributes',t=>{
  const p=setup(t); const clean=p.input();
  for (const snippet of ['<script src="https://example.org/x.js" defer></script>',
    '<script src="../x.js" defer></script>','<script src="app.js" async></script>',
    '<script src="app.js" type="module"></script>','<link rel="stylesheet" href="//example.org/x.css">']) {
    p.write('championship.html',clean.replace('</head>',snippet+'</head>'));
    assert.notEqual(p.run().status,0,snippet);
  }
  p.write('championship.html',clean);
  p.write('championship.css','body{background:url("https://example.org/x.png")}');
  assert.notEqual(p.run().status,0);
});
