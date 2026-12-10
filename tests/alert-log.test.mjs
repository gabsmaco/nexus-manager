// alert.log (owner order 7452605612): JSONL, sanitized, rotated by size and day, retention bounded, write failure never throws,
// and a real API 500 reaches the log without leaking the request.
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync,readFileSync,readdirSync,writeFileSync,utimesSync} from 'node:fs';
import {tmpdir} from 'node:os';import {join} from 'node:path';
import {createAlertLog,clean,scrub} from '../server/alert-log.mjs';
import {loadEngine,openStore,createServer,createInvite} from '../server/rooms-server.mjs';
const dir=mkdtempSync(join(tmpdir(),'nexus-alert-'));let t=Date.parse('2026-12-06T12:00:00Z');
try{
 const A=createAlertLog({dir,build:'fedcba9',maxBytes:600,keep:3,now:()=>t});
 // simulated error: one JSON line with UTC time, level, module, code, build, random correlation id
 const cid=A.log('error','teste','ERRO_X',{rota:'/api/x',token:'segredo123',convite:'ABCDEFGHJK',squad:{top:'u1'},email:'a@b.com',nota:'Bearer abcdef0123456789abcdef0123456789 em C:/Users/alice/x.js'},new Error('falha pin=1234 em a@b.com'));
 const rec=JSON.parse(readFileSync(join(dir,'alert.log'),'utf8').trim());
 assert.match(rec.ts,/^2026-12-06T12:00:00\.000Z$/);assert.equal(rec.level,'error');assert.equal(rec.module,'teste');assert.equal(rec.code,'ERRO_X');assert.equal(rec.build,'fedcba9');assert.equal(rec.cid,cid);assert.match(rec.cid,/^[0-9a-f]{12}$/);
 const raw=JSON.stringify(rec);for(const bad of ['segredo123','ABCDEFGHJK','a@b.com','abcdef0123456789abcdef0123456789','alice','1234'])assert.ok(!raw.includes(bad),'vazou: '+bad);
 assert.equal(rec.ctx.token,'[redigido]');assert.equal(rec.ctx.squad,'[redigido]');assert.equal(rec.ctx.rota,'/api/x');assert.ok(rec.stack.length<=6);
 assert.notEqual(A.log('warn','m','C',{}),cid,'each event has its own correlation id');
 // size rotation with bounded retention (keep 3): never more than alert.log + 3 old files
 for(let i=0;i<40;i++)A.log('warn','m','LOTE',{i,texto:'x'.repeat(80)});
 const files=readdirSync(dir).filter(f=>f.startsWith('alert.log')).sort();assert.deepEqual(files,['alert.log','alert.log.1','alert.log.2','alert.log.3']);
 for(const f of files)for(const l of readFileSync(join(dir,f),'utf8').trim().split('\n'))JSON.parse(l);
 // day rotation: the first event of a new UTC day starts a new file
 const B=createAlertLog({dir:join(dir,'dia'),maxBytes:1e6,keep:2,now:()=>t});B.log('info','m','D1',{});B.log('info','m','D1b',{});assert.deepEqual(readdirSync(join(dir,'dia')),['alert.log'],'same day of the injected clock: no rotation, whatever the real date is');t+=86400e3;B.log('info','m','D2',{});
 assert.ok(readdirSync(join(dir,'dia')).includes('alert.log.1'),'rotated by day');
 // write failure: a path that cannot be a directory; the call returns null and never throws
 writeFileSync(join(dir,'arquivo'),'x');const C=createAlertLog({dir:join(dir,'arquivo','sub'),now:()=>t});assert.equal(C.log('error','m','X',{}),null);assert.equal(C.stats.dropped,1);
 assert.equal(createAlertLog({}).log('error','m','X',{}),null,'no directory = disabled, still no throw');
 assert.equal(clean('x'.repeat(900)).length,300);assert.equal(scrub({a:{b:{c:{d:1}}}}).a.b.c,'[fundo]');
 // API integration: a real 500 (a broken route) is logged generically; the body and the token never appear
 const {E,K}=loadEngine();const db=openStore(':memory:');createInvite(db,'ana');const D=createAlertLog({dir:join(dir,'api'),build:'api0001',now:()=>t});
 db.prepare=new Proxy(db.prepare,{apply(f,th,a){if(/FROM defenses WHERE account<>/.test(a[0]))throw new Error('disco falhou token=SEGREDO9');return Reflect.apply(f,th,a)}});
 const srv=createServer({db,E,K,invites:true,alert:D,now:()=>t});await new Promise(r=>srv.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+srv.address().port;
 try{const login=await (await fetch(base+'/api/invite/login',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({code:createInvite(db,'beto')})})).json();
  const r=await fetch(base+'/api/defenses',{headers:{authorization:'Bearer '+login.token}});assert.equal(r.status,500);
  const lines=readFileSync(join(dir,'api','alert.log'),'utf8').trim().split('\n').map(JSON.parse);const e=lines.at(-1);
  assert.equal(e.code,'API_500');assert.equal(e.ctx.route,'/api/defenses');assert.equal(e.build,'api0001');assert.ok(!JSON.stringify(e).includes('SEGREDO9')&&!JSON.stringify(e).includes(login.token),'no secret in the log');
 }finally{srv.close();db.close()}
 console.log('alert-log ok · JSONL sanitizado, rotação por tamanho e dia, retenção limitada, falha de escrita sem exceção, 500 real registrado');
}finally{try{rmSync(dir,{recursive:true,force:true,maxRetries:5,retryDelay:100})}catch{}}
