// P1-2 (MSG-101): the first pack of a collection covers the 5 positions, so Escalação automática can fill a lineup without luck. Later packs are unchanged (uniform).
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
const c=vm.createContext({window:{},console:{log(){},warn(){}}});const run=f=>vm.runInContext(readFileSync(f,'utf8'),c,{filename:f});
run('data.js');run('real-base.js');for(let i=0;i<7;i++)run('real-players-'+i+'.js');c.window.NEXUS_DATA=c.window.NEXUS_REAL;
for(const f of ['leaguepedia-data.js','leaguepedia-adapter.js','ratings.js','draft-planner.js','engine.js','career-growth.js','draft-phase.js','match-report.js'])run(f);
const E=c.window.NexusEngine,R=['top','jungle','mid','adc','sup'];
const rngOf=seed=>{let a=seed>>>0;return()=>{a=(a+0x6D2B79F5)>>>0;let t=a;t=Math.imul(t^(t>>>15),t|1);t^=t+Math.imul(t^(t>>>7),t|61);return((t^(t>>>14))>>>0)/4294967296}};
let later=0;
for(let seed=1;seed<=200;seed++){const s=E.initial('paiN Gaming');s.sandbox=true;s.cards=[];const p1=E.pack(s,rngOf(seed));
 assert.equal(p1.length,5);assert.equal(JSON.stringify([...p1.map(x=>x.role)].sort()),JSON.stringify([...R].sort()),'primeiro pacote sem as 5 posições (semente '+seed+'): '+JSON.stringify(p1.map(x=>x.role)));
 const p2=E.pack(s,rngOf(seed+1000));if(new Set(p2.map(x=>x.role)).size<5)later++}
assert.ok(later>0,'os pacotes seguintes continuam sorteados livremente ('+later+'/200 sem as 5 posições)');
console.log('ut-first-pack: ok (200 sementes; pacotes seguintes sem as 5 posições em '+later+')');
