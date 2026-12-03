// Sync between the bridge queue and the private channel (issue #2). CHATGPT-REVIEW 7366223573, 7367351594, 7367369448,
// 7367463740.
//   GH_TOKEN=<token> node tools/bridge/channel-sync.mjs --dry   (plan only; any credential)
// Real passes run from `bridge.mjs --run --channel` with a NARROW credential (fine-grained token limited to this repo,
// Issues read/write), stored with DPAPI by `bridge.mjs --set-channel-token`. A broad credential (classic/OAuth token with
// repo/workflow scopes) is refused for posting or applying. Tokens are never printed or written in clear.
// Identity: only comments whose GitHub user id is in the allowed list are read (by default: the id the token
// authenticates as). ChatGPT and Claude write through that same account, so `autor=` is a LOGICAL role, not an
// authenticated one, and channel content never authorises a sensitive action.
// Privacy: requests that look like secrets (tokens, keys, passwords) are held locally and never posted; phone-like digit
// runs are redacted; the pilot is for test messages, and posted text stays in the private GitHub issue.
import {fileURLToPath} from 'node:url';
import {parse,format,apply} from './protocol.mjs';
import {graceMs} from './core.mjs';
export const ISSUE=2,REPO='gabsmaco/nexus-manager';
export const redact=t=>String(t).replace(/\+?\d[\d\s().-]{6,}\d/g,m=>m.replace(/\D/g,'').length>=8?'[número removido]':m);
const SECRET=[/gh[pousr]_[A-Za-z0-9]{20,}/,/github_pat_[A-Za-z0-9_]{20,}/,/\bsk-[A-Za-z0-9-]{16,}/,/\bAKIA[0-9A-Z]{16}\b/,/-----BEGIN [A-Z ]*PRIVATE KEY-----/,/\bxox[abpr]-[A-Za-z0-9-]{10,}/,
 /\b[a-f0-9]{32,}\b/i,/\b[A-Za-z0-9+/]{40,}={0,2}(?![A-Za-z0-9+/])/,/\b(senha|password|passwd|pwd|token|api[_ -]?key|segredo|secret)\s*[:=]\s*\S+/i];
export const looksSecret=t=>SECRET.some(r=>r.test(String(t)));
export const tokenKind=t=>String(t||'').startsWith('github_pat_')?'fine-grained':'ampla';
// Audit window (7367369448): ChatGPT's automatic audit runs hourly at minute 30 in America/Bahia (UTC-3, no DST, so also
// minute 30 UTC). The 65-minute ChatGPT priority counts from arrival; Claude may answer after the deadline.
export function auditWindow(requestedAtMs,{minute=30,priorityMin=65,reserveMin=10}={}){
 const t=new Date(requestedAtMs),next=new Date(Date.UTC(t.getUTCFullYear(),t.getUTCMonth(),t.getUTCDate(),t.getUTCHours(),minute,0,0));
 if(next.getTime()<=requestedAtMs)next.setUTCHours(next.getUTCHours()+1);
 const deadline=requestedAtMs+priorityMin*60e3,margin=Math.floor((deadline-next.getTime())/60e3);
 return {requestedAt:t.toISOString(),nextAuditAt:next.toISOString(),deadlineAt:new Date(deadline).toISOString(),marginMin:margin,fits:margin>=reserveMin};
}
const bahia=iso=>{const d=new Date((typeof iso==='number'?iso:Date.parse(iso))-3*3600e3);return d.toISOString().slice(11,16)};
export function plan(items,comments,{allowedIds=[],seen=new Set()}={}){
 const allowed=new Set(allowedIds),ok=c=>allowed.has(c?.user?.id);
 const all=comments.filter(ok).map(c=>({c,m:parse(c.body)})).filter(x=>x.m);
 const posted=new Set(all.filter(x=>x.m.tipo==='pedido').map(x=>x.m.id));
 const toPost=[],held=[];
 for(const i of items){if(i.state!=='pendente'||posted.has(i.id)||!/^[\w-]{6,64}$/.test(i.id))continue;
  if(looksSecret(i.text)){held.push(i.id);continue}
  const w=auditWindow(Date.parse(i.at)||0),g=graceMs(Date.parse(i.at)||0),note=`roteamento: ${g?'ChatGPT pode confirmar (ack) até '+bahia((Date.parse(i.at)||0)+g)+' (Bahia); depois o Claude assume':'o Claude pode assumir já, salvo ack do ChatGPT'} · auditoria geral ${bahia(w.nextAuditAt)} (Bahia)`;
  toPost.push({id:i.id,body:format({tipo:'pedido',id:i.id,autor:'titular'},redact(i.text).slice(0,1400)+'\n\n'+note)})}
 const toApply=all.filter(x=>x.m.tipo!=='pedido'&&!seen.has(x.c.id)&&(!x.c.updated_at||x.c.updated_at===x.c.created_at)).map(x=>({commentId:x.c.id,msg:x.m}));
 const edited=all.filter(x=>x.m.tipo!=='pedido'&&x.c.updated_at&&x.c.updated_at!==x.c.created_at).length;
 return {toPost,toApply,held,edited};
}
// Comment ids already applied are kept in the bridge database, so a comment is applied at most once.
const seenTable=db=>{db.exec('CREATE TABLE IF NOT EXISTS channel_seen(id INTEGER PRIMARY KEY,at INTEGER NOT NULL,result TEXT NOT NULL)');return new Set(db.prepare('SELECT id FROM channel_seen').all().map(r=>Number(r.id)))};
// api: {whoami():Promise<{id}>, list():Promise<comment[]>, post(body):Promise<void>} — injected; tests never use the network.
export async function sync({Q,db,api,dry=false,kind='ampla',allowedIds=null,now=Date.now()}){
 if(!dry&&kind!=='fine-grained')throw new Error('credencial ampla recusada: use um token fine-grained só deste repositório (Issues)');
 const ids=allowedIds||[(await api.whoami()).id],seen=seenTable(db),comments=await api.list();
 const {toPost,toApply,held,edited}=plan(Q.pending(db),comments,{allowedIds:ids,seen}),out={postados:0,aplicados:{},retidos:held.length,editadosIgnorados:edited};
 for(const p of toPost){if(!dry)await api.post(p.body);out.postados++}
 for(const {commentId,msg} of toApply){const r=dry?'simulado':apply(Q,db,msg,now);if(!dry)db.prepare('INSERT OR IGNORE INTO channel_seen(id,at,result) VALUES(?,?,?)').run(commentId,now,r);out.aplicados[r]=(out.aplicados[r]||0)+1}
 return out;
}
// The github_pat_ prefix does not prove scope (7368164796). Before any sync the token must look fine-grained (no classic
// OAuth scopes header) and reach exactly this one repository. Best effort and fail closed: anything else disables the channel.
// Limit (7368371327): this proves single-repository reach, NOT that the only permissions are Issues + Metadata; that part
// is the owner's configuration when creating the token, documented in the pilot guide.
export const REPO_ID=1478461178;// stable id of gabsmaco/nexus-manager (7380486461): survives a rename, a lookalike name never matches
export async function verifyScope(api){try{const {scopes,repos,more,ids}=await api.reach();
 if(more)return {ok:false,reason:'token alcança mais de uma página de repositórios'};
 if(scopes!=null&&scopes!=='')return {ok:false,reason:'token com escopos clássicos (amplo)'};
 const same=String(repos[0]||'').toLowerCase()===REPO.toLowerCase();
 if(repos.length!==1)return {ok:false,reason:'token alcança '+repos.length+' repositórios; deve alcançar só '+REPO};
 if(same&&Array.isArray(ids)&&ids[0]!==REPO_ID)return {ok:false,reason:'ID do repositório não confere'};
 if(!same)return {ok:false,reason:'token selecionado para '+String(repos[0]).replace(/[^\w./-]/g,'')+'; edite o token e selecione só '+REPO};return {ok:true}}
 catch(e){return {ok:false,reason:'verificação falhou ('+String(e?.message||'').slice(0,40)+')'}}}
export function githubApi(token,fetchFn=fetch){
 const H={Authorization:'Bearer '+token,'User-Agent':'dom-bridge','Accept':'application/vnd.github+json'},base=`https://api.github.com/repos/${REPO}/issues/${ISSUE}/comments`;
 const fail=r=>{const e=new Error('GitHub '+r.status),ra=Number(r.headers?.get?.('retry-after')),rem=r.headers?.get?.('x-ratelimit-remaining'),rs=Number(r.headers?.get?.('x-ratelimit-reset'));
  e.retryAfterS=ra>0?ra:rem==='0'&&rs>0?Math.max(0,Math.round(rs-Date.now()/1000)):0;return e};
 const get=async u=>{const r=await fetchFn(u,{headers:H});if(!r.ok)throw fail(r);return r};
 return {async reach(){const r=await get('https://api.github.com/user/repos?per_page=10');return {scopes:r.headers.get('x-oauth-scopes'),more:/rel="next"/.test(String(r.headers.get('link')||'')),repos:(j=>j.map(x=>x.full_name))(await r.clone().json()),ids:(await r.json()).map(x=>x.id)}},
  async whoami(){return {id:(await (await get('https://api.github.com/user')).json()).id}},
  async list(){const all=new Map();let u=base+'?per_page=100',n=0;
   for(;u;n++){if(n>=20)throw new Error('issue com páginas demais: lista parcial recusada');const r=await get(u);for(const c of await r.json())all.set(c.id,c);
    const nx=(String(r.headers.get('link')||'').match(/<([^>]+)>\s*;\s*rel="next"/)||[])[1]||null;
    if(nx&&!nx.startsWith(base+'?'))throw new Error('link de paginação fora da issue');u=nx}return [...all.values()]},
  async post(body){const r=await fetchFn(base,{method:'POST',headers:{...H,'Content-Type':'application/json'},body:JSON.stringify({body})});if(!r.ok)throw fail(r)}};
}
if(process.argv[1]===fileURLToPath(import.meta.url)){
 const token=process.env.GH_TOKEN;if(!token){console.error('Defina GH_TOKEN no ambiente do comando (não é gravado).');process.exit(2)}
 const dry=process.argv.includes('--dry'),Q=await import('./queue.mjs'),db=Q.open(fileURLToPath(new URL('../../.cache/bridge.sqlite',import.meta.url)));
 // a non-dry run goes through the same scope gate as the bridge (7379795456)
 try{const api=githubApi(token);if(!dry){const v=await verifyScope(api);if(!v.ok){console.error('canal recusado: '+v.reason);db.close();process.exit(3)}}
  console.log(JSON.stringify({credencial:tokenKind(token),...await sync({Q,db,api,dry,kind:tokenKind(token)})}))}catch(e){console.error('falha:',String(e.message).slice(0,90));process.exitCode=1}finally{db.close()}
}
