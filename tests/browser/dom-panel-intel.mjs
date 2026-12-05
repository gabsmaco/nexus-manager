// DOM MONITOR 3.6 INTELLIGENCE VIEW in a real browser against the real panel server (CHATGPT-REVIEW 7429540827
// acceptance: expansion/focus/scroll kept across refreshes, no cut text, 1366x768 and 1600x900, keyboard).
// Starts tools/dom-panel.mjs on a spare local port (127.0.0.1 only), one browser; run after mem-guard:
//   NEXUS_BROWSER="<Edge or Chrome>" node tests/browser/dom-panel-intel.mjs [shots-dir]
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {resolve,join} from 'node:path';
import {mkdirSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
const {chromium}=await import(pathToFileURL(process.env.NEXUS_PLAYWRIGHT||resolve('live-demo/node_modules/playwright-core/index.mjs')).href);
const PORT=47691,url=`http://127.0.0.1:${PORT}/`,shots=process.argv[2]?resolve(process.argv[2]):null;if(shots)mkdirSync(shots,{recursive:true});
const srv=spawn(process.execPath,['tools/dom-panel.mjs','--no-open'],{env:{...process.env,DOM_PANEL_PORT:String(PORT)},stdio:'ignore',windowsHide:true});
const until=async(f,ms,what)=>{const t=Date.now();while(Date.now()-t<ms){if(await f().catch(()=>false))return;await new Promise(r=>setTimeout(r,300))}throw new Error('tempo esgotado: '+what)};
let browser;const errs=[];
try{
 await until(()=>fetch(url+'api/state').then(r=>r.ok),20000,'servidor');
 browser=await chromium.launch({executablePath:process.env.NEXUS_BROWSER||undefined,headless:true});
 for(const [w,h] of [[1366,768],[1600,900]]){
  const page=await browser.newPage({viewport:{width:w,height:h}});page.on('pageerror',e=>errs.push(e.message));
  await page.goto(url);await page.waitForSelector('[data-k="intel"] [data-k="sum"] dl div',{state:'attached',timeout:15000});
  // default tab is the summary; the eight questions are answered
  assert.equal(await page.getAttribute('[data-view="intel"]','aria-selected'),'true');
  const keys=await page.$$eval('[data-k="sum"] dt',d=>d.map(x=>x.textContent));
  for(const k of ['Produzido','Agora','Quem','Problema que resolve','Por que importa','Falta','Próxima atividade','Precisa de você?'])assert.ok(keys.includes(k),'resumo: '+k);
  assert.ok(await page.locator('.pj').count()>=10,'BETA + 9 projects');assert.equal(await page.locator('.ai').count(),4,'four AI cards');
  // DOM AI Performance Tuning card: one row per AI, nothing presented as a composite score
  assert.equal(await page.locator('[data-k="kpi"] tr').count(),5,'indicators: header + 4 AIs');assert.match(await page.textContent('[data-k="kpi"]'),/N\/D/);assert.doesNotMatch(await page.textContent('[data-k="kpi"]'),/índice composto:|pontuação/i);
  // no text cut: no element inside the summary view wider than its box (horizontal overflow)
  const cut=await page.evaluate(()=>[...document.querySelectorAll('.intel .card, .intel .pj, .intel .ai, .intel dd, .intel li, .intel td')].filter(e=>e.scrollWidth>e.clientWidth+1).map(e=>e.className+':'+e.textContent.slice(0,40)));
  assert.deepEqual(cut,[],'texto cortado em '+w+'x'+h);
  // open a project and an AI card, scroll down, wait two refreshes: position and open cards kept
  if(await page.locator('[data-k="mais"]').count())await page.click('[data-k="mais"] > summary');// cockpit: details below the fold
  await page.click('.pj summary');await page.click('.ai summary');
  await page.evaluate(()=>{const s=document.querySelector('.intel');s.scrollTop=Math.min(400,s.scrollHeight)});const y0=await page.evaluate(()=>document.querySelector('.intel').scrollTop);
  await page.waitForTimeout(6500);
  const after=await page.evaluate(()=>({y:document.querySelector('.intel').scrollTop,pj:document.querySelector('.pj').open,ai:document.querySelector('.ai').open}));
  assert.equal(after.y,y0,'posição de leitura mantida');assert.ok(after.pj&&after.ai,'cartões abertos mantidos');
  if(shots)await page.screenshot({path:join(shots,`intel-${w}x${h}.png`)});
  // keyboard: the tabs are buttons reachable with Tab and Enter
  await page.focus('[data-view="ops"]');await page.keyboard.press('Enter');
  await page.waitForSelector('.cols .live',{timeout:8000});assert.equal(await page.getAttribute('[data-view="ops"]','aria-selected'),'true');
  if(shots)await page.screenshot({path:join(shots,`ops-${w}x${h}.png`)});
  await page.click('[data-view="intel"]');await page.waitForSelector('[data-k="intel"]',{timeout:8000});
  // "Marquei como visto" stores the time; after it nothing is NEW until something newer arrives
  await page.click('[data-k="chg"] [data-a="seen"]');await page.waitForTimeout(300);
  assert.equal(await page.locator('[data-k="chg"] li.new').count(),0);
  await page.close();
 }
 assert.deepEqual(errs,[],'sem erros de página');
 console.log('dom-panel-intel ok: resumo das 8 perguntas, 10 projetos, 4 IAs, sem texto cortado em 1366x768 e 1600x900, rolagem e cartões mantidos, abas por teclado, marcar como visto');
}finally{try{await browser?.close()}catch{}try{srv.kill()}catch{}}
