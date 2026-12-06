// Worker-thread pool for room matches (beta-servidor-poc; measured in docs/dev/ROOMS-CAPACITY.md: synchronous matches
// serialized the server under load). A worker loads the engine once and runs the pure K.matchResult(snapshots, seed);
// the seed is computed by the main thread (the HMAC secret never leaves it) and the result is committed there, in one
// transaction, with the same idempotency as before. Size: ROOMS_WORKERS (0 = run inline, the previous behaviour).
import {Worker,isMainThread,parentPort,workerData} from 'node:worker_threads';
import os from 'node:os';
import {fileURLToPath} from 'node:url';

export const defaultSize=()=>{const env=process.env.ROOMS_WORKERS;if(env!=null&&env!=='')return Math.max(0,Math.min(16,Number(env)|0));
 // each worker holds a copy of the engine and catalogue (~100 MB measured order); keep one core for the HTTP loop
 return Math.max(1,Math.min(4,(os.availableParallelism?.()||os.cpus().length)-1))};

export function createPool({size=defaultSize(),root,inline=null}={}){
 if(size<=0){if(!inline)throw new Error('pool sem workers exige execução inline');return {size:0,run:job=>Promise.resolve().then(()=>inline(job)),close:async()=>{},stats:()=>({size:0,busy:0,queued:0,done:0})}}
 const file=fileURLToPath(import.meta.url),workers=[],queue=[];let done=0,closed=false;
 const spawn=()=>{const w=new Worker(file,{workerData:{root}});const slot={w,job:null};
  w.on('message',m=>{const j=slot.job;slot.job=null;done++;if(j)(m.error?j.reject(new Error(m.error)):j.resolve(m.result));pump()});
  w.on('error',e=>{const j=slot.job;slot.job=null;if(j)j.reject(e)});
  w.on('exit',code=>{const i=workers.indexOf(slot);if(i>=0)workers.splice(i,1);if(!closed){workers.push(spawn());pump()}});
  return slot};
 for(let i=0;i<size;i++)workers.push(spawn());
 const pump=()=>{for(const s of workers){if(!queue.length)return;if(s.job)continue;const j=queue.shift();s.job=j;s.w.postMessage(j.job)}};
 return {size,
  run:job=>new Promise((resolve,reject)=>{if(closed)return reject(new Error('pool encerrado'));queue.push({job,resolve,reject});pump()}),
  stats:()=>({size:workers.length,busy:workers.filter(s=>s.job).length,queued:queue.length,done}),
  close:async()=>{closed=true;for(const j of queue.splice(0))j.reject(new Error('pool encerrado'));await Promise.all(workers.map(s=>s.w.terminate()))}};
}

// worker side: load once, then answer {room, seed} -> result
if(!isMainThread&&parentPort){
 const {loadEngine}=await import('./rooms-server.mjs');const {E,K}=loadEngine(workerData?.root);
 parentPort.on('message',({room,seed})=>{try{parentPort.postMessage({result:K.matchResult(room,{E,P:E.P,seed})})}catch(e){parentPort.postMessage({error:String(e?.message||e)})}});
}
