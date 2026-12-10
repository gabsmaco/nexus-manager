// E0 (MSG-111): the tactic applies to BOTH sides. Before, rotate/fight/objective/pressure read only the blue side, so the same tactic gave the red side an advantage
// (objectives mirror: blue won 23.3 percent of 300). Red "balanced" must stay exactly as it was, so career matches and stored results do not change.
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
const c=vm.createContext({window:{},console:{log(){},warn(){}}});const run=f=>vm.runInContext(readFileSync(f,'utf8'),c,{filename:f});
run('data.js');run('real-base.js');for(let i=0;i<7;i++)run('real-players-'+i+'.js');c.window.NEXUS_DATA=c.window.NEXUS_REAL;
for(const f of ['leaguepedia-data.js','leaguepedia-adapter.js','ratings.js','draft-planner.js','engine.js','career-growth.js','draft-phase.js','match-report.js'])run(f);
const E=c.window.NexusEngine,R=['top','jungle','mid','adc','sup'];
const rngOf=seed=>{let a=seed>>>0;return()=>{a=(a+0x6D2B79F5)>>>0;let t=a;t=Math.imul(t^(t>>>15),t|1);t^=t+Math.imul(t^(t>>>7),t|61);return((t^(t>>>14))>>>0)/4294967296}};
const sq=(i,off)=>Object.fromEntries(R.map((r,k)=>{const p=E.utPool([r])[(i*7+k*3+off)%200];return[r,{...p,role:r,overall:78}]}));
const sig=g=>JSON.stringify([g.win,g.kills,g.enemy,g.minutes,g.report&&g.report.feed]);
// 1) red balanced == red omitted (the default), for every blue tactic: nothing existing changes
for(const tb of ['balanced','aggressive','objectives','split','scaling'])for(let i=0;i<6;i++){
 const a=E.squadMatch({blue:sq(i,0),red:sq(i,50),blueTactic:tb},rngOf(i*31+7)),b=E.squadMatch({blue:sq(i,0),red:sq(i,50),blueTactic:tb,redTactic:'balanced'},rngOf(i*31+7));assert.equal(sig(a),sig(b),'redTactic balanced difere do padrão ('+tb+')')}
// 2) the red tactic is now READ: a red objectives/split squad changes some outcomes against the same blue balanced squad
let changed=0;for(let i=0;i<30;i++){const a=E.squadMatch({blue:sq(i,0),red:sq(i,50),blueTactic:'balanced',redTactic:'balanced'},rngOf(i+1)),b=E.squadMatch({blue:sq(i,0),red:sq(i,50),blueTactic:'balanced',redTactic:'objectives'},rngOf(i+1));if(sig(a)!==sig(b))changed++}
assert.ok(changed>=20,'a tática do vermelho precisa ser lida: '+changed+'/30 mudaram');
// 3) mirror: same tactic both sides at equal overall is not a side advantage (objectives was 23 percent for blue); wide band, 200 matches
for(const tc of ['objectives','scaling']){let w=0,n=0;for(let i=0;i<200;i++){const g=E.squadMatch({blue:sq(i,0),red:sq(i,60),blueTactic:tc,redTactic:tc},rngOf(i*13+5));if(g.error)continue;n++;if(g.win)w++}
 const p=w/n;assert.ok(p>=0.38&&p<=0.62,'espelho '+tc+': azul vence '+(100*p).toFixed(1)+'% (esperado perto de 50%)')}
console.log('engine-tactic-symmetry: ok ('+changed+'/30 partidas mudam com a tática do vermelho)');
