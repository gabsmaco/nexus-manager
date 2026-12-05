// DOM process tuning, the DBA way (DOM TEAM SYNC 7432414647, CHATGPT-REVIEW 7431964477): the owner authorised using
// Oracle and SQL Server CONCEPTS on the development process, not installing a database. Pure functions over data the
// project already records locally (.cache/regress-history.jsonl and .cache/jobs.json). No guesses: N/D without data.
//   baseline (AWR)           regression run time p50/p95 over comparable full runs, last run against the baseline
//   top consumers (Top SQL)  the heaviest tests by median time: where tuning would pay off
//   plan regressions         a test much slower than its own recent median (Query Store "regressed queries")
//   wait events (ASH)        time each validation phase spent: local regression, waiting for the CI, Live Demo/promote
// Comparisons are only made between equivalent conditions (full runs that executed every test; a test against itself).
const at=x=>{const t=Date.parse(x||'');return Number.isFinite(t)?t:null};
export function pct(arr,p){const a=[...arr].filter(Number.isFinite).sort((x,y)=>x-y);if(!a.length)return null;
 const i=(a.length-1)*p,lo=Math.floor(i),hi=Math.ceil(i);return a[lo]+(a[hi]-a[lo])*(i-lo)}
const med=a=>pct(a,.5),min=ms=>ms==null?null:Math.round(ms/6e3)/10;
// one wait class per validation phase, from the job that the pipeline records (match = the process it waits on)
export function waitClass(j){const m=String(j?.match||''),w=String(j?.what||'');
 return /ci-wait/.test(m)||/aguardando o CI/i.test(w)?'aguardando o CI do GitHub':/private-demo/.test(m)?'Live Demo e promoção da demo':/regress/.test(m)?'regressão local':null}
export function tuningIntel({hist=[],recent=[],now=Date.now(),baselineRuns=10,minRegressMs=10000,ratio=1.5}={}){
 // full runs only: cache miss, green, every test executed (a cached or failed run is not comparable)
 const full=hist.filter(h=>h&&h.cache==='miss'&&h.ok&&Number.isFinite(h.ms)&&h.tests&&h.passed===h.tests);
 const dop=h=>h.jobs||1,last=full[full.length-1]||null;
 // baseline = earlier runs at the SAME degree of parallelism, before the evaluated run (never including it)
 const base=last?full.slice(0,-1).filter(h=>dop(h)===dop(last)).slice(-baselineRuns):[];
 const p50=med(base.map(h=>h.ms)),p95=pct(base.map(h=>h.ms),.95);
 const baseline=last?{ultima:{ms:last.ms,min:min(last.ms),testes:last.tests,at:last.at,dop:dop(last),minFreeGB:last.minFreeGB??null},
  p50min:min(p50),p95min:min(p95),execucoes:base.length,
  delta:p50?Math.round((last.ms-p50)/p50*1000)/10:null,
  nota:base.length<3?'menos de 3 execuções completas anteriores: baseline insuficiente (N/D)':base.some(h=>h.tests!==last.tests)?'o número de testes mudou dentro da janela: comparação aproximada':null}:null;
 // per-test history (recorded from now on by tools/regress.mjs): top consumers and regressed tests
 const withPer=full.filter(h=>h.per&&typeof h.per==='object');
 let topo=[],regressoes=[],cobertura={execucoes:withPer.length};
 if(withPer.length){const lastP=withPer[withPer.length-1],prev=withPer.slice(-6,-1);
  const names=Object.keys(lastP.per);
  topo=names.map(t=>({teste:t,medianaS:Math.round(med(withPer.slice(-5).map(h=>h.per[t]).filter(Number.isFinite))/100)/10})).sort((a,b)=>b.medianaS-a.medianaS).slice(0,5);
  if(prev.length>=3)regressoes=names.map(t=>{const m=med(prev.map(h=>h.per[t]).filter(Number.isFinite)),v=lastP.per[t];
    return m!=null&&v-m>=minRegressMs&&v>=m*ratio?{teste:t,agoraS:Math.round(v/100)/10,medianaS:Math.round(m/100)/10,vezes:Math.round(v/m*10)/10}:null}).filter(Boolean);
  else cobertura.nota='regressão por teste exige 3 execuções anteriores com tempos por teste: N/D até lá'}
 else cobertura.nota='tempos por teste ainda não registrados (começam na próxima regressão completa): N/D';
 // wait events: duration of each recorded validation phase, grouped by class
 const phases=(recent||[]).map(j=>({c:waitClass(j),ms:at(j.endedAt)!=null&&at(j.startedAt)!=null?at(j.endedAt)-at(j.startedAt):null})).filter(p=>p.c&&p.ms!=null&&p.ms>=0);
 const espera=[...new Set(phases.map(p=>p.c))].map(c=>{const v=phases.filter(p=>p.c===c).map(p=>p.ms);return {classe:c,n:v.length,p50min:min(med(v)),maxMin:min(Math.max(...v))}}).sort((a,b)=>b.p50min-a.p50min);
 // wall time by degree of parallelism (only full green runs; the sum of test times is never confused with wall time)
 const porDop=[...new Set(full.map(dop))].sort((a,b)=>a-b).map(j=>{const r=full.filter(h=>dop(h)===j);const fr=r.map(h=>h.minFreeGB).filter(Number.isFinite);
  return {dop:j,n:r.length,p50min:min(med(r.map(h=>h.ms))),p95min:r.length>=5?min(pct(r.map(h=>h.ms),.95)):null,menorRamLivreGB:fr.length?Math.min(...fr):null}});
 return {baseline,topo,regressoes,cobertura,espera,porDop,
  principio:'medir primeiro, otimizar depois; uma mudança pequena por vez, antes/depois em condições equivalentes, reverter se piorar'};
}
