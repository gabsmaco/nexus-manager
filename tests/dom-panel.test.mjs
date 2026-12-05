// DOM MONITOR 3.2 (graphical panel + NEXUS LIVE): main status from evidence only, nothing simulated, local-only page and server.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {mainStatus,state,nameOf,jobsView,processesView} from '../tools/dom-panel.mjs';
const now=Date.parse('2026-12-04T13:00:00Z'),iso=s=>new Date(now-s*1000).toISOString();
const P=(level,line='x')=>({level,line,ago:level==='stopped'?null:5});
const ok={state:'ok'};
// 1. status mapping
assert.equal(mainStatus({pu:P('run'),st:ok,hb:null,goal:null,procs:[{kind:'regressao'},{kind:'teste'}],now}).key,'testando');
assert.match(mainStatus({pu:P('run'),st:ok,hb:null,goal:null,procs:[{kind:'regressao'},{kind:'teste'}],now}).why,/regressão completa \+ teste isolado/,'readable names');
assert.equal(mainStatus({pu:P('live','editou engine.js'),st:ok,hb:null,goal:null,procs:[],now}).key,'produzindo');
assert.equal(mainStatus({pu:P('run'),st:ok,hb:null,goal:null,procs:[{kind:'build'}],now}).key,'produzindo');
assert.equal(mainStatus({pu:P('quiet'),st:ok,hb:{state:'aguardando-ci',at:iso(300)},goal:null,procs:[],now}).key,'aguardando');
assert.equal(mainStatus({pu:P('think'),st:ok,hb:null,goal:null,procs:[],now}).key,'produzindo','an active session (thinking) is production, not waiting for a process');
assert.equal(mainStatus({pu:P('live'),st:{state:'bloqueado',why:'erro X'},hb:null,goal:null,procs:[],now}).key,'bloqueado');
assert.equal(mainStatus({pu:P('stopped'),st:ok,hb:{state:'executando',at:iso(3600)},goal:null,procs:[],now}).key,'bloqueado','declared work with no signal for 1 h');
assert.match(mainStatus({pu:P('stopped'),st:ok,hb:{state:'executando',at:iso(3600)},goal:null,procs:[],now}).why,/não confirmado/);
assert.equal(mainStatus({pu:P('live'),st:ok,hb:null,goal:{state:'encerrado'},procs:[],now}).key,'concluido');
assert.equal(mainStatus({pu:P('run'),st:ok,hb:null,goal:null,procs:[{kind:'monitor'}],now}).key,'ocioso','the monitor itself is not work');
// 3.3: six states; contingency only with evidence of Claude executing; waiting only for a declared live job
assert.equal(mainStatus({pu:P('run'),st:ok,hb:null,goal:null,procs:[{kind:'outro'}],now}).key,'ocioso','an undeclared node process is not work');
assert.equal(mainStatus({pu:P('quiet'),st:ok,hb:null,goal:null,procs:[],now,jobs:[{state:'aguardando',waits:'CI do GitHub',alive:true}]}).label,'AGUARDANDO PROCESSO');
assert.equal(mainStatus({pu:P('quiet'),st:ok,hb:null,goal:null,procs:[],now,jobs:[{state:'aguardando',waits:'CI',alive:false}]}).key,'ocioso','a stale job is not waiting');
assert.equal(mainStatus({pu:P('live'),st:ok,hb:null,goal:null,procs:[],now,fo:{owner:'claude',task:{id:'redesign-04',by:'claude'}}}).key,'contingencia');
assert.equal(mainStatus({pu:P('quiet'),st:ok,hb:null,goal:null,procs:[],now,fo:{owner:'claude',task:{id:'x',by:'claude'}}}).key,'ocioso','no contingency label without execution evidence');
assert.equal(mainStatus({pu:P('quiet'),st:ok,hb:{state:'erro',task:'falhou',at:iso(10)},goal:null,procs:[],now}).key,'bloqueado');
{const jv=jobsView({jobs:[{id:'v',what:'validação',state:'testando',match:'regress.mjs',progress:'regressao',startedAt:iso(60)},{id:'w',what:'ci',state:'aguardando',match:'ci-wait',startedAt:iso(60)}],procs:[{pid:1,kind:'regressao',cmd:'tools/regress.mjs'}],progress:[{name:'regressao',done:20,total:80}],now});
 assert.equal(jv[0].alive,true);assert.equal(jv[0].pct,25);assert.equal(jv[1].alive,false,'declared but not running = stale');
 const pv=processesView({procs:[{pid:1,kind:'regressao',cmd:'tools/regress.mjs'},{pid:2,kind:'outro',cmd:'x.mjs'}],jobs:[{id:'v',what:'validação final',owner:'Claude',match:'regress.mjs'}]});
 assert.equal(pv[0].does,'validação final');assert.equal(pv[1].owner,'desconhecido')}
assert.equal(nameOf('live-demo'),'Live Demo');assert.equal(nameOf('desconhecido'),'desconhecido');
// 2. real state: every block present, progress is a real count, capacity derived from measured memory
{const x=state();for(const k of ['status','pulse','progress','machine','owner','blocked','agents','tests','log'])assert.ok(k in x,k);
 assert.ok(Number.isInteger(x.progress.done)&&Number.isInteger(x.progress.total)&&x.progress.done<=x.progress.total);assert.match(x.progress.basis,/contagem, não esforço/);
 assert.ok(x.machine.totalGB>0&&x.machine.freeGB>=0);assert.equal(x.machine.headroomGB,Math.max(0,x.machine.freeGB-x.machine.floorGB-2));
 assert.deepEqual(x.agents.map(a=>a.name),['Claude','Gemini','ChatGPT','Muse']);
 for(const a of x.agents){assert.ok(a.src,'every card names its source');if(!a.at)assert.equal(a.title,null,'no signal -> no invented text')}
 for(const o of x.owner)assert.ok(o.ask&&o.id)}
// 3. page: no external resources (works offline, sends nothing out); Portuguese; logs collapsed by default
{const h=readFileSync('tools/dom-panel.html','utf8');assert.ok(!/(src|href)=["']https?:/i.test(h)&&!/@import|fonts\.googleapis/i.test(h),'no external resources');
 assert.match(h,/lang="pt-BR"/);assert.match(h,/<aside id="drawer">/,'technical details in a closed drawer');assert.match(h,/#drawer\{[^}]*translateX\(100%\)/,'drawer hidden by default');
 assert.match(h,/html,body\{[^}]*overflow:hidden/,'dashboard fits the window, no scrolling');assert.match(h,/main\{height:100vh/);
 assert.match(h,/id="full"/);assert.match(h,/Escape/,'full screen returns with Esc');
 assert.ok(!/requestAnimationFrame|Math\.random/.test(h),'no generated animation or random activity');
 for(const w of ['PRODUZINDO','TESTANDO','AGUARDANDO PROCESSO','OCIOSO','CONTINGÊNCIA','BLOQUEADO','Você não precisa fazer nada','ATIVIDADES AGORA','Creative Hub','PROGRESSO DO BETA','NEXUS LIVE','Folga','Ampliar'])assert.ok(h.includes(w)||readFileSync('tools/dom-panel.mjs','utf8').includes(w),w)}
// 5. NEXUS LIVE: "ao vivo" only with a Live Demo process AND a reachable stream; otherwise the real state, labelled
{const {mkdtempSync,writeFileSync}=await import('node:fs');const {tmpdir}=await import('node:os');const {join}=await import('node:path');
 const {liveInfo}=await import('../tools/dom-panel.mjs');const dir=mkdtempSync(join(tmpdir(),'live-'));const t=Date.now();
 assert.equal(liveInfo({procs:[],progress:[],report:null,now:t,dir}).mode,'espera','no frame, no process: waiting');
 assert.equal(liveInfo({procs:[{kind:'regressao'}],progress:[{name:'regressao',detail:'engine.test.mjs',done:3,total:67}],report:null,now:t,dir}).feature,'engine.test.mjs');
 assert.equal(liveInfo({procs:[{kind:'live-demo'}],progress:[],report:null,now:t,dir}).mode,'iniciando','process without stream is not "ao vivo"');
 assert.equal(liveInfo({procs:[],progress:[],report:null,stream:{mode:'screencast',fps:20},now:t,dir}).mode,'espera','a stale stream without the process is never live');
 const l=liveInfo({procs:[{kind:'live-demo'}],progress:[],report:null,stream:{mode:'screencast',feature:'Draft',done:5,ok:5,fail:0,fps:18,latencyMs:40,quality:60,width:960},now:t,dir});
 assert.equal(l.mode,'ao-vivo');assert.equal(l.label,'AO VIVO');assert.equal(l.feature,'Draft');assert.equal(l.fps,18,'measured fps passed through');assert.equal(l.progress.ok,5);
 assert.match(liveInfo({procs:[{kind:'live-demo'}],progress:[],report:null,stream:{mode:'fallback',fps:0},now:t,dir}).label,/CAPTURAS ESPAÇADAS/,'fallback labelled');
 assert.equal(liveInfo({procs:[{kind:'live-demo'}],progress:[],report:null,stream:{mode:'pausado',paused:'memória abaixo do piso'},now:t,dir}).mode,'pausado');
 writeFileSync(join(dir,'last.jpg'),'x');writeFileSync(join(dir,'last.json'),JSON.stringify({feature:'Salas',done:46,ok:46,fail:0}));
 const u=liveInfo({procs:[],progress:[],report:{id:'2026-12-04',summary:'46/46'},now:Date.now(),dir});assert.equal(u.mode,'ultima');assert.equal(u.label,'ÚLTIMA EXECUÇÃO');assert.match(u.note,/não é ao vivo/);assert.equal(u.feature,'Salas')}
// 6. the Live Demo streams the page it already drives (no second browser, no per-frame files), can be turned off
{const r=readFileSync('live-demo/run.mjs','utf8');const i=r.indexOf('NEXUS LIVE (DOM MONITOR'),blk=r.slice(i,i+1200);assert.ok(i>0);assert.match(blk,/createLiveStream\(\{getPage:\(\)=>page/);assert.ok(!/launch\(|newContext|newPage|frame\.jpg/.test(blk),'reuses the existing page, no frame files');
 const ls=readFileSync('tools/live-stream.mjs','utf8');assert.match(ls,/NEXUS_NO_LIVE/);assert.match(ls,/listen\(0,'127\.0\.0\.1'/);assert.ok(!/frame\.jpg|writeFileSync\(join\(dir,'frame/.test(ls),'no per-frame disk writes')}
console.log('dom-panel ok');
// 3.4: Claude's line comes from the newest real evidence; a running job wins; an old heartbeat never overrides newer results
{const {claudeSignal}=await import('../tools/dom-panel.mjs');
 const hb={at:'2026-12-04T19:00:00Z',task:'8be98b5 integrado; validação em andamento'};
 assert.equal(claudeSignal({hb}).title,hb.task,'only the heartbeat: it is used');
 const recent=[{what:'Validação de 259ced4',result:'aprovada',endedAt:'2026-12-04T21:54:55Z'}];
 assert.match(claudeSignal({hb,recent}).title,/^último resultado: Validação de 259ced4 · aprovada/,'a newer result replaces the stale heartbeat');
 assert.match(claudeSignal({hb,recent,git:{hash:'2aa88cc',subject:'docs',at:'2026-12-04T21:55:36Z'}}).title,/^último commit 2aa88cc/,'a newer commit wins');
 const jobs=[{what:'Regressão completa',startedAt:'2026-12-04T21:00:00Z',alive:true}];
 assert.equal(claudeSignal({hb,recent,jobs}).title,'agora: Regressão completa','a running job is the current activity');
 assert.equal(claudeSignal({hb,recent,jobs:[{...jobs[0],alive:false}]}).kind,'resultado','a dead declared job is not current');
 assert.equal(claudeSignal({}),null,'no evidence: nothing invented')}
// 3.4: the page reconciles in place (no full rebuild), polls single-flight with a timeout, keeps the last good reading
{const h=readFileSync('tools/dom-panel.html','utf8');
 assert.match(h,/function morph\(a,b\)/);assert.ok(!/\$\('#app'\)\.innerHTML=/.test(h),'#app is never rebuilt with innerHTML');
 assert.match(h,/if\(inflight\)return/,'single-flight');assert.match(h,/AbortController/,'request timeout');
 assert.match(h,/id="pause"/,'visual pause');assert.match(h,/data-keep/,'stream host is not reconciled');
 assert.match(h,/at\.name==='open'&&a\.nodeName==='DETAILS'/,'an open <details> is never closed by the refresh')}
console.log('dom-panel 3.4 ok');
// 3.4: mission detail per agent, from docs/dev/agent-missions.json: bounded, sanitized, progress only from stages
{const {missionsView}=await import('../tools/dom-panel.mjs');
 const v=missionsView({updatedAt:'2026-12-04T22:40:00Z',agents:{Gemini:{missao:'m',agora:'x',etapas:[{nome:'a',estado:'feito'},{nome:'b',estado:'atual'},{nome:'c',estado:'inventado'}],dependeDoTitular:'sim'},ChatGPT:{missao:'aud',etapas:[]}}});
 assert.deepEqual(v.agents.Gemini.progresso,{feitas:1,total:3,pct:33},'progress = stages done / stages');
 assert.equal(v.agents.Gemini.atual,'b');assert.equal(v.agents.Gemini.etapas[2].estado,'pendente','unknown state shown as pending, never as done');
 assert.equal(v.agents.Gemini.dependeDoTitular,false,'only a literal true means the owner is needed');
 assert.equal(v.agents.ChatGPT.progresso,null,'no stages: no estimate');
 assert.deepEqual(missionsView(null).agents,{},'missing or broken file: no missions, no crash');
 assert.ok(missionsView({agents:{X:{agora:'y'.repeat(999)}}}).agents.X.agora.length<=161,'text bounded');
 const real=missionsView(JSON.parse(readFileSync('docs/dev/agent-missions.json','utf8')));
 for(const n of ['Claude','Gemini','ChatGPT','Muse'])assert.ok(real.agents[n]?.objetivo&&real.agents[n]?.porque&&real.agents[n]?.proximo,'mission of '+n+' complete')}
console.log('dom-panel missões ok');
// the window title (taskbar) and the brand show the same version
{const h=readFileSync('tools/dom-panel.html','utf8');const t=/<title>DOM MONITOR ([\d.]+)<\/title>/.exec(h)?.[1],b=/class="brand">DOM MONITOR ([\d.]+)</.exec(h)?.[1];assert.ok(t&&t===b,'title '+t+' = brand '+b)}
