// Monitor watchdog (queue item "watchdog"): one local check of the development heartbeat, no loop, no network.
//   node tools/watchdog.mjs [--max-min 30]    exit 0 = fine or idle, 2 = heartbeat stale (alert written once per beat)
// A beat in "executando" or "testando" that has not been renewed for --max-min minutes is stale: the cycle is stuck or the
// session ended without saying so. The alert goes to .cache/dev-events.jsonl (the monitor's alert log) as an "aviso", and
// only once for the same beat: running it again every few minutes never piles up identical alerts and never retries anything.
import {readFileSync,writeFileSync,existsSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {event} from './dev-status.mjs';
const BUSY=['executando','testando'];
// pure: what to say about a beat at a given moment
export function judge(hb,now=Date.now(),maxMin=30){
 if(!hb||typeof hb!=='object')return {level:'sem-dados',stale:false,msg:'sem heartbeat gravado'};
 const t=Date.parse(hb.at||'');if(!Number.isFinite(t))return {level:'sem-dados',stale:false,msg:'heartbeat sem horário válido'};
 const min=Math.max(0,Math.round((now-t)/60000));
 if(!BUSY.includes(hb.state))return {level:'ok',stale:false,min,msg:`heartbeat "${hb.state}" há ${min} min (não está em execução)`};
 if(min>=maxMin)return {level:'parado',stale:true,min,msg:`heartbeat parado: "${hb.state}" há ${min} min sem renovar (limite ${maxMin}); tarefa: ${String(hb.task||'').slice(0,80)}`};
 return {level:'ok',stale:false,min,msg:`heartbeat "${hb.state}" renovado há ${min} min`};
}
// pure: should an alert be written? only for a stale beat not already alerted
export const shouldAlert=(verdict,hb,lastAlertedAt)=>!!(verdict.stale&&hb&&hb.at&&hb.at!==lastAlertedAt);
if(process.argv[1]===fileURLToPath(import.meta.url)){
 const dir=fileURLToPath(new URL('../.cache/',import.meta.url)),HB=dir+'heartbeat.json',MARK=dir+'watchdog-last.json';
 const i=process.argv.indexOf('--max-min'),maxMin=i>0&&Number(process.argv[i+1])>0?Number(process.argv[i+1]):30;
 let hb=null;try{hb=JSON.parse(readFileSync(HB,'utf8'))}catch{}
 const v=judge(hb,Date.now(),maxMin);let last='';try{last=JSON.parse(readFileSync(MARK,'utf8')).at||''}catch{}
 if(shouldAlert(v,hb,last)){event('aviso','watchdog: '+v.msg);writeFileSync(MARK,JSON.stringify({at:hb.at}))}
 console.log('watchdog: '+v.msg);process.exit(v.stale?2:0);
}
