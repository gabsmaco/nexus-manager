// Infographic roster cross (plan 100, item 5.1): read-only, labelled non-official, never claims OFICIAL, covers every state.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {cross} from '../tools/transfers-cross.mjs';
const cat={teams:[{id:'A',name:'Club A'},{id:'B',name:'Club B'}],players:[{name:'Ana',team:'A'},{name:'Bia',team:'B'},{name:'Cris',team:null},{name:'Dup',team:'A'},{name:'dup',team:'B'}]};
const art={clubs:{A:{listed:[{name:'Ana'},{name:'Bia'},{name:'Cris'},{name:'Zed'},{name:'Dup'}],stays:['Ana'],negotiating:[{name:'Bia'}]}}};
const r=cross(art,cat),st=n=>r.filter(x=>x.name===n).map(x=>x.state);
assert.equal(st('Ana')[0],'bate (ja esta no clube)');assert.equal(st('Ana').length,2);
assert.equal(st('Bia')[0],'em outro clube');assert.equal(st('Cris')[0],'sem clube');assert.equal(st('Zed')[0],'sem cadastro');assert.match(st('Dup')[0],/^ambiguo \(2/);
assert.ok(r.every(x=>!/oficial/i.test(JSON.stringify(x))),'a arte nunca vira OFICIAL');
// the committed file: attribution present, flagged non-official, and no field that could move a player
const f=JSON.parse(readFileSync('docs/dev/infographic-rosters-2027.json','utf8'));
assert.equal(f.source.author,'@ratotolol');assert.equal(f.source.official,false);assert.ok(Object.keys(f.clubs).length>=8);
assert.ok(!JSON.stringify(f).includes('"status"'),'sem status: nao entra no aplicador');
console.log('transfers-cross: ok');
