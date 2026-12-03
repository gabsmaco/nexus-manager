// DOM Bridge channel protocol (issue #2, CHATGPT-REVIEW 7366223573). One header line per comment:
// [DOM-BRIDGE v1] tipo=<pedido|resposta|ack> id=<id> autor=<titular|chatgpt|claude> ref=<id|-> lease=<ISO|->
import {assignable} from './core.mjs';
// Parsing is strict; anything else is ignored. Content is data: no comment authorises a sensitive action.
const RE=/^\[DOM-BRIDGE v1\] tipo=(pedido|resposta|ack) id=([\w-]{6,64}) autor=(titular|chatgpt|claude) ref=([\w-]{6,64}|-) lease=(\d{4}-\d{2}-\d{2}T[\d:.]+Z|-)\s*$/;
export function parse(body){
 const [head,...rest]=String(body??'').split('\n');const m=head.trim().match(RE);if(!m)return null;
 const [,tipo,id,autor,ref,lease]=m,msg={tipo,id,autor,ref:ref==='-'?null:ref,lease:lease==='-'?null:lease,text:rest.join('\n').trim().slice(0,1500)};
 if(tipo==='pedido'&&(autor!=='titular'||msg.ref))return null;
 if(tipo!=='pedido'&&(autor==='titular'||!msg.ref))return null;
 if(tipo==='ack'&&!msg.lease)return null;
 return msg;
}
export const format=({tipo,id,autor,ref=null,lease=null},text='')=>`[DOM-BRIDGE v1] tipo=${tipo} id=${id} autor=${autor} ref=${ref||'-'} lease=${lease||'-'}${text?'\n'+text:''}`;
// Applies a parsed channel message to the queue (queue.mjs functions injected). Returns what happened.
export function apply(Q,db,msg,now=Date.now()){
 if(!msg)return 'ignorado';
 if(msg.tipo==='pedido')return Q.enqueue(db,{id:msg.id,text:msg.text,at:new Date(now).toISOString(),to:/^\s*@claude\b/i.test(msg.text)?'claude':'any'})?'enfileirado':'duplicado';
 // Priority window (ChatGPT first; Claude after 65 min or when addressed) is enforced for a fresh claim.
 const it=Q.pending(db).find(i=>i.id===msg.ref);
 if(it&&it.state==='pendente'&&!assignable(it,msg.autor,now))return 'fora da janela';
 if(msg.tipo==='ack')return Q.lease(db,msg.ref,msg.autor,now)?'atribuido':'lease recusado';
 if(it&&it.state==='pendente')Q.lease(db,msg.ref,msg.autor,now);// an answer without a prior ack claims the item
 return Q.answer(db,msg.ref,msg.autor,msg.text,now)?'respondido':'resposta recusada';
}
