// DOM AI FAILOVER: circuit breaker states, global ceiling of 10, 429/permanent stop early, single probe, persistence,
// takeover without waiting for 10 failures, late answers become suggestions (CHATGPT-REVIEW 7419584681)
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {fresh,load,save,classify,canCall,begin,record,takeover,lateAnswer,summary,MAX} from '../tools/ai-failover.mjs';

const T0=Date.parse('2026-12-04T18:00:00Z'),busy={paused:true,status:503},net={error:'falha de rede (EAI_AGAIN)'},ok={ok:true,model:'gemini-3.6-flash',text:'x'};
assert.equal(classify(ok),'ok');assert.equal(classify({paused:true,status:429}),'quota');assert.equal(classify(busy),'transient');
assert.equal(classify({error:'tempo esgotado'}),'transient');assert.equal(classify({error:'HTTP 403 PERMISSION_DENIED'}),'permanent');
assert.equal(classify({error:'HTTP 401'}),'permanent');assert.equal(classify({error:'nenhum modelo flash com generateContent disponível'}),'permanent');
// 503 then success: degraded, then operational again with the counter reset
let s=record(fresh(),busy,T0);assert.equal(s.state,'degradado');assert.equal(s.attempts,1);
s=record(s,ok,T0+1000);assert.equal(s.state,'operacional');assert.equal(s.attempts,0);assert.equal(s.lastSuccess.model,'gemini-3.6-flash');
// failures up to the ceiling: one global budget, then paused; no more calls
s=fresh();for(let i=0;i<MAX;i++)s=record(s,i%2?busy:net,T0+i);
assert.equal(s.state,'pausado');assert.equal(s.reason,'teto');assert.equal(s.attempts,MAX);assert.equal(canCall(s,T0+1000).ok,false);
// after the interval exactly ONE probe; a second begin is refused while it runs
let p=begin(s,{task:'redesign-04'},T0+11*60e3);assert.equal(p.state,'sondagem');assert.equal(canCall(p,T0+11*60e3).ok,false);
assert.ok(begin(p,{},T0+11*60e3)._refused,'no second probe');
// failed probe → paused again (no loop, counter not reset); successful probe → recuperado
assert.equal(record(p,busy,T0+12*60e3).state,'pausado');
const rec=record(p,ok,T0+12*60e3);assert.equal(rec.state,'recuperado');assert.equal(rec.attempts,0);
// 429: pause at once with Retry-After; never counted as a transient retry
s=record(fresh(),{paused:true,status:429,retryAfterS:120},T0);assert.equal(s.state,'pausado');assert.equal(s.reason,'quota');
assert.equal(canCall(s,T0+60e3).ok,false);assert.equal(canCall(s,T0+121e3).probe,true);
// permanent: stops early and never probes by itself
s=record(fresh(),{error:'HTTP 403 PERMISSION_DENIED'},T0);assert.equal(s.state,'pausado');assert.equal(canCall(s,T0+86400e3).ok,false);
// persistence: a crash/restart keeps the counter (does not reset the round)
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'fo-')),f=path.join(dir,'s.json');
s=fresh();for(let i=0;i<4;i++)s=record(s,busy,T0+i);save(s,f);assert.equal(load(f).attempts,4,'counter survives restart');
assert.equal(load(path.join(dir,'missing.json')).state,'operacional');fs.writeFileSync(f,'{corrompido');assert.equal(load(f).state,'operacional','corrupt file tolerated');
fs.rmSync(dir,{recursive:true,force:true});
// takeover at once (no 10 failures needed), idempotent
s=takeover(record(fresh(),busy,T0),{task:'escudos-revisao',why:'BETA não espera'},T0);assert.equal(s.owner,'claude');assert.equal(s.task.by,'claude');
assert.equal(takeover(s,{task:'escudos-revisao'},T0+5),s,'same task taken over once');
// late answer: after takeover or after the lease → suggestion only
assert.equal(lateAnswer(s,{task:'escudos-revisao'},T0+60e3),'sugestao');
const g=begin(fresh(),{task:'redesign-04',sha:'abc1234'},T0);assert.equal(lateAnswer(g,{task:'redesign-04'},T0+60e3),'aceitar');
assert.equal(lateAnswer(g,{task:'redesign-04'},T0+31*60e3),'sugestao','expired lease is not resumed');
assert.equal(lateAnswer(g,{task:'outra'},T0),'sugestao');
// error text is sanitised (no key material)
s=record(fresh(),{error:'HTTP 403 key AQ.'+'Ab3dE5fG7hJ9kL1mN3pQ5rS7tU9vW1xY3z'},T0);assert.ok(!/AQ\.Ab3/.test(JSON.stringify(s)));
// summary for the monitor
const sm=summary(record(fresh(),busy,T0),T0);assert.equal(sm.label,'degradado');assert.equal(sm.attempts,1);assert.equal(sm.max,10);
console.log('ai-failover ok: 503→sucesso, teto global 10, 429 e erro permanente param cedo, sondagem única, contador persistido, assunção imediata, resposta tardia vira sugestão');
