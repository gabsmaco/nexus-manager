// Salas tell the real server state (plan 095-E), real browser: no API configured -> "ainda nao configurado"; API configured and /health fails -> "desligado ou
// inacessivel"; /health answers but the web build keeps the online rooms off -> "responde, mas ... nao estao habilitadas". Never claims to be online.
//   NEXUS_BROWSER="<edge/chrome>" node tests/browser/rooms-honest.mjs dist [pasta-de-prints]
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile,mkdir} from 'node:fs/promises';
import {join,extname,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
const dist=resolve(process.argv[2]||'dist'),shots=process.argv[3]?resolve(process.argv[3]):null,exe=process.env.NEXUS_BROWSER;
if(!exe){console.log('rooms-honest: sem NEXUS_BROWSER, pulado');process.exit(0)}
if(shots)await mkdir(shots,{recursive:true});
const {chromium}=await import(process.env.NEXUS_PLAYWRIGHT?pathToFileURL(resolve(process.env.NEXUS_PLAYWRIGHT)).href:'playwright-core');
const MIME={'.html':'text/html','.js':'text/javascript','.css':'text/css','.png':'image/png','.webp':'image/webp','.json':'application/json','.svg':'image/svg+xml'};
const srv=createServer(async(q,r)=>{try{const u=decodeURIComponent(q.url.split('?')[0]);const f=u==='/'?'/index.html':u;const b=await readFile(join(dist,f));r.writeHead(200,{'content-type':MIME[extname(f)]||'application/octet-stream'});r.end(b)}catch(e){r.writeHead(404);r.end()}});
await new Promise(ok=>srv.listen(0,'127.0.0.1',ok));
// a non-local host name (like the beta's) mapped to the local test server: rooms-http.js only activates on localhost, exactly as on the beta
const port=srv.address().port,base='http://beta.test:'+port+'/',br=await chromium.launch({executablePath:exe,headless:true,args:['--host-resolver-rules=MAP beta.test 127.0.0.1']}),errs=[];
const banner=async(mode,name)=>{
 const ctx=await br.newContext({viewport:{width:1280,height:800}}),p=await ctx.newPage();p.on('pageerror',e=>errs.push(e.message));
 if(mode!=='none'){await p.route('**/rooms-config.js',r=>r.fulfill({contentType:'text/javascript',body:'window.NEXUS_ROOMS_API="/api";window.NEXUS_ROOMS_LAB=false;window.NEXUS_ROOMS_AUTH="convite";'}));
  await p.route('**/api/health',r=>mode==='up'?r.fulfill({contentType:'application/json',body:'{"ok":true,"schema":2}'}):r.abort())}
 await p.goto(base+'?start=paiN%20Gaming&tutorial=off',{waitUntil:'load'});await p.waitForSelector('#nav button[data-id="home"]');
 await p.evaluate(()=>go('rooms'));await p.waitForSelector('.rm-banner');await p.waitForTimeout(1500);
 const t=await p.textContent('.rm-banner');if(shots)await p.screenshot({path:join(shots,'salas-'+name+'.png')});await ctx.close();return t};
try{
 assert.match(await banner('none','sem-api'),/ainda não configurado/);
 const d=await banner('down','desligado');assert.match(d,/desligado ou inacessível/);assert.ok(!/online\./.test(d.replace('Nada aqui é simulado como online.','')),'nao promete online');
 const u=await banner('up','no-ar');assert.match(u,/responde, mas as salas online ainda não estão habilitadas/);
 assert.deepEqual(errs,[]);console.log('rooms-honest: ok');
}finally{await br.close();srv.close()}
