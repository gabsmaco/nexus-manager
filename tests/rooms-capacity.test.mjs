// beta-servidor-poc: sanitized server logs and a measured concurrent run (every room executes its match exactly once,
// both sides get the same result and replay). Runs in the Linux lab job too (rooms-lab).
import assert from 'node:assert/strict';
import {sanitize} from '../server/rooms-server.mjs';
import {measure,report} from '../tools/rooms-capacity.mjs';
// 1. sanitize: secrets never reach a log line
{const tok='a'.repeat(64);
 const s=sanitize(`falha com Bearer ${tok} pin=1234abc token:"xyz" senha=segredo email ana.b@exemplo.com.br sessão ${'0f'.repeat(20)}\n\u0007linha`);
 for(const leak of [tok,'1234abc','xyz','segredo','ana.b@exemplo.com.br','0f0f0f0f0f0f0f0f0f0f0f0f'])assert.ok(!s.includes(leak),'vazou: '+leak);
 assert.match(s,/Bearer \[oculto\]/);assert.match(s,/pin=\[oculto\]/);assert.match(s,/\[e-mail\]/);assert.ok(!/[\u0000-\u001f]/.test(s),'sem caracteres de controle');
 assert.ok(sanitize('x'.repeat(1000)).length<=300,'tamanho limitado');assert.equal(sanitize(null),'');
 assert.equal(sanitize('sala r123 não encontrada'),'sala r123 não encontrada','mensagem comum preservada')}
// 2. concurrent pairs through the whole flow: no failure, one execution per room, shared result and replay
{const r=await measure(4);assert.equal(r.ok,4,JSON.stringify(r.errors));assert.deepEqual(r.errors,[]);
 assert.equal(r.steps['partida'].n,8,'both sides asked to play in every room');assert.ok(r.matchesPerMin>0);
 const md=report([r],{day:'2026-12-04',cpu:'x',cores:1,platform:'test'});assert.match(md,/uma única vez/);assert.match(md,/não promessa de produção/)}
console.log('rooms-capacity ok');
