// Academy squad: documented links only, call-up and send-down, atomic validation, save migration, determinism.
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
function load(){
 const ctx=vm.createContext({window:{},console});const run=f=>vm.runInContext(readFileSync(f,'utf8'),ctx,{filename:f});
 run('data.js');run('real-base.js');for(let i=0;i<7;i++)run('real-players-'+i+'.js');ctx.window.NEXUS_DATA=ctx.window.NEXUS_REAL;
 for(const f of ['team-org-data.js','league-base.js','leaguepedia-data.js','leaguepedia-adapter.js','ratings.js','draft-planner.js','engine.js','academy.js'])run(f);
 return ctx.window.NexusEngine;
}
const E=load(),J=o=>JSON.parse(JSON.stringify(o));
// 1. No documented Academy: nothing listed, call-up refused.
{const s=E.initial('paiN Gaming');const i=E.academyInfo(s);assert.deepEqual(J(i.academies),[]);assert.equal(i.players.length,0);
 assert.match(E.academyCallUp(s,'anyone'),/vínculo documentado/);}
// 2. T1: the documented Academy is listed with its players, none of them in the main roster.
const s=E.initial('T1');s.money=5e6;const info=E.academyInfo(s);
assert.deepEqual(J(info.academies),['T1 Esports Academy']);assert.ok(info.players.length>0,'academy players listed');
assert.ok(info.players.every(p=>p.academy==='T1 Esports Academy'&&!s.roster.includes(p.id)));
// 3. Call-up: joins the roster, no fee, contract with reference wage, ownership moved, history recorded; idempotent.
{const p=info.players[0],money=s.money,ledger=s.career.ledger.length;
 assert.equal(E.academyCallUp(s,p.id),'');assert.ok(s.roster.includes(p.id));assert.equal(s.money,money,'no transfer fee');assert.equal(s.career.ledger.length,ledger);
 assert.equal(E.clubOf(s,p.id),'T1');assert.equal(s.career.contracts[p.id].until,s.day+180);assert.equal(s.career.contracts[p.id].weekly,p.weekly);
 assert.deepEqual(J(s.academy.history[0]),{day:s.day,id:p.id,from:'T1 Esports Academy',dir:'up'});
 assert.match(E.academyCallUp(s,p.id),/já está/,'second call refused');
 assert.ok(E.academyInfo(s).promoted.includes(p.id));assert.ok(!E.academyInfo(s).players.some(x=>x.id===p.id));
 // 4. Send-down: back to the Academy, out of roster and lineup, contract removed.
 assert.equal(E.academySendDown(s,p.id),'');assert.ok(!s.roster.includes(p.id));assert.ok(!Object.values(s.lineup).includes(p.id));
 assert.equal(E.clubOf(s,p.id),'T1 Esports Academy');assert.equal(s.career.contracts[p.id],undefined);assert.equal(s.academy.history[0].dir,'down');
 assert.match(E.academySendDown(s,p.id),/Só jogadores/);}
// 5. Refusals leave the state untouched: a main-roster player cannot be "sent down"; a player of another club cannot be called.
{const before=JSON.stringify(s);assert.match(E.academySendDown(s,s.roster[0]),/Só jogadores/);
 const other=E.initial('Gen.G').roster[0];assert.match(E.academyCallUp(s,other),/não pertence/);
 s.career.debt=100;assert.match(E.academyCallUp(s,E.academyInfo(s).players[0].id),/dívida/);s.career.debt=0;
 assert.equal(JSON.stringify(s),before,'refusals change nothing');}
// 6. Migration: old save without the field, broken values and bad entries are repaired idempotently.
for(const bad of [undefined,null,7,'x',[],{version:2},{version:1,history:'x'}]){const t=E.initial('T1');t.academy=bad;E.migrateAcademy(t);assert.deepEqual(J(t.academy),{version:1,history:[]})}
{const t=E.initial('T1');t.academy={version:1,history:[{day:1,id:'a',from:'b',dir:'up'},{id:3},null,{day:2,id:'c',from:'d',dir:'sideways'}]};E.migrateAcademy(t);
 assert.deepEqual(J(t.academy.history),[{day:1,id:'a',from:'b',dir:'up'}]);const once=JSON.stringify(t.academy);E.migrateAcademy(t);assert.equal(JSON.stringify(t.academy),once,'idempotent');}
// 7. Deterministic listing.
assert.deepEqual(J(E.academyInfo(E.initial('T1')).players),J(E.academyInfo(E.initial('T1')).players));
console.log('academy ok');
