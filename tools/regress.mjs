// Offline regression runner with a result cache (CHATGPT-REVIEW 7364582356: speed up the development cycle).
//   node tools/regress.mjs            run every tests/*.test.mjs in sequence, one process at a time
//   node tools/regress.mjs --cached   reuse the last result ONLY if no code or data file changed since then
//   node tools/regress.mjs --jobs N   degree of parallelism (DOP, owner-approved tuning 7432577847/7432589601): N test
//                                     processes at once, longest first, with backpressure (no new test below the memory
//                                     floor + 0.5 GB). Default 1 (the historical sequential run) until benchmarks justify more.
//                                     Results, pass/fail and the report are identical in content and order to a sequential run.
// The cache key is a SHA-256 over every tracked *.js, *.mjs, *.json, *.css and *.html file (path + content), so ANY change
// to code, data or tests invalidates it. Docs-only changes keep it. A failed run is never cached.
// The cache lives in .cache/regress.json (git-ignored): pass/fail, duration per test, key, date. No secrets.
import {readFileSync,writeFileSync,mkdirSync,existsSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {execFileSync,spawn} from 'node:child_process';
import {freemem} from 'node:os';
import {fileURLToPath} from 'node:url';
const ROOT=fileURLToPath(new URL('..',import.meta.url)),CACHE=ROOT+'.cache/regress.json';
// Code, data, config (CI yml, lockfiles) and the Node runtime invalidate the cache; docs/ never does (CHATGPT-REVIEW 7366044296).
const CODE=/\.(m?js|json|css|html|ya?ml)$/,DOCS=/^docs\//;
export function treeKey(files,read,runtime=''){
 const h=createHash('sha256');h.update('runtime\0'+runtime+'\0');for(const f of [...files].filter(f=>CODE.test(f)&&!DOCS.test(f)).sort()){h.update(f+'\0');h.update(read(f));h.update('\0')}return h.digest('hex');
}
// longest-first order from the last known per-test times (unknown tests first: they may be long); ties by name
export function schedule(tests,lastMs={}){return [...tests].sort((a,b)=>((lastMs[b]??Infinity)-(lastMs[a]??Infinity))||a.localeCompare(b))}
export function jobsArg(argv,env={}){const i=argv.indexOf('--jobs'),v=i>=0?argv[i+1]:env.NEXUS_REGRESS_JOBS;const n=Math.floor(Number(v));return Number.isFinite(n)&&n>=1?Math.min(n,8):1}
export function reusable(cache,key){return !!cache&&cache.key===key&&cache.ok===true&&Array.isArray(cache.tests)&&cache.tests.length>0}
export function currentTreeKey(){return treeKey(tracked(),f=>readFileSync(ROOT+f),process.version)}// same key as the regression cache (used by the Live Demo report and the private demo gate)
function tracked(){return execFileSync('git',['ls-files','--cached','--others','--exclude-standard'],{cwd:ROOT,encoding:'utf8'}).split('\n').filter(Boolean).filter(f=>existsSync(ROOT+f))}
if(process.argv[1]===fileURLToPath(import.meta.url)){
 {const {preflight}=await import('./dev-queue.mjs'),p=preflight();if(!p.ok){console.error('preflight: fila inválida, testes não iniciados ('+p.ms+' ms):\n'+p.errors.join('\n'));process.exit(1)}}
 const files=tracked(),key=treeKey(files,f=>readFileSync(ROOT+f),process.version);
 const cache=existsSync(CACHE)?JSON.parse(readFileSync(CACHE,'utf8')):null;
 const HIST=ROOT+'.cache/regress-history.jsonl',hist=e=>{mkdirSync(ROOT+'.cache',{recursive:true});const old=existsSync(HIST)?readFileSync(HIST,'utf8').split('\n').filter(Boolean).slice(-199):[];writeFileSync(HIST,[...old,JSON.stringify({at:new Date().toISOString(),...e})].join('\n')+'\n')};
 if(process.argv.includes('--cached')&&reusable(cache,key)){hist({cache:'hit',ok:true,ms:0,tests:cache.tests.length});console.log(`regressão: ${cache.tests.length}/${cache.tests.length} (cache de ${cache.at}, código idêntico, chave ${key.slice(0,12)})`);process.exit(0)}
 const tests=files.filter(f=>/^tests\/[^/]+\.test\.mjs$/.test(f)).sort(),results=[];let ok=true;const t0=Date.now();
 const DS=await import('./dev-status.mjs').catch(()=>null);// DOM MONITOR telemetry (local file)
 const jobs=jobsArg(process.argv,process.env),floorGB=Number(process.env.NEXUS_MIN_FREE_GB)||1;
 const lastMs=Object.fromEntries((cache?.tests||[]).map(r=>[r.test,r.ms])),queue=jobs>1?schedule(tests,lastMs):tests;
 let minFree=freemem(),running=0,failed=null;const sample=setInterval(()=>{minFree=Math.min(minFree,freemem())},1000);
 const run1=t=>new Promise(ok1=>{const s=Date.now(),c=spawn(process.execPath,[t],{cwd:ROOT,windowsHide:true});let out='';
  c.stdout.on('data',d=>{if(out.length<20000)out+=d});c.stderr.on('data',d=>{if(out.length<20000)out+=d});
  c.on('close',code=>ok1({test:t,pass:code===0,ms:Date.now()-s,out}))});
 const pending=[...queue],active=new Set();
 while(pending.length||active.size){
  // fill up to DOP; backpressure: no new test while free RAM is below the floor + 0.5 GB (one always runs)
  while(!failed&&pending.length&&active.size<jobs&&(active.size===0||freemem()/2**30>floorGB+.5)){const t=pending.shift();
   DS?.progress('regressao',{phase:'executando',done:results.length,total:tests.length,detail:t.slice(6)+(jobs>1?' (DOP '+jobs+')':'')});
   const p=run1(t).then(r=>{active.delete(p);results.push(r);if(!r.pass&&!failed)failed=r});active.add(p)}
  if(failed&&!active.size)break;
  if(active.size)await Promise.race(active);else await new Promise(r=>setTimeout(r,500));
 }
 clearInterval(sample);
 results.sort((a,b)=>a.test.localeCompare(b.test));// same order as a sequential run
 if(failed){ok=false;console.log('FALHOU',failed.test,'\n'+failed.out.split('\n').slice(0,12).join('\n'))}
 for(const r of results)delete r.out;
 const total=Date.now()-t0;
 DS?.progress('regressao',{phase:ok?'concluída':'falhou',done:results.filter(r=>r.pass).length,total:tests.length,detail:ok?'todos passaram':'falhou: '+results.at(-1)?.test.slice(6)});DS?.event(ok?'ok':'erro','regressão '+results.filter(r=>r.pass).length+'/'+tests.length);
 console.log(`regressão: ${results.filter(r=>r.pass).length}/${tests.length} em ${(total/1000).toFixed(1)} s${jobs>1?' (DOP '+jobs+', soma dos testes '+(results.reduce((a,r)=>a+r.ms,0)/1000).toFixed(1)+' s)':''}; mais lentos: ${[...results].sort((a,b)=>b.ms-a.ms).slice(0,3).map(r=>r.test.slice(6)+' '+(r.ms/1000).toFixed(1)+'s').join(', ')}`);
 // per-test times (Query Store style history for tools/dom-tuning.mjs), DOP and the lowest free RAM seen
 hist({cache:'miss',ok,ms:total,tests:tests.length,passed:results.filter(r=>r.pass).length,jobs,minFreeGB:Math.round(minFree/2**30*100)/100,per:Object.fromEntries(results.map(r=>[r.test.slice(6),r.ms]))});
 if(ok){mkdirSync(ROOT+'.cache',{recursive:true});writeFileSync(CACHE,JSON.stringify({key,ok,at:new Date().toISOString(),totalMs:total,tests:results},null,1))}
 process.exit(ok?0:1);
}
