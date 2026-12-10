// P1-16 (MSG-105) in a real browser: simulating with the interactive draft open stops with its own reason and offers "Ir ao draft" (no engine error).
//   NEXUS_BROWSER="<edge/chrome>" node tests/browser/sim-draft-button.mjs dist
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {join,extname,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
const dist=resolve(process.argv[2]||'dist'),exe=process.env.NEXUS_BROWSER;
if(!exe){console.log('sim-draft-button: sem NEXUS_BROWSER, pulado');process.exit(0)}
const {chromium}=await import(process.env.NEXUS_PLAYWRIGHT?pathToFileURL(resolve(process.env.NEXUS_PLAYWRIGHT)).href:'playwright-core');
const MIME={'.html':'text/html','.js':'text/javascript','.css':'text/css','.png':'image/png','.webp':'image/webp','.json':'application/json','.svg':'image/svg+xml'};
const srv=createServer(async(q,r)=>{try{const u=decodeURIComponent(q.url.split('?')[0]);const f=join(dist,u==='/'?'index.html':u);if(!resolve(f).startsWith(dist)){r.writeHead(403);return r.end()}
 const b=await readFile(f);r.writeHead(200,{'content-type':MIME[extname(f)]||'application/octet-stream'});r.end(b)}catch(e){r.writeHead(404);r.end()}});
await new Promise(ok=>srv.listen(0,'127.0.0.1',ok));
const base='http://127.0.0.1:'+srv.address().port+'/',br=await chromium.launch({executablePath:exe,headless:true}),errs=[];
try{
 const p=await (await br.newContext({viewport:{width:1280,height:800}})).newPage();p.on('pageerror',e=>errs.push(e.message));
 await p.goto(base+'?start=paiN%20Gaming&tutorial=off',{waitUntil:'load'});await p.waitForSelector('#nav button[data-id="home"]');
 const err=await p.evaluate(()=>{NexusEngine.autoLine(s);const e=NexusEngine.phaseStart(s);save();return e||''});assert.equal(err,'','draft alternado abre');
 await p.evaluate(()=>go('staff'));await p.waitForSelector('[data-a="smgo"][data-id="match"]');
 await p.click('[data-a="smgo"][data-id="match"]');await p.waitForSelector('[data-a="go"][data-id="pickban"]',{timeout:20000});
 const txt=await p.locator('.sm-card',{hasText:'Última simulação'}).first().innerText();
 assert.match(txt,/Draft alternado em andamento/i);assert.ok(!/Erro do motor/i.test(txt),'não é erro do motor: '+txt.slice(0,200));
 await p.click('.sm-card [data-a="go"][data-id="pickban"]');await p.waitForTimeout(500);
 assert.equal(await p.evaluate(()=>page),'pickban','o botão leva ao draft');
 assert.deepEqual(errs,[]);console.log('sim-draft-button: ok');
}finally{await br.close();srv.close()}
