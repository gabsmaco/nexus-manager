// DOM MONITOR 3.0 (graphical panel): main status from evidence only, nothing simulated, local-only page and server.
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
 assert.match(h,/lang="pt-BR"/);assert.match(h,/<details \$\{openLog\?'open':''\}/,'technical details collapsed unless opened');
 for(const w of ['PRODUZINDO','Precisa de você','PROGRESSO DO BETA','AGENTES','Folga para tarefas pesadas'])assert.ok(h.includes(w)||readFileSync('tools/dom-panel.mjs','utf8').includes(w),w)}
// 4. server binds to 127.0.0.1 only
{const src=readFileSync('tools/dom-panel.mjs','utf8');assert.match(src,/listen\(PORT,'127\.0\.0\.1'/);assert.ok(!/0\.0\.0\.0/.test(src))}
console.log('dom-panel ok');
