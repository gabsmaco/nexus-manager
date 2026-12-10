// P0 paiN Gaming 2027 (CHATGPT-REVIEW 7412804513): press reports the owner declared trustworthy (IMPRENSA) shape the
// initial universe; catalogue players only, nobody in two starting rosters, labelled provenance, idempotent.
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
function load(extra=[]){
 const ctx=vm.createContext({window:{},console});const run=f=>vm.runInContext(readFileSync(f,'utf8'),ctx,{filename:f});
 run('data.js');run('real-base.js');for(let i=0;i<7;i++)run('real-players-'+i+'.js');ctx.window.NEXUS_DATA=ctx.window.NEXUS_REAL;
 for(const f of ['team-org-data.js','league-base.js','leaguepedia-data.js','leaguepedia-adapter.js','ratings.js','draft-planner.js','engine.js','career-growth.js','academy.js','ai-window.js','roster-data.js','roster-base.js',...extra])run(f);
 return ctx.window;
}
const W=load(['roster-projection.js']),E=W.NexusEngine,D=W.NEXUS_DATA,P=W.NexusProjection;
// 1. data valid, IMPRENSA requires source name and date
assert.equal(JSON.stringify(W.NexusRosters.validate(W.NEXUS_ROSTER_DATA)),'[]');
assert.ok(W.NexusRosters.STATUS.includes('IMPRENSA'));
assert.ok(W.NexusRosters.validate({schema:1,seasons:{'2027':{regions:{X:{entries:[{team:'a',player:'b',role:'top',slot:'titular',status:'IMPRENSA',source:{}}]}}}}}).some(e=>/IMPRENSA exige/.test(e)));
// 2. paiN Gaming starts with the quintet the owner reported
const want={top:'Boal',jungle:'STEPZ (Eloy Rodríguez)',mid:'Namiru',adc:'Rabelo',sup:'Trymbi'};
const s=E.initial('paiN Gaming');
assert.equal(JSON.stringify(Object.fromEntries(Object.entries(s.lineup).sort())),JSON.stringify(Object.fromEntries(Object.entries(want).sort())),'five lanes, projected starters');
for(const id of Object.values(want)){const p=D.players.find(x=>x.id===id);assert.equal(p.team,'paiN Gaming');assert.equal(p.projection.season,'2027');assert.match(p.projection.source.name,/Showtana/);
 assert.ok(p.projection.status==='IMPRENSA');assert.ok(Array.isArray(p.history)&&p.history.length>0,'history kept')}
// 3. nobody in two starting rosters; previous clubs lost the player
for(const [id,old] of [['Rabelo','LOUD'],['STEPZ (Eloy Rodríguez)','RED Canids'],['Trymbi','Shifters']]){
 const p=D.players.find(x=>x.id===id);assert.equal(p.projection.from,old);
 for(const t of ['LOUD','RED Canids','Shifters']){const o=E.initial(t);assert.ok(!o.roster.includes(id),`${id} not in ${t}`)}}
const owners={};for(const t of D.teams){const o=D.players.filter(p=>p.team===t.id);for(const p of o)(owners[p.id]??=[]).push(t.id)}
assert.ok(Object.values(owners).every(v=>v.length===1),'each player in one club');
// 4. no invented player: every move refers to a catalogue id; nothing unresolved in the current data
const info=P.info();assert.equal(info.unresolved.length,0,JSON.stringify(info.unresolved));assert.ok(info.moves.every(m=>D.players.some(p=>p.id===m.id)));
// 5. idempotent: applying again changes nothing
const before=JSON.stringify(D.players.map(p=>[p.id,p.team]));P.apply(D,W.NEXUS_ROSTER_DATA);assert.equal(JSON.stringify(D.players.map(p=>[p.id,p.team])),before);
// 6. the career plays: a match with the projected lineup
{let x=1;const rng=()=>(x=(x*16807)%2147483647)/2147483647;assert.ok(E.draft(s),'draft with the projected lineup');const r=E.simulate(s,false,rng);assert.ok(!r.error||/adiad|cancel/i.test(r.error),'match runs: '+r.error)}
// 7. plan() unit cases: unresolved names, duplicates by name, latest publication wins
const pl=[{id:'A',role:'top',team:'X'},{id:'B (1)',role:'mid',team:'Y'},{id:'B (2)',role:'mid',team:'Z'}];
const R=e=>({seasons:{'2027':{regions:{r:{entries:e}}}}});const en=(player,team,role,pub,st='IMPRENSA')=>({player,team,role,slot:'titular',direction:'entrada',status:st,source:{name:'s',published:pub}});
assert.equal(P.plan(R([en('Ghost','T','top','2026-12-01')]),'2027',pl).unresolved[0].why,'jogador fora do catálogo');
assert.equal(P.plan(R([en('B','T','mid','2026-12-01')]),'2027',pl).unresolved[0].why,'mais de um jogador com esse nome');
const lw=P.plan(R([en('A','T1','top','2026-12-01'),en('A','T2','top','2026-12-03')]),'2027',pl);assert.equal(lw.moves.length,1);assert.equal(lw.moves[0].to,'T2');assert.equal(lw.starters.T1?.top,undefined);
assert.equal(P.plan(R([en('A','T','top','2026-12-01','RUMOR')]),'2027',pl).moves.length,0,'rumours never move players');
// 8. without the module the catalogue is unchanged (projection is opt-in by file, saves untouched)
const W0=load();assert.equal(W0.NEXUS_DATA.players.find(p=>p.id==='Rabelo').team,'LOUD');
console.log('roster-projection ok:',Object.entries(want).map(([r,p])=>r+'='+p).join(', '));
