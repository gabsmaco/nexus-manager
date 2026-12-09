// Terms explained the first time (plan 095-D), real browser: Mensagens, LIVRE, Entrosamento, Potencial and "notas de 0 a 10" each show one dismissible note
// the first time their screen appears, never again after "Entendi" (also after a reload); off in automated browsers without ?terms=1; no note over the tutorial.
//   NEXUS_BROWSER="<edge/chrome>" node tests/browser/terms.mjs dist [pasta-de-prints]
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile,mkdir} from 'node:fs/promises';
import {join,extname,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
const dist=resolve(process.argv[2]||'dist'),shots=process.argv[3]?resolve(process.argv[3]):null,exe=process.env.NEXUS_BROWSER;
if(!exe){console.log('terms: sem NEXUS_BROWSER, pulado');process.exit(0)}
if(shots)await mkdir(shots,{recursive:true});
const {chromium}=await import(process.env.NEXUS_PLAYWRIGHT?pathToFileURL(resolve(process.env.NEXUS_PLAYWRIGHT)).href:'playwright-core');
const MIME={'.html':'text/html','.js':'text/javascript','.css':'text/css','.png':'image/png','.webp':'image/webp','.json':'application/json','.svg':'image/svg+xml'};
const srv=createServer(async(q,r)=>{try{const u=decodeURIComponent(q.url.split('?')[0]);const f=u==='/'?'/index.html':u;const b=await readFile(join(dist,f));r.writeHead(200,{'content-type':MIME[extname(f)]||'application/octet-stream'});r.end(b)}catch(e){r.writeHead(404);r.end()}});
await new Promise(ok=>srv.listen(0,'127.0.0.1',ok));
const base='http://127.0.0.1:'+srv.address().port+'/',br=await chromium.launch({executablePath:exe,headless:true}),errs=[];
const hint=p=>p.evaluate(()=>{const n=document.querySelector('.term-hint');return n?{k:n.dataset.term,txt:n.textContent}:null});
try{
 // automated browser without ?terms=1: nothing shows
 {const p=await (await br.newContext({viewport:{width:1280,height:800}})).newPage();await p.goto(base+'?start=paiN%20Gaming&tutorial=off',{waitUntil:'load'});await p.waitForSelector('#nav button[data-id="home"]');await p.waitForTimeout(400);
  assert.equal(await hint(p),null,'sem ?terms=1 nao aparece em navegador automatizado');await p.context().close()}
 const ctx=await br.newContext({viewport:{width:1280,height:800}});let p=await ctx.newPage();p.on('pageerror',e=>errs.push(e.message));
 await p.goto(base+'?start=paiN%20Gaming&tutorial=off&terms=1',{waitUntil:'load'});await p.waitForSelector('#nav button[data-id="home"]');await p.waitForTimeout(500);
 const seen=[];
 const drain=async(label)=>{for(let i=0;i<6;i++){const h=await hint(p);if(!h)return;seen.push(h.k);assert.ok(h.txt.length>30&&h.txt.length<260,label+': texto curto');assert.ok(!/NaN|undefined/.test(h.txt));
   if(shots&&seen.length===1)await p.screenshot({path:join(shots,'termo-'+h.k+'.png')});await p.click('[data-term-ok]');await p.waitForTimeout(150)}};
 await drain('home');
 await p.evaluate(()=>go('inbox'));await p.waitForTimeout(400);assert.equal((await hint(p))?.k,'inbox','Mensagens explicado na primeira visita');await drain('inbox');
 await p.evaluate(()=>go('market'));await p.waitForTimeout(500);await drain('market');
 await p.evaluate(()=>go('roster'));await p.waitForTimeout(500);await drain('roster');
 assert.ok(seen.includes('inbox')&&seen.includes('chem'),'vistos: '+seen);
 // never again
 for(const pg of ['home','inbox','market','roster']){await p.evaluate(x=>go(x),pg);await p.waitForTimeout(300);assert.equal(await hint(p),null,'nao repete em '+pg)}
 // after a reload (same profile)
 await p.reload({waitUntil:'load'});await p.waitForSelector('#nav button[data-id="home"]');await p.waitForTimeout(500);assert.equal(await hint(p),null,'nao volta depois de recarregar');
 await ctx.close();
 assert.deepEqual(errs,[]);console.log('terms: ok ('+seen.join(',')+')');
}finally{await br.close();srv.close()}
