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
  assert.equal(s.state.selfJid,'550000000000@s.whatsapp.net');assert.equal(s.state.selfLid,'987654321');assert.equal(f.ev.rmqr,1);assert.equal(f.ev.stop,null);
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
  assert.deepEqual(f.sent,[{jid:'550000000000@s.whatsapp.net',text:'🤖 DOM Bridge · Claude: recebido'}]);assert.equal(await s.deliver(),0,'idempotent');
  // the bridge's own reply echoed back is not re-queued
  await k.emit('messages.upsert',{type:'notify',messages:[m('OUT1','987654321@lid','🤖 DOM Bridge · Claude: recebido')]});assert.equal(Q.pending(db).length,0);}
 // 4. A different account (or no identity) → logout, local session wiped, stop. No delivery before identity.
 for(const id of ['5511988887777:3@s.whatsapp.net','',':1@s.whatsapp.net']){const f=fake(),db=newDb(),s=session(f,db);await s.connect();const k=f.socks[0];
  assert.equal(await s.deliver(),0,'nothing sent before the identity is confirmed');
  k.user={id};await k.emit('connection.update',{connection:'open'});assert.equal(k.loggedOut,true);assert.equal(f.ev.wipe,1);assert.equal(f.ev.stop,'allowlist');assert.equal(s.state.selfJid,null);}
 // 5. Session revoked on the phone (401) → wipe and stop; TLS failure → stop without retry.
 {const f=fake(),s=session(f,newDb());await s.connect();await f.socks[0].emit('connection.update',close(401));assert.equal(f.ev.wipe,1);assert.ok(f.ev.stop);}
 {const f=fake(),s=session(f,newDb());await s.connect();await f.socks[0].emit('connection.update',{connection:'close',lastDisconnect:{error:{code:'UNABLE_TO_VERIFY_LEAF_SIGNATURE'}}});assert.equal(f.timers.length,0);assert.match(f.ev.stop,/TLS/);}
 // 6. Local session unreadable (e.g. isolation denied it) → classified stop, no socket.
 {const f=fake();f.B.useMultiFileAuthState=async()=>{const e=new Error('x');e.code='ERR_ACCESS_DENIED';throw e};const s=session(f,newDb());await s.connect();
  assert.equal(f.socks.length,0);assert.ok(f.diags.some(d=>d.kind==='permissao'));assert.match(f.ev.stop,/inacessível/);}
}finally{for(const d of dbs)try{d.close()}catch{}rmSync(dir,{recursive:true,force:true})}
console.log('bridge-session ok');
