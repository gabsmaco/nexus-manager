// elenco-2-sem-reserva-ia: no synthetic "Reserva IA" in the engine. An opponent that cannot field a position (no
// documented player and no real free agent) postpones the user's match (no result, no points, no advance) up to the
// limit, then the regular-season fixture is cancelled and the round advances. AI vs AI with a short side: cancelled, no
// points. Table stays consistent; corrupted save fields are tolerated.
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
function load(){
 const ctx=vm.createContext({window:{},console});const run=f=>vm.runInContext(readFileSync(f,'utf8'),ctx,{filename:f});
 run('data.js');run('real-base.js');for(let i=0;i<7;i++)run('real-players-'+i+'.js');ctx.window.NEXUS_DATA=ctx.window.NEXUS_REAL;
 for(const f of ['team-org-data.js','league-base.js','leaguepedia-data.js','leaguepedia-adapter.js','ratings.js','draft-planner.js','engine.js'])run(f);
 return ctx.window.NexusEngine;
}
const E=load(),J=o=>JSON.parse(JSON.stringify(o));
// 1. the engine source creates no synthetic player id
{const src=readFileSync('engine.js','utf8').split('\n').filter(l=>!/^\s*\/\//.test(l)).join('\n');
 assert.ok(!/id:\s*`ai-/.test(src)&&!/name:\s*"Reserva IA"/.test(src),'no ai- id / Reserva IA in the engine')}
const wipeRole=(s,club,role,{free=false}={})=>{for(const p of E.D.players){if(p.role!==role)continue;
 if(E.clubOf(s,p.id)===club)s.career.ownership[p.id]=null;
 if(free&&E.clubOf(s,p.id)==null&&!s.roster.includes(p.id))s.career.ownership[p.id]='__fora__'}};// no free agent left either
const totals=q=>Object.values(q.table).reduce((a,r)=>({w:a.w+r.wins,l:a.l+r.losses}),{w:0,l:0});
// 2. a real free agent covers the vacancy: no postponement
{const s=E.initial('paiN Gaming');const op=E.next(s).id;wipeRole(s,op,'sup');
 assert.deepEqual(J(E.opponentGaps(s)),[],'free agent signed for the empty position');
 // M4: looking does not hire; the hire is planned (real player) and the match commits it
 const plan=E.vacancyMoves(s,op).find(m=>m.role==='sup');assert.ok(plan&&!String(plan.id).startsWith('ai-'));assert.notEqual(E.clubOf(s,plan.id),op,'not hired by looking');
 E.coverVacancies(s,op);assert.equal(E.clubOf(s,plan.id),op)}
// 3. no free agent: postponed twice (nothing changes), cancelled on the 3rd attempt (no result for the pair, round advances)
{const s=E.initial('paiN Gaming');const q=s.season,op=E.next(s).id;wipeRole(s,op,'sup',{free:true});
 assert.deepEqual(J(E.opponentGaps(s)),['sup']);
 const snap=()=>J({r:q.round,res:q.results.length,t:q.table,m:s.money,h:s.history.length});const before=snap();
 for(const n of [1,2]){const r=E.simulate(s);assert.equal(r.postponed,true);assert.equal(r.attempt,n);assert.equal(r.limit,3);assert.match(r.error,/adiada.*suporte.*Sem resultado nem pontos/);
  assert.deepEqual(snap(),before,'postponement changes nothing')}
 const round=q.round,r3=E.simulate(s);assert.equal(r3.cancelled,true);assert.match(r3.error,/cancelada sem resultado nem pontos/);
 assert.ok(q.round>round,'round advanced');assert.equal(s.history.length,before.h,'no match recorded');assert.equal(s.money,before.m,'no prize');
 assert.ok(!q.results.some(x=>x.round===round+1&&[x.a,x.b].includes(s.team)),'no result for the cancelled fixture');
 assert.ok(q.cancelled.some(x=>x.round===round+1&&[x.a,x.b].includes(op)));
 const t=totals(q);assert.equal(t.w,t.l,'table consistent: every win has a loss');assert.equal(t.w,q.results.length);
 assert.equal(q.table[s.team].wins+q.table[s.team].losses,0,'user has no points from the cancelled fixture')}
// 4. AI vs AI with a short side and no free agent: cancelled, no points for either side
{const s=E.initial('T1');const q=s.season;
 const nx=E.next(s).id,pair=q.rounds[q.round].find(p=>!p.includes(s.team)&&!p.includes(nx)&&p.every(Boolean));assert.ok(pair,'an AI fixture in this round');
 E.coverVacancies(s,nx);// M4: settle the next opponent first (looking no longer does it)
 wipeRole(s,pair[0],'mid',{free:true});assert.deepEqual(J(E.opponentGaps(s)),[],'next opponent complete');
 assert.ok(E.draft(s),'automatic draft for the user match');const r=E.simulate(s,false,()=>0.42);
 if(r.error)assert.fail('unexpected error: '+r.error);
 assert.ok(q.cancelled?.some(x=>x.a===pair[0]&&x.b===pair[1]),'AI fixture cancelled');
 assert.ok(!q.results.some(x=>x.a===pair[0]&&x.b===pair[1]),'no result recorded for it');
 const t=totals(q);assert.equal(t.w,t.l)}
// 5. corrupted save fields are tolerated (postponed / cancelled)
for(const bad of ['x',7,[],null]){const s=E.initial('paiN Gaming');const op=E.next(s).id;wipeRole(s,op,'top',{free:true});s.season.postponed=bad;s.season.cancelled=bad==null?'y':bad;
 const r=E.simulate(s);assert.equal(r.postponed,true);assert.equal(r.attempt,1,'counter restarts from a corrupted value')}
// 6. playoffs: never decided by the game; at the limit it says the league rule is missing (owner decision 7452903207)
{const s=E.initial('paiN Gaming'),q=s.season,op=E.next(s).id;wipeRole(s,op,'sup',{free:true});
 q.phase='playoffs';q.playoffs={stage:'final',qualified:[s.team,op],series:[{a:s.team,b:op,stage:'final',bestOf:5,scoreA:0,scoreB:0,winner:null}],champion:null};
 for(const n of [1,2,3,4]){const r=E.simulate(s),m=q.playoffs.series[0];assert.equal(r.postponed,true);assert.equal(r.attempt,n);assert.equal(r.ruleMissing===true,n>=3,'flagged from the limit on');
  assert.equal(m.winner,null);assert.equal(m.scoreA+m.scoreB,0,'no game awarded');assert.equal(q.finished||false,false)}
 assert.equal(s.history.length,0)}
console.log('sem-reserva ok');
