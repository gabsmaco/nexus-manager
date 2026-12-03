// Milestone notices (7380117667), offline with fictitious data: honest status gates, secrets refused, persistent dedup,
// one consolidated notice per hour, delivered only with --notify and only to the authenticated self chat.
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync,readFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {compose,digest} from '../tools/bridge/milestones.mjs';
import {createSession} from '../tools/bridge/session.mjs';
const base={modulo:'ponte WhatsApp',sha:'8c47edd1234',mudanca:'escopo do token reavaliado a cada ciclo',testes:'bridge-channel, bridge-e2e',ci:'pendente',status:'implementado'};
{const c=compose(base);assert.equal(c.ok,true);assert.equal(c.key,'ponte whatsapp@8c47edd1234#implementado');assert.match(c.line,/8c47edd: escopo.*Status: implementado e testado\./);}
for(const [o,re] of [[{sha:'xyz'},/SHA/],[{testes:''},/testes reais/],[{status:'pronto'},/status/],[{status:'candidato'},/CI success/],
 [{status:'aprovado',ci:'success'},/aprovação humana/],[{status:'producao',ci:'success'},/deploy READY/],[{status:'producao',ci:'success',deploy:'READY',deploySha:'aaaaaaa'},/mesmo SHA/],
 [{mudanca:'token ghp_ABCDEFGHIJKLMNOPQRSTUVWX12'},/segredo/]])assert.match(compose({...base,...o}).reason,re);
assert.equal(compose({...base,status:'producao',ci:'success',deploy:'READY',deploySha:'8c47edd1234ffff'}).ok,true);
assert.equal(compose({...base,status:'candidato',ci:'success'}).ok,true);
assert.match(compose({...base,pendencia:'ligar 5500900000000'}).line,/\[número removido\]/);
// digest: none within the hour, consolidated after, capped
{const p=[1,2,3].map(i=>({key:'k'+i,text:'• m'+i,at:i}));assert.equal(digest(p,1000,1000+30*60e3),null);const d=digest(p,0,3600e3);assert.deepEqual(d.keys,['k1','k2','k3']);assert.match(d.text,/não substitui a auditoria do ChatGPT/);
 assert.equal(digest([],0,9e12),null);assert.match(digest(Array.from({length:9},(_,i)=>({key:'k'+i,text:'• '+i})),0,9e12,{max:6}).text,/\+3 anteriores/);}
let Q=null;try{Q=await import('../tools/bridge/queue.mjs')}catch{console.log('bridge-milestones ok (sem sqlite)');process.exit(0)}
const dir=mkdtempSync(join(tmpdir(),'bridge-ms-')),dbs=[];
try{const T0=Date.parse('2026-12-03T15:00:00Z');
 const run=async notify=>{let clock=T0;const sent=[],socks=[],db=Q.open(join(dir,'q'+dbs.length+'.sqlite'));dbs.push(db);
  const B={useMultiFileAuthState:async()=>({state:{},saveCreds:()=>{}}),makeWASocket:()=>{const h={};const s={user:null,ev:{on:(k,f)=>(h[k]=h[k]||[]).push(f)},emit:async(k,v)=>{for(const f of h[k]||[])await f(v)},sendMessage:async(j,m)=>{sent.push({j,t:m.text});return {key:{id:'OUT'+sent.length}}},end:()=>{}};socks.push(s);return s}};
  const sess=createSession({notify,B,writeQR:async()=>{},wipeAuth:()=>{},removeQR:()=>{},Q,db,me:'+5500900000000',diag:()=>{},setTimer:()=>{},now:()=>clock});
  const c=compose(base);assert.equal(Q.addMilestone(db,c.key,c.line,clock),true);assert.equal(Q.addMilestone(db,c.key,c.line,clock),false,'persistent dedup');
  assert.equal(await sess.deliver(),0,'nothing before a validated open');await sess.connect();socks[0].user={id:'550000000000:3@s.whatsapp.net'};await socks[0].emit('connection.update',{connection:'open'});
  await sess.deliver();return {sent,db,sess,add:(o,ms)=>{clock+=ms;const x=compose({...base,...o});Q.addMilestone(db,x.key,x.line,clock)},tick:ms=>{clock+=ms}}};
 {const r=await run(false);assert.equal(r.sent.length,0,'off by default');assert.equal(Q.pendingMilestones(r.db).length,1);}
 {const r=await run(true);assert.equal(r.sent.length,1);assert.equal(r.sent[0].j,'550000000000@s.whatsapp.net');assert.match(r.sent[0].t,/^🤖 \*DOM • Claude\* · atualização · \d\d:\d\d\n───────\nAtualização do projeto/);
  assert.equal(Q.pendingMilestones(r.db).length,0);
  r.add({sha:'abcdef12345'},5*60e3);await r.sess.deliver();assert.equal(r.sent.length,1,'hourly consolidation');
  r.add({sha:'abcdef67890'},10*60e3);r.tick(50*60e3);await r.sess.deliver();assert.equal(r.sent.length,2);assert.match(r.sent[1].t,/abcdef1[\s\S]*abcdef6/,'two milestones in one notice');}
 {const src=readFileSync('tools/bridge/bridge.mjs','utf8');assert.ok(src.includes("'--run-child',...(arg.includes('--notify')?['--notify']:[])"),'flag reaches the isolated child');}
}finally{for(const d of dbs)try{d.close()}catch{}rmSync(dir,{recursive:true,force:true})}
console.log('bridge-milestones ok');
