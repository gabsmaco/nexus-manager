// DOM MONITOR 3.4 acceptance in a real browser (CHATGPT-REVIEW 7423215550): the 3 s refresh must not lose interaction.
// A local fake server serves tools/dom-panel.html and a /api/state built from the panel's own state(), changed on every
// request; the test controls latency and failures. Nothing leaves 127.0.0.1. Uses the playwright-core the Live Demo
// already has (live-demo/node_modules); run manually, one browser at a time, after node tools/mem-guard.mjs:
//   NEXUS_BROWSER="<Edge or Chrome>" node tests/browser/dom-panel-ui.mjs [screenshot-dir]
import assert from 'node:assert/strict';
import http from 'node:http';
import {readFileSync,mkdirSync} from 'node:fs';
import {resolve,join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {state} from '../../tools/dom-panel.mjs';
const {chromium}=await import(pathToFileURL(process.env.NEXUS_PLAYWRIGHT||resolve('live-demo/node_modules/playwright-core/index.mjs')).href);
const shots=process.argv[2]||null;if(shots)mkdirSync(shots,{recursive:true});

const base=state();let jobsSet=null,version='v1',n=0,mode='ok',delay=0,active=0,maxActive=0,served=0;
function fixture(){const x=structuredClone(base);n++;
 x.task=`tarefa de teste ${n}`;x.now=Date.now();x.panelVersion=version;
 x.aiWork=Array.from({length:6},(_,i)=>({id:'ia-'+i,what:'item de teste '+i}));
 x.recentJobs=Array.from({length:30},(_,i)=>({what:'job concluído '+i,result:'ok',endedAt:new Date(Date.now()-i*6e4).toISOString()}));
 // a job appears above the lists from the 2nd response on: positional matching would destroy the open <details>
 x.jobs=jobsSet?jobsSet.map(j=>({owner:'claude',state:'testando',startedAt:'2026-12-04T20:00:00Z',alive:true,...j})):n>1?[{id:'novo',what:'job novo '+n,owner:'claude',state:'testando',startedAt:new Date().toISOString(),alive:true}]:[];
 x.log=Array.from({length:80},(_,i)=>({at:new Date(Date.now()-i*1000).toISOString(),level:'ok',msg:`evento ${n}.${i}`}));
 return x}
const html=readFileSync('tools/dom-panel.html');
const srv=http.createServer(async(req,res)=>{
 if(req.url==='/'||req.url.startsWith('/?')){res.writeHead(200,{'content-type':'text/html; charset=utf-8'});return res.end(html)}
 if(req.url.startsWith('/api/state')){
  // counts requests the CLIENT still waits for: one it abandoned (8 s timeout) ends when its connection closes
  let done=false;const end=()=>{if(!done){done=true;active--}};res.on('close',end);active++;maxActive=Math.max(maxActive,active);served++;
  try{if(delay)await new Promise(r=>setTimeout(r,delay));
   if(mode==='down'){req.socket.destroy();return}
   if(mode==='500'){res.writeHead(500);return res.end('x')}
   if(res.destroyed)return;res.writeHead(200,{'content-type':'application/json'});res.end(JSON.stringify(fixture()))}finally{end()}return}
 res.writeHead(404);res.end()});
await new Promise(r=>srv.listen(0,'127.0.0.1',r));const url=`http://127.0.0.1:${srv.address().port}/`;
const browser=await chromium.launch({executablePath:process.env.NEXUS_BROWSER||undefined,headless:true});
const fail=[];const page=await browser.newPage({viewport:{width:1600,height:900}});page.on('pageerror',e=>fail.push(e.message));
const wait=ms=>page.waitForTimeout(ms),task=()=>page.textContent('[data-k="claude"] .w');
try{
 await page.goto(url);await page.waitForSelector('[data-k="recent"]');
 if(shots)await page.screenshot({path:join(shots,'1-antes.png')});
 // open both lists, an agent card and the drawer; scroll the activity list and the drawer; focus a summary
 await page.click('[data-k="aiwork"] summary');await page.click('[data-k="recent"] summary');
 await page.click('[data-k="agent:Gemini"]');await page.click('#dopen');
 await page.evaluate(()=>{const l=document.querySelector('.acts .list');l.scrollTop=120;document.querySelector('#drawer').scrollTop=300;
  window.__nodes=[...document.querySelectorAll('[data-k="aiwork"],[data-k="recent"],[data-k="agent:Gemini"],.acts .list')];
  document.querySelector('[data-k="recent"] summary').focus()});
 const t0=await task(),s0=await page.evaluate(()=>[(()=>{const l=document.querySelector('.acts .list');return Math.round(document.querySelector('[data-k="recent"] summary').getBoundingClientRect().top-l.getBoundingClientRect().top)})(),document.querySelector('#drawer').scrollTop]);
 await wait(10500);// at least 3 polling cycles with real changes (and a job inserted above the lists)
 const after=await page.evaluate(()=>({
  open:[...document.querySelectorAll('[data-k="aiwork"],[data-k="recent"]')].map(d=>d.open),
  same:window.__nodes.every(n=>n.isConnected),agent:document.querySelector('[data-k="agent:Gemini"]').classList.contains('open'),
  more:getComputedStyle(document.querySelector('[data-k="agent:Gemini"] .more')).display,
  drawer:document.querySelector('#drawer').classList.contains('open'),
  scroll:[(()=>{const l=document.querySelector('.acts .list');return Math.round(document.querySelector('[data-k="recent"] summary').getBoundingClientRect().top-l.getBoundingClientRect().top)})(),document.querySelector('#drawer').scrollTop],
  focus:document.activeElement?.closest('[data-k]')?.getAttribute('data-k'),job:!!document.querySelector('[data-k="job:novo"]')}));
 assert.deepEqual(after.open,[true,true],'both <details> stay open');
 assert.ok(after.same,'the same nodes survive the refresh (no rebuild)');
 assert.ok(after.agent&&after.more==='block','the expanded agent card stays open and its detail is visible');
 assert.ok(after.drawer,'drawer stays open');
 // the list may move its scrollTop when a row is inserted above (browser scroll anchoring): what must not move is what the user sees
 assert.ok(Math.abs(after.scroll[0]-s0[0])<=2,'visible position in the list kept: '+after.scroll[0]+' vs '+s0[0]);assert.equal(after.scroll[1],s0[1],'drawer scroll kept');
 assert.equal(after.focus,'recent','focus kept');
 assert.ok(after.job,'a new job row appeared');
 assert.notEqual(await task(),t0,'fields updated');
 if(shots)await page.screenshot({path:join(shots,'2-depois-3-ciclos.png')});
 // slow server (> 3 s and > the 8 s timeout): never two requests at once; the screen stays and says so
 delay=9000;maxActive=0;await wait(12000);delay=0;
 assert.equal(maxActive,1,'single-flight: no overlapping requests');
 assert.match(await page.textContent('#conntext'),/resposta acima de 8 s/);
 // the request in flight when the delay ended may still take up to 8 s
 await page.waitForFunction(()=>/ao vivo/.test(document.querySelector('#conntext').textContent),null,{timeout:15000});
 // failure and reconnection: the last good reading stays on screen, with the open lists
 mode='down';await wait(4000);
 assert.match(await page.textContent('#conntext'),/sem conexão/);
 assert.ok(await page.evaluate(()=>document.querySelector('[data-k="recent"]').open),'last good reading kept, lists still open');
 if(shots)await page.screenshot({path:join(shots,'3-sem-conexao.png')});
 mode='500';await wait(3500);assert.match(await page.textContent('#conntext'),/sem conexão/);
 mode='ok';await wait(3500);assert.match(await page.textContent('#conntext'),/ao vivo/,'reconnects by itself');
 // visual pause: data keeps arriving but the screen holds; resume shows the newest reading
 await page.click('#pause');const tp=await task();await wait(4000);
 assert.equal(await task(),tp,'paused: screen holds');assert.match(await page.textContent('#conntext'),/pausada/);
 if(shots)await page.screenshot({path:join(shots,'4-pausado.png')});
 await page.click('#pause');assert.notEqual(await task(),tp,'resume applies the newest reading');
 // keyboard: Enter toggles an agent card; Esc closes the drawer
 await page.focus('[data-k="agent:ChatGPT"]');await page.keyboard.press('Enter');
 assert.equal(await page.getAttribute('[data-k="agent:ChatGPT"]','aria-expanded'),'true','keyboard opens the card');
 await page.keyboard.press('Escape');assert.ok(!(await page.evaluate(()=>document.querySelector('#drawer').classList.contains('open'))),'Esc closes the drawer');
 // GEMINI-REVIEW 7684b5e6 case: J1,J2,J3 then J1,J3 -> J2 removed, J1/J3 and the open list kept as the same nodes
 jobsSet=[{id:'J1',what:'J1'},{id:'J2',what:'J2'},{id:'J3',what:'J3'}];await page.waitForSelector('[data-k="job:J2"]',{timeout:8000});
 await page.evaluate(()=>{window.__j=[...document.querySelectorAll('[data-k="job:J1"],[data-k="job:J3"],[data-k="recent"]')]});
 jobsSet=[{id:'J1',what:'J1'},{id:'J3',what:'J3'}];await page.waitForFunction(()=>!document.querySelector('[data-k="job:J2"]'),null,{timeout:8000});
 const jr=await page.evaluate(()=>({same:window.__j.every(n=>n.isConnected),order:[...document.querySelectorAll('.acts .list>[data-k]')].map(n=>n.dataset.k).filter(k=>/^job:|^recent/.test(k)),open:document.querySelector('[data-k="recent"]').open}));
 assert.ok(jr.same,'kept nodes are the same');assert.deepEqual(jr.order,['job:J1','job:J3','recent'],'order follows the data');assert.ok(jr.open,'list still open');
 // duplicate key (same job twice, no id): both rows exist
 jobsSet=[{what:'igual'},{what:'igual'}];await wait(3500);
 assert.equal(await page.evaluate(()=>document.querySelectorAll('.acts .list>.job[data-k^="job:igual"]').length),2,'duplicate keys never share a node');jobsSet=null;
 // screen readers: the live region speaks only on transitions, not every 3 s
 assert.match(await page.textContent('#connalert'),/Conexão restabelecida|^$/,'no announcement per cycle');const a0=await page.textContent('#connalert');await wait(3500);assert.equal(await page.textContent('#connalert'),a0,'same state: nothing new announced');
 assert.equal(await page.getAttribute('#conn','aria-live'),null,'the ticking line is not a live region');
 // a click inside the open detail (reading) does not close the card
 await page.click('[data-k="agent:ChatGPT"] .more dd');assert.equal(await page.getAttribute('[data-k="agent:ChatGPT"]','aria-expanded'),'true','click inside the detail keeps it open');
 // mission detail (objective, stages, next step, owner dependency) inside the expanded card
 const det=await page.textContent('[data-k="agent:ChatGPT"] .more');
 for(const w of ['Missão','Objetivo','Por que importa','Próximo passo','Depende de você?'])assert.ok(det.includes(w),'mission detail: '+w);
 // a new panel version (deploy) reloads the window by itself; data changes did not
 await page.evaluate(()=>{window.__same=1});version='v2';await page.waitForFunction(()=>!window.__same,null,{timeout:8000});await page.waitForSelector('[data-k="recent"]');
 assert.deepEqual(fail,[],'no page errors');
 console.log(`dom-panel-ui ok: ${served} leituras; details, cartão, gaveta, rolagem e foco preservados; single-flight; falha/reconexão; pausa; teclado`);
}finally{await browser.close();srv.close()}
