import vm from 'node:vm';import {readFileSync} from 'node:fs';
// Manual benchmark (not part of the regression loop): node tests/bench/long-run.mjs [years=20] [seed=2026]
const YEARS=+(process.argv[2]||20),SEED=+(process.argv[3]||2026);
function seed(n){return ()=>{n=(Math.imul(n,1664525)+1013904223)>>>0;return n/4294967296}}
const ctx=vm.createContext({window:{},console});const run=f=>vm.runInContext(readFileSync(f,'utf8'),ctx,{filename:f});
run('data.js');run('real-base.js');for(let i=0;i<7;i++)run('real-players-'+i+'.js');ctx.window.NEXUS_DATA=ctx.window.NEXUS_REAL;
for(const f of ['leaguepedia-data.js','leaguepedia-adapter.js','ratings.js','draft-planner.js','engine.js','career-growth.js','draft-phase.js','match-report.js','inbox.js','sim-long.js'])run(f);
const E=ctx.window.NexusEngine;let s=E.initial('LOUD');E.autoLine(s);E.delegate(s,'training','staff');E.delegate(s,'lineup','staff');
for(const k of ['choices','sponsor','playoffs','seasonEnd'])E.setStop(s,k,false);
const t0=performance.now(),st=E.advanceStepper(s,{mode:'years',years:YEARS},seed(SEED));let n=0;
while(!st.tick()){if(++n%100===0){const x=st.state();console.log('tick',n,'seasons',x.seasons,'KB',(JSON.stringify(s).length/1024|0),'s',((performance.now()-t0)/1000|0))}}
const x=st.state(),kb=JSON.stringify(s).length/1024;
console.log('done',x.reason,'played',x.played,'seasons',x.seasons,'time s',((performance.now()-t0)/1000).toFixed(0),'save KB',kb.toFixed(0));
const sizes=Object.entries(s).map(([k,v])=>[k,JSON.stringify(v)?.length||0]).sort((a,b)=>b[1]-a[1]).slice(0,8);console.log(sizes.map(([k,v])=>k+':'+(v/1024|0)+'KB').join(' '));
console.log('roster',s.roster.length,'unique',new Set(s.roster).size,'money',s.money,'lineupOk',Object.values(s.lineup).every(id=>s.roster.includes(id)),'contracts',s.roster.every(id=>s.career?.contracts?.[id]),'inbox',s.inbox?.items?.length);
