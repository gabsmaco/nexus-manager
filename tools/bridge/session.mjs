// WhatsApp session logic of the isolated bridge child, extracted so it can be tested with a fake Baileys socket
// (CHATGPT-REVIEW 7366722060: diagnose the reconnect-without-QR path with permitted tests, no real connection).
// Everything with side effects is injected: Baileys (B), QR writer, file removal, timers, diagnostics and log.
import {digest} from './milestones.mjs';
import {formatMessage,validate,rateLimiter,classify,sameAccount,reply,mask,RECEIPT} from './core.mjs';
export function createSession({notify=false,B,writeQR,wipeAuth,removeQR,Q,db,me,version,diag,log=()=>{},onStop=()=>{},setTimer=setTimeout,logger,now=()=>Date.now(),localAnswer=null}){
 const allow=rateLimiter(),since=Math.floor(now()/1000)-5;let sock=null,stopped=false,selfJid=null,selfLid=null,restarts=0,authed=null,pending=false,delivering=false;
 // Identity belongs to ONE socket generation (7368164796): authed is the socket that passed the open check; it is cleared
 // on close and whenever a socket is replaced, so nothing is read or sent before a validated open or after a close.
 const forget=()=>{authed=null;selfJid=null;selfLid=null};
 // Retry support (7382164516, "Aguardando mensagem" on the phone): when the phone cannot decrypt one of OUR messages it asks
 // for a resend, and Baileys answers only through getMessage. Keep the text of the last 200 messages WE sent, in memory only
 // (never on disk, never anything received), and hand it back for those ids alone.
 const sentCache=new Map(),remember=(id,text)=>{if(!id)return;sentCache.set(id,text);if(sentCache.size>200)sentCache.delete(sentCache.keys().next().value)};
 const getMessage=async key=>{const t=key?.fromMe!==false&&sentCache.get(key?.id);if(t){try{Q.retryRequested(db,key.id)}catch{}log('pedido de reenvio do celular atendido')}else if(key?.id)log('pedido de reenvio sem texto em memória (mensagem antiga ou de outra execução)');return t?{conversation:t}:undefined};
 const st={get sock(){return sock},get selfJid(){return selfJid},get selfLid(){return selfLid},get stopped(){return stopped},get ready(){return !!authed&&authed===sock}};
 function stop(why){if(stopped)return;stopped=true;forget();log('parando:',why);try{sock?.end?.()}catch{}onStop(why)}
 function later(fn,ms){if(pending)return;pending=true;setTimer(()=>{pending=false;fn()},ms)}
 async function connect(attempt=0){
  if(stopped)return;forget();let auth;try{auth=await B.useMultiFileAuthState()}catch(e){diag('sessao-local',classify(null,e?.code));return stop('sessão local inacessível')}
  diag('conectando');
  sock=B.makeWASocket({...(version?{version}:{}),auth:auth.state,logger,browser:['DOM Bridge','Desktop','1.0'],syncFullHistory:false,shouldSyncHistoryMessage:()=>false,markOnlineOnConnect:false,generateHighQualityLinkPreview:false,getMessage});
  const mine=sock;mine.ev.on('creds.update',auth.saveCreds);
  // Baileys 6.7 delivers our own LID in a creds.update emitted together with 'open', so it may be missing when the open
  // handler runs. Pick it up whenever it appears, only for the authenticated socket of this generation.
  const lidOf=v=>String(v||'').split(':')[0].split('@')[0]||null,learnLid=()=>{if(authed===mine&&!selfLid){const l=lidOf(mine.user?.lid);if(l&&/^\d{5,20}$/.test(l)){selfLid=l;diag('lid-proprio')}}};
  mine.ev.on('creds.update',u=>{if(u?.me?.lid&&authed===mine&&!selfLid){const l=lidOf(u.me.lid);if(l&&/^\d{5,20}$/.test(l)){selfLid=l;diag('lid-proprio')}}});
  mine.ev.on('connection.update',async u=>{
   if(stopped||mine!==sock)return;// events of a replaced socket are ignored
   if(u.qr){try{await writeQR(u.qr);diag('qr');log('QR em .cache/bridge-qr.png: o titular escaneia em WhatsApp → Aparelhos conectados.')}catch(e){diag('qr',classify(null,e?.code))}}
   if(u.connection==='open'){const num=String(mine.user?.id||'').split(':')[0].split('@')[0];
    // Fail closed: identity absent, or not the configured owner (9th-digit rule for BR accounts only).
    if(!num||!/^\d{8,15}$/.test(num)||!sameAccount(num,me)){diag('identidade',{code:num?'divergente':'ausente',kind:'allowlist',action:'stop-wipe',hint:'conta pareada não é a do titular'});try{await mine.logout()}catch{}wipeAuth();return stop('allowlist')}
    authed=mine;selfJid=num+'@s.whatsapp.net';selfLid=String(mine.user?.lid||'').split(':')[0].split('@')[0]||null;attempt=0;restarts=0;removeQR();diag('conectado');log('conectado como',mask('+'+num))}
   if(u.connection==='close'){const err=u.lastDisconnect?.error,cls=classify(err?.output?.statusCode,err?.code||err?.cause?.code);forget();removeQR();diag('desconexao',cls);
    if(cls.action==='stop-wipe'){wipeAuth();return stop(cls.hint)}
    if(cls.action==='stop')return stop(cls.hint);
    if(cls.action==='restart'&&restarts<2){restarts++;return later(()=>connect(attempt),500)}
    if(attempt>=4)return stop('falhas seguidas ('+cls.kind+'): veja .cache/bridge-diag.json');
    const wait=Math.min(60e3,2e3*2**attempt);log('reconectando em',wait/1000,'s');later(()=>connect(attempt+1),wait)}
  });
  // 'notify' = new message; 'append' is accepted too (own messages from the phone may arrive that way), but validate()
  // refuses anything older than the bridge start, so no history is ever queued.
  mine.ev.on('messages.update',ups=>{if(mine!==sock)return;let ours=null;for(const u of ups||[]){const id=u?.key?.id,st=u?.update?.status;if(!id||!u.key.fromMe||!Number.isInteger(st))continue;ours=ours||Q.sentIds(db);
   if(ours.has(id)&&Q.receipt(db,id,st))log('estado da mensagem',id.slice(0,6)+'…:',RECEIPT[st]||st)}});
  mine.ev.on('messages.upsert',({messages,type})=>{if(stopped||mine!==sock||authed!==mine||(type!=='notify'&&type!=='append'))return;learnLid();const sent=Q.sentIds(db);
   for(const m of messages||[]){const v=validate(m,{owner:me,sentIds:sent,allow,selfLid,since,now:now()});
    if(v.ok){const local=localAnswer?.(v.msg.text);
     if(local){Q.markHandled(db,v.msg.id);const text=formatMessage('sistema',local,{kind:'status',now:now()});mine.sendMessage(m.key.remoteJid,{text}).then(r=>{remember(r?.key?.id,text);if(r?.key?.id)Q.markHandled(db,r.key.id);log('comando local respondido',v.msg.id)}).catch(()=>log('comando local: envio falhou'))}
     else if(Q.enqueue(db,v.msg))log('mensagem na fila',v.msg.id)}else if(m?.key?.fromMe){
     // sanitised shape of an allowlist refusal (no number, no content): address kind and whether our LID is known
     const j=String(m.key.remoteJid||''),k=j.endsWith('@lid')?'lid':j.endsWith('@s.whatsapp.net')?'pn':'outro';
     Q.reject(db,v.reason==='remetente fora da allowlist'?v.reason+' ('+k+(k==='lid'?(selfLid?', lid próprio conhecido':', lid próprio desconhecido'):'')+')':v.reason)}}});
 }
 // Delivery tick: answers go to the AUTHENTICATED self chat only.
 // Single-flight; stops mid-batch if the session closes. Delivery is at-least-once at best: a crash between send and
 // record can repeat or lose one answer (no exactly-once claim).
 async function deliver(){if(stopped||delivering||!authed||authed!==sock||!selfJid)return 0;delivering=true;let n=0;const s0=authed,to=selfJid;
  try{for(const o of Q.outbox(db)){if(stopped||authed!==s0)break;try{const text=reply(o.agent,o.answer,{now:now()}),r=await s0.sendMessage(to,{text});remember(r?.key?.id,text);Q.delivered(db,o.id,r?.key?.id||('x'+now()));n++;log('entregue',o.id)}catch{Q.failedTry(db,o.id)}}
   // milestone digest (only with --notify): at most one per hour, to the same authenticated self chat
   if(notify&&!stopped&&authed===s0&&Q.pendingMilestones){const d=digest(Q.pendingMilestones(db),Q.lastMilestoneAt(db),now());
    if(d){try{const text=formatMessage('claude',d.text,{kind:'atualização',now:now()}),r=await s0.sendMessage(to,{text});remember(r?.key?.id,text);Q.milestonesSent(db,d.keys,r?.key?.id||('m'+now()),now());n++;log('atualizações entregues',d.keys.length)}catch{}}}}finally{delivering=false}return n}
 return {connect,deliver,stop,state:st,getMessage};
}
