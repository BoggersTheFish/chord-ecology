'use strict';
/* Build the private offline Championship entry without changing the baseline build. */
const fs = require('node:fs');
const path = require('node:path');
const base = __dirname;
const required = new Set(['style.css','championship.css','engine.js','championship-engine.js','championship-presets.js','harmony.js','championship.js','app.js']);
const allowed = required;
const seen = new Set();
const deferred = [];
function attrs(s) {
  const out = Object.create(null);
  const token = /\s+([\w:-]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>\x60]+)))?/gy;
  let end=0, m;
  while ((m=token.exec(s)) !== null) {
    const key = m[1].toLowerCase();
    if (Object.hasOwn(out,key)) throw new Error('Duplicate attribute: '+key);
    out[key] = m[2] ?? m[3] ?? m[4] ?? true;
    end = token.lastIndex;
  }
  if (s.slice(end).trim() !== '' && s.slice(end).trim() !== '/') throw new Error('Unsupported asset markup: '+s);
  return out;
}
function asset(name,ext) {
  if (typeof name !== 'string' || !name.endsWith(ext) || !allowed.has(name)) throw new Error('Unexpected standalone asset: '+name);
  if (seen.has(name)) throw new Error('Duplicate standalone asset: '+name);
  seen.add(name);
  return fs.readFileSync(path.join(base,name),'utf8');
}
let html = fs.readFileSync(path.join(base,'championship.html'),'utf8');
const tag = /<!--[\s\S]*?-->|<link\b([^>]*)>|<script\b([^>]*)>([\s\S]*?)<\/script\s*>/gi;
html = html.replace(tag,(markup,linkAttrs,scriptAttrs,body) => {
  if (linkAttrs !== undefined) {
    const a = attrs(linkAttrs);
    if (a.rel !== 'stylesheet' || Object.keys(a).some(k=>!['rel','href'].includes(k))) throw new Error('Expected a plain local stylesheet');
    const css = asset(a.href,'.css');
    if (/@import\b/i.test(css) || /\burl\s*\(/i.test(css)) throw new Error('Standalone stylesheet references nested assets: '+a.href);
    return '<style data-inline="'+a.href+'">\n'+css.replace(/<\/style/gi,m=>'<\\/'+m.slice(2))+'\n</style>';
  }
  if (scriptAttrs !== undefined) {
    const a=attrs(scriptAttrs);
    if (!Object.hasOwn(a,'src')) return markup;
    if (Object.keys(a).some(k=>!['src','defer','type'].includes(k)) ||
        (a.type !== undefined && a.type !== 'text/javascript') || body.trim() !== '') {
      throw new Error('Expected a classic synchronous or defer script: '+a.src);
    }
    const code = asset(a.src,'.js').replace(/<\/script/gi,m=>'<\\/'+m.slice(2));
    const block = '<script data-inline="'+a.src+'">\n'+code+'\n</script>';
    if (!Object.hasOwn(a,'defer')) return block;
    deferred.push(block);
    return '';
  }
  return markup;
});
for (const name of required) if (!seen.has(name)) throw new Error('Missing standalone asset reference: '+name);
// Removing the deferred tags leaves blank, indented source lines.
html = html.replace(/^[\t ]+$/gm,'');
// Defer is ignored on inline scripts; after the source body preserves parse order and DOM availability.
if (!/<\/body\s*>[\s\S]*<\/html\s*>\s*$/i.test(html)) throw new Error('Missing final body/html close');
html = html.replace(/(<\/body\s*>)([\s\S]*<\/html\s*>\s*)$/i,(_,body,tail)=>deferred.join('\n')+'\n'+body+tail);
const destination = path.join(base,'dist','Chord_Ecology_Championship.html');
fs.mkdirSync(path.dirname(destination),{recursive:true});
fs.writeFileSync(destination,html);
console.log(destination);
