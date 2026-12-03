// WhatsApp session logic of the isolated bridge child, extracted so it can be tested with a fake Baileys socket
// (CHATGPT-REVIEW 7366722060: diagnose the reconnect-without-QR path with permitted tests, no real connection).
// Everything with side effects is injected: Baileys (B), QR writer, file removal, timers, diagnostics and log.
import {validate,rateLimiter,classify,sameAccount,reply,mask} from './core.mjs';
export function createSession({B,writeQR,wipeAuth,removeQR,Q,db,me,version,diag,log=()=>{},onStop=()=>{},setTimer=setTimeout,logger,now=()=>Date.now()}){
 const allow=rateLimiter(),since=Math.floor(now()/1000)-5;let sock=null,stopped=false,selfJid=null,selfLid=null,restarts=0;
 const st={get sock(){return sock},get selfJid(){return selfJid},get selfLid(){return selfLid},get stopped(){return stopped}};
 function stop(why){if(stopped)return;stopped=true;log('parando:',why);try{sock?.end?.()}catch{}onStop(why)}
 async function connect(attempt=0){
  if(stopped)return;let auth;try{auth=await B.useMultiFileAuthState()}catch(e){diag('sessao-local',classify(null,e?.code));return stop('sessão local inacessível')}
  diag('conectando');
  sock=B.makeWASocket({...(version?{version}:{}),auth:auth.state,logger,browser:['DOM Bridge','Desktop','1.0'],syncFullHistory:false,shouldSyncHistoryMessage:()=>false,markOnlineOnConnect:false,generateHighQualityLinkPreview:false});
  const mine=sock;mine.ev.on('creds.update',auth.saveCreds);
  mine.ev.on('connection.update',async u=>{
   if(stopped||mine!==sock)return;// events of a replaced socket are ignored
   if(u.qr){try{await writeQR(u.qr);diag('qr');log('QR em .cache/bridge-qr.png: o titular escaneia em WhatsApp → Aparelhos conectados.')}catch(e){diag('qr',classify(null,e?.code))}}
   if(u.connection==='open'){const num=String(mine.user?.id||'').split(':')[0].split('@')[0];
    // Fail closed: identity absent, or not the configured owner (9th-digit rule for BR accounts only).
    if(!num||!/^\d{8,15}$/.test(num)||!sameAccount(num,me)){diag('identidade',{code:num?'divergente':'ausente',kind:'allowlist',action:'stop-wipe',hint:'conta pareada não é a do titular'});try{await mine.logout()}catch{}wipeAuth();return stop('allowlist')}
    selfJid=num+'@s.whatsapp.net';selfLid=String(mine.user?.lid||'').split(':')[0].split('@')[0]||null;attempt=0;restarts=0;removeQR();diag('conectado');log('conectado como',mask('+'+num))}
   if(u.connection==='close'){const err=u.lastDisconnect?.error,cls=classify(err?.output?.statusCode,err?.code||err?.cause?.code);diag('desconexao',cls);
    if(cls.action==='stop-wipe'){wipeAuth();return stop(cls.hint)}
    if(cls.action==='stop')return stop(cls.hint);
    if(cls.action==='restart'&&restarts<2){restarts++;return setTimer(()=>connect(attempt),500)}
    if(attempt>=4)return stop('falhas seguidas ('+cls.kind+'): veja .cache/bridge-diag.json');
    const wait=Math.min(60e3,2e3*2**attempt);log('reconectando em',wait/1000,'s');setTimer(()=>connect(attempt+1),wait)}
  });
  // 'notify' = new message; 'append' is accepted too (own messages from the phone may arrive that way), but validate()
  // refuses anything older than the bridge start, so no history is ever queued.
  mine.ev.on('messages.upsert',({messages,type})=>{if(stopped||mine!==sock||(type!=='notify'&&type!=='append'))return;const sent=Q.sentIds(db);
   for(const m of messages||[]){const v=validate(m,{owner:me,sentIds:sent,allow,selfLid,since,now:now()});
    if(v.ok){if(Q.enqueue(db,v.msg))log('mensagem na fila',v.msg.id)}else if(m?.key?.fromMe)Q.reject(db,v.reason)}});
 }
 // Delivery tick: answers go to the AUTHENTICATED self chat only.
 async function deliver(){if(stopped||!sock?.user||!selfJid)return 0;let n=0;
  for(const o of Q.outbox(db)){try{const r=await sock.sendMessage(selfJid,{text:reply(o.agent,o.answer)});Q.delivered(db,o.id,r?.key?.id||('x'+now()));n++;log('entregue',o.id)}catch{Q.failedTry(db,o.id)}}return n}
 return {connect,deliver,stop,state:st};
}
