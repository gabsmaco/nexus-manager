// Heartbeat for the development cycle (CHATGPT-REVIEW 7365444248): writes .cache/heartbeat.json, read by the monitor.
//   node tools/heartbeat.mjs <state> "<task>" [cycle] ["next 1|next 2|..."]
// States: ocioso, executando, aguardando-ci, testando, concluido, erro. Short sanitised strings only; no secrets.
import {writeFileSync,mkdirSync,renameSync,readFileSync,existsSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
export const STATES=['ocioso','executando','aguardando-ci','testando','concluido','erro'];
export function beat(state,task,cycle=null,next=[],at=new Date().toISOString()){
 if(!STATES.includes(state))throw new Error('estado inválido: '+state);
 return {state,task:String(task||'').slice(0,200),cycle:Number.isInteger(cycle)?cycle:null,next:next.map(x=>String(x).slice(0,120)).slice(0,5),at};
}
if(process.argv[1]===fileURLToPath(import.meta.url)){
 const [state,task,cycle,next]=process.argv.slice(2),dir=fileURLToPath(new URL('../.cache/',import.meta.url));mkdirSync(dir,{recursive:true});
 const b=beat(state,task,cycle?parseInt(cycle,10):null,next?next.split('|'):[]);writeFileSync(dir+'heartbeat.json.tmp',JSON.stringify(b));renameSync(dir+'heartbeat.json.tmp',dir+'heartbeat.json');
 const H=dir+'beats.jsonl',old=existsSync(H)?readFileSync(H,'utf8').split('\n').filter(Boolean).slice(-499):[];writeFileSync(H,[...old,JSON.stringify({state:b.state,cycle:b.cycle,at:b.at})].join('\n')+'\n');// bounded history for tools/cycle-report.mjsconsole.log('heartbeat',b.state,b.at);
}
