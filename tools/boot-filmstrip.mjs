// Boot evidence (CHATGPT-REVIEW 7384436069): does the first load ever paint the legacy interface?
// Serves dist/, opens ONE headless browser and, for each scenario, records on every animation frame from the first byte
// until the page is idle whether legacy markup is on screen (NEXUS wordmark, old brand/sidefoot, body without the DOM
// shell class), how many times the main view was rewritten, and how many nav buttons exist (duplicates = bug).
// Scenarios: cold cache, slow UI script (ui-shell.js delayed), CPU x4, mobile 390 px and 125% zoom.
//   node tools/boot-filmstrip.mjs [--json out.json] [--shots dir]
// Needs dist/ (node build.mjs) and playwright-core from live-demo/node_modules. Run tools/mem-guard.mjs first.
import http from 'node:http';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {existsSync} from 'node:fs';
import {join,normalize,extname,resolve,dirname} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
const root=resolve(dirname(fileURLToPath(import.meta.url)),'..'),dist=join(root,'dist');
export const SCENARIOS=[{name:'frio',w:1366,h:768},{name:'ui-lenta',w:1366,h:768,delay:{'ui-shell.js':1500,'app.js':400}},{name:'cpu-x4',w:1366,h:768,cpu:4},{name:'celular',w:390,h:844,delay:{'ui-shell.js':800}},{name:'zoom-125',w:1366,h:768,zoom:1.25,delay:{'ui-shell.js':800}}];
// Injected before any page script: frame-by-frame probe.
export const PROBE=`(()=>{const log=[];let views=0,t0=performance.now();window.__boot={log,views:()=>views};let cls=0,lcp=0;try{new PerformanceObserver(l=>{for(const e of l.getEntries())if(!e.hadRecentInput)cls+=e.value}).observe({type:'layout-shift',buffered:true});new PerformanceObserver(l=>{for(const e of l.getEntries())lcp=e.startTime}).observe({type:'largest-contentful-paint',buffered:true})}catch{}window.__boot.vitals=()=>({cls:Math.round(cls*1000)/1000,lcp:Math.round(lcp)});
 const legacy=()=>{const b=document.body;if(!b)return null;const vis=el=>el&&el.getClientRects().length&&getComputedStyle(el).visibility!=='hidden';
  const why=[];if(vis(document.querySelector('.wordmark')))why.push('wordmark');if(vis(document.querySelector('aside .brand')))why.push('brand');if(vis(document.querySelector('.sidefoot')))why.push('sidefoot');
  if(!b.classList.contains('dm-h'))why.push('sem dm-h');if(/NEXUS/.test(document.querySelector('.topbar')?.textContent||''))why.push('marca NEXUS');return why};
 new MutationObserver(m=>{for(const r of m)if(r.target.id==='view'&&r.type==='childList'&&![...r.addedNodes].some(n=>n.classList?.contains('dm-boot'))){views++;break}}).observe(document,{childList:true,subtree:true});
 const tick=()=>{const w=legacy();if(w)log.push({t:Math.round(performance.now()-t0),legacy:w,nav:document.querySelectorAll('#nav button[data-id]').length});if(performance.now()-t0<8000)requestAnimationFrame(tick)};requestAnimationFrame(tick)})()`;
export function verdict(log){const bad=log.filter(f=>f.legacy.length);return {frames:log.length,legacyFrames:bad.length,firstLegacy:bad[0]||null,reasons:[...new Set(bad.flatMap(f=>f.legacy))]}}

async function main(){
 const args=process.argv.slice(2),opt=k=>{const i=args.indexOf('--'+k);return i>=0?args[i+1]:null};
 if(!existsSync(join(dist,'index.html'))){console.error('dist/ não existe: rode node build.mjs');process.exit(2)}
 const {chromium}=await import(pathToFileURL(join(root,'live-demo/node_modules/playwright-core/index.mjs')).href).catch(()=>import('playwright-core'));
 const types={'.html':'text/html; charset=utf-8','.js':'text/javascript','.css':'text/css','.webp':'image/webp','.png':'image/png','.jpg':'image/jpeg','.json':'application/json','.svg':'image/svg+xml','.woff2':'font/woff2'};
 let delays={};
 const server=http.createServer(async(q,r)=>{try{let p=decodeURIComponent(new URL(q.url,'http://x').pathname);if(p==='/')p='/index.html';const f=normalize(join(dist,p));if(!f.startsWith(normalize(dist)))throw 0;
  const b=await readFile(f),d=delays[p.slice(1)]||0;if(d)await new Promise(ok=>setTimeout(ok,d));r.writeHead(200,{'content-type':types[extname(f)]||'application/octet-stream','cache-control':'no-store'});r.end(b)}catch{if(!r.headersSent)r.writeHead(404);r.end()}});
 await new Promise(ok=>server.listen(0,'127.0.0.1',ok));const url=`http://127.0.0.1:${server.address().port}/?start=paiN%20Gaming`;// explicit career (first run shows the club selector)
 const exe=[process.env.NEXUS_BROWSER,'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe','C:/Program Files/Microsoft/Edge/Application/msedge.exe','C:/Program Files/Google/Chrome/Application/chrome.exe'].find(p=>p&&existsSync(p));
 const browser=await chromium.launch({executablePath:exe,headless:true}),out=[],shots=opt('shots');if(shots)await mkdir(shots,{recursive:true});
 try{for(const s of SCENARIOS){delays=s.delay||{};const z=s.zoom||1;
  const ctx=await browser.newContext({viewport:{width:Math.round(s.w/z),height:Math.round(s.h/z)},deviceScaleFactor:z}),page=await ctx.newPage(),errors=[];
  page.on('pageerror',e=>errors.push(e.message));await page.addInitScript(PROBE);
  if(s.cpu){const c=await ctx.newCDPSession(page);await c.send('Emulation.setCPUThrottlingRate',{rate:s.cpu})}
  const t=Date.now();await page.goto(url,{waitUntil:'load'});await page.waitForTimeout(1200);
  const r=await page.evaluate(()=>({log:window.__boot.log,views:window.__boot.views(),nav:document.querySelectorAll('#nav button[data-id]').length,navIds:new Set([...document.querySelectorAll('#nav button[data-id]')].map(b=>b.dataset.id)).size,
   paint:Object.fromEntries(performance.getEntriesByType('paint').map(p=>[p.name,Math.round(p.startTime)])),...window.__boot.vitals()}));
  if(shots)await page.screenshot({path:join(shots,s.name+'.png')});
  const v=verdict(r.log);out.push({scenario:s.name,loadMs:Date.now()-t,...v,viewRewrites:r.views,navButtons:r.nav,navDuplicates:r.nav-r.navIds,paint:r.paint,lcp:r.lcp,cls:r.cls,errors:errors.slice(0,3)});await ctx.close()}}
 finally{await browser.close();server.close()}
 if(opt('json'))await writeFile(opt('json'),JSON.stringify(out,null,1));
 for(const o of out)console.log(`${o.scenario.padEnd(9)} quadros com UI legada: ${o.legacyFrames}/${o.frames}${o.firstLegacy?' (primeiro em '+o.firstLegacy.t+' ms: '+o.reasons.join(', ')+')':''} · reescritas da view: ${o.viewRewrites} · nav ${o.navButtons} (duplicados ${o.navDuplicates}) · FCP ${o.paint['first-contentful-paint']??'?'} ms · LCP ${o.lcp} ms · CLS ${o.cls}${o.errors.length?' · erros: '+o.errors.join(' | '):''}`);
 process.exitCode=out.some(o=>o.legacyFrames||o.navDuplicates||o.errors.length)?1:0}
if(process.argv[1]===fileURLToPath(import.meta.url))await main();
