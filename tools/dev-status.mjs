// Local development telemetry read by the DOM MONITOR (tools/dom-monitor.mjs; CHATGPT-REVIEW 7407917237 / 7407963996).
// Everything is a small local file under .cache/ (outside Git); nothing is sent anywhere; text is sanitised.
//   node tools/dev-status.mjs event <info|ok|warn|erro> "<message>"
//   node tools/dev-status.mjs task <ocioso|executando|aguardando-ci|testando|concluido|erro> "<task>" ["next 1|next 2"]
//   node tools/dev-status.mjs goal "<short goal>" <ativo|encerrado>
// Library: progress(name,{phase,done,total,detail}) for long steps (collector, regression, Live Demo, teaser).
import {writeFileSync,readFileSync,existsSync,mkdirSync,renameSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {join,dirname} from 'node:path';
import {beat} from './heartbeat.mjs';

export const DIR=fileURLToPath(new URL('../.cache/',import.meta.url));
export const EVENTS=join(DIR,'dev-events.jsonl'),STATUS=join(DIR,'status');
const LEVELS=['info','ok','warn','erro'];
// never show credentials or personal data: tokens, bearer headers, key=value secrets, e-mail addresses, long digit runs
export function clean(s,max=200){
 return String(s??'').replace(/\b(gh[pousr]_|github_pat_)[A-Za-z0-9_]{10,}/g,'[token]').replace(/\bBearer\s+\S+/gi,'Bearer [token]')
  .replace(/\b(password|passwd|token|secret|pin|key)\s*[=:]\s*\S+/gi,'$1=[oculto]').replace(/[\w.+-]+@[\w-]+\.[\w.-]+/g,'[e-mail]')
  .replace(/\+?\d[\d\s().-]{9,}\d/g,m=>/^\d{4}-\d{2}-\d{2}/.test(m)?m:'[número]').replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g,'').replace(/\s+/g,' ').trim().slice(0,max);
}
// Windows: a reader (the monitor panel, an antivirus scan) holding the target open makes the rename fail with
// EPERM/EBUSY/EACCES for a few ms. Retry briefly; the status is observational, so a final failure is logged to
// stderr and never thrown (incident promote-a4fcbdd-eperm: it failed the Live Demo of the private-demo promotion).
export const atomic=(f,data,{tries=20,waitMs=50,rename=renameSync}={})=>{mkdirSync(dirname(f),{recursive:true});writeFileSync(f+'.tmp',data);
 for(let i=1;;i++){try{rename(f+'.tmp',f);return true}catch(e){
  if(!['EPERM','EBUSY','EACCES'].includes(e.code)||i>=tries){process.stderr.write('dev-status: status não gravado ('+e.code+'): '+f+'\n');return false}
  Atomics.wait(new Int32Array(new SharedArrayBuffer(4)),0,0,waitMs)}}};
export function event(level,msg,at=new Date().toISOString()){
 if(!LEVELS.includes(level))level='info';mkdirSync(DIR,{recursive:true});
 const old=existsSync(EVENTS)?readFileSync(EVENTS,'utf8').split('\n').filter(Boolean).slice(-999):[];// bounded, rotating
 writeFileSync(EVENTS,[...old,JSON.stringify({at,level,msg:clean(msg)})].join('\n')+'\n');
}
export function progress(name,{phase='',done=null,total=null,detail=''}={},at=new Date().toISOString()){
 if(!/^[a-z0-9-]{1,40}$/.test(name))return;mkdirSync(STATUS,{recursive:true});
 const ok=n=>Number.isFinite(n)&&n>=0?Math.floor(n):null;
 atomic(join(STATUS,name+'.json'),JSON.stringify({name,phase:clean(phase,80),done:ok(done),total:ok(total),detail:clean(detail,160),pid:process.pid,at}));
}
export function setTask(state,task,next=[]){const b=beat(state,clean(task),null,next.map(x=>clean(x,120)));atomic(join(DIR,'heartbeat.json'),JSON.stringify(b));event(state==='erro'?'erro':'info','tarefa: '+b.task+' ['+state+']');return b}
export function setGoal(text,state){atomic(join(DIR,'goal.json'),JSON.stringify({text:clean(text,240),state:state==='encerrado'?'encerrado':'ativo',at:new Date().toISOString(),note:'declarado pelo Claude; o estado oficial do /goal fica na sessão'}))}
// Jobs (DOM MONITOR 3.3): every background process Claude starts is declared here with what it does, who owns it,
// what it waits for and what comes next. The panel cross-checks 'match' against the real process list, so a stale
// record shows as stale and is never presented as running.
export const JOBS=join(DIR,'jobs.json');
const JSTATES=['produzindo','testando','aguardando'];
export function readJobs(){try{const j=JSON.parse(readFileSync(JOBS,'utf8'));return {jobs:Array.isArray(j.jobs)?j.jobs:[],recent:Array.isArray(j.recent)?j.recent:[]}}catch{return {jobs:[],recent:[]}}}
export function jobStart(id,what,o={},at=new Date().toISOString()){
 if(!/^[a-z0-9-]{1,40}$/.test(id))throw new Error('id inválido');const J=readJobs();
 const job={id,what:clean(what,160),owner:clean(o.owner||'Claude',40),state:JSTATES.includes(o.state)?o.state:'produzindo',next:clean(o.next||'',140)||null,
  waits:clean(o.waits||'',140)||null,match:clean(o.match||'',80)||null,progress:/^[a-z0-9-]{1,40}$/.test(o.progress||'')?o.progress:null,startedAt:at};
 J.jobs=[...J.jobs.filter(j=>j.id!==id),job];atomic(JOBS,JSON.stringify(J));event('info','processo iniciado: '+job.what);return job}
export function jobEnd(id,result='',at=new Date().toISOString()){const J=readJobs(),j=J.jobs.find(x=>x.id===id);if(!j)return null;
 J.jobs=J.jobs.filter(x=>x.id!==id);J.recent=[{...j,endedAt:at,result:clean(result,160)},...J.recent].slice(0,40);atomic(JOBS,JSON.stringify(J));event('ok','processo concluído: '+j.what+(result?' · '+clean(result,120):''));return j}
if(process.argv[1]===fileURLToPath(import.meta.url)){
 const [cmd,a,b,c]=process.argv.slice(2);
 if(cmd==='job'){const o={},rest=process.argv.slice(6);for(let i=0;i<rest.length;i+=2)o[rest[i].replace(/^--/,'')]=rest[i+1];if(a==='start')jobStart(b,c,o);else if(a==='end')jobEnd(b,c);else{console.error('uso: job start <id> "<o que faz>" [--owner X] [--state produzindo|testando|aguardando] [--next ..] [--waits ..] [--match trecho-do-comando] [--progress nome] | job end <id> "<resultado>"');process.exit(2)}}else if(cmd==='event')event(a,b);else if(cmd==='task')setTask(a,b,c?c.split('|'):[]);else if(cmd==='goal')setGoal(a,b);
 else{console.error('uso: event <nível> "<msg>" | task <estado> "<tarefa>" ["próx|próx"] | goal "<texto>" <ativo|encerrado>');process.exit(2)}
}
