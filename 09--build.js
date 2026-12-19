'use strict';
const fs = require('node:fs');
const path = require('node:path');
const base = __dirname;
let html = fs.readFileSync(path.join(base, 'index.html'), 'utf8');
function inline(file, pattern, open, close, escapePattern) {
  const source = fs.readFileSync(path.join(base, file), 'utf8');
  if (!pattern.test(html)) throw new Error('Missing asset reference: ' + file);
  html = html.replace(pattern, () => open + '\n' + source.replace(escapePattern, m => '<\\/' + m.slice(2)) + '\n' + close);
}
inline('style.css', /<link\b(?=[^>]*\bhref=["']style\.css["'])[^>]*>/i, '<style>', '</style>', /<\/style/gi);
const scripts=[];
for (const name of ['engine.js', 'app.js']) {
  const escaped = name.replace('.', '\\.');
  const ref = new RegExp("<script\\b(?=[^>]*\\bsrc=[\"']"+escaped+"[\"'])[^>]*>\\s*</script>", 'i');
  if (!ref.test(html)) throw new Error('Missing asset reference: ' + name);
  html = html.replace(ref, '');
  const source = fs.readFileSync(path.join(base, name),'utf8').replace(/<\/script/gi, m => '<\\/' + m.slice(2));
  scripts.push('<script data-inline="'+name+'">\n'+source+'\n</script>');
}
if (!/<\/body>/i.test(html)) throw new Error('Missing body end');
html=html.replace(/<\/body>/i, () => scripts.join('\n')+'\n</body>');
fs.mkdirSync(path.join(base, 'dist'), {recursive:true});
const destination=path.join(base,'dist','Chord_Ecology.html');
fs.writeFileSync(destination,html);
console.log(destination);
