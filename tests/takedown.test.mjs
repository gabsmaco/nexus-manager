// painel-remocao-admin: hiding is reversible, idempotent, never deletes, validates input, keeps ids, and produces an audit trail.
import assert from 'node:assert/strict';import vm from 'node:vm';import {readFileSync} from 'node:fs';
const c=vm.createContext({window:{},console});c.window=c;vm.runInContext(readFileSync('takedown.js','utf8'),c);const X=c.NexusTakedown,J=x=>JSON.stringify(x);
const mk=()=>({players:[{id:'1',name:'Alfa',photo:'photos/1.webp',team:'T1',nick:'A'},{id:'2',name:'Beta',photo:'photos/2.webp',team:'T1'},{id:'3',name:'Gama',team:null}],teams:[{id:'T1',name:'T1',short:'T1',logo:'logos/t1.webp',localLogoPath:'logos/t1.webp'}]});
// normalize: junk dropped, duplicates merged, reasons cleaned
assert.equal(J(X.normalize([null,5,{kind:'x',id:'1'},{kind:'player'},{kind:'player',id:'1',reason:'<b>pedido</b>\n'},{kind:'player',id:'1'}])),J([{kind:'player',id:'1',at:0,reason:'b pedido /b'}]));
assert.equal(X.normalize('lixo').length,0);
// hide a player: neutral name, photo gone, id and rating-bearing fields kept; nothing deleted from the list of players
{const D=mk(),before=D.players.length;const r=X.apply(D,[{kind:'player',id:'1',reason:'r'}]);assert.equal(r.hidden,1);
 assert.equal(D.players[0].name,'Atleta oculto');assert.equal(D.players[0].photo,undefined);assert.equal(D.players[0].id,'1');assert.equal(D.players[0].team,'T1');assert.equal(D.players.length,before);assert.equal(D.players[1].name,'Beta','others untouched');
 // idempotent
 X.apply(D,[{kind:'player',id:'1',reason:'r'}]);assert.equal(D.players[0].name,'Atleta oculto');
 // restore brings the original back (applying an empty list)
 X.apply(D,[]);assert.equal(D.players[0].name,'Alfa');assert.equal(D.players[0].photo,'photos/1.webp');assert.equal(D.players[0].nick,'A');}
// photo only keeps the name; team/logo
{const D=mk();X.apply(D,[{kind:'photo',id:'2',reason:'r'},{kind:'logo',id:'T1',reason:'r'}]);assert.equal(D.players[1].name,'Beta');assert.equal(D.players[1].photo,undefined);assert.equal(D.teams[0].name,'T1');assert.equal(D.teams[0].logo,null);
 X.apply(D,[{kind:'team',id:'T1',reason:'r'}]);assert.equal(D.teams[0].name,'Time oculto');assert.equal(D.players[1].photo,'photos/2.webp','the earlier hide was undone by the new list');
 X.apply(D,[]);assert.equal(D.teams[0].name,'T1');assert.equal(D.teams[0].logo,'logos/t1.webp')}
// unknown ids are ignored, never throw
{const D=mk();assert.equal(X.apply(D,[{kind:'player',id:'nao-existe',reason:'r'}]).hidden,0)}
// change(): hide needs a reason, restore needs it hidden, audit grows and is capped, doc is well formed
{let d={items:[],audit:[]};assert.match(X.change(d,'hide',{kind:'player',id:'1'},'u',1).error,/motivo/);assert.match(X.change(d,'hide',{kind:'zzz',id:'1',reason:'r'},'u',1).error,/tipo/);assert.match(X.change(d,'restore',{kind:'player',id:'1'},'u',1).error,/não está oculto/);
 const a=X.change(d,'hide',{kind:'player',id:'1',reason:'pedido 123'},'uid-dono',5);assert.equal(a.doc.items.length,1);assert.equal(a.doc.audit[0].action,'hide');assert.equal(a.doc.audit[0].by,'uid-dono');assert.equal(a.doc.updatedAt,5);
 const b=X.change(a.doc,'hide',{kind:'player',id:'1',reason:'de novo'},'u',6);assert.equal(b.doc.items.length,1,'no duplicates');
 const r=X.change(b.doc,'restore',{kind:'player',id:'1'},'u',7);assert.equal(r.doc.items.length,0);assert.equal(r.doc.audit.length,3);
 let big={items:[],audit:Array.from({length:500},(_,i)=>({i}))};assert.equal(X.change(big,'hide',{kind:'player',id:'9',reason:'r'},'u',1).doc.audit.length,200,'audit capped')}
// files a removal would involve (listed, never deleted)
{const D=mk();X.apply(D,[{kind:'player',id:'1',reason:'r'}]);assert.deepEqual([...X.filesFor(D,[{kind:'player',id:'1',reason:'r'}])],['photos/1.webp']);X.apply(D,[])}
// free-text copies in radar/transfer tables are scrubbed and restored too
{const D=mk(),roster={seasons:{2027:{regions:{Brazil:{entries:[{player:'Alfa',team:'T1'},{player:'Outro',team:'T1'}]}}}}},ch=[{player:'1',date:'x'},{player:'Zeta'}];
 const ex=X.collect([roster,ch]);assert.equal(ex.length,2,'finds both arrays');X.apply(D,[{kind:'player',id:'1',reason:'r'}],ex);
 assert.equal(roster.seasons[2027].regions.Brazil.entries[0].player,'Atleta oculto');assert.equal(roster.seasons[2027].regions.Brazil.entries[1].player,'Outro');assert.equal(ch[0].player,'Atleta oculto','matches the id too');assert.equal(ch[1].player,'Zeta');
 X.apply(D,[],ex);assert.equal(roster.seasons[2027].regions.Brazil.entries[0].player,'Alfa');assert.equal(ch[0].player,'1')}
console.log('takedown: ok');
