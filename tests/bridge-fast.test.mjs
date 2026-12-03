// DOM Bridge Fast (7381211340): channel cadence, Retry-After, local commands without any model.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {nextDelay,localCommand} from '../tools/bridge/core.mjs';
import * as S from '../tools/bridge/channel-sync.mjs';

// cadence: idle 120 s, pending 30 s, backoff doubles up to 15 min, Retry-After wins (30 s floor, 1 h cap)
assert.equal(nextDelay(),120e3);
assert.equal(nextDelay({pending:2}),30e3);
assert.equal(nextDelay({failures:1}),60e3);
assert.equal(nextDelay({failures:3,pending:1}),240e3);
assert.equal(nextDelay({failures:40}),15*60e3);
assert.equal(nextDelay({retryAfterS:90,failures:1}),90e3);
assert.equal(nextDelay({retryAfterS:5}),30e3);
assert.equal(nextDelay({retryAfterS:99999}),3600e3);

// Retry-After and rate-limit reset are carried by API errors
{const res=(status,h)=>({ok:false,status,headers:{get:k=>h[k]??null},json:async()=>[]});
 let e;try{await S.githubApi('t',async()=>res(429,{'retry-after':'120'})).list()}catch(x){e=x}assert.equal(e.retryAfterS,120);
 const reset=String(Math.round(Date.now()/1000)+600);
 try{await S.githubApi('t',async()=>res(403,{'x-ratelimit-remaining':'0','x-ratelimit-reset':reset})).list()}catch(x){e=x}assert.ok(e.retryAfterS>=590&&e.retryAfterS<=610);
 try{await S.githubApi('t',async()=>res(500,{})).post('x')}catch(x){e=x}assert.equal(e.retryAfterS,0);}

// local commands
const T=Date.parse('2026-12-03T15:00:00Z');
assert.equal(localCommand('oi tudo bem'),null);
assert.equal(localCommand('/status agora'),null,'only the exact command');
assert.match(localCommand(' /AJUDA '),/\/status, \/progresso, \/testes/);
{const t=localCommand('/status',{counts:{pendente:1,entregue:4},info:{commit:'9b8caf7;rm -rf',startedAt:'2026-12-03T13:00:00Z'},now:T});
 assert.match(t,/código 9b8caf7\)/);assert.match(t,/no ar há 2 h/);assert.match(t,/pendente 1 · atribuido 0 · respondido 0 · entregue 4 · falhou 0/);}
assert.match(localCommand('/progresso',{now:T}),/Sem registro/);
assert.match(localCommand('/progresso',{heartbeat:{state:'concluido',task:'Ciclo 73',cycle:73,next:['a','b','c','d'],at:'2026-12-03T14:50:00Z'},now:T}),/^Ciclo 73 \(concluido, há 10 min\): Ciclo 73\nPróximos:\n• a\n• b\n• c$/);
assert.match(localCommand('/testes',{regress:{ok:true,at:'2026-12-03T14:00:00Z',tests:[{test:'tests/a.test.mjs',pass:true},{test:'tests/b.test.mjs',pass:true}]},now:T}),/^Regressão offline: 2\/2 aprovada, há 1 h$/);
assert.match(localCommand('/testes',{regress:{ok:false,at:'2026-12-03T14:55:00Z',tests:[{test:'tests/a.test.mjs',pass:false}]},now:T}),/com falhas.*\nFalharam: a\.test\.mjs/s);

// wiring: the child answers from .cache files; the parent self-schedules from nextDelay and syncs soon after an enqueue
{const b=readFileSync('tools/bridge/bridge.mjs','utf8'),s=readFileSync('tools/bridge/session.mjs','utf8');
 assert.ok(b.includes('localAnswer:t=>')&&b.includes("rd('regress.json')")&&b.includes('nextDelay({pending:m.pending,failures,retryAfterS})'));
 assert.ok(s.includes('Q.markHandled(db,v.msg.id)')&&s.includes("formatMessage('sistema',local"));}
console.log('bridge-fast ok');

// delivery states (7382353355): forward-only, error only before confirmation, retry requests counted, old db gains the table
{const Q=await import('../tools/bridge/queue.mjs'),{RECEIPT}=await import('../tools/bridge/core.mjs');const db=Q.open(':memory:');
 assert.equal(Q.receipt(db,'A',2,1),true);assert.equal(Q.receipt(db,'A',3,2),true);assert.equal(Q.receipt(db,'A',2,3),false,'never backwards');
 assert.equal(Q.receipt(db,'A',0,4),false,'error after confirmation ignored');assert.equal(Q.receipt(db,'B',0,5),true);assert.equal(Q.receipt(db,'C',9,6),false);
 Q.retryRequested(db,'A',7);const r=Q.lastReceipt(db);assert.deepEqual({...r},{status:3,retries:1,at:7});
 assert.match(localCommand('/status',{receipt:r,now:7+120e3}),/Última mensagem da ponte: entregue no aparelho \(1 pedido\(s\) de reenvio do celular\), há 2 min\./);
 assert.equal(RECEIPT[4],'lida');Q.open(':memory:');}
{const s=readFileSync('tools/bridge/session.mjs','utf8');assert.ok(s.includes("mine.ev.on('messages.update'")&&s.includes('Q.retryRequested(db,key.id)'));}
console.log('bridge-fast receipts ok');
