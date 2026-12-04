// AI preseason window (elenco-1-janela-ia): budget/refusal, window once per season, Academy without eligible player,
// dispute between clubs, single club per player, documented exit only, determinism, save migration.
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
function load(){
 const ctx=vm.createContext({window:{},console});const run=f=>vm.runInContext(readFileSync(f,'utf8'),ctx,{filename:f});
 run('data.js');run('real-base.js');for(let i=0;i<7;i++)run('real-players-'+i+'.js');ctx.window.NEXUS_DATA=ctx.window.NEXUS_REAL;
 for(const f of ['team-org-data.js','league-base.js','leaguepedia-data.js','leaguepedia-adapter.js','ratings.js','draft-planner.js','engine.js','academy.js','ai-window.js'])run(f);
 return ctx.window.NexusEngine;
}
const E=load(),J=o=>JSON.parse(JSON.stringify(o));
const P=(id,role,team,extra={})=>({id,role,team,history:[{team:'Old',from:'2024-01-01',to:'2025-11-01'}],...extra});
const base=o=>({user:'U',protectedIds:[],rating:p=>p.r||50,season:2,terms:p=>({fee:p.fee||0,weekly:p.w||1000,minWeekly:Math.round((p.w||1000)*.95)}),academyOf:()=>[],...o});
const owner=p=>p.team||null;
// 1. documented exit only; no history or open stint -> never signed
{assert.equal(E.documentedExit({history:[{team:'A',from:'2025-01-01',to:'2025-12-01'}]}),true);
 assert.equal(E.documentedExit({history:[{team:'A',from:'2025-01-01'},{team:'B',from:'2023-01-01',to:'2024-01-01'}]}),false,'latest stint still open');
 assert.equal(E.documentedExit({history:[]}),false);assert.equal(E.documentedExit({}),false)}
// 2. Academy first (no fee); Academy with no eligible player in the role is recorded and falls back to a documented free agent
{const players=[P('a1','top','C'),P('a2','jungle','C'),P('a3','mid','C'),P('a4','adc','C'),
  P('acTop','sup','C Academy',{r:60}),P('freeSup','sup',null,{r:90,w:2000}),P('fTop','top',null)];
 const r=E.planAiWindow(base({players,clubs:['C'],owner,budgets:{C:100000},academyOf:id=>id==='C'?['C Academy']:[]}));
 assert.deepEqual(J(r.moves.map(m=>[m.id,m.to,m.source,m.fee])),[['acTop','C','academy',0]],'Academy player preferred over a stronger free agent');
 const players2=players.filter(p=>p.id!=='acTop');
 const r2=E.planAiWindow(base({players:players2,clubs:['C'],owner,budgets:{C:100000},academyOf:id=>id==='C'?['C Academy']:[]}));
 assert.ok(r2.refusals.some(x=>x.club==='C'&&x.role==='sup'&&/Academy sem jogador elegível/.test(x.reason)));
 assert.deepEqual(J(r2.moves.map(m=>[m.id,m.source])),[['freeSup','livre']])}
// 3. budget: below the minimum wage -> refusal, no signing; cheaper eligible candidate is then tried
{const players=[P('b1','top','C'),P('b2','jungle','C'),P('b3','mid','C'),P('b4','adc','C'),P('star','sup',null,{r:95,w:50000}),P('mid','sup',null,{r:70,w:900})];
 const budgets={C:20000};const r=E.planAiWindow(base({players,clubs:['C'],owner,budgets}));
 assert.ok(r.refusals.some(x=>x.id==='star'&&/orçamento/.test(x.reason)));assert.deepEqual(J(r.moves.map(m=>m.id)),['mid']);
 assert.equal(budgets.C,20000-900,'fee + one week debited from the AI budget');
 const none=E.planAiWindow(base({players,clubs:['C'],owner,budgets:{C:100}}));assert.equal(none.moves.length,0)}
// 4. dispute: two clubs want the same free agent; highest offer wins, the other signs the next one; one club per player
{const players=[...['top','jungle','mid','adc'].flatMap(r=>[P('x'+r,r,'X'),P('y'+r,r,'Y')]),P('ace','sup',null,{r:95,w:3000}),P('two','sup',null,{r:80,w:1000})];
 const r=E.planAiWindow(base({players,clubs:['X','Y'],owner,budgets:{X:2900,Y:100000}}));
 const d=r.disputes.find(x=>x.id==='ace');assert.ok(d,'dispute recorded');assert.equal(d.winner,'Y','Y offers the full wage; X only 2900');
 assert.deepEqual(J(r.moves.map(m=>[m.id,m.to]).sort()),[['ace','Y'],['two','X']]);
 const ids=r.moves.map(m=>m.id);assert.equal(new Set(ids).size,ids.length,'a player signs with one club only');
 // tie on offer: deterministic by hash, same result every run
 const t1=E.planAiWindow(base({players,clubs:['X','Y'],owner,budgets:{X:1e5,Y:1e5}})),t2=E.planAiWindow(base({players,clubs:['Y','X'],owner,budgets:{X:1e5,Y:1e5}}));
 assert.deepEqual(J(t1),J(t2),'deterministic regardless of club order')}
// 5. user roster and inactive players are never taken
{const players=[P('c1','top','C'),P('c2','jungle','C'),P('c3','mid','C'),P('c4','adc','C'),P('mine','sup',null,{r:99}),P('gone','sup',null,{r:98,inactiveSince:'2025-01-01'})];
 const r=E.planAiWindow(base({players,clubs:['C','U'],owner,budgets:{C:1e5},protectedIds:['mine']}));assert.equal(r.moves.length,0);assert.ok(r.refusals.some(x=>x.club==='C'&&x.role==='sup'))}
// 6. real engine: never in season 1, once per season, ownership unique, log labelled SIMULADO, save migration idempotent
{const s=E.initial('paiN Gaming');assert.deepEqual(J(E.aiWindow(s)),[],'season 1: no window');
 s.season.number=2;const before=J(s.career.ownership);
 // open a vacancy at an AI club so the window has work: release its support to free agency in this save
 const club=s.season.teams.find(id=>id!==s.team);const sup=E.D.players.find(p=>p.role==='sup'&&E.clubOf(s,p.id)===club);
 for(const p of E.D.players)if(p.role==='sup'&&E.clubOf(s,p.id)===club)s.career.ownership[p.id]=null;
 const m1=E.aiWindow(s);assert.ok(m1.some(m=>m.to===club&&m.role==='sup'),'vacancy filled');
 assert.deepEqual(J(E.aiWindow(s)),[],'second call in the same season does nothing');
 for(const m of m1){assert.equal(E.clubOf(s,m.id),m.to);assert.ok(!s.roster.includes(m.id))}
 assert.match(s.log[0],/SIMULADO/);assert.equal(E.aiWindowInfo(s).lastSeason,2);
 const s2=E.initial('paiN Gaming');s2.season.number=2;for(const p of E.D.players)if(p.role==='sup'&&E.clubOf(s2,p.id)===club)s2.career.ownership[p.id]=null;
 assert.deepEqual(J(E.aiWindow(s2)),J(m1),'deterministic on the real catalogue');void before;void sup;
 // migration: corrupted and missing fields
 for(const bad of [undefined,null,7,'x',[],{version:2},{version:1,lastSeason:-3,history:'no',refusals:{}}]){const t=E.initial('T1');t.career.aiWindow=bad;const w=E.migrateAiWindow(t);
  assert.equal(w.version,1);assert.ok(Array.isArray(w.history)&&Array.isArray(w.refusals));assert.ok(w.lastSeason>=0);assert.deepEqual(J(E.migrateAiWindow(t)),J(w),'idempotent')}}
// invalid calendar dates are not a documented exit (Gemini pilot 01 hypothesis, verified in code)
for(const to of ['2098-13-45','2025-02-30','2025-00-10','TBD',''])assert.equal(E.documentedExit({history:[{team:'X',from:'2024-01-01',to}]}),false,to);
assert.equal(E.documentedExit({history:[{team:'X',from:'2024-01-01',to:'2024-02-29'}]}),true,'leap day is valid');
console.log('ai-window ok');
