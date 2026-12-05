// Manual benchmark for the persistence plan (not in the regression loop).
// node tests/bench/persist.mjs [years=20] [seeds=2026,7]
// Per checkpoint (1, 5, 20 seasons): engine CPU per season, JSON stringify/parse time, save size by section, heap.
import vm from 'node:vm';import {readFileSync} from 'node:fs';
const YEARS=+(process.argv[2]||20),SEEDS=(process.argv[3]||'2026,7').split(',').map(Number),MARKS=new Set([1,5,20,YEARS]);
function seed(n){return ()=>{n=(Math.imul(n,1664525)+1013904223)>>>0;return n/4294967296}}
function load(){const ctx=vm.createContext({window:{},console});const run=f=>vm.runInContext(readFileSync(f,'utf8'),ctx,{filename:f});
 run('data.js');run('real-base.js');for(let i=0;i<7;i++)run('real-players-'+i+'.js');ctx.window.NEXUS_DATA=ctx.window.NEXUS_REAL;
 for(const f of ['leaguepedia-data.js','leaguepedia-adapter.js','ratings.js','draft-planner.js','engine.js','career-growth.js','draft-phase.js','match-report.js','inbox.js','sim-long.js'])run(f);return ctx.window.NexusEngine}
const E=load(),rows=[];
const t=f=>{const a=performance.now();const v=f();return [performance.now()-a,v]};
for(const sd of SEEDS){
 const s=E.initial('LOUD');E.autoLine(s);E.delegate(s,'training','staff');E.delegate(s,'lineup','staff');
 for(const k of ['choices','sponsor','playoffs','seasonEnd'])E.setStop(s,k,false);
 const r=seed(sd);let cpu=0;
 for(let y=1;y<=YEARS;y++){
  const [ms]=t(()=>E.advance(s,{mode:'years',years:1},r));cpu+=ms;
  if(!MARKS.has(y))continue;
  let str;const w=[];for(let i=0;i<5;i++){const [a,v]=t(()=>JSON.stringify(s));w.push(a);str=v}
  const p=[];for(let i=0;i<5;i++)p.push(t(()=>JSON.parse(str))[0]);
  const med=a=>a.sort((x,y)=>x-y)[2].toFixed(1);
  const sec=Object.entries(s).map(([k,v])=>[k,(JSON.stringify(v)||'').length]).sort((a,b)=>b[1]-a[1]).slice(0,4).map(([k,v])=>k+' '+(v/1024|0)).join(', ');
  rows.push({seed:sd,seasons:y,cpuPerSeasonS:+(cpu/y/1000).toFixed(1),stringifyMs:+med(w),parseMs:+med(p),sizeKB:str.length/1024|0,heapMB:process.memoryUsage().heapUsed/2**20|0,rssMB:process.memoryUsage().rss/2**20|0,top:sec});
  console.log(JSON.stringify(rows.at(-1)));
 }
}
