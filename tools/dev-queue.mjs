// Persistent delivery queue (docs/dev/queue.json, CHATGPT-REVIEW 7366044296).
//   node tools/dev-queue.mjs [list] | next | done <id> | block <id> "<motivo>" | start <id>
// next = highest priority (1 first) task that is 'pendente', with every dependency 'feito'. Blocked tasks need the owner.
import {readFileSync,writeFileSync,renameSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
const FILE=fileURLToPath(new URL('../docs/dev/queue.json',import.meta.url));export const STATES=['pendente','em-andamento','feito','bloqueado','substituido'];
export function validate(q){const e=[],ids=new Set();
 for(const t of q?.tasks||[]){if(ids.has(t.id))e.push('id repetido: '+t.id);ids.add(t.id);
  if(!STATES.includes(t.state))e.push(t.id+': estado inválido '+JSON.stringify(t.state)+' (permitidos: '+STATES.join(', ')+')');if(!t.id||typeof t.id!=='string')e.push('tarefa sem id');if(!Number.isInteger(t.prio))e.push(t.id+': prio');
  for(const k of ['accept','risk','rollback'])if(!t[k])e.push(t.id+': falta '+k);if(t.state==='bloqueado'&&!t.blockedBy)e.push(t.id+': bloqueio sem motivo')}
 for(const t of q?.tasks||[])for(const d of t.deps||[])if(!ids.has(d))e.push(t.id+': dependência desconhecida '+d);
 const seen=new Set(),walk=(id,path)=>{if(path.includes(id)){e.push('ciclo: '+[...path,id].join(' → '));return}if(seen.has(id))return;seen.add(id);for(const d of q.tasks.find(x=>x.id===id)?.deps||[])walk(d,[...path,id])};
 for(const t of q?.tasks||[])walk(t.id,[]);return e}
// Preflight (7384896640): parse + validate without touching the file; used by tools/regress.mjs and CI before costly tests.
export function parse(text){let q;try{q=JSON.parse(text)}catch(x){return {q:null,errors:['JSON inválido: '+String(x.message).slice(0,80)]}}
 if(!q||!Array.isArray(q.tasks))return {q,errors:['falta a lista tasks']};return {q,errors:validate(q)}}
export function preflight(file=FILE){const t0=Date.now();let text;try{text=readFileSync(file,'utf8')}catch{return {ok:false,errors:['fila ausente: '+file],ms:0}}const {errors}=parse(text);return {ok:!errors.length,errors,ms:Date.now()-t0}}
export function next(q){const done=new Set(q.tasks.filter(t=>t.state==='feito').map(t=>t.id));
 return q.tasks.filter(t=>t.state==='em-andamento').sort((a,b)=>a.prio-b.prio)[0]||q.tasks.filter(t=>t.state==='pendente'&&(t.deps||[]).every(d=>done.has(d))).sort((a,b)=>a.prio-b.prio||a.id.localeCompare(b.id))[0]||null}
export function setState(q,id,state,extra={},at=new Date().toISOString()){const t=q.tasks.find(x=>x.id===id);if(!t)throw new Error('tarefa desconhecida: '+id);if(!STATES.includes(state))throw new Error('estado inválido');
 if(state==='feito'){const done=new Set(q.tasks.filter(x=>x.state==='feito').map(x=>x.id));const miss=(t.deps||[]).filter(d=>!done.has(d));if(miss.length)throw new Error('dependências pendentes: '+miss.join(', '))}
 Object.assign(t,{state,...extra,changedAt:at});if(state!=='bloqueado')delete t.blockedBy;return t}
if(process.argv[1]===fileURLToPath(import.meta.url)){
 const [cmd='list',id,...rest]=process.argv.slice(2),{q,errors:err}=parse(readFileSync(FILE,'utf8'));
 if(err.length){console.error('fila inválida (docs/dev/queue.json):\n'+err.join('\n'));process.exit(1)}
 if(cmd==='check'){console.log('fila válida: '+q.tasks.length+' tarefas');process.exit(0)}
 const save=()=>{const e=validate(q);if(e.length){console.error('alteração recusada:\n'+e.join('\n'));process.exit(1)}writeFileSync(FILE+'.tmp',JSON.stringify(q,null,1)+'\n');renameSync(FILE+'.tmp',FILE)};// validated, atomic (tmp + rename)
 if(cmd==='list'){for(const t of [...q.tasks].sort((a,b)=>a.prio-b.prio))console.log(`${t.prio} [${t.state}] ${t.id}: ${t.title}${t.blockedBy?' (bloqueio: '+t.blockedBy+')':''}`)}
 else if(cmd==='next'){const t=next(q);console.log(t?`${t.id}: ${t.title}\n  aceite: ${t.accept}\n  risco: ${t.risk}; rollback: ${t.rollback}`:'nenhuma tarefa segura disponível (restantes bloqueadas ou feitas)')}
 else if(['done','start','block'].includes(cmd)){setState(q,id,{done:'feito',start:'em-andamento',block:'bloqueado'}[cmd],cmd==='block'?{blockedBy:rest.join(' ').slice(0,200)}:{});save();console.log(id,'→',cmd)}
 else{console.log('Uso: node tools/dev-queue.mjs [list] | check | next | start <id> | done <id> | block <id> "<motivo>"');process.exit(2)}
}
