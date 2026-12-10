// m124-4 (MSG-124): measured tactic x tactic matrix on the full engine (blue plays row, red plays column; equal squads, fixed seeds).
// The AI coach reads this file instead of guessing which tactic counters which.   node tools/tactic-matrix.mjs [partidas-por-par=80] [linhas=todas, ex.: split] [arquivo-de-saida]
import vm from 'node:vm';
import {readFileSync,writeFileSync} from 'node:fs';
const N=Number(process.argv[2])||80,TAC=['balanced','aggressive','objectives','split','scaling'],R=['top','jungle','mid','adc','sup'];
const c=vm.createContext({window:{},console:{log(){},warn(){}}});const run=f=>vm.runInContext(readFileSync(f,'utf8'),c,{filename:f});
run('data.js');run('real-base.js');for(let i=0;i<7;i++)run('real-players-'+i+'.js');c.window.NEXUS_DATA=c.window.NEXUS_REAL;
for(const f of ['leaguepedia-data.js','leaguepedia-adapter.js','ratings.js','draft-planner.js','engine.js','career-growth.js','draft-phase.js','match-report.js'])run(f);
const E=c.window.NexusEngine;
const rngOf=seed=>{let a=seed>>>0;return()=>{a=(a+0x6D2B79F5)>>>0;let t=a;t=Math.imul(t^(t>>>15),t|1);t^=t+Math.imul(t^(t>>>7),t|61);return((t^(t>>>14))>>>0)/4294967296}};
const sq=(i,off)=>Object.fromEntries(R.map((r,k)=>{const p=E.utPool([r])[(i*7+k*3+off)%200];return[r,{...p,role:r,overall:78}]}));
const m={};
const ROWS=process.argv[3]?process.argv[3].split(','):TAC;
for(const a of ROWS){m[a]={};for(const b of TAC){let w=0,n=0;for(let i=0;i<N;i++){const g=E.squadMatch({blue:sq(i,0),red:sq(i,60),blueTactic:a,redTactic:b},rngOf(i*211+7));if(g.error)continue;n++;if(g.win)w++}
 // symmetry: the same pairing with sides swapped removes the residual side effect
 let w2=0,n2=0;for(let i=0;i<N;i++){const g=E.squadMatch({blue:sq(i,60),red:sq(i,0),blueTactic:b,redTactic:a},rngOf(i*211+9));if(g.error)continue;n2++;if(!g.win)w2++}
 m[a][b]=+(100*(w+w2)/(n+n2)).toFixed(1);console.error(a,'vs',b,m[a][b])}}
writeFileSync(process.argv[4]||'docs/dev/tactic-matrix.json',JSON.stringify({generated:'2026-12-10',games:N*2,note:'win rate (%) of the ROW tactic against the COLUMN tactic, 2N games with sides swapped, equal squads (overall 78)',matrix:m},null,1)+'\n');
console.log('ok');
