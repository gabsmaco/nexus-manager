// Local development telemetry read by the DOM MONITOR (tools/dom-monitor.mjs; CHATGPT-REVIEW 7407917237 / 7407963996).
// Everything is a small local file under .cache/ (outside Git); nothing is sent anywhere; text is sanitised.
//   node tools/dev-status.mjs event <info|ok|warn|erro> "<message>"
//   node tools/dev-status.mjs task <ocioso|executando|aguardando-ci|testando|concluido|erro> "<task>" ["next 1|next 2"]
//   node tools/dev-status.mjs goal "<short goal>" <ativo|encerrado>
// Library: progress(name,{phase,done,total,detail}) for long steps (collector, regression, Live Demo, teaser).
import {writeFileSync,readFileSync,existsSync,mkdirSync,renameSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {join} from 'node:path';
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
const atomic=(f,data)=>{mkdirSync(DIR,{recursive:true});writeFileSync(f+'.tmp',data);renameSync(f+'.tmp',f)};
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
if(process.argv[1]===fileURLToPath(import.meta.url)){
 const [cmd,a,b,c]=process.argv.slice(2);
 if(cmd==='event')event(a,b);else if(cmd==='task')setTask(a,b,c?c.split('|'):[]);else if(cmd==='goal')setGoal(a,b);
 else{console.error('uso: event <nível> "<msg>" | task <estado> "<tarefa>" ["próx|próx"] | goal "<texto>" <ativo|encerrado>');process.exit(2)}
}
