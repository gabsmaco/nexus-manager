// Plan 095-F: no inline event-handler attributes (onerror=, onclick=...) in the game's HTML strings or index.html, so a strict CSP can be enabled later.
// Property assignments (el.onclick=..., q.onerror=...) are fine: they are preceded by a dot, which the pattern does not accept.
import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
const files=readdirSync('.').filter(f=>/[.](js|html)$/.test(f));
const re=/[ "'`<>]on(error|click|dblclick|load|change|input|submit|mouse[a-z]+|focus|blur|key[a-z]+|touch[a-z]+|pointer[a-z]+)=["']/g;
// the pattern must really catch an attribute (guards against an accidental weakening of the regex)
assert.ok(new RegExp(re.source).test('<img src="x" onerror="this.remove()">'),'pattern catches onerror');
assert.ok(new RegExp(re.source).test("<button onclick='go()'>"),'pattern catches onclick');
assert.ok(!new RegExp(re.source).test('q.onerror=()=>r()'),'pattern ignores property assignment');
const bad=[];
for(const f of files){const t=readFileSync(f,'utf8');let m;while((m=re.exec(t)))bad.push(f+': '+t.slice(Math.max(0,m.index-30),m.index+50).split('\n').join(' '))}
assert.deepEqual(bad,[],'atributos inline encontrados');
assert.match(readFileSync('index.html','utf8'),/ui-imgfallback[.]js/,'o listener de imagens esta carregado');
assert.match(readFileSync('ui-imgfallback.js','utf8'),/addEventListener[(]'error'/,'listener de erro');
console.log('no-inline-handlers: ok ('+files.length+' arquivos)');
