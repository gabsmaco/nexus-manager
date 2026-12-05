// Process tuning the DBA way (DOM TEAM SYNC 7432414647, 7432589601; CHATGPT-REVIEW 7432480961): comparable samples
// only, sample size shown, baseline BEFORE the evaluated run, N/D without data, waits per phase never summed.
import assert from 'node:assert/strict';
import {tuningIntel,pct,waitClass} from '../tools/dom-tuning.mjs';
const run=(ms,o={})=>({cache:'miss',ok:true,ms,tests:84,passed:84,at:'2026-12-05T0'+(o.h??1)+':00:00Z',...o});
// 1. no data: N/D everywhere, nothing invented
{const T=tuningIntel({});assert.equal(T.baseline,null);assert.deepEqual(T.topo,[]);assert.deepEqual(T.espera,[]);assert.match(T.cobertura.nota,/N\/D/)}
// 2. baseline excludes the evaluated run, ignores cached/failed/partial runs and other DOPs
{const hist=[run(900e3),run(1000e3),{cache:'hit',ok:true,ms:0,tests:84},run(1100e3),{...run(5e3),ok:false},{...run(10e3),passed:80},run(400e3,{jobs:4}),run(800e3)];
 const B=tuningIntel({hist}).baseline;assert.equal(B.execucoes,3,'3 comparable earlier runs at DOP 1');assert.equal(B.p50min,16.7,'p50 of 900/1000/1100 s');
 assert.equal(B.ultima.min,13.3);assert.equal(B.delta,-20,'last vs baseline');assert.equal(B.ultima.dop,1);
 const T=tuningIntel({hist});assert.deepEqual(T.porDop.map(d=>[d.dop,d.n]),[[1,4],[4,1]],'wall time per DOP, separate');
 assert.equal(tuningIntel({hist:[run(1),run(2)]}).baseline.nota.includes('insuficiente'),true,'fewer than 3: insufficient')}
// 3. per-test: heaviest by median and regressed tests against their own median (>= 1.5x and >= 10 s)
{const per=(a,b)=>({per:{'a.test.mjs':a,'b.test.mjs':b}});
 const hist=[run(1,per(100e3,5e3)),run(1,per(110e3,5e3)),run(1,per(90e3,5e3)),run(1,per(100e3,30e3))];
 const T=tuningIntel({hist});assert.equal(T.topo[0].teste,'a.test.mjs');
 assert.deepEqual(T.regressoes.map(r=>r.teste),['b.test.mjs'],'b went from 5 s to 30 s');assert.equal(T.regressoes[0].vezes,6);
 const T2=tuningIntel({hist:hist.slice(0,3)});assert.deepEqual(T2.regressoes,[],'needs 3 earlier samples');assert.match(T2.cobertura.nota,/3 execuções/)}
// 4. wait events: one class per phase, medians per class, never summed
{assert.equal(waitClass({match:'ci-wait.mjs'}),'aguardando o CI do GitHub');assert.equal(waitClass({match:'private-demo.mjs'}),'Live Demo e promoção da demo');assert.equal(waitClass({match:'x'}),null);
 const j=(m,a,b)=>({match:m,startedAt:'2026-12-05T01:'+a+':00Z',endedAt:'2026-12-05T01:'+b+':00Z'});
 const E=tuningIntel({recent:[j('ci-wait.mjs','00','10'),j('ci-wait.mjs','20','26'),j('private-demo.mjs','30','39'),j('regress.mjs','40','40')]}).espera;
 assert.deepEqual(E.map(e=>[e.classe,e.n,e.p50min]),[['Live Demo e promoção da demo',1,9],['aguardando o CI do GitHub',2,8],['regressão local',1,0]])}
assert.equal(pct([1,2,3,4],.5),2.5);assert.equal(pct([],.5),null);
console.log('dom-tuning ok: baseline comparável e anterior, N/D sem dados, regressão por teste, esperas por etapa, tempo por DOP');
// 5. end-time estimate: N/D below 3 samples, refined by progress, above p95 said plainly, never a negative remainder
{const {eta}=await import('../tools/dom-tuning.mjs');const now=Date.parse('2026-12-05T02:00:00Z');
 const job={alive:true,match:'regress.mjs',startedAt:'2026-12-05T01:55:00Z'};
 assert.equal(eta({job,hist:[run(600e3)],now}).restanteMin,null,'1 sample: N/D');
 const hist=[run(600e3),run(600e3),run(600e3)];const E=eta({job,hist,now});assert.equal(E.restanteMin,5,'10 min median, 5 elapsed');assert.match(E.texto,/cerca de 5 min/);
 const P=eta({job:{...job,progressText:'60/80 · x'},hist,now});assert.equal(P.restanteMin,3.3,'(5/0.75 + 10)/2 - 5 = 3.3');
 const A=eta({job:{...job,startedAt:'2026-12-05T01:40:00Z'},hist,now});assert.equal(A.acima,true);assert.match(A.texto,/passou do tempo normal/);
 assert.equal(eta({job:{...job,alive:false},hist,now}),null);assert.equal(eta({job:{alive:true,match:'x',startedAt:job.startedAt},hist,now}),null);
 console.log('dom-tuning ok: previsão de término comparável, N/D sem histórico, acima do p95 explicado')}
