// Design-token lint (7385121579/7385149132): raw values counted outside custom-property definitions; the real CSS never
// exceeds the ratchet baseline and has no global property defined in two files.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {scan,measure,compare,cssFiles} from '../tools/token-lint.mjs';
const s=scan('/* #fff */:root{--a:#000;--b:rgba(0,0,0,.5)}.x{color:#fff;background:linear-gradient(#000,rgba(1,2,3,.4));font-size:12px;border-color:var(--a)}.y{font-size:var(--fs-sm)}');
assert.equal(s.colors,3);assert.equal(s.fontPx,1);assert.deepEqual(s.defs,['--a','--b']);
const m=measure(['a.css','b.css'],f=>f==='a.css'?':root{--x:1px}.a{color:#111}':':root{--x:2px}');
assert.deepEqual(Object.keys(m.conflicts),['--x']);assert.equal(m.total.colors,1);
assert.deepEqual(compare(m,{per:{'a.css':{colors:1,fontPx:0},'b.css':{colors:0,fontPx:0}},conflicts:{'--x':1}}),[]);
assert.match(compare(m,{per:{'a.css':{colors:0,fontPx:0},'b.css':{colors:0,fontPx:0}},conflicts:{}}).join('\n'),/a\.css: colors 1 > linha de base 0[\s\S]*--x: nova propriedade/);
// the real site
const files=cssFiles();assert.equal(files[0],'tokens.css','tokens load first');
const cur=measure(files,f=>readFileSync(f,'utf8')),base=JSON.parse(readFileSync('docs/design/token-baseline.json','utf8'));
assert.deepEqual(compare(cur,base),[]);assert.deepEqual(cur.conflicts,{},'no global property defined twice');
// exceptions and unresolved references
{const e=scan('.t{color:#123456 /* token-ok: cor oficial do time */;background:#000}.u{color:var(--nope);border-color:var(--x,#000)}');assert.equal(e.colors,2,'exception skipped, fallback colour still counted');assert.deepEqual(e.refs,['--nope']);
 const mm=measure(['a.css'],()=>':root{--a:1px}.a{width:var(--a);color:var(--ghost)}');assert.deepEqual(mm.unresolved,['--ghost']);
 assert.match(compare(mm,{per:{'a.css':{colors:0,fontPx:0}},conflicts:{},unresolved:[]}).join(),/--ghost: var\(\) sem definição/);assert.deepEqual(compare(mm,{per:{'a.css':{colors:0,fontPx:0}},conflicts:{},unresolved:['--ghost']}),[]);}
console.log('token-lint ok ('+cur.total.colors+' cores soltas, '+cur.total.fontPx+' font-size px)');
