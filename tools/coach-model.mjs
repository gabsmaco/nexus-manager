// pausa-coach F2 (first slice): fits a small logistic model "win % of the blue side now" on minute snapshots of full engine matches, and measures calibration on NEW matches.
// Usage: node tools/coach-model.mjs [train=300] [test=200] [out=docs/dev/coach-model.json]. One heavy process; ~0.3 s per match. Deterministic (fixed seeds).
import vm from 'node:vm';import {readFileSync,writeFileSync} from 'node:fs';
const nTrain=+process.argv[2]||300,nTest=+process.argv[3]||200,out=process.argv[4]||'docs/dev/coach-model.json';
const c=vm.createContext({window:{},console:{log(){},warn(){}}});const run=f=>vm.runInContext(readFileSync(f,'utf8'),c,{filename:f});
run('data.js');run('real-base.js');for(let i=0;i<7;i++)run('real-players-'+i+'.js');c.window.NEXUS_DATA=c.window.NEXUS_REAL;
for(const f of ['leaguepedia-data.js','leaguepedia-adapter.js','ratings.js','draft-planner.js','engine.js','career-growth.js','draft-phase.js','match-report.js'])run(f);
const E=c.window.NexusEngine,R=['top','jungle','mid','adc','sup'];
const rngOf=seed=>{let a=seed>>>0;return()=>{a=(a+0x6D2B79F5)>>>0;let t=a;t=Math.imul(t^(t>>>15),t|1);t^=t+Math.imul(t^(t>>>7),t|61);return((t^(t>>>14))>>>0)/4294967296}};
const pool=R.map(r=>E.utPool([r]));
const sq=(i,off,ov)=>Object.fromEntries(R.map((r,k)=>{const L=pool[k];return[r,{...L[(i*7+k*3+off)%L.length],role:r,overall:ov}]}));
const feat=(s,ovDiff)=>{const m=s.minute;return[1,(s.blue-s.red)/10000,(s.kills[0]-s.kills[1])/10,(s.towers[0]-s.towers[1])/3,m/30,ovDiff/10,(s.blue-s.red)/10000*m/30]};
function gen(n,seed0){const rows=[];for(let i=0;i<n;i++){const ob=70+(i*37%13),or=70+(i*53%13),g=E.squadMatch({blue:sq(i,seed0,ob),red:sq(i,seed0+60,or)},rngOf(seed0+i*31+7));if(g.error||!g.report.snapshots)continue;
 for(const s of g.report.snapshots)if(s.minute>=3)rows.push({m:s.minute,x:feat(s,ob-or),y:g.win?1:0,id:i})}return rows}
const sig=z=>1/(1+Math.exp(-z)),dot=(w,x)=>w.reduce((a,v,k)=>a+v*x[k],0);
const tr=gen(nTrain,1000),te=gen(nTest,900000);
let w=Array(7).fill(0);const lr=.5;
for(let it=0;it<1500;it++){const g=Array(7).fill(0);for(const r of tr){const e=sig(dot(w,r.x))-r.y;for(let k=0;k<7;k++)g[k]+=e*r.x[k]}for(let k=0;k<7;k++)w[k]-=lr*g[k]/tr.length}
const brier=rows=>rows.reduce((a,r)=>a+(sig(dot(w,r.x))-r.y)**2,0)/rows.length;
const base=rows=>{const p=rows.reduce((a,r)=>a+r.y,0)/rows.length;return rows.reduce((a,r)=>a+(p-r.y)**2,0)/rows.length};
const rep={train:{matches:nTrain,rows:tr.length},test:{matches:nTest,rows:te.length,brier:+brier(te).toFixed(4),brierConstant:+base(te).toFixed(4)},byMinute:{}};
for(const [a,b] of [[3,9],[10,16],[17,22],[23,29],[30,60]]){const rs=te.filter(r=>r.m>=a&&r.m<=b);if(!rs.length)continue;
 const pm=rs.reduce((s,r)=>s+sig(dot(w,r.x)),0)/rs.length,real=rs.reduce((s,r)=>s+r.y,0)/rs.length;
 // per-match mean absolute gap between predicted % and the final result is not a calibration; use bins by predicted %
 const bins=[0,.2,.4,.6,.8,1.0001].map((lo,k,A)=>k<5?rs.filter(r=>{const p=sig(dot(w,r.x));return p>=lo&&p<A[k+1]}):null).filter(Boolean).filter(x=>x.length>=20);
 const gaps=bins.map(B=>Math.abs(B.reduce((s,r)=>s+sig(dot(w,r.x)),0)/B.length-B.reduce((s,r)=>s+r.y,0)/B.length));
 rep.byMinute[a+'-'+b]={n:rs.length,meanPred:+pm.toFixed(3),realRate:+real.toFixed(3),maxBinGapPts:+(Math.max(0,...gaps)*100).toFixed(1)}}
const result={generatedBy:'node tools/coach-model.mjs',features:['1','goldDiff/10000','killsDiff/10','towersDiff/3','minute/30','overallDiff/10','goldDiff*minute'],weights:w.map(v=>+v.toFixed(4)),calibration:rep,note:'Estimate, not a promise: the interface must label it as an estimate. Acceptance (COACH-PAUSE.md): bin gap under ~8 points.'};
writeFileSync(out,JSON.stringify(result,null,1)+'\n');console.log(JSON.stringify(rep,null,1))
