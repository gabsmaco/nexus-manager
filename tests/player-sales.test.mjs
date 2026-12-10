// Sales and incoming offers for our players: list/unlist, deterministic offers, accept (money, roster, lineup, ownership), decline, reload, minimum roster, corrupted state.
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
const roles=['top','jungle','mid','adc','sup'];
function seed(n){return ()=>{n=(Math.imul(n,1664525)+1013904223)>>>0;return n/4294967296}}
function load(real){
 const ctx=vm.createContext({window:{},console});
 const run=f=>vm.runInContext(readFileSync(f,'utf8'),ctx,{filename:f});
 run('data.js');
 if(real){run('real-base.js');for(let i=0;i<7;i++)run('real-players-'+i+'.js');ctx.window.NEXUS_DATA=ctx.window.NEXUS_REAL;}
 for(const f of ['leaguepedia-data.js','leaguepedia-adapter.js','ratings.js','draft-planner.js','engine.js','career-growth.js','draft-phase.js','player-sales.js'])run(f);
 return ctx.window.NexusEngine;
}
const clone=o=>JSON.parse(JSON.stringify(o));
const E=load(true);
function career(){const s=E.initial('paiN Gaming');if(E.lineup(s).length<5)E.autoLine(s);assert.equal(E.lineup(s).length,5);return s}

// Official order: 6 bans, 6 picks, 4 bans, 4 picks; 5 bans and 5 picks per side; first pick goes to blue.
const J=x=>JSON.stringify(x),eq=(a,b,m)=>assert.equal(J(a),J(b),m);
// the test career starts with exactly five players: sign three free agents so there is a bench to sell from
function team(){const s=career();s.money=50000000;let n=0;for(const p of E.D.players){if(n>=3)break;const q=E.quote(s,p.id);if(q&&q.fee===0&&E.sign(s,p.id)==='')n++}assert.equal(s.roster.length,8,'eight players');return s}
// value, listing and validation
{const s=team(),id=s.roster[0],v=E.saleValue(s,id);assert.ok(v>=1000,'market value');
 assert.equal(E.saleValue(s,'nao-existe'),null);assert.match(E.saleList(s,'nao-existe',100000),/indispon/i);
 assert.match(E.saleList(s,id,5),/inválido/i);assert.match(E.saleList(s,id,Math.round(v*5)),/entre 50%/);assert.match(E.saleList(s,id,Math.round(v*.1)),/entre 50%/);
 assert.equal(E.saleList(s,id,v),'');eq(E.saleListed(s),[{id,ask:v}]);
 assert.equal(E.saleUnlist(s,id),'');eq(E.saleListed(s),[]);assert.match(E.saleUnlist(s,id),/não está/i)}
// offers are deterministic (same save, same offers; a reload changes nothing), and listed players attract an offer
{const s=team(),id=s.roster[0];E.saleList(s,id,E.saleValue(s,id));
 const a=E.saleOffers(s),b=E.saleOffers(clone(s));assert.equal(J(a),J(b),'same state, same offers');
 assert.ok(a.some(o=>o.player===id&&o.listed),'a listed player gets an offer this week');
 for(const o of a){assert.ok(E.T[o.club]&&o.club!==s.team,'real club, never ours');assert.ok(Number.isSafeInteger(o.fee)&&o.fee>0);assert.ok(s.roster.includes(o.player))}
 // the next week brings a different set
 const t=clone(s);t.day+=7;assert.notEqual(J(E.saleOffers(t).map(o=>o.id)),J(a.map(o=>o.id)),'a new week, new offers')}
// accept: money in, out of roster and lineup, ownership to the buyer, ledger and log, cannot be accepted twice
{const s=team(),starter=Object.values(s.lineup)[0];E.saleList(s,starter,E.saleValue(s,starter));
 const o=E.saleOffers(s).find(x=>x.player===starter);assert.ok(o,'offer for the listed starter');
 const money=s.money,n=s.roster.length;assert.equal(E.saleAccept(s,o.id),'');
 assert.equal(s.money,money+o.fee,'money in');assert.equal(s.roster.length,n-1);assert.ok(!s.roster.includes(starter));
 assert.ok(!Object.values(s.lineup).includes(starter),'out of the lineup');assert.equal(s.career.ownership[starter],o.club,'now owned by the buyer');
 assert.ok(s.career.ledger[0].label.startsWith('Venda:')&&s.career.ledger[0].amount===o.fee);assert.match(s.log[0],/^Venda:/);
 eq(E.saleListed(s),[],'no longer listed');assert.equal(E.saleInfo(s).sold[0].id,starter);
 assert.match(E.saleAccept(s,o.id),/não está mais/i,'cannot sell twice');
 // survives a save/reload round trip, and the sold player does not come back as an offer
 const r=clone(s);assert.ok(!E.saleOffers(r).some(x=>x.player===starter));assert.equal(r.career.ownership[starter],o.club)}
// decline closes only that offer, and stays closed after a reload
{const s=team(),id=s.roster[1];E.saleList(s,id,E.saleValue(s,id));const o=E.saleOffers(s).find(x=>x.player===id);
 assert.equal(E.saleDecline(s,o.id),'');assert.ok(!E.saleOffers(s).some(x=>x.id===o.id));assert.ok(!E.saleOffers(clone(s)).some(x=>x.id===o.id),'still closed after reload');
 assert.ok(s.roster.includes(id),'declined: player stays');assert.match(E.saleDecline(s,o.id),/não está mais/i)}
// minimum roster: with five players nothing is offered and nobody is sold
{const s=team();while(s.roster.length>5){const id=s.roster.find(x=>!Object.values(s.lineup).includes(x));assert.equal(E.release(s,id),'')}
 assert.equal(s.roster.length,5);eq(E.saleOffers(s),[],'no offers with the minimum roster');
 assert.match(E.sellPlayer(s,s.roster[0],Object.keys(E.T).find(c=>c!==s.team),1000),/Elenco mínimo/)}
// sandbox: no money moves
{const s=team();s.sandbox=true;const id=s.roster[2];E.saleList(s,id,E.saleValue(s,id));const o=E.saleOffers(s).find(x=>x.player===id);const m=s.money;assert.equal(E.saleAccept(s,o.id),'');assert.equal(s.money,m)}
// corrupted state is dropped, never trusted
{const s=team();const id=s.roster[0];s.career.sales={v:1,listed:{[id]:{ask:'x'},ghost:{ask:50000},__proto__:{ask:1}},closed:[1,{},'ok'],sold:[null,{id:'a'}]};
 eq(E.saleListed(s),[]);eq(E.saleInfo(s).sold,[]);assert.doesNotThrow(()=>E.saleOffers(s));
 s.career.sales='lixo';assert.doesNotThrow(()=>E.saleInfo(s));assert.equal(s.career.sales.v,1);
 delete s.career;assert.doesNotThrow(()=>E.saleInfo(s));assert.ok(s.career.version===1,'career migrated first');
 // a listed player who left the roster is dropped from the list
 const t=team(),x=t.roster[0];E.saleList(t,x,E.saleValue(t,x));E.release(t,x);eq(E.saleListed(t),[])}
console.log('player-sales: ok');
