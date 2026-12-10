// The game side: a listed move happens only while the player is still at the expected club; nothing is created; rumors never move anyone.
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
const mk=(T)=>{const ctx=vm.createContext({window:{},console});const run=f=>vm.runInContext(readFileSync(new URL('../'+f,import.meta.url),'utf8'),ctx,{filename:f});
 run('data.js');run('real-base.js');for(let i=0;i<7;i++)run('real-players-'+i+'.js');ctx.window.NEXUS_DATA=ctx.window.NEXUS_REAL;
 for(const f of ['leaguepedia-data.js','leaguepedia-adapter.js','tournament-players-data.js','roster-snapshot.js','roster-apply.js'])run(f);
 const D=ctx.window.NEXUS_DATA;if(T)ctx.window.NEXUS_TRANSFERS=T(D);run('transfers-apply.js');return D};
const shipped=mk(null);assert.equal(shipped.transferLog,undefined,'no data, no change');
const D0=mk(null),n=D0.players.length,p=D0.players.find(x=>x.team),other=D0.teams.find(t=>t.id!==p.team).id;
const D=mk(()=>({window:'2027',moves:[{id:p.id,from:p.team,to:other},{id:p.id,from:'nao-confere',to:other},{id:'inexistente',from:null,to:other}],rumors:[{player:'X'}],ignored:[]}));
const q=D.players.find(x=>x.id===p.id);
assert.equal(D.players.length,n,'no player created');assert.equal(q.team,other,'move applied once');assert.equal(q.teamLast,p.team);
assert.deepEqual([...D.transferLog.applied],[p.id]);assert.equal(D.transferLog.rumors,1);
const R=mk(()=>({window:'2027',moves:[],rumors:[{player:p.nick,to:other}],ignored:[]}));
assert.equal(R.players.find(x=>x.id===p.id).team,p.team,'a rumor never moves anybody');
console.log('transfers-game: ok');
