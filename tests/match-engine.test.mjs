// Match engine behaviour: dragon soul and Elder, player styles from real stats, grades and MVP,
// and results that are not decided only by the attribute sum.
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
function seed(n){return ()=>{n=(Math.imul(n,1664525)+1013904223)>>>0;return n/4294967296}}
const ctx=vm.createContext({window:{},console});
const run=f=>vm.runInContext(readFileSync(f,'utf8'),ctx,{filename:f});
run('data.js');run('real-base.js');for(let i=0;i<7;i++)run('real-players-'+i+'.js');ctx.window.NEXUS_DATA=ctx.window.NEXUS_REAL;
for(const f of ['leaguepedia-data.js','leaguepedia-adapter.js','ratings.js','draft-planner.js','engine.js','career-growth.js','draft-phase.js','match-report.js'])run(f);
const E=ctx.window.NexusEngine;
const clone=o=>JSON.parse(JSON.stringify(o));
const teams=['paiN Gaming','LOUD','FURIA','Fluxo W7M','Vivo Keyd Stars','RED Canids'].filter(t=>E.T[t]);
assert.ok(teams.length>=3,'need several real teams');
let games=0,souls=0,elders=0,upsetsOrSurprises=0,decided=0;
const style={agressivo:{n:0,kd:0},seguro:{n:0,kd:0},equilibrado:{n:0,kd:0}};
for(const [ti,team] of teams.entries()){
 const base=E.initial(team);if(E.lineup(base).length<5)E.autoLine(base);if(E.lineup(base).length<5)continue;
 assert.ok(E.draft(base));
 for(let g=0;g<14;g++){
  const s=clone(base),prob=E.forecast(s).prob,r=E.simulate(s,false,seed(9000+ti*100+g));
  assert.ok(!r.error,r.error);games++;
  const ev=r.events.map(e=>typeof e==='string'?e:e.text||JSON.stringify(e)).join('\n');
  const soulAt=ev.indexOf('Alma do dragão'),elderAt=ev.indexOf('Dragão Ancião');
  assert.ok((ev.match(/Alma do dragão/g)||[]).length<=1,'at most one dragon soul per game');
  if(soulAt>=0)souls++;
  if(elderAt>=0){elders++;assert.ok(soulAt>=0&&soulAt<elderAt,'Elder only after a soul');}
  const b=r.report.buffs;assert.ok(b.filter(x=>x.soul).length<=1);
  for(const x of b)assert.ok(x.dragonStacks<=4,'no more than 4 elemental dragons per side');
  // Grades and MVP.
  assert.equal(r.report.grades.length,2);
  for(const side of r.report.grades)for(const p of side){assert.ok(p.grade>=3&&p.grade<=10,'grade range');assert.ok(['agressivo','seguro','equilibrado'].includes(p.style))}
  const winners=r.report.grades[r.win?0:1];
  assert.ok(winners.some(p=>p.name===r.report.mvp),'MVP comes from the winning side');
  assert.equal(r.report.mvpGrade,Math.max(...winners.map(p=>p.grade)));
  for(const side of r.report.players)for(const p of side){const v=style[p.style];v.n++;v.kd+=p.kills+p.deaths;}
  if(prob!==null&&Math.abs(prob-.5)>.02){decided++;if((prob>.5)!==r.win)upsetsOrSurprises++;}
 }
}
assert.ok(games>=40,'enough games simulated: '+games);
assert.ok(souls>0,'dragon soul must happen in some games');assert.ok(elders>0,'the Elder dragon must appear after souls in some games');
assert.ok(style.agressivo.n>0&&style.seguro.n>0,'real stats must produce aggressive and safe players');
const avg=k=>style[k].kd/style[k].n;
assert.ok(avg('agressivo')>avg('seguro'),`aggressive players take part in more kills+deaths (${avg('agressivo').toFixed(2)} vs ${avg('seguro').toFixed(2)})`);
const rate=upsetsOrSurprises/Math.max(1,decided);
assert.ok(rate>=.08&&rate<=.6,'favourites lose sometimes, but not at random: '+(rate*100).toFixed(1)+'%');
console.log(`NEXUS: motor — ${games} partidas, alma em ${souls}, Ancião em ${elders}, perfis (agressivo ${avg('agressivo').toFixed(1)} vs seguro ${avg('seguro').toFixed(1)} K+D), zebras ${(rate*100).toFixed(0)}% dos jogos com favorito, notas e MVP OK`);
