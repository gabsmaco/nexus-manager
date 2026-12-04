// "No button without effect" (v1-roteiro-30min): every rendered action has a handler; the audit must also
// catch a dead button (negative cases), not only pass.
import assert from 'node:assert/strict';
import {rendered,handled,audit} from '../tools/action-audit.mjs';
// rendered: btn(label, action) and data-a literals, incl. escaped quotes and computed labels
assert.deepEqual([...rendered(`btn('Assinar','spaccept',d.id)+btn(x?'A':'B','toggle')+'<button data-a="dmclose">'+"<b data-a=\\"esc\\">"`)].sort(),['dmclose','esc','spaccept','toggle']);
// each handler shape is recognized
const shapes={
 core:`switch(a){case'go':return go(id);}`,
 selector:`e.target.closest('[data-a="mkclear"]')`,
 eq:`if(b.dataset.a==='pnopen')x()`,
 map:`const acts={'swap':()=>1}`,
 mapBare:`const acts={ swap: ()=>1 }`,
 includes:`if(['spaccept','spreject'].includes(a))f()`,
 guard:`if(a!=='dmhelp'&&a!=='dmclose')return;`,
 prefix:`closest('[data-a^="dsm"]')`,
 regex:`if(!/^ac(up|down)$/.test(b.dataset.a))return;`
};
const want={core:'go',selector:'mkclear',eq:'pnopen',map:'swap',mapBare:'swap',includes:'spreject',guard:'dmclose',prefix:'dsmclose',regex:'acdown'};
for(const [k,src] of Object.entries(shapes))assert.ok(handled(want[k],src),'shape '+k);
// negative: a rendered action nobody handles is reported
assert.equal(handled('ghost',Object.values(shapes).join('\n')),false,'dead button is caught');
assert.equal(handled('acside',shapes.regex),false,'regex alternation is applied exactly');
assert.equal(handled('swa',shapes.map),false,'no partial-name match');
assert.equal(handled('xdsm',shapes.prefix),false,'prefix only at the start');
// the real interface: no dead buttons
const r=audit();
assert.ok(r.files>40&&r.actions>100,'interface scanned: '+JSON.stringify({files:r.files,actions:r.actions}));
assert.deepEqual(r.missing,[],'rendered actions without handler: '+JSON.stringify(r.missing));
console.log(`action-audit ok: ${r.actions} ações em ${r.files} arquivos, todas com handler`);
