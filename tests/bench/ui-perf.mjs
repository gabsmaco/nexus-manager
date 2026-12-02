// UI performance benchmark (manual): node tests/bench/ui-perf.mjs [runs=3] [page=home] [label]
// Serves dist/ locally, opens a fresh headless Edge/Chrome context per run at 1366x768 (same browser, viewport and
// fresh demo save every run) and reports medians of:
//  - initial transfer: raw and gzip bytes of everything requested before the UI is usable, split into essential
//    (code, CSS, data) and photos/logos (optional media);
//  - time until usable: navigation start until the target page has rendered its marker;
//  - JS heap used and DOM nodes after 2 s idle (CDP Performance.getMetrics);
//  - interaction: mean time of go(page) -> next two frames, over 6 round trips to the roster and back;
//  - fluidity: frames over 3 s idle on the page (fps, frames slower than 50 ms) and long tasks.
// Requires playwright-core (npm i --no-save playwright-core, or the live-demo copy) and NEXUS_BROWSER or Edge.
// Run `node tools/mem-guard.mjs` first; one browser at a time.
import http from 'node:http';import {readFile} from 'node:fs/promises';import {existsSync} from 'node:fs';
import {extname,join,normalize} from 'node:path';import {gzipSync} from 'node:zlib';import {pathToFileURL} from 'node:url';
const root=new URL('../../dist/',import.meta.url).pathname.replace(/^\/(\w:)/,'$1');
const runs=Number(process.argv[2])||3,target=process.argv[3]||'home',label=process.argv[4]||'';
const pwPath=['../../node_modules/playwright-core/index.mjs','../../live-demo/node_modules/playwright-core/index.mjs'].map(p=>new URL(p,import.meta.url)).find(u=>existsSync(u));
if(!pwPath){console.error('playwright-core não encontrado');process.exit(2)}
const {chromium}=await import(pwPath.href);
const exe=process.env.NEXUS_BROWSER||['C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe','C:/Program Files/Microsoft/Edge/Application/msedge.exe','/usr/bin/google-chrome'].find(existsSync);
const types={'.html':'text/html','.js':'text/javascript','.css':'text/css','.webp':'image/webp','.png':'image/png','.svg':'image/svg+xml','.json':'application/json'};
const srv=http.createServer(async(q,r)=>{try{let p=decodeURIComponent(new URL(q.url,'http://x').pathname);if(p==='/')p='/index.html';
 const b=await readFile(normalize(join(root,p)));r.writeHead(200,{'content-type':types[extname(p)]||'application/octet-stream'});r.end(b)}catch{r.writeHead(404);r.end()}});
await new Promise(ok=>srv.listen(0,'127.0.0.1',ok));const base=`http://127.0.0.1:${srv.address().port}/`;
const gz=new Map();const gzSize=async u=>{if(!gz.has(u)){try{const p=decodeURIComponent(new URL(u).pathname);gz.set(u,gzipSync(await readFile(normalize(join(root,p==='/'?'/index.html':p)))).length)}catch{gz.set(u,0)}}return gz.get(u)};
const marker={home:'.hm3,.hm4,.v4',roster:'.er,#view table',pickban:'.mf-steps',market:'.mk,#view table',inbox:'.ib-wrap',complex:'.cx-map',league:'.lg,#view table',sponsors:'.sp-v4,.nx-deals',cards:'.ut-tabs'}[target]||'main';
const browser=await chromium.launch({executablePath:exe,headless:true});const out=[];
for(let i=0;i<runs;i++){
 const ctx=await browser.newContext({viewport:{width:1366,height:768}});const page=await ctx.newPage();const reqs=[];let usable=false;
 page.on('requestfinished',async q=>{if(usable)return;const u=q.url();if(!u.startsWith(base))return;const s=await q.sizes().catch(()=>null);reqs.push({u,raw:s?s.responseBodySize:0})});
 const cdp=await ctx.newCDPSession(page);await cdp.send('Performance.enable');
 await page.addInitScript(()=>{window.__lt=[];try{new PerformanceObserver(l=>{for(const e of l.getEntries())window.__lt.push(e.duration)}).observe({type:'longtask',buffered:true})}catch(e){}});
 await page.goto(base,{waitUntil:'domcontentloaded'});
 await page.evaluate(t=>{if(typeof go==='function'&&page!==t)go(t)},target).catch(()=>{});
 await page.waitForSelector(marker,{timeout:20000});const tUsable=await page.evaluate(()=>performance.now());usable=true;
 await page.waitForTimeout(2000);
 const m=Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map(x=>[x.name,x.value]));
 const inter=await page.evaluate(async t=>{const f=()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));const ts=[];
  for(let k=0;k<6;k++){const a=performance.now();go(k%2?t:'roster');await f();ts.push(performance.now()-a)}go(t);await f();return ts.reduce((a,b)=>a+b,0)/ts.length},target);
 const flu=await page.evaluate(()=>new Promise(r=>{const fr=[];let last=performance.now();const end=last+3000;const lt0=window.__lt.length;
  const step=now=>{fr.push(now-last);last=now;if(now<end)requestAnimationFrame(step);else r({fps:Math.round(fr.length/3),slow:fr.filter(x=>x>50).length,longTasks:window.__lt.length-lt0})};requestAnimationFrame(step)}));
 let raw=0,g=0,mraw=0,mg=0,n=0,mn=0;for(const q of reqs){const z=await gzSize(q.u);if(/\/(photos|logos)\//.test(q.u)){mraw+=q.raw;mg+=z;mn++}else{raw+=q.raw;g+=z;n++}}
 out.push({tUsable,heapMB:m.JSHeapUsedSize/1048576,nodes:m.Nodes,interMs:inter,fps:flu.fps,slow:flu.slow,longTasks:flu.longTasks,essKB:raw/1024,essGzKB:g/1024,essN:n,mediaKB:mraw/1024,mediaGzKB:mg/1024,mediaN:mn});
 await ctx.close();
}
await browser.close();srv.close();
const med=k=>{const v=out.map(o=>o[k]).sort((a,b)=>a-b);return v[Math.floor(v.length/2)]};const f1=x=>Math.round(x*10)/10;
const r={label,page:target,runs,usableMs:f1(med('tUsable')),heapMB:f1(med('heapMB')),domNodes:med('nodes'),interactionMs:f1(med('interMs')),fps:med('fps'),slowFrames:med('slow'),longTasks:med('longTasks'),
 essentialKB:f1(med('essKB')),essentialGzKB:f1(med('essGzKB')),essentialFiles:med('essN'),mediaKB:f1(med('mediaKB')),mediaGzKB:f1(med('mediaGzKB')),mediaFiles:med('mediaN')};
console.log(JSON.stringify(r));
