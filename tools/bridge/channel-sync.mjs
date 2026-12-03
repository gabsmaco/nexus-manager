// Sync between the bridge queue and the private channel (issue #2, CHATGPT-REVIEW 7366223573, 7366722060).
//   GH_TOKEN=<token> node tools/bridge/channel-sync.mjs [--dry]
// The token comes from the caller's environment (e.g. git credential fill) and is never printed or stored.
// One pass:
// 1. every queued request not yet in the channel is posted as `[DOM-BRIDGE v1] tipo=pedido`, with phone-like digit runs
//    redacted (the channel never carries a number, QR, credential, session or history);
// 2. every ack/resposta comment in the channel is parsed strictly and applied to the queue (priority window, lease,
//    duplicates and idempotent delivery are enforced by protocol.apply and the queue).
// Only comments whose GitHub author association is OWNER/MEMBER/COLLABORATOR are read. Limitation: ChatGPT and Claude both
// write through the owner's account, so the `autor=` field is declared, not authenticated; content is data and never
// authorises a sensitive action.
import {fileURLToPath} from 'node:url';
import {parse,format,apply} from './protocol.mjs';
export const ISSUE=2,REPO='gabsmaco/nexus-manager',TRUSTED=new Set(['OWNER','MEMBER','COLLABORATOR']);
// Redact anything that looks like a phone number (8+ digits, with optional separators) before it leaves the PC.
export const redact=t=>String(t).replace(/\+?\d[\d\s().-]{6,}\d/g,m=>m.replace(/\D/g,'').length>=8?'[número removido]':m);
export function plan(items,comments){
 const msgs=comments.filter(c=>TRUSTED.has(c.author_association)).map(c=>parse(c.body)).filter(Boolean);
 const posted=new Set(msgs.filter(m=>m.tipo==='pedido').map(m=>m.id));
 const toPost=items.filter(i=>i.state==='pendente'&&!posted.has(i.id)&&/^[\w-]{6,64}$/.test(i.id)).map(i=>({id:i.id,body:format({tipo:'pedido',id:i.id,autor:'titular'},redact(i.text).slice(0,1500))}));
 return {toPost,toApply:msgs.filter(m=>m.tipo!=='pedido')};
}
// api: {list():Promise<comment[]>, post(body):Promise<void>} — injected so tests never touch the network.
export async function sync({Q,db,api,dry=false,now=Date.now()}){
 const comments=await api.list(),{toPost,toApply}=plan(Q.pending(db),comments),out={postados:0,aplicados:{}};
 for(const p of toPost){if(!dry)await api.post(p.body);out.postados++}
 for(const m of toApply){const r=dry?'simulado':apply(Q,db,m,now);out.aplicados[r]=(out.aplicados[r]||0)+1}
 return out;
}
export function githubApi(token,fetchFn=fetch){
 const H={Authorization:'Bearer '+token,'User-Agent':'dom-bridge','Accept':'application/vnd.github+json'},base=`https://api.github.com/repos/${REPO}/issues/${ISSUE}/comments`;
 return {async list(){const all=[];for(let p=1;p<=5;p++){const r=await fetchFn(`${base}?per_page=100&page=${p}`,{headers:H});if(!r.ok)throw new Error('GitHub '+r.status);const j=await r.json();all.push(...j);if(j.length<100)break}return all},
  async post(body){const r=await fetchFn(base,{method:'POST',headers:{...H,'Content-Type':'application/json'},body:JSON.stringify({body})});if(!r.ok)throw new Error('GitHub '+r.status)}};
}
if(process.argv[1]===fileURLToPath(import.meta.url)){
 const token=process.env.GH_TOKEN;if(!token){console.error('Defina GH_TOKEN no ambiente do comando (não é gravado).');process.exit(2)}
 const Q=await import('./queue.mjs'),db=Q.open(fileURLToPath(new URL('../../.cache/bridge.sqlite',import.meta.url)));
 try{console.log(JSON.stringify(await sync({Q,db,api:githubApi(token),dry:process.argv.includes('--dry')})))}catch(e){console.error('falha:',String(e.message).slice(0,60));process.exitCode=1}finally{db.close()}
}
