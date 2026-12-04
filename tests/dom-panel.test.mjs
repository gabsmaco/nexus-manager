// DOM MONITOR 3.2 (graphical panel + NEXUS LIVE): main status from evidence only, nothing simulated, local-only page and server.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {mainStatus,state,nameOf} from '../tools/dom-panel.mjs';
const now=Date.parse('2026-12-04T13:00:00Z'),iso=s=>new Date(now-s*1000).toISOString();
const P=(level,line='x')=>({level,line,ago:level==='stopped'?null:5});
const ok={state:'ok'};
// 1. status mapping
assert.equal(mainStatus({pu:P('run'),st:ok,hb:null,goal:null,procs:[{kind:'regressao'},{kind:'teste'}],now}).key,'testando');
assert.match(mainStatus({pu:P('run'),st:ok,hb:null,goal:null,procs:[{kind:'regressao'},{kind:'teste'}],now}).why,/regressão completa \+ teste isolado/,'readable names');
assert.equal(mainStatus({pu:P('live','editou engine.js'),st:ok,hb:null,goal:null,procs:[],now}).key,'produzindo');
assert.equal(mainStatus({pu:P('run'),st:ok,hb:null,goal:null,procs:[{kind:'build'}],now}).key,'produzindo');
assert.equal(mainStatus({pu:P('quiet'),st:ok,hb:{state:'aguardando-ci',at:iso(300)},goal:null,procs:[],now}).key,'aguardando');
assert.equal(mainStatus({pu:P('think'),st:ok,hb:null,goal:null,procs:[],now}).key,'aguardando');
assert.equal(mainStatus({pu:P('live'),st:{state:'bloqueado',why:'erro X'},hb:null,goal:null,procs:[],now}).key,'travado');
assert.equal(mainStatus({pu:P('stopped'),st:ok,hb:{state:'executando',at:iso(3600)},goal:null,procs:[],now}).key,'travado','declared work with no signal for 1 h');
assert.match(mainStatus({pu:P('stopped'),st:ok,hb:{state:'executando',at:iso(3600)},goal:null,procs:[],now}).why,/não confirmado/);
assert.equal(mainStatus({pu:P('live'),st:ok,hb:null,goal:{state:'encerrado'},procs:[],now}).key,'concluido');
assert.equal(mainStatus({pu:P('run'),st:ok,hb:null,goal:null,procs:[{kind:'monitor'}],now}).key,'aguardando','the monitor itself is not work');
assert.equal(nameOf('live-demo'),'Live Demo');assert.equal(nameOf('desconhecido'),'desconhecido');
// 2. real state: every block present, progress is a real count, capacity derived from measured memory
{const x=state();for(const k of ['status','pulse','progress','machine','owner','blocked','agents','tests','log'])assert.ok(k in x,k);
 assert.ok(Number.isInteger(x.progress.done)&&Number.isInteger(x.progress.total)&&x.progress.done<=x.progress.total);assert.match(x.progress.basis,/contagem, não esforço/);
 assert.ok(x.machine.totalGB>0&&x.machine.freeGB>=0);assert.equal(x.machine.headroomGB,Math.max(0,x.machine.freeGB-x.machine.floorGB-2));
 assert.deepEqual(x.agents.map(a=>a.name),['Claude','ChatGPT','Gemini','Muse']);
 for(const a of x.agents){assert.ok(a.src,'every card names its source');if(!a.at)assert.equal(a.title,null,'no signal -> no invented text')}
 for(const o of x.owner)assert.ok(o.ask&&o.id)}
// 3. page: no external resources (works offline, sends nothing out); Portuguese; logs collapsed by default
{const h=readFileSync('tools/dom-panel.html','utf8');assert.ok(!/(src|href)=["']https?:/i.test(h)&&!/@import|fonts\.googleapis/i.test(h),'no external resources');
 assert.match(h,/lang="pt-BR"/);assert.match(h,/<aside id="drawer">/,'technical details in a closed drawer');assert.match(h,/#drawer\{[^}]*translateX\(100%\)/,'drawer hidden by default');
 assert.match(h,/html,body\{[^}]*overflow:hidden/,'dashboard fits the window, no scrolling');assert.match(h,/main\{height:100vh/);
 assert.match(h,/id="full"/);assert.match(h,/Escape/,'full screen returns with Esc');
 assert.ok(!/requestAnimationFrame|Math\.random/.test(h),'no generated animation or random activity');
 for(const w of ['PRODUZINDO','Precisa de você','PROGRESSO DO BETA','NEXUS LIVE','Folga','Ampliar'])assert.ok(h.includes(w)||readFileSync('tools/dom-panel.mjs','utf8').includes(w),w)}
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
