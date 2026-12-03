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
export function validate(m,{owner,sentIds=new Set(),allow=()=>true,now=Date.now()}={}){
 try{
  if(!owner)return {ok:false,reason:'titular não configurado'};
  const key=m?.key;if(!key||typeof key.id!=='string'||!/^[\w-]{6,64}$/.test(key.id))return {ok:false,reason:'id inválido'};
  if(sentIds.has(key.id))return {ok:false,reason:'resposta da própria ponte'};
  const jid=String(key.remoteJid||'');if(jid.endsWith('@g.us')||jid.endsWith('@broadcast')||jid.endsWith('@newsletter'))return {ok:false,reason:'grupo, lista ou canal'};
  const self=key.fromMe===true&&(digits(jid)===owner.slice(1)||digits(key.remoteJidAlt||key.senderPn||'')===owner.slice(1));
  if(!self)return {ok:false,reason:'remetente fora da allowlist'};
  const t=textOf(m);if(t===null)return {ok:false,reason:'só texto é aceito (anexos e mídia recusados)'};
  if(t.startsWith(BOT_TAG))return {ok:false,reason:'resposta da própria ponte'};
  const clean=t.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F​-‏‪-‮⁦-⁩]/g,'').trim();
  if(!clean)return {ok:false,reason:'mensagem vazia'};
  if(clean.length>LIMITS.maxChars)return {ok:false,reason:'mensagem longa demais'};
  if(urls(clean).some(u=>RISKY.test(u)))return {ok:false,reason:'link para arquivo executável'};
  if(!allow(now))return {ok:false,reason:'limite de mensagens atingido'};
  const ts=Number(m.messageTimestamp?.toString?.()??m.messageTimestamp)||Math.floor(now/1000);
  return {ok:true,msg:{id:key.id,text:clean,at:new Date(ts*1000).toISOString(),to:/^\s*@claude\b/i.test(clean)?'claude':'any'}};
 }catch{return {ok:false,reason:'mensagem malformada'}}
}
// Who may answer an item: ChatGPT first; Claude after the fallback window or when addressed directly.
export function assignable(item,agent,now=Date.now(),windowMin=65){
 if(item.state!=='pendente')return false;if(agent==='chatgpt')return item.to!=='claude';
 if(agent==='claude')return item.to==='claude'||now-Date.parse(item.at)>=windowMin*60e3;return false;
}
export const reply=(agent,text)=>`${BOT_TAG} · ${agent==='chatgpt'?'ChatGPT':'Claude'}: ${String(text).slice(0,1500)}`;
// Node Permission Model flags for the isolated bridge child (root without trailing slash): reads only tools/bridge
// and .cache, writes only .cache, outbound network allowed; child processes, workers, addons, FFI and WASI denied.
export const isolationArgs=root=>['--permission','--allow-fs-read='+root+'/tools/bridge','--allow-fs-read='+root+'/.cache','--allow-fs-write='+root+'/.cache','--allow-net'];
