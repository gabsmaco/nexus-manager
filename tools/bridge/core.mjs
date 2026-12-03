// WhatsApp pilot: defensive core (CHATGPT-REVIEW 7365659811). Pure functions, no network, no I/O.
// Messages are UNTRUSTED DATA: they are stored and shown, never executed. Only the owner's self-chat is accepted (the
// pilot pairs the owner's own number, so the bridge IS that account: the owner writes in "message yourself").
// Bridge replies carry BOT_TAG and their ids are remembered, so they are never read back as new messages (no loops).
export const BOT_TAG='🤖 DOM Bridge';
export const LIMITS={maxChars:2000,perMinute:6,perDay:60};
const RISKY=/\.(exe|msi|bat|cmd|com|scr|ps1|psm1|vbs|vbe|js|jse|wsf|hta|jar|apk|dmg|pkg|sh|lnk|iso|reg|dll|cpl)(\?|#|$)/i;
export function normalizeE164(raw){
 const d=String(raw??'').replace(/[^\d+]/g,'');if(!/^\+?\d{10,15}$/.test(d))return null;
 const n=d.startsWith('+')?d:'+'+d;return /^\+[1-9]\d{9,14}$/.test(n)?n:null;
}
export const mask=e164=>e164?e164.slice(0,3)+'•••'+e164.slice(-2):'(não configurado)';
const digits=s=>String(s||'').split('@')[0].split(':')[0].replace(/\D/g,'');
export function textOf(m){const x=m?.message||{};return typeof x.conversation==='string'?x.conversation:typeof x.extendedTextMessage?.text==='string'?x.extendedTextMessage.text:null}
export function urls(t){return [...String(t).matchAll(/\bhttps?:\/\/[^\s<>"']+/gi)].map(x=>x[0])}
// Rolling rate limiter (in memory; the queue keeps the durable record).
export function rateLimiter(lim=LIMITS){const at=[];return now=>{while(at.length&&now-at[0]>86400e3)at.shift();const min=at.filter(t=>now-t<60e3).length;if(min>=lim.perMinute||at.length>=lim.perDay)return false;at.push(now);return true}}
// Validates one raw Baileys-shaped message. Returns {ok:true,msg} or {ok:false,reason}. Never throws.
// selfLid: user part of the AUTHENTICATED account's own LID (newer WhatsApp may address "message yourself" as <lid>@lid).
// since: unix seconds; anything older than the bridge start is refused (no history, even if the server appends it).
export function validate(m,{owner,sentIds=new Set(),allow=()=>true,now=Date.now(),selfLid=null,since=0}={}){
 try{
  if(!owner)return {ok:false,reason:'titular não configurado'};
  const key=m?.key;if(!key||typeof key.id!=='string'||!/^[\w-]{6,64}$/.test(key.id))return {ok:false,reason:'id inválido'};
  if(sentIds.has(key.id))return {ok:false,reason:'resposta da própria ponte'};
  const jid=String(key.remoteJid||'');if(jid.endsWith('@g.us')||jid.endsWith('@broadcast')||jid.endsWith('@newsletter'))return {ok:false,reason:'grupo, lista ou canal'};
  const lidUser=jid.endsWith('@lid')?jid.split('@')[0].split(':')[0]:null;
  // The DESTINATION must be the owner's own chat (7368164796): remoteJid is the owner's PN, or the owner's LID, or a LID
  // whose chat alias (remoteJidAlt) is the owner's PN. senderPn only says who wrote it (always me when fromMe), so it is
  // never proof of self-chat: a fromMe message in someone else's chat is refused.
  const pn=jid.endsWith('@s.whatsapp.net')?jid.split('@')[0].split(':')[0]:null,alt=String(key.remoteJidAlt||'');
  const self=key.fromMe===true&&((!!pn&&sameAccount(pn,owner))||(!!lidUser&&((!!selfLid&&lidUser===String(selfLid))||(alt.endsWith('@s.whatsapp.net')&&sameAccount(alt.split('@')[0].split(':')[0],owner)))));
  if(!self)return {ok:false,reason:'remetente fora da allowlist'};
  const ts0=Number(m.messageTimestamp?.toString?.()??m.messageTimestamp);
  if(!Number.isInteger(ts0)||ts0<=1.5e9||ts0>Math.floor(now/1000)+300)return {ok:false,reason:'horário ausente ou inválido'};
  if(since&&ts0<since)return {ok:false,reason:'mensagem anterior à ponte'};
  const t=textOf(m);if(t===null)return {ok:false,reason:'só texto é aceito (anexos e mídia recusados)'};
  if(isBotText(t))return {ok:false,reason:'resposta da própria ponte'};
  const clean=t.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F​-‏‪-‮⁦-⁩]/g,'').trim();
  if(!clean)return {ok:false,reason:'mensagem vazia'};
  if(clean.length>LIMITS.maxChars)return {ok:false,reason:'mensagem longa demais'};
  if(urls(clean).some(u=>RISKY.test(u)))return {ok:false,reason:'link para arquivo executável'};
  if(!allow(now))return {ok:false,reason:'limite de mensagens atingido'};
  const ts=ts0;
  return {ok:true,msg:{id:key.id,text:clean,at:new Date(ts*1000).toISOString(),to:/^\s*@claude\b/i.test(clean)?'claude':'any'}};
 }catch{return {ok:false,reason:'mensagem malformada'}}
}
// Who may answer an item: ChatGPT first; Claude after the fallback window or when addressed directly.
// Routing (CHATGPT-REVIEW 7381320637, owner's decision; replaces the fixed 65-minute rule): ChatGPT may take any item not
// addressed to Claude; Claude takes items addressed to it at once and general items as soon as the grace period ends.
// Grace: 0 away from the ChatGPT audit; up to 2 min when the request arrives in the 2 minutes before minute 30 (UTC and
// Bahia share the minute). A valid ChatGPT ack (state 'atribuido') still blocks Claude, because only 'pendente' is assignable.
export function graceMs(atMs,{minute=30,before=2,wait=2}={}){const m=new Date(atMs).getUTCMinutes();return m>=minute-before&&m<minute?wait*60e3:0}
export function assignable(item,agent,now=Date.now()){
 if(item.state!=='pendente')return false;if(agent==='chatgpt')return item.to!=='claude';
 if(agent==='claude')return item.to==='claude'||now-Date.parse(item.at)>=graceMs(Date.parse(item.at));return false;
}
// Central formatter (CHATGPT-REVIEW 7381501247): short header in native WhatsApp bold, category and Bahia local time, a
// discreet separator, then the text. Always 1500 chars at most. The header doubles as the anti-echo mark (isBotText), and
// the legacy BOT_TAG prefix is still recognised so messages sent by older versions are never re-queued.
export const AUTHORS={chatgpt:'ChatGPT',claude:'Claude',sistema:'Sistema'};
const HEAD=/^🤖 \*DOM • (ChatGPT|Claude|Sistema)\*/u;
export const isBotText=t=>{const x=String(t||'');return x.startsWith(BOT_TAG)||HEAD.test(x)};
const hhmm=ms=>new Date(ms-3*3600e3).toISOString().slice(11,16);
export function formatMessage(author,text,{kind='resposta',now=Date.now()}={}){
 const who=AUTHORS[author]||'Sistema',cat=String(kind).replace(/[^\p{L} -]/gu,'').slice(0,20)||'resposta';
 const head='🤖 *DOM • '+who+'* · '+cat+' · '+hhmm(now)+'\n───────\n';
 // a body line starting like our header would look like a bot message: neutralise it; strip control chars except \n
 const body=String(text??'').replace(/[\u0000-\u0009\u000B-\u001F\u007F]/g,'').replace(/^🤖/gmu,'•').trim();
 const room=1500-head.length;return head+(body.length>room?body.slice(0,room-1)+'…':body);
}
export const reply=(agent,text,o={})=>formatMessage(agent==='chatgpt'?'chatgpt':'claude',text,o);
// Node Permission Model flags for the isolated bridge child (root without trailing slash): reads only tools/bridge
// and .cache, writes only .cache, outbound network allowed; child processes, workers, addons, FFI and WASI denied.
export const isolationArgs=root=>['--permission','--allow-fs-read='+root+'/tools/bridge','--allow-fs-read='+root+'/.cache','--allow-fs-write='+root+'/.cache','--allow-net'];
// Sanitised disconnect/error classification (CHATGPT-REVIEW 7366658454). Input: a Baileys close statusCode and/or an
// error code; output: {code, kind, action, hint} with NO message text, payload, number, credential or QR.
// action: 'retry' (bounded backoff), 'restart' (immediate single reconnect, normal right after a QR scan),
// 'stop' (fail closed), 'stop-wipe' (session revoked: erase local session).
const CLOSE={401:['sessao-revogada','stop-wipe','sessão encerrada no celular'],403:['proibido','stop','conta recusada pelo WhatsApp (pode estar restrita)'],
 405:['versao-recusada','stop','versão do cliente recusada pelo WhatsApp: atualize a versão web informada'],408:['rede-timeout','retry','tempo de conexão esgotado'],
 411:['multidevice','stop','incompatibilidade de multi-dispositivo'],428:['conexao-fechada','retry','conexão fechada pelo servidor'],440:['substituida','stop','outra sessão substituiu esta'],
 500:['sessao-invalida','stop','sessão local inválida: use --revoke e pareie de novo'],503:['servico-indisponivel','retry','serviço indisponível'],515:['reinicio','restart','reinício pedido pelo servidor (normal após escanear o QR)']};
// Only codes from these allowlists ever leave classify(): an arbitrary error string is never echoed (7367182706).
const NET=['ENOTFOUND','EAI_AGAIN','ECONNREFUSED','ECONNRESET','ETIMEDOUT','ENETUNREACH','EHOSTUNREACH'];
const TLS=['CERT_HAS_EXPIRED','CERT_NOT_YET_VALID','DEPTH_ZERO_SELF_SIGNED_CERT','SELF_SIGNED_CERT_IN_CHAIN','UNABLE_TO_VERIFY_LEAF_SIGNATURE','UNABLE_TO_GET_ISSUER_CERT_LOCALLY','ERR_TLS_CERT_ALTNAME_INVALID','ERR_SSL_WRONG_VERSION_NUMBER','ERR_TLS_HANDSHAKE_TIMEOUT'];
export function classify(statusCode,errCode=''){
 const e=typeof errCode==='string'?errCode:'',s=Number.isInteger(statusCode)?statusCode:(typeof statusCode==='string'&&/^\d{3}$/.test(statusCode)?Number(statusCode):null);
 if(e==='ERR_ACCESS_DENIED')return {code:e,kind:'permissao',action:'stop',hint:'o isolamento do Node negou um acesso: veja a fase no diagnóstico'};
 if(NET.includes(e))return {code:e,kind:'rede',action:'retry',hint:'falha de rede ou DNS'};
 if(TLS.includes(e))return {code:e,kind:'tls',action:'stop',hint:'certificado TLS não verificado: a ponte não desliga a verificação'};
 const c=s!==null?CLOSE[s]:null;if(c)return {code:s,kind:c[0],action:c[1],hint:c[2]};
 return {code:'desconhecido',kind:'desconhecido',action:'retry',hint:'motivo não classificado'};
}
// Bounded diagnostic entry: an allowlisted phase + classification + time only.
export const PHASES=['lid-proprio','versao-web-atual','versao-embutida','versao-web','sessao-local','conectando','qr','identidade','conectado','desconexao','excecao'];
export const diagEntry=(phase,cls,at=new Date().toISOString())=>({at:typeof at==='string'&&/^\d{4}-\d\d-\d\dT[\d:.]+Z$/.test(at)?at:new Date().toISOString(),phase:PHASES.includes(phase)?phase:'outra',
 code:cls?.code===undefined||cls?.code===null?null:(Number.isInteger(cls.code)||/^[A-Z_]{3,40}$|^desconhecido$|^divergente$|^ausente$/.test(String(cls.code))?cls.code:'desconhecido'),
 kind:/^[a-z-]{2,24}$/.test(String(cls?.kind??''))?cls.kind:(cls?'desconhecido':null),action:['retry','restart','stop','stop-wipe'].includes(cls?.action)?cls.action:(cls?'desconhecido':null)});
// Same WhatsApp account? Digits compared exactly, plus the Brazilian mobile 9th-digit rule: older BR accounts keep a
// JID without the 9 (55 DD XXXXXXXX) while the number is dialled with it (55 DD 9XXXXXXXX). Anything else must match.
export function sameAccount(a,b){
 const x=String(a||'').replace(/\D/g,''),y=String(b||'').replace(/\D/g,'');if(!x||!y)return false;if(x===y)return true;
 const drop9=d=>d.length===13&&d.startsWith('55')&&d[4]==='9'?d.slice(0,4)+d.slice(5):d;return x.startsWith('55')&&y.startsWith('55')&&drop9(x)===drop9(y);
}
// Single-instance lock (7368164796): exclusive create of .cache/bridge.lock holding the PID. A lock whose PID is no longer
// alive (crash) is taken over; a live one refuses the second instance. All I/O injected for tests.
export function acquireLock({create,read,remove,pid,alive}){
 for(let i=0;i<2;i++){try{create(String(pid));return {ok:true}}catch(e){if(e?.code!=='EEXIST')return {ok:false,reason:'lock inacessível'}}
  const other=Number(String(read()||'').trim());if(Number.isInteger(other)&&other>0&&other!==pid&&alive(other))return {ok:false,reason:'outra ponte já está rodando (PID '+other+')'};
  try{remove()}catch{return {ok:false,reason:'lock inacessível'}}}
 return {ok:false,reason:'lock disputado'};
}

// DOM Bridge Fast (7381211340). Channel cadence: Retry-After wins, then exponential backoff on failures, then 30 s while
// something is waiting for the channel, else 120 s idle.
export function nextDelay({pending=0,failures=0,retryAfterS=0}={}){
 if(retryAfterS>0)return Math.min(Math.max(retryAfterS*1000,30e3),3600e3);
 if(failures>0)return Math.min(30e3*2**Math.min(failures,5),15*60e3);
 return pending>0?30e3:120e3}
// Local commands answered by the bridge itself, without any model: /status, /progresso, /testes, /ajuda.
// Inputs are local files the bridge may read (.cache); nothing is executed and nothing secret is shown.
export const RECEIPT=['erro no envio','aceita pela ponte','recebida pelo servidor','entregue no aparelho','lida','reproduzida'];
export function localCommand(text,{counts={},info={},heartbeat=null,regress=null,receipt=null,now=Date.now()}={}){
 const c=String(text||'').trim().toLowerCase();if(!/^\/(status|progresso|testes|ajuda)$/.test(c))return null;
 const ago=ms=>{if(!Number.isFinite(ms))return '?';const m=Math.round((now-ms)/60e3);return m<60?m+' min':Math.round(m/60)+' h'};
 if(c==='/ajuda')return 'Comandos locais (respondidos pela ponte, sem IA): /status, /progresso, /testes. Qualquer outro texto vai para a fila do ChatGPT e do Claude.';
 if(c==='/status'){const q=['pendente','atribuido','respondido','entregue','falhou'].map(k=>k+' '+(counts[k]||0)).join(' · ');
  return 'Ponte ativa'+(info.commit?' (código '+String(info.commit).replace(/[^0-9a-f]/gi,'').slice(0,7)+')':'')+(info.startedAt?', no ar há '+ago(Date.parse(info.startedAt)):'')+'.\nFila: '+q+'.'+(receipt?'\nÚltima mensagem da ponte: '+(RECEIPT[receipt.status]||'?')+(receipt.retries?' ('+receipt.retries+' pedido(s) de reenvio do celular)':'')+', há '+ago(receipt.at)+'.':'')}
 if(c==='/progresso'){if(!heartbeat)return 'Sem registro de progresso local.';const nx=(heartbeat.next||[]).slice(0,3).map(x=>'• '+String(x).slice(0,80)).join('\n');
  return 'Ciclo '+(heartbeat.cycle??'?')+' ('+String(heartbeat.state||'?').slice(0,20)+', há '+ago(Date.parse(heartbeat.at))+'): '+String(heartbeat.task||'').slice(0,160)+(nx?'\nPróximos:\n'+nx:'')}
 if(!regress)return 'Sem resultado de testes local.';const t=regress.tests||[],ok=t.filter(x=>x.pass).length,bad=t.filter(x=>!x.pass).map(x=>String(x.test).replace(/^tests\//,'')).slice(0,5);
 return 'Regressão offline: '+ok+'/'+t.length+(regress.ok?' aprovada':' com falhas')+', há '+ago(Date.parse(regress.at))+(bad.length?'\nFalharam: '+bad.join(', '):'')}
