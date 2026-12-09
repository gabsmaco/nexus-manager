// The three safe PandaScore moves: they happen, nothing is created or removed, they are idempotent and respect a changed source.
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
const load=()=>{const ctx=vm.createContext({window:{},console});const run=f=>vm.runInContext(readFileSync(new URL('../'+f,import.meta.url),'utf8'),ctx,{filename:f});
 run('data.js');run('real-base.js');for(let i=0;i<7;i++)run('real-players-'+i+'.js');ctx.window.NEXUS_DATA=ctx.window.NEXUS_REAL;
 for(const f of ['leaguepedia-data.js','leaguepedia-adapter.js','tournament-players-data.js','roster-snapshot.js','roster-apply.js'])run(f);
 return {ctx,run,D:ctx.window.NEXUS_DATA}};
const {ctx,run,D}=load(),count=D.players.length,before=new Map(D.players.map(p=>[p.id,p.team]));
const at=id=>D.players.find(p=>p.id===id);
assert.equal(at('Aiming').team,'Kiwoom DRX');assert.equal(at('Zven').team,null);
run('panda-moves.js');
assert.equal(D.players.length,count,'no player is created');
assert.equal(at('Aiming').team,'KT Rolster');assert.equal(at('Aiming').teamLast,'Kiwoom DRX');
assert.equal(at('Zven').team,'Cloud9');assert.equal(at('APA (Eain Stearns)').team,'Cloud9');
const changed=[...before].filter(([id,t])=>at(id).team!==t).map(([id])=>id).sort();
assert.deepEqual(changed,['APA (Eain Stearns)','Aiming','Zven'],'only the three moves changed anything');
assert.deepEqual([...D.pandaMoves.applied].sort(),changed);
assert.equal(at('Aiming').birthdate,'2000-07-20','age data untouched');
// idempotent: a second run moves nothing
run('panda-moves.js');assert.deepEqual([...D.pandaMoves.applied],[],'second run applies nothing');
// a player already moved elsewhere by a later source is left alone
{const {ctx:c2,run:r2,D:D2}=load();D2.players.find(p=>p.id==='Aiming').team='T1';r2('panda-moves.js');
 assert.equal(D2.players.find(p=>p.id==='Aiming').team,'T1','respects another club');assert.equal(D2.pandaMoves.applied.length,2)}
// a club missing from the catalogue skips the move instead of creating it
{const {ctx:c3,run:r3,D:D3}=load();D3.teams=D3.teams.filter(t=>t.id!=='Cloud9');r3('panda-moves.js');
 assert.equal(D3.players.find(p=>p.id==='Zven').team,null,'no club, no move');assert.equal(D3.pandaMoves.applied.length,1)}
console.log('panda-moves: ok');
