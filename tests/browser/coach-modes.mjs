import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {join,extname,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
const dist=resolve(process.argv[2]||'dist'),exe=process.env.NEXUS_BROWSER;
if(!exe){console.log('coach-modes: sem NEXUS_BROWSER, pulado');process.exit(0)}
const {chromium}=await import(process.env.NEXUS_PLAYWRIGHT?pathToFileURL(resolve(process.env.NEXUS_PLAYWRIGHT)).href:'playwright-core');
const MIME={'.html':'text/html','.js':'text/javascript','.css':'text/css','.png':'image/png','.webp':'image/webp','.json':'application/json','.svg':'image/svg+xml'};
const srv=createServer(async(q,r)=>{try{const u=decodeURIComponent(q.url.split('?')[0]);const f=join(dist,u==='/'?'index.html':u);if(!resolve(f).startsWith(dist)){r.writeHead(403);return r.end()}
 const b=await readFile(f);r.writeHead(200,{'content-type':MIME[extname(f)]||'application/octet-stream'});r.end(b)}catch(e){r.writeHead(404);r.end()}});
await new Promise(ok=>srv.listen(0,'127.0.0.1',ok));
const base='http://127.0.0.1:'+srv.address().port+'/',br=await chromium.launch({executablePath:exe,headless:true}),errs=[];
const open=async()=>{const p=await (await br.newContext({viewport:{width:1280,height:800}})).newPage();p.on('pageerror',e=>errs.push(e.message));await p.goto(base+'?start=paiN%20Gaming&tutorial=off',{waitUntil:'load'});await p.waitForSelector('#nav button[data-id="home"]',{state:'attached'});return p};
const pause=async(p,label)=>{await p.waitForSelector('#domArenaScore',{timeout:15000});if(await p.locator('[data-a="daspeed"][data-id="8"]').count())await p.click('[data-a="daspeed"][data-id="8"]');await p.waitForSelector('#domArenaCoach',{timeout:90000});
 const t=await p.evaluate(()=>Math.floor(window.NexusArena.state().t/60));assert.equal(t,10,label+': pauses at minute 10');await p.click('[data-a="dacoach"][data-id="scaling"]');await p.waitForSelector('#domArenaCoach',{state:'detached'});console.log(label,'pause ok')};
try{
 let p=await open();await p.evaluate(()=>{E.autoLine(s);save();go('pickban')});await p.click('[data-a="pbstart"][data-id="blue"]');await p.waitForTimeout(500);await p.click('[data-a="pbauto"]');await p.click('[data-a="pbarena"]',{timeout:30000});
 const n=await p.evaluate(()=>({h:s.history.length,g:s.wins+s.losses}));await pause(p,'carreira');
 const a=await p.evaluate(()=>({h:s.history.length,g:s.wins+s.losses,c:s.history[0].report.coach?.length||0}));assert.equal(a.h,n.h,'still one match');assert.equal(a.g,n.g);assert.equal(a.c,1,'instruction recorded');
 await p.close();
 p=await open();await p.evaluate(()=>go('challenges'));await p.click('[data-a="chplay"]');await pause(p,'desafio');await p.close();
 // if the career changed after the match started, no pause (nothing can be lost)
 p=await open();await p.evaluate(()=>{E.autoLine(s);save();go('pickban')});await p.click('[data-a="pbstart"][data-id="blue"]');await p.waitForTimeout(500);await p.click('[data-a="pbauto"]');await p.click('[data-a="pbarena"]',{timeout:30000});
 await p.waitForSelector('#domArenaScore');await p.waitForTimeout(300);await p.evaluate(()=>{s.money+=1;save();window.NexusArena.seek(10*60+30)});await p.waitForTimeout(1200);assert.equal(await p.locator('#domArenaCoach').count(),0,'changed career: no pause');await p.close();
 assert.deepEqual(errs,[],'page errors');console.log('coach-modes: ok');
}finally{await br.close();srv.close()}
