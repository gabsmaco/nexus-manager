// WhatsApp → issue #2 → agent answer → WhatsApp, rehearsed OFFLINE with a fake Baileys socket and a fake GitHub API
// (stage 2 readiness). Fictitious numbers and ids; no network, no WhatsApp, no GitHub.
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createSession} from '../tools/bridge/session.mjs';
import {format} from '../tools/bridge/protocol.mjs';
let Q=null;try{Q=await import('../tools/bridge/queue.mjs')}catch{console.log('  node:sqlite indisponível: e2e não testado aqui');process.exit(0)}
const S=await import('../tools/bridge/channel-sync.mjs');
const OWNER='+5500900000000',ME=101,dir=mkdtempSync(join(tmpdir(),'bridge-e2e-')),dbs=[];
function world(t0){const sent=[],socks=[],comments=[],posts=[];let cid=1,clock=t0;
 const B={useMultiFileAuthState:async()=>({state:{},saveCreds:()=>{}}),makeWASocket:()=>{const h={};const s={user:null,ev:{on:(k,f)=>(h[k]=h[k]||[]).push(f)},emit:async(k,v)=>{for(const f of h[k]||[])await f(v)},
  sendMessage:async(jid,m)=>{sent.push({jid,text:m.text});return {key:{id:'OUT'+sent.length}}},logout:async()=>{},end:()=>{}};socks.push(s);return s}};
 const C=(user,body)=>({id:cid++,user:{id:user},author_association:'OWNER',created_at:new Date(clock).toISOString(),updated_at:new Date(clock).toISOString(),body});
 const api={whoami:async()=>({id:ME}),list:async()=>comments,post:async b=>{posts.push(b);comments.push(C(ME,b))}};
 const db=Q.open(join(dir,'q'+dbs.length+'.sqlite'));dbs.push(db);
 const sess=createSession({B,writeQR:async()=>{},wipeAuth:()=>{},removeQR:()=>{},Q,db,me:OWNER,diag:()=>{},setTimer:()=>{},now:()=>clock});
 return {sent,socks,comments,posts,api,db,sess,C,tick:ms=>{clock+=ms},get now(){return clock}};}
async function online(w){await w.sess.connect();const k=w.socks[0];k.user={id:'550000000000:7@s.whatsapp.net',lid:'987654321:7@lid'};await k.emit('connection.update',{connection:'open'});return k}
const msg=(id,text,ts)=>({key:{id,remoteJid:'987654321@lid',fromMe:true},message:{conversation:text},messageTimestamp:Math.floor(ts/1000)});
try{
 // 1. ChatGPT answers inside its priority window.
 {const w=world(Date.parse('2026-12-03T12:00:00Z')),k=await online(w);
  await k.emit('messages.upsert',{type:'notify',messages:[msg('WAMSG001','status do piloto?',w.now)]});
  let r=await S.sync({Q,db:w.db,api:w.api,kind:'fine-grained',now:w.now});assert.equal(r.postados,1);assert.match(w.posts[0],/tipo=pedido id=WAMSG001/);
  w.tick(10*60e3);w.comments.push(w.C(ME,format({tipo:'resposta',id:'gpt0001',autor:'chatgpt',ref:'WAMSG001'},'Piloto ativo; nada sensível foi executado.')));
  r=await S.sync({Q,db:w.db,api:w.api,kind:'fine-grained',now:w.now});assert.equal(r.aplicados.respondido,1);
  assert.equal(await w.sess.deliver(),1);assert.deepEqual(w.sent,[{jid:'550000000000@s.whatsapp.net',text:'🤖 *DOM • ChatGPT* · resposta · 09:10\n───────\nPiloto ativo; nada sensível foi executado.'}]);
  assert.equal(await w.sess.deliver(),0,'delivered once');
  // the echo of our own reply is not queued again
  await k.emit('messages.upsert',{type:'notify',messages:[msg('OUT1',w.sent[0].text,w.now)]});assert.equal(Q.pending(w.db).length,0);}
 // 2. Near minute 30, Claude waits up to 2 min for a ChatGPT ack, then takes over (7381320637).
 {const w=world(Date.parse('2026-12-03T13:28:20Z')),k=await online(w);
  await k.emit('messages.upsert',{type:'notify',messages:[msg('WAMSG002','placar do último jogo?',w.now)]});await S.sync({Q,db:w.db,api:w.api,kind:'fine-grained',now:w.now});
  w.tick(60e3);w.comments.push(w.C(ME,format({tipo:'resposta',id:'cl0001',autor:'claude',ref:'WAMSG002'},'cedo demais')));
  let r=await S.sync({Q,db:w.db,api:w.api,kind:'fine-grained',now:w.now});assert.ok(!r.aplicados.respondido,'Claude refused inside the ChatGPT window');assert.equal(await w.sess.deliver(),0);
  w.tick(90e3);w.comments.push(w.C(ME,format({tipo:'resposta',id:'cl0002',autor:'claude',ref:'WAMSG002'},'Fallback do Claude após a espera curta.')));
  r=await S.sync({Q,db:w.db,api:w.api,kind:'fine-grained',now:w.now});assert.equal(r.aplicados.respondido,1);
  assert.equal(await w.sess.deliver(),1);assert.match(w.sent[0].text,/^🤖 \*DOM • Claude\*[\s\S]*Fallback/);}
 // 3. A message that looks like a secret never leaves the PC.
 {const w=world(Date.parse('2026-12-03T14:00:00Z')),k=await online(w);
  await k.emit('messages.upsert',{type:'notify',messages:[msg('WAMSG003','senha: hunter2',w.now)]});
  const r=await S.sync({Q,db:w.db,api:w.api,kind:'fine-grained',now:w.now});assert.equal(r.postados,0);assert.equal(r.retidos,1);assert.equal(w.posts.length,0);}
}finally{for(const d of dbs)try{d.close()}catch{}rmSync(dir,{recursive:true,force:true})}
console.log('bridge-e2e ok');
