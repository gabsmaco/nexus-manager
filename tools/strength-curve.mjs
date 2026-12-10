// m124-5 (MSG-124): rating difference -> blue win rate, measured on the full engine (mirror squads, same tactic, fixed seeds).
//   node tools/strength-curve.mjs [partidas-por-ponto=200] [deltas=0,2,4,6,8,10,15]
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
const N=Number(process.argv[2])||200,DELTAS=(process.argv[3]||'0,2,4,6,8,10,15').split(',').map(Number);
const c=vm.createContext({window:{},console:{log(){},warn(){}}});const run=f=>vm.runInContext(readFileSync(f,'utf8'),c,{filename:f});
run('data.js');run('real-base.js');for(let i=0;i<7;i++)run('real-players-'+i+'.js');c.window.NEXUS_DATA=c.window.NEXUS_REAL;
for(const f of ['leaguepedia-data.js','leaguepedia-adapter.js','ratings.js','draft-planner.js','engine.js','career-growth.js','draft-phase.js','match-report.js'])run(f);
const E=c.window.NexusEngine,R=['top','jungle','mid','adc','sup'];
const rngOf=seed=>{let a=seed>>>0;return()=>{a=(a+0x6D2B79F5)>>>0;let t=a;t=Math.imul(t^(t>>>15),t|1);t^=t+Math.imul(t^(t>>>7),t|61);return((t^(t>>>14))>>>0)/4294967296}};
const sq=(i,off,ov)=>Object.fromEntries(R.map((r,k)=>{const p=E.utPool([r])[(i*7+k*3+off)%200];return[r,{...p,role:r,overall:ov}]}));
const rows=[];
for(const d of DELTAS){let w=0,n=0,k0=0,k1=0,min=0;
 for(let i=0;i<N;i++){const g=E.squadMatch({blue:sq(i,0,75+d),red:sq(i,60,75),blueTactic:'balanced',redTactic:'balanced'},rngOf(i*131+d*17+3));if(g.error)continue;n++;if(g.win)w++;k0+=g.kills;k1+=g.enemy;min+=g.minutes}
 rows.push({delta:d,n,win:+(100*w/n).toFixed(1),killsBlue:+(k0/n).toFixed(1),killsRed:+(k1/n).toFixed(1),minutes:+(min/n).toFixed(1)});console.error(JSON.stringify(rows.at(-1)))}
console.log('| diferença de rating | partidas | vitória do azul | abates (azul × vermelho) | duração média |\n|---|---|---|---|---|\n'+rows.map(r=>`| +${r.delta} | ${r.n} | ${r.win}% | ${r.killsBlue} × ${r.killsRed} | ${r.minutes} min |`).join('\n'));
