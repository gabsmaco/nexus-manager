// Fearless BO5 regression: a final is forced to 2-2 so a fifth game is played,
// and every Fearless rule is checked on both sides, every game.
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
 for(const f of ['leaguepedia-data.js','leaguepedia-adapter.js','ratings.js','draft-planner.js','engine.js','career-growth.js'])run(f);
 return ctx.window.NexusEngine;
}
const clone=o=>JSON.parse(JSON.stringify(o));
let games=0;
// Demo data has 4 champions per role: Fearless must be reported as unavailable, not crash mid-series.
{const E=load(false),s=E.initial();const cap=E.fearlessCapacity(s,5);assert.equal(cap.ok,false);assert.equal(cap.needPerRole,10);assert.equal(cap.short.join(),'top,jungle,mid,adc,sup');assert.equal(E.fearlessCapacity(s,1).ok,true);}
for(const real of [true]){
 const E=load(real);
 assert.ok(E.fearlessCapacity(E.initial(),5).ok,'real base must support a full Fearless BO5');
 let s=E.initial(real?'paiN Gaming':undefined);
 if(E.lineup(s).length<5)E.autoLine(s);
 assert.equal(E.lineup(s).length,5);
 const info=E.seasonInfo(s),opp=info.standings.map(x=>x.id).find(id=>id!==s.team);
 assert.ok(opp,'an opponent is required');
 // Jump straight to a BO5 final against a fixed opponent.
 s.season.phase='playoffs';
 s.season.playoffs={stage:'final',qualified:[s.team,opp],series:[{a:s.team,b:opp,stage:'final',bestOf:5,scoreA:0,scoreB:0,winner:null}],champion:null};
 s.fearless=true;s.used=[];s.bans=[];s.draft={};
 // Alternate outcomes L,W,L,W so the series reaches game 5.
 const wanted=[false,true,false,true,null];
 const seen=new Set();
 for(let g=0;g<5;g++){
  const before=new Set(s.used);
  assert.equal(before.size,seen.size,'Fearless pool must hold every champion played so far in the series (game '+(g+1)+')');
  for(const k of seen)assert.ok(before.has(k),'champion '+k+' dropped from the Fearless pool mid-series');
  let accepted=null;
  for(let attempt=0;attempt<400&&!accepted;attempt++){
   const t=clone(s);
   // Two bans per side, drawn from champions that are still legal.
   const legal=E.D.champions.map(c=>c.key).filter(k=>!before.has(k));
   t.bans=[legal[(attempt*7+g)%legal.length],legal[(attempt*13+g+3)%legal.length]].filter((k,i,a)=>a.indexOf(k)===i);
   assert.ok(E.draft(t),'own draft must be possible in game '+(g+1));
   const own=roles.map(r=>t.draft[r]),enemy=E.enemyDraft(t);
   const r=E.simulate(t,false,seed(1000*g+attempt));
   assert.ok(!r.error,'game '+(g+1)+': '+r.error);
   if(wanted[g]!==null&&r.win!==wanted[g])continue;
   accepted={t,r,own,enemy:roles.map(x=>r.report?.enemyDraft?.[x]??enemy[x]),bans:t.bans};
  }
  assert.ok(accepted,'could not produce the wanted result for game '+(g+1));
  const {t,r,own,enemy,bans}=accepted;
  const all=[...own,...enemy];
  assert.equal(own.length,5);assert.equal(enemy.length,5);
  assert.ok(all.every(Boolean),'ten picks required');
  assert.equal(new Set(all).size,10,'no champion picked twice in one game');
  for(const k of all){
   assert.ok(!seen.has(k),'game '+(g+1)+': '+k+' was already played in this series');
   assert.ok(!bans.includes(k),'game '+(g+1)+': banned champion '+k+' was picked');
  }
  for(const [i,role] of roles.entries())assert.ok(E.D.champions.find(c=>c.key===own[i]).roles.includes(role),'own pick off-role');
  all.forEach(k=>seen.add(k));
  assert.equal(r.stage,'final');
  const m=t.season.playoffs.series[0];
  assert.equal(m.scoreA+m.scoreB,g+1,'series score must count every game');
  if(g<4){assert.ok(!m.winner,'series cannot end before game 5 here');assert.ok(!t.season.finished);}
  s=clone(t);games++;
 }
 const m=s.season.playoffs.series[0];
 assert.ok(m.winner,'series must be decided after game 5');
 assert.equal(Math.max(m.scoreA,m.scoreB),3);assert.equal(Math.min(m.scoreA,m.scoreB),2);
 assert.equal(s.season.playoffs.champion,m.winner);
 assert.ok(s.season.finished);
 assert.equal(s.used.length,0,'Fearless pool resets once the series ends');
 assert.equal(seen.size,50,'50 distinct champions across a full Fearless BO5');
 assert.equal(E.simulate(s,false,seed(9)).error!==undefined,true,'no game after the season ends');
}
console.log('NEXUS: Fearless BO5 completo (2-2 forçado, jogo 5) na base real (demo sinalizada como insuficiente): '+games+' partidas, 50 campeões distintos por série, bans e posições respeitados');
