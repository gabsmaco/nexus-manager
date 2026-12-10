// Load performance on a slow phone (plan 100, item N): MEASURE ONLY, changes nothing. Serves dist/ locally, emulates slow 4G
// (1.6 Mbit/s down, 0.75 up, 150 ms RTT) and a CPU 4x slower through the DevTools protocol, and records per run: bytes, requests,
// DOMContentLoaded, load, time until the game screen is usable (nav present), long tasks (> 50 ms) and their total. Cold = empty cache; warm = second visit.
//   NEXUS_BROWSER="<edge/chrome>" NEXUS_PLAYWRIGHT=live-demo/node_modules/playwright-core/index.mjs node tools/perf-measure.mjs [dist] [--runs 3] [--md out.md] [--no-throttle]
import {createServer} from 'node:http';
import {readFile,writeFile} from 'node:fs/promises';
import {join,extname,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {gzipSync} from 'node:zlib';
const arg=n=>{const i=process.argv.indexOf(n);return i>0?process.argv[i+1]:null};
const dist=resolve(process.argv[2]&&!process.argv[2].startsWith('--')?process.argv[2]:'dist'),RUNS=Number(arg('--runs')||3),THR=!process.argv.includes('--no-throttle'),exe=process.env.NEXUS_BROWSER;
if(!exe){console.error('NEXUS_BROWSER ausente');process.exit(2)}
const {chromium}=await import(process.env.NEXUS_PLAYWRIGHT?pathToFileURL(resolve(process.env.NEXUS_PLAYWRIGHT)).href:'playwright-core');
const MIME={'.html':'text/html','.js':'text/javascript','.css':'text/css','.png':'image/png','.webp':'image/webp','.json':'application/json','.svg':'image/svg+xml','.webmanifest':'application/manifest+json'};
// like Vercel: compressible text is gzipped on the wire, long cache for assets
const srv=createServer(async(q,r)=>{try{const u=decodeURIComponent(q.url.split('?')[0]);const f=join(dist,u==='/'?'index.html':u);if(!resolve(f).startsWith(dist)){r.writeHead(403);return r.end()}
 let b=await readFile(f);const e=extname(f),h={'content-type':MIME[e]||'application/octet-stream','cache-control':'public, max-age=3600'};
 if(['.html','.js','.css','.json','.svg'].includes(e)&&String(q.headers['accept-encoding']||'').includes('gzip')){b=gzipSync(b);h['content-encoding']='gzip'}
 r.writeHead(200,h);r.end(b)}catch(e){r.writeHead(404);r.end()}});
await new Promise(ok=>srv.listen(0,'127.0.0.1',ok));
const base='http://127.0.0.1:'+srv.address().port+'/',br=await chromium.launch({executablePath:exe,headless:true});
const med=a=>{const s=[...a].sort((x,y)=>x-y);return s.length?s[Math.floor(s.length/2)]:null};
async function run(ctx,label){
 const p=await ctx.newPage(),cdp=await ctx.newCDPSession(p);let bytes=0,reqs=0;
 await cdp.send('Network.enable');cdp.on('Network.loadingFinished',e=>{bytes+=e.encodedDataLength||0;reqs++});
 if(THR){await cdp.send('Network.emulateNetworkConditions',{offline:false,latency:150,downloadThroughput:1.6*1024*1024/8,uploadThroughput:0.75*1024*1024/8});await cdp.send('Emulation.setCPUThrottlingRate',{rate:4})}
 await p.addInitScript(()=>{window.__lt=[];try{new PerformanceObserver(l=>{for(const e of l.getEntries())window.__lt.push(e.duration)}).observe({type:'longtask',buffered:true})}catch(e){}});
 const t0=Date.now();await p.goto(base+'?start=paiN%20Gaming&tutorial=off',{waitUntil:'commit'});
 await p.waitForFunction(()=>performance.timing.domContentLoadedEventEnd>0,null,{timeout:120000});const dcl=Date.now()-t0;
 await p.waitForFunction(()=>performance.timing.loadEventEnd>0,null,{timeout:180000});const load=Date.now()-t0;
 await p.waitForFunction(()=>typeof s!=='undefined'&&document.querySelector('#view')&&document.querySelector('#view').children.length>0&&!document.documentElement.dataset.boot,null,{timeout:180000});const usable=Date.now()-t0;
 const lt=await p.evaluate(()=>window.__lt||[]);const out={label,bytes,reqs,dcl,load,usable,longTasks:lt.length,longMs:Math.round(lt.reduce((a,b)=>a+b,0))};await p.close();return out}
const cold=[],warm=[];
try{for(let i=0;i<RUNS;i++){const ctx=await br.newContext({viewport:{width:390,height:844},deviceScaleFactor:2,isMobile:true,hasTouch:true});cold.push(await run(ctx,'fria '+(i+1)));warm.push(await run(ctx,'quente '+(i+1)));await ctx.close()}}finally{await br.close();srv.close()}
const row=r=>`| ${r.label} | ${(r.bytes/1048576).toFixed(2)} MB | ${r.reqs} | ${(r.dcl/1000).toFixed(1)} s | ${(r.load/1000).toFixed(1)} s | ${(r.usable/1000).toFixed(1)} s | ${r.longTasks} (${r.longMs} ms) |`;
const summ=(a,n)=>`| **mediana ${n}** | ${(med(a.map(x=>x.bytes))/1048576).toFixed(2)} MB | ${med(a.map(x=>x.reqs))} | ${(med(a.map(x=>x.dcl))/1000).toFixed(1)} s | ${(med(a.map(x=>x.load))/1000).toFixed(1)} s | ${(med(a.map(x=>x.usable))/1000).toFixed(1)} s | ${med(a.map(x=>x.longTasks))} (${med(a.map(x=>x.longMs))} ms) |`;
const md=`## Medição ${THR?'(4G lento + CPU 4x)':'(sem limitação, referência)'}\n\n| Visita | Transferido | Requisições | DOMContentLoaded | load | Tela utilizável | Long tasks (>50 ms) |\n|---|---|---|---|---|---|---|\n${[...cold,...warm].map(row).join('\n')}\n${summ(cold,'fria')}\n${summ(warm,'quente')}\n`;
console.log(md);if(arg('--md'))await writeFile(arg('--md'),md);
