// m124-2 (MSG-124): golden fingerprint of the match engine. 20 fixed seeds x 5 tactics: the hash of result + minutes + feed + final snapshot
// must stay the same through refactors and performance work. A deliberate balance change updates it on purpose:
//   node tests/engine-golden-hash.test.mjs --update   (then say why in the commit and in docs/dev/AI-BALANCE.md)
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {createHash} from 'node:crypto';
import {readFileSync,writeFileSync,existsSync} from 'node:fs';
const c=vm.createContext({window:{},console:{log(){},warn(){}}});const run=f=>vm.runInContext(readFileSync(f,'utf8'),c,{filename:f});
run('data.js');run('real-base.js');for(let i=0;i<7;i++)run('real-players-'+i+'.js');c.window.NEXUS_DATA=c.window.NEXUS_REAL;
for(const f of ['leaguepedia-data.js','leaguepedia-adapter.js','ratings.js','draft-planner.js','engine.js','career-growth.js','draft-phase.js','match-report.js'])run(f);
const E=c.window.NexusEngine,R=['top','jungle','mid','adc','sup'],TAC=['balanced','aggressive','objectives','split','scaling'];
const rngOf=seed=>{let a=seed>>>0;return()=>{a=(a+0x6D2B79F5)>>>0;let t=a;t=Math.imul(t^(t>>>15),t|1);t^=t+Math.imul(t^(t>>>7),t|61);return((t^(t>>>14))>>>0)/4294967296}};
const sq=(i,off)=>Object.fromEntries(R.map((r,k)=>{const p=E.utPool([r])[(i*7+k*3+off)%200];return[r,{...p,role:r,overall:70+(i*3+k)%14}]}));
const got={};
for(const tc of TAC){const h=createHash('sha256');
 for(let i=0;i<20;i++){const g=E.squadMatch({blue:sq(i,0),red:sq(i,50),blueTactic:tc,redTactic:TAC[(i+1)%5]},rngOf(i*977+13));
  const snaps=g.report&&g.report.snapshots;h.update(JSON.stringify([g.win,g.kills,g.enemy,g.minutes,g.error||null,g.report&&g.report.feed,snaps&&snaps[snaps.length-1]]))}
 got[tc]=h.digest('hex').slice(0,32)}
const file=new URL('./golden/engine-golden.json',import.meta.url);
if(process.argv.includes('--update')){writeFileSync(file,JSON.stringify(got,null,1)+'\n');console.log('engine-golden-hash: gravado',got)}
else{assert.ok(existsSync(file),'tests/golden/engine-golden.json nao existe: a impressao digital do motor nao pode ser recriada em silencio (use --update de proposito, em commit separado)');const want=JSON.parse(readFileSync(file,'utf8'));for(const tc of TAC)assert.equal(got[tc],want[tc],'impressão digital do motor mudou na tática '+tc+' (mudança de comportamento? se for de propósito: --update e justifique)');console.log('engine-golden-hash: ok (100 partidas)')}
