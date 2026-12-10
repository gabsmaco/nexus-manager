// N1 (MSG-112): opening the forecast/draft preview must not hire a free agent for the rival nor change who owns whom. Measured on 262 fresh careers: 0 hires.
// What it may do is the idempotent lazy start of career.aiMarket (version/lastSeason/budgets/history). The hiring path (E.coverVacancies) runs in the preview only if a rival has
// a vacancy AND a free agent exists; this guard fails the day that starts happening from a plain preview.
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
const c=vm.createContext({window:{},console:{log(){},warn(){}}});const run=f=>vm.runInContext(readFileSync(f,'utf8'),c,{filename:f});
run('data.js');run('real-base.js');for(let i=0;i<7;i++)run('real-players-'+i+'.js');c.window.NEXUS_DATA=c.window.NEXUS_REAL;
for(const f of ['leaguepedia-data.js','leaguepedia-adapter.js','ratings.js','draft-planner.js','engine.js','career-growth.js','draft-phase.js','match-report.js'])run(f);
const E=c.window.NexusEngine,own=s=>JSON.stringify((s.career&&s.career.ownership)||{});
let n=0;
for(const club of ['paiN Gaming','LOUD','FURIA','RED Canids','Fluxo W7M','Leviatan','Vivo Keyd Stars','INTZ','T1','Fnatic','G2 Esports','Cloud9']){
 const s=E.initial(club);E.autoLine(s);const before=own(s);
 E.forecast(s);E.enemyDraft(s);assert.equal(own(s),before,club+': a previsão mudou quem é dono de quem');
 const hist=((s.career.aiMarket||{}).history||[]).length;assert.equal(hist,0,club+': a previsão registrou contratação da IA');
 const snap=JSON.stringify(s.career);E.forecast(s);E.enemyDraft(s);assert.equal(JSON.stringify(s.career),snap,club+': a segunda previsão não é idempotente');n++}
console.log('forecast-no-hire: ok ('+n+' clubes)');
