// DOM AI FAILOVER (owner order; CHATGPT-REVIEW 7419584681, 7419366818): continuity when the Gemini API stops.
// A small persistent circuit breaker in .cache/ai-failover.json, read by the DOM MONITOR. It never calls anything by
// itself: the relay asks canCall() before a request and record() after it.
//   states: operacional → degradado (temporary failures) → pausado (429, ceiling reached or permanent error)
//           → sondagem (one single probe allowed after the pause) → recuperado (probe succeeded) → operacional
// Rules:
// - 429: pause at once for Retry-After (or 15 min). No model/account rotation to get around a quota.
// - 401/403/billing/no eligible model: permanent. Stop early; no automatic probe; a human or a code fix reopens it.
// - 503/network/timeout/invalid or truncated answer: share ONE global budget of 10 attempts per recovery round.
//   The budget does not reset per task, per process restart or per model change.
// - Claude takes over at once when a task cannot wait (takeover()). Nobody waits for 10 failures to free the work.
// - A late Gemini answer for a lease that expired, or a task Claude took over, is only a suggestion for review:
//   it is never executed and never resumes the lease.
import {readFileSync,writeFileSync,renameSync,mkdirSync,existsSync} from 'node:fs';
import {join,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';

const ROOT=join(dirname(fileURLToPath(import.meta.url)),'..');
export const FILE=join(ROOT,'.cache','ai-failover.json');
export const MAX=10,PAUSE_429_S=900,PROBE_AFTER_S=600,LEASE_S=1800;
const clean=s=>String(s??'').replace(/AIza[\w-]{20,}|AQ\.[\w-]{20,}/g,'[chave]').replace(/[\r\n]+/g,' ').slice(0,160);
export const fresh=()=>({schema:1,state:'operacional',attempts:0,max:MAX,roundStart:null,pausedUntil:null,lastSuccess:null,lastError:null,
 reason:null,owner:'gemini',task:null,history:[]});
export function load(file=FILE){try{const s=JSON.parse(readFileSync(file,'utf8'));return {...fresh(),...s}}catch{return fresh()}}
export function save(s,file=FILE){mkdirSync(dirname(file),{recursive:true});writeFileSync(file+'.tmp',JSON.stringify(s,null,1));renameSync(file+'.tmp',file);return s}
// the relay's answer shape → one class
export function classify(r){
 if(r?.ok)return 'ok';
 if(r?.paused&&r.status===429)return 'quota';
 const e=String(r?.error||'');
 if(/HTTP 40[13]|PERMISSION|UNAUTHENTICATED|billing|faturamento|API key/i.test(e))return 'permanent';
 if(/nenhum modelo|nenhum candidato/i.test(e))return 'permanent';
 if((r?.paused&&r.status===503)||/503|ocupad|tempo esgotado|falha de rede|UNAVAILABLE/i.test(e))return 'transient';
 if(/truncad|vazia|MAX_TOKENS|SAFETY|resposta/i.test(e))return 'transient';
 return 'transient';
}
const at=now=>new Date(now).toISOString();
// may a new call go out now? Returns {ok, probe, why}
export function canCall(s,now=Date.now()){
 if(s.state==='pausado'){
  if(s.reason==='permanent')return {ok:false,why:'erro permanente (chave, permissão ou modelo): sem novas chamadas até correção'};
  if(s.pausedUntil&&now<Date.parse(s.pausedUntil))return {ok:false,why:'pausado até '+s.pausedUntil+' ('+s.reason+')'};
  return {ok:true,probe:true,why:'uma única sondagem permitida'};
 }
 if(s.state==='sondagem')return {ok:false,why:'sondagem já em curso: aguarde o resultado'};
 if(s.attempts>=s.max)return {ok:false,why:'teto da rodada atingido ('+s.max+')'};
 return {ok:true,probe:false,why:null};
}
// call before a request: marks a probe as in flight (so a second process cannot probe twice)
export function begin(s,{task=null,sha=null}={},now=Date.now()){
 const c=canCall(s,now);if(!c.ok)return {...s,_refused:c.why};
 const n={...s,task:task?{id:task,sha,lease:at(now+LEASE_S*1000),by:'gemini'}:s.task};
 if(c.probe)n.state='sondagem';
 return n;
}
export function record(s,r,now=Date.now()){
 const k=classify(r),n={...s,history:[...(s.history||[]).slice(-19),{at:at(now),k,err:r?.ok?null:clean(r?.error||('HTTP '+(r?.status||'?')))}]};
 if(k==='ok'){const was=s.state;return {...n,state:was==='sondagem'||was==='pausado'?'recuperado':'operacional',attempts:0,roundStart:null,pausedUntil:null,
  lastSuccess:{at:at(now),model:r.model||null},lastError:null,reason:null,owner:'gemini'}}
 const err={at:at(now),k,msg:clean(r?.error||('HTTP '+(r?.status||'?')))};
 if(k==='quota'){const ra=Number(r?.retryAfterS)>0?Number(r.retryAfterS):PAUSE_429_S;return {...n,state:'pausado',reason:'quota',pausedUntil:at(now+ra*1000),lastError:err}}
 if(k==='permanent')return {...n,state:'pausado',reason:'permanent',pausedUntil:null,lastError:err};
 const attempts=(s.state==='sondagem'?s.max:s.attempts+1),roundStart=s.roundStart||at(now);
 if(attempts>=s.max)return {...n,state:'pausado',reason:'teto',attempts:Math.min(attempts,s.max),roundStart,pausedUntil:at(now+PROBE_AFTER_S*1000),lastError:err};
 return {...n,state:'degradado',reason:'transitório',attempts,roundStart,lastError:err};
}
// Claude assumes the task now (does not need 10 failures). Idempotent: the same task is taken over once.
export function takeover(s,{task,sha=null,why='tarefa não pode esperar'},now=Date.now()){
 if(s.task?.id===task&&s.task.by==='claude')return s;
 return {...s,owner:'claude',task:{id:task,sha,by:'claude',since:at(now),why:clean(why)}};
}
// a Gemini answer that arrives for a task: execute only if the lease is still Gemini's and valid; otherwise suggestion
export function lateAnswer(s,{task},now=Date.now()){
 const t=s.task;if(!t||t.id!==task)return 'sugestao';
 if(t.by!=='gemini')return 'sugestao';
 if(t.lease&&now>Date.parse(t.lease))return 'sugestao';
 return 'aceitar';
}
// one line for the DOM MONITOR
export function summary(s,now=Date.now()){
 const c=canCall(s,now);
 const label={operacional:'operacional',degradado:'degradado',pausado:'pausado',sondagem:'sondagem',recuperado:'recuperado'}[s.state]||s.state;
 return {state:s.state,label,attempts:s.attempts,max:s.max,lastSuccess:s.lastSuccess,lastError:s.lastError,reason:s.reason,
  owner:s.owner,task:s.task,canCall:c.ok,why:c.why,pausedUntil:s.pausedUntil};
}
if(process.argv[1]&&fileURLToPath(import.meta.url).toLowerCase()===String(process.argv[1]).replace(/\//g,'\\').toLowerCase()){
 const [cmd,a,b]=process.argv.slice(2);const s=load();
 if(cmd==='status'||!cmd)console.log(JSON.stringify(summary(s)));
 else if(cmd==='takeover'&&a){save(takeover(s,{task:a,why:b||'tarefa não pode esperar'}));console.log('Claude assumiu '+a)}
 else if(cmd==='release'){save({...s,owner:'gemini',task:null});console.log('tarefa devolvida ao fluxo normal')}
 else{console.error('uso: node tools/ai-failover.mjs [status] | takeover <tarefa> ["motivo"] | release');process.exit(2)}
}
