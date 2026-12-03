// Bridge session with a FAKE Baileys socket: the reconnect-without-QR case (405), restart after QR (515), bounded
// network retries, identity checks (BR 9th digit, divergent account wiped), LID self-chat, no history, delivery only to
// the authenticated self chat, events of replaced sockets ignored. Fictitious numbers; no network, no WhatsApp.
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createSession} from '../tools/bridge/session.mjs';
let Q=null;try{Q=await import('../tools/bridge/queue.mjs')}catch{console.log('  node:sqlite indisponível: sessão não testada aqui');process.exit(0)}
const OWNER='+5500900000000',T0=Date.parse('2026-12-03T12:00:00Z');
function fake(){const socks=[],timers=[],diags=[],sent=[],ev={qr:0,wipe:0,rmqr:0,stop:null};
 const B={useMultiFileAuthState:async()=>({state:{},saveCreds:()=>{}}),makeWASocket:opts=>{const h={};const s={opts,user:null,ev:{on:(k,f)=>(h[k]=h[k]||[]).push(f)},emit:async(k,v)=>{for(const f of h[k]||[])await f(v)},
  sendMessage:async(jid,m)=>{sent.push({jid,text:m.text});return {key:{id:'OUT'+sent.length}}},logout:async()=>{s.loggedOut=true},end:()=>{s.ended=true}};socks.push(s);return s}};
 return {B,socks,timers,diags,sent,ev};}
function session(f,db,extra={}){return createSession({B:f.B,writeQR:async()=>{f.ev.qr++},wipeAuth:()=>{f.ev.wipe++},removeQR:()=>{f.ev.rmqr++},Q,db,me:OWNER,version:[2,3000,1],
 diag:(p,c)=>f.diags.push({p,kind:c?.kind,action:c?.action}),onStop:w=>{f.ev.stop=w},setTimer:(fn,ms)=>f.timers.push({fn,ms}),now:()=>T0,...extra})}
const close=code=>({connection:'close',lastDisconnect:{error:{output:{statusCode:code}}}});
const dir=mkdtempSync(join(tmpdir(),'bridge-sess-'));let n=0;const dbs=[],newDb=()=>{const d=Q.open(join(dir,'q'+(n++)+'.sqlite'));dbs.push(d);return d};
try{
 // 1. Owner's case: server refuses the client version (405) before any QR → classified and stopped at once, no loop.
 {const f=fake(),s=session(f,newDb());await s.connect();assert.deepEqual(f.socks[0].opts.version,[2,3000,1],'current web version is passed');
  await f.socks[0].emit('connection.update',close(405));assert.equal(f.timers.length,0,'no reconnect');assert.match(f.ev.stop,/versão/);
  assert.ok(f.diags.some(d=>d.p==='desconexao'&&d.kind==='versao-recusada'&&d.action==='stop'));}
 // 2. Network trouble: at most 4 retries with growing waits, then a classified stop.
 {const f=fake(),s=session(f,newDb());await s.connect();
  for(let i=0;i<5;i++){await f.socks.at(-1).emit('connection.update',close(408));if(f.timers.length>i)await f.timers[i].fn()}
  assert.deepEqual(f.timers.map(t=>t.ms),[2000,4000,8000,16000]);assert.match(f.ev.stop,/falhas seguidas/);assert.equal(f.socks.length,5);}
 // 3. QR, scan, 515 restart, then open as the owner with the old BR JID (no 9th digit): accepted, QR removed.
 {const f=fake(),db=newDb(),s=session(f,db);await s.connect();await f.socks[0].emit('connection.update',{qr:'QRDATA'});assert.equal(f.ev.qr,1);
  await f.socks[0].emit('connection.update',close(515));assert.equal(f.timers[0].ms,500);await f.timers[0].fn();
  const k=f.socks[1];k.user={id:'550000000000:7@s.whatsapp.net',lid:'987654321:7@lid'};await k.emit('connection.update',{connection:'open'});
  assert.equal(s.state.selfJid,'550000000000@s.whatsapp.net');assert.equal(s.state.selfLid,'987654321');assert.equal(f.ev.rmqr,2,'stale QR removed on the 515 close and on open');assert.equal(f.ev.stop,null);assert.equal(s.state.ready,true);
  // a late event from the replaced socket is ignored
  await f.socks[0].emit('connection.update',close(405));assert.equal(f.ev.stop,null,'old socket ignored');
  // messages: self-chat by LID with 'append' accepted; a third party, an old message and a group are not
  const m=(id,jid,text,ts=T0/1000,fromMe=true)=>({key:{id,remoteJid:jid,fromMe},message:{conversation:text},messageTimestamp:ts});
  await k.emit('messages.upsert',{type:'append',messages:[m('SELF0001','987654321@lid','@claude teste do piloto'),m('OLD00001','987654321@lid','antiga',T0/1000-3600),
   m('OTHER001','5511999999999@s.whatsapp.net','oi',T0/1000,false),m('GROUP001','123@g.us','grupo'),m('LIDX0001','111111111@lid','outro lid')]});
  await k.emit('messages.upsert',{type:'unknown',messages:[m('IGN00001','987654321@lid','x')]});
  assert.deepEqual(Q.pending(db).map(i=>i.id),['SELF0001']);assert.equal(Q.pending(db)[0].to,'claude');
  const rej=db.prepare('SELECT reason FROM rejected').all().map(r=>r.reason);assert.ok(rej.includes('mensagem anterior à ponte'));
  // delivery goes only to the authenticated self JID, once
  Q.lease(db,'SELF0001','claude',T0);Q.answer(db,'SELF0001','claude','recebido',T0);assert.equal(await s.deliver(),1);
  assert.deepEqual(f.sent,[{jid:'550000000000@s.whatsapp.net',text:'🤖 *DOM • Claude* · resposta · 09:00\n───────\nrecebido'}]);assert.equal(await s.deliver(),0,'idempotent');
  // the bridge's own reply echoed back is not re-queued
  await k.emit('messages.upsert',{type:'notify',messages:[m('OUT1','987654321@lid',f.sent[0].text),m('OLDB0001','987654321@lid','🤖 DOM Bridge · Claude: formato antigo')]});assert.equal(Q.pending(db).length,0);}
 // 4. A different account (or no identity) → logout, local session wiped, stop. No delivery before identity.
 for(const id of ['5511988887777:3@s.whatsapp.net','',':1@s.whatsapp.net']){const f=fake(),db=newDb(),s=session(f,db);await s.connect();const k=f.socks[0];
  assert.equal(await s.deliver(),0,'nothing sent before the identity is confirmed');
  k.user={id};await k.emit('connection.update',{connection:'open'});assert.equal(k.loggedOut,true);assert.equal(f.ev.wipe,1);assert.equal(f.ev.stop,'allowlist');assert.equal(s.state.selfJid,null);}
 // 5. Session revoked on the phone (401) → wipe and stop; TLS failure → stop without retry.
 {const f=fake(),s=session(f,newDb());await s.connect();await f.socks[0].emit('connection.update',close(401));assert.equal(f.ev.wipe,1);assert.ok(f.ev.stop);}
 {const f=fake(),s=session(f,newDb());await s.connect();await f.socks[0].emit('connection.update',{connection:'close',lastDisconnect:{error:{code:'UNABLE_TO_VERIFY_LEAF_SIGNATURE'}}});assert.equal(f.timers.length,0);assert.match(f.ev.stop,/TLS/);}
 // 7. Identity per socket generation (7368164796): nothing before a validated open, nothing after close, no stale identity.
 {const f=fake(),db=newDb(),s=session(f,db);await s.connect();const k=f.socks[0];
  const m=(id,jid,text,extra={})=>({key:{id,remoteJid:jid,fromMe:true,...extra},message:{conversation:text},messageTimestamp:T0/1000});
  await k.emit('messages.upsert',{type:'notify',messages:[m('PREOPEN1','550000000000@s.whatsapp.net','antes do open')]});assert.equal(Q.pending(db).length,0,'pre-open input dropped');
  k.user={id:'550000000000:7@s.whatsapp.net',lid:'987654321:7@lid'};await k.emit('connection.update',{connection:'open'});
  // fromMe in SOMEONE ELSE's chat, even with senderPn = owner, is refused; a LID chat whose alias is the owner is accepted
  await k.emit('messages.upsert',{type:'notify',messages:[m('ALHEIA01','111111111@lid','conversa alheia',{senderPn:'550000000000@s.whatsapp.net'}),
   m('ALHEIA02','5511999999999@s.whatsapp.net','pn alheio',{senderPn:'550000000000@s.whatsapp.net'}),m('ALIAS001','222222222@lid','alias do titular',{remoteJidAlt:'5500900000000@s.whatsapp.net'})]});
  assert.deepEqual(Q.pending(db).map(i=>i.id),['ALIAS001']);
  Q.lease(db,'ALIAS001','claude',T0);Q.answer(db,'ALIAS001','claude','ok',T0);
  await k.emit('connection.update',close(408));assert.equal(s.state.selfJid,null);assert.equal(s.state.ready,false,'identity cleared on close');
  assert.equal(await s.deliver(),0,'no delivery after close');assert.equal(f.sent.length,0);
  await k.emit('messages.upsert',{type:'notify',messages:[m('POSCLOS1','550000000000@s.whatsapp.net','depois do close')]});assert.equal(Q.pending(db).length,0,'post-close input dropped');
  // only one reconnect is scheduled even if close fires twice; the new socket must pass open again before delivering
  await k.emit('connection.update',close(408));assert.equal(f.timers.length,1,'single-flight reconnect');await f.timers[0].fn();const k2=f.socks[1];
  assert.equal(await s.deliver(),0,'new socket not yet validated');k2.user={id:'550000000000:8@s.whatsapp.net'};await k2.emit('connection.update',{connection:'open'});
  // single-flight delivery: two concurrent ticks send once
  const [a,b]=await Promise.all([s.deliver(),s.deliver()]);assert.equal(a+b,1);assert.equal(f.sent.length,1);assert.equal(f.sent[0].jid,'550000000000@s.whatsapp.net');}
 // 8. Baileys 6.7: our LID arrives in creds.update together with open (owner's real case, 05:07). Before it is known a
 //    LID self-chat is refused with a sanitised shape; once known (event or lazy read), the same chat is accepted.
 {const f=fake(),db=newDb(),s=session(f,db);await s.connect();const k=f.socks[0];k.user={id:'550000000000:9@s.whatsapp.net'};
  await k.emit('connection.update',{connection:'open'});assert.equal(s.state.selfLid,null);
  const m=(id,text)=>({key:{id,remoteJid:'987654321@lid',fromMe:true},message:{conversation:text},messageTimestamp:T0/1000});
  await k.emit('messages.upsert',{type:'notify',messages:[m('EARLY001','antes do lid')]});assert.equal(Q.pending(db).length,0);
  assert.ok(db.prepare('SELECT reason FROM rejected').all().some(r=>r.reason==='remetente fora da allowlist (lid, lid próprio desconhecido)'));
  await k.emit('creds.update',{me:{id:'550000000000:9@s.whatsapp.net',lid:'987654321:9@lid'}});assert.equal(s.state.selfLid,'987654321');
  await k.emit('messages.upsert',{type:'notify',messages:[m('LATE0001','@claude teste do piloto')]});assert.deepEqual(Q.pending(db).map(i=>i.id),['LATE0001']);}
 {const f=fake(),db=newDb(),s=session(f,db);await s.connect();const k=f.socks[0];k.user={id:'550000000000:9@s.whatsapp.net'};
  await k.emit('connection.update',{connection:'open'});k.user={...k.user,lid:'987654321:9@lid'};// lazy: user updated without our listener seeing it
  await k.emit('messages.upsert',{type:'notify',messages:[{key:{id:'LAZY0001',remoteJid:'987654321@lid',fromMe:true},message:{conversation:'oi'},messageTimestamp:T0/1000}]});
  assert.deepEqual(Q.pending(db).map(i=>i.id),['LAZY0001']);
  // a foreign LID chat stays refused even with our LID known
  await k.emit('messages.upsert',{type:'notify',messages:[{key:{id:'FOREIGN1',remoteJid:'111111111@lid',fromMe:true},message:{conversation:'x'},messageTimestamp:T0/1000}]});
  assert.equal(Q.pending(db).length,1);assert.ok(db.prepare('SELECT reason FROM rejected').all().some(r=>r.reason.endsWith('(lid, lid próprio conhecido)')));}
 // 9. Phone retry ("Aguardando mensagem"): getMessage is passed to Baileys and returns only texts WE sent, from memory.
 {const f=fake(),db=newDb(),s=session(f,db);await s.connect();const k=f.socks[0];assert.equal(typeof k.opts.getMessage,'function');
  k.user={id:'550000000000:9@s.whatsapp.net'};await k.emit('connection.update',{connection:'open'});
  Q.enqueue(db,{id:'RTRY0001',text:'oi',at:new Date(T0).toISOString()});Q.lease(db,'RTRY0001','claude',T0);Q.answer(db,'RTRY0001','claude','resposta reenviável',T0);
  assert.equal(await s.deliver(),1);const id='OUT'+f.sent.length;
  assert.deepEqual(await k.opts.getMessage({id,fromMe:true,remoteJid:'550000000000@s.whatsapp.net'}),{conversation:f.sent.at(-1).text});
  assert.equal(await k.opts.getMessage({id:'NOTOURS1',fromMe:false}),undefined,'never a received message');
  await k.emit('messages.update',[{key:{id,fromMe:true},update:{status:3}},{key:{id:'NOTOURS2',fromMe:true},update:{status:4}}]);assert.equal(Q.lastReceipt(db).status,3);assert.equal(Q.lastReceipt(db).retries,1,'resend request counted');assert.equal(await k.opts.getMessage({id,fromMe:false}),undefined);}
 // 10. Local command (/status): answered by the bridge as Sistema, never queued, never answered twice on a replayed event.
 {const f=fake(),db=newDb(),s=session(f,db,{localAnswer:x=>x.trim()==='/status'?'Ponte ativa.':null});await s.connect();const k=f.socks[0];
  k.user={id:'550000000000:9@s.whatsapp.net',lid:'987654321:9@lid'};await k.emit('connection.update',{connection:'open'});
  const mm=(id,text)=>({key:{id,remoteJid:'987654321@lid',fromMe:true},message:{conversation:text},messageTimestamp:T0/1000});
  const before=f.sent.length;await k.emit('messages.upsert',{type:'notify',messages:[mm('LOCAL001','/status')]});await new Promise(r=>setTimeout(r,10));
  assert.equal(f.sent.length,before+1);assert.match(f.sent.at(-1).text,/^🤖 \*DOM • Sistema\* · status · /);assert.ok(f.sent.at(-1).text.endsWith('Ponte ativa.'));
  assert.equal(Q.counts(db).pendente||0,0,'not queued');
  await k.emit('messages.upsert',{type:'notify',messages:[mm('LOCAL001','/status')]});await new Promise(r=>setTimeout(r,10));assert.equal(f.sent.length,before+1,'replay ignored');
  await k.emit('messages.upsert',{type:'notify',messages:[mm('LOCAL002','/status por favor')]});assert.equal(Q.counts(db).pendente,1,'other text goes to the queue');}
 // 6. Local session unreadable (e.g. isolation denied it) → classified stop, no socket.
 {const f=fake();f.B.useMultiFileAuthState=async()=>{const e=new Error('x');e.code='ERR_ACCESS_DENIED';throw e};const s=session(f,newDb());await s.connect();
  assert.equal(f.socks.length,0);assert.ok(f.diags.some(d=>d.kind==='permissao'));assert.match(f.ev.stop,/inacessível/);}
}finally{for(const d of dbs)try{d.close()}catch{}rmSync(dir,{recursive:true,force:true})}
console.log('bridge-session ok');
