// Persistent delivery queue (docs/dev/queue.json, CHATGPT-REVIEW 7366044296).
//   node tools/dev-queue.mjs [list] | next | done <id> | block <id> "<motivo>" | start <id>
// next = highest priority (1 first) task that is 'pendente', with every dependency 'feito'. Blocked tasks need the owner.
import {readFileSync,writeFileSync,renameSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
const FILE=fileURLToPath(new URL('../docs/dev/queue.json',import.meta.url)),STATES=['pendente','em-andamento','feito','bloqueado','substituido'];
export function validate(q){const e=[],ids=new Set();
 for(const t of q?.tasks||[]){if(ids.has(t.id))e.push('id repetido: '+t.id);ids.add(t.id);
  if(!STATES.includes(t.state))e.push(t.id+': estado inválido');if(!Number.isInteger(t.prio))e.push(t.id+': prio');
  for(const k of ['accept','risk','rollback'])if(!t[k])e.push(t.id+': falta '+k);if(t.state==='bloqueado'&&!t.blockedBy)e.push(t.id+': bloqueio sem motivo')}
 for(const t of q?.tasks||[])for(const d of t.deps||[])if(!ids.has(d))e.push(t.id+': dependência desconhecida '+d);
 const seen=new Set(),walk=(id,path)=>{if(path.includes(id)){e.push('ciclo: '+[...path,id].join(' → '));return}if(seen.has(id))return;seen.add(id);for(const d of q.tasks.find(x=>x.id===id)?.deps||[])walk(d,[...path,id])};
 for(const t of q?.tasks||[])walk(t.id,[]);return e}
export function next(q){const done=new Set(q.tasks.filter(t=>t.state==='feito').map(t=>t.id));
 return q.tasks.filter(t=>t.state==='em-andamento').sort((a,b)=>a.prio-b.prio)[0]||q.tasks.filter(t=>t.state==='pendente'&&(t.deps||[]).every(d=>done.has(d))).sort((a,b)=>a.prio-b.prio||a.id.localeCompare(b.id))[0]||null}
export function setState(q,id,state,extra={},at=new Date().toISOString()){const t=q.tasks.find(x=>x.id===id);if(!t)throw new Error('tarefa desconhecida: '+id);if(!STATES.includes(state))throw new Error('estado inválido');
 if(state==='feito'){const done=new Set(q.tasks.filter(x=>x.state==='feito').map(x=>x.id));const miss=(t.deps||[]).filter(d=>!done.has(d));if(miss.length)throw new Error('dependências pendentes: '+miss.join(', '))}
 Object.assign(t,{state,...extra,changedAt:at});if(state!=='bloqueado')delete t.blockedBy;return t}
if(process.argv[1]===fileURLToPath(import.meta.url)){
 const q=JSON.parse(readFileSync(FILE,'utf8')),[cmd='list',id,...rest]=process.argv.slice(2),err=validate(q);
 if(err.length){console.error('fila inválida:\n'+err.join('\n'));process.exit(1)}
 const save=()=>{writeFileSync(FILE+'.tmp',JSON.stringify(q,null,1)+'\n');renameSync(FILE+'.tmp',FILE)};
 if(cmd==='list'){for(const t of [...q.tasks].sort((a,b)=>a.prio-b.prio))console.log(`${t.prio} [${t.state}] ${t.id}: ${t.title}${t.blockedBy?' (bloqueio: '+t.blockedBy+')':''}`)}
 else if(cmd==='next'){const t=next(q);console.log(t?`${t.id}: ${t.title}\n  aceite: ${t.accept}\n  risco: ${t.risk}; rollback: ${t.rollback}`:'nenhuma tarefa segura disponível (restantes bloqueadas ou feitas)')}
 else if(['done','start','block'].includes(cmd)){setState(q,id,{done:'feito',start:'em-andamento',block:'bloqueado'}[cmd],cmd==='block'?{blockedBy:rest.join(' ').slice(0,200)}:{});save();console.log(id,'→',cmd)}
 else{console.log('Uso: node tools/dev-queue.mjs [list] | next | start <id> | done <id> | block <id> "<motivo>"');process.exit(2)}
}
