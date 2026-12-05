// DOM MONITOR 3.5: REAL service drop and restart (CHATGPT-REVIEW 7428811148, owner request 2026-12-04 ~22:20).
// Starts the real tools/dom-panel.mjs on a spare local port, opens the page, opens a list, kills the server, checks the
// frozen/labelled screen with reconnection attempts, then lets the keeper's decision start it again and checks the page
// recovers by itself with the list still open (no reload by hand). Only 127.0.0.1; one browser; run after mem-guard:
//   NEXUS_BROWSER="<Edge or Chrome>" node tests/browser/dom-panel-restart.mjs
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {decide} from '../../tools/dom-panel-keeper.mjs';
const {chromium}=await import(pathToFileURL(process.env.NEXUS_PLAYWRIGHT||resolve('live-demo/node_modules/playwright-core/index.mjs')).href);
const PORT=47690,url=`http://127.0.0.1:${PORT}/`;
const up=()=>{const c=spawn(process.execPath,['tools/dom-panel.mjs','--no-open'],{env:{...process.env,DOM_PANEL_PORT:String(PORT)},stdio:'ignore',windowsHide:true});return c};
const healthy=()=>fetch(url+'api/state',{signal:AbortSignal.timeout(4000)}).then(r=>r.ok,()=>false);
const until=async(f,ms,what)=>{const t=Date.now();while(Date.now()-t<ms){if(await f())return;await new Promise(r=>setTimeout(r,300))}throw new Error('tempo esgotado: '+what)};
let srv=up(),browser;const fail=[];
try{
 await until(healthy,20000,'servidor inicial');
 browser=await chromium.launch({executablePath:process.env.NEXUS_BROWSER||undefined,headless:true});
 const page=await browser.newPage({viewport:{width:1600,height:900}});page.on('pageerror',e=>fail.push(e.message));
 await page.goto(url);await page.waitForSelector('[data-k="incidents"]',{timeout:15000});
 // open the problems history (or the projects stages) to prove it survives the drop
 const sel=await page.evaluate(()=>document.querySelector('[data-k="incprev"]')?'[data-k="incprev"]':'[data-k^="proj:"]');
 await page.click(sel+' summary');assert.ok(await page.evaluate(s=>document.querySelector(s).open,sel));
 // the real server dies
 srv.kill();await until(async()=>!(await healthy()),10000,'servidor parado');
 await page.waitForFunction(()=>document.body.classList.contains('frozen'),null,{timeout:12000});
 const off=await page.evaluate(()=>({conn:document.querySelector('#conntext').textContent,you:document.querySelector('.you').textContent}));
 assert.match(off.conn,/sem conexão desde .* tentando reconectar \(tentativa \d+\) · tela congelada na última leitura boa/);
 assert.match(off.you,/Painel desconectado desde .*congelado/,'contextual guidance instead of "você não precisa fazer nada"');
 assert.doesNotMatch(off.you,/não precisa fazer nada/);
 // the keeper's own rule decides the restart (2 failed checks, memory above the floor)
 let d=decide({ok:false,fails:0,freeBytes:8*2**30});d=decide({ok:false,fails:d.fails,freeBytes:8*2**30});assert.equal(d.action,'religar');
 srv=up();await until(healthy,20000,'servidor religado');
 // the page comes back by itself, list still open, no longer frozen
 await page.waitForFunction(()=>!document.body.classList.contains('frozen')&&/ao vivo/.test(document.querySelector('#conntext').textContent),null,{timeout:15000});
 assert.ok(await page.evaluate(s=>document.querySelector(s)?.open,sel),'open list kept across the real restart');
 assert.deepEqual(fail,[],'no page errors');
 console.log('dom-panel-restart ok: queda real, tela congelada e rotulada, tentativas de reconexão, religado e recuperado sozinho');
}finally{try{await browser?.close()}catch{}try{srv.kill()}catch{}}
