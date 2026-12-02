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
 for(const f of ['leaguepedia-data.js','leaguepedia-adapter.js','ratings.js','draft-planner.js','engine.js','career-growth.js','draft-phase.js','match-report.js'])run(f);
 return ctx.window.NexusEngine;
}
function checkGame(E,s,result,op){
 assert.ok(!result.error,result.error);assert.equal(result.opponent,E.T[op].name);
 assert.ok(Number.isInteger(result.minutes)&&result.minutes>0&&result.minutes<=60);
 assert.equal(result.report.players.length,2);
 for(const side of result.report.players){assert.equal(side.length,5);assert.equal(new Set(side.map(p=>p.role)).size,5);
  for(const p of side)for(const k of ['kills','deaths','assists','damage'])assert.ok(Number.isFinite(p[k])&&p[k]>=0,k);
 }
 const [b,r]=result.report.players;
 assert.equal(b.reduce((n,p)=>n+p.kills,0),result.kills);
 assert.equal(r.reduce((n,p)=>n+p.kills,0),result.enemy);
 assert.equal(b.reduce((n,p)=>n+p.deaths,0),result.enemy);
 assert.equal(r.reduce((n,p)=>n+p.deaths,0),result.kills);
 assert.ok(Number.isFinite(s.money)&&s.money>=0);
 assert.ok(result.report.snapshots.length>0);
}
let count=0;
for(const real of [false,true]){
 const E=load(real),s=E.initial(real?'paiN Gaming':undefined);
 // Real snapshots may have incomplete rosters. No fabricated starters.
 if(E.lineup(s).length<5){
  const existing=new Set(s.roster),cash=s.money;
  E.autoLine(s);
  assert.ok(s.money<=cash,'automatic recruitment must not create money');
  for(const id of s.roster.filter(id=>!existing.has(id))){assert.ok(!E.P[id].team,'only free agents fill vacancies');assert.equal(E.clubOf(s,id),s.team);assert.ok(s.career.contracts[id]);}
 }
 assert.equal(E.lineup(s).length,5);
 // Invalid draft must not advance season or affect finances.
 s.draft={};const before=JSON.stringify(s.season),money=s.money;
 assert.ok(E.simulate(s,false,seed(42)).error);
 assert.equal(JSON.stringify(s.season),before);assert.equal(s.money,money);
 assert.ok(E.draft(s));const opponent=E.next(s).id;
 const saved=JSON.stringify(s),a=JSON.parse(saved),b=JSON.parse(saved);
 const ra=E.simulate(a,false,seed(123)),rb=E.simulate(b,false,seed(123));
 checkGame(E,a,ra,opponent);assert.equal(JSON.stringify(ra),JSON.stringify(rb));
 count++;
 let state=JSON.parse(JSON.stringify(a));
 const max=real?2:48;
 for(let i=1;i<max&&!E.seasonInfo(state).finished;i++){
   assert.ok(E.draft(state));const op=E.next(state).id;
   const prior=E.seasonInfo(state),result=E.simulate(state,false,seed(700+i));checkGame(E,state,result,op);if(prior.phase==="playoffs"){assert.equal(JSON.stringify(E.seasonInfo(state).standings),JSON.stringify(prior.standings));assert.ok(result.stage);assert.ok(result.seriesScore);}count++;
   state=JSON.parse(JSON.stringify(state));
 }
 const q=E.seasonInfo(state),w=q.standings.reduce((n,x)=>n+x.wins,0),l=q.standings.reduce((n,x)=>n+x.losses,0);
 assert.equal(w,l);assert.equal(w,q.results.length);
 if(!real){assert.ok(q.finished,'demo season must finish');assert.ok(q.playoffs?.champion,'playoff champion required');assert.ok(q.playoffs.qualified.includes(q.playoffs.champion));for(const m of q.playoffs.series){assert.ok(m.winner);assert.equal(Math.max(m.scoreA,m.scoreB),Math.floor(m.bestOf/2)+1);assert.ok(Math.min(m.scoreA,m.scoreB)<Math.floor(m.bestOf/2)+1);}const roster=JSON.stringify(state.roster),cash=state.money;assert.equal(E.newSeason(state),'');assert.equal(JSON.stringify(state.roster),roster);assert.equal(state.money,cash);assert.equal(E.seasonInfo(state).number,2);}
}
console.log('NEXUS: '+count+' partidas completas, determinismo, save JSON e tabela verificados');
