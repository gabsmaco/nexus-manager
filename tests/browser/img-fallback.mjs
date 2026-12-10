// Image fallbacks without inline handlers (plan 095-F), real browser: data-err="rm" removes a failed image, data-err="pf" calls photoFail; the Content-Security-Policy
// of the page (if any) reports no inline-script violation while the app renders.
//   NEXUS_BROWSER="<edge/chrome>" node tests/browser/img-fallback.mjs dist
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {join,extname,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
const dist=resolve(process.argv[2]||'dist'),exe=process.env.NEXUS_BROWSER;
if(!exe){console.log('img-fallback: sem NEXUS_BROWSER, pulado');process.exit(0)}
const {chromium}=await import(process.env.NEXUS_PLAYWRIGHT?pathToFileURL(resolve(process.env.NEXUS_PLAYWRIGHT)).href:'playwright-core');
const MIME={'.html':'text/html','.js':'text/javascript','.css':'text/css','.png':'image/png','.webp':'image/webp','.json':'application/json','.svg':'image/svg+xml'};
const srv=createServer(async(q,r)=>{try{const u=decodeURIComponent(q.url.split('?')[0]);const f=u==='/'?'/index.html':u;const b=await readFile(join(dist,f));r.writeHead(200,{'content-type':MIME[extname(f)]||'application/octet-stream'});r.end(b)}catch(e){r.writeHead(404);r.end()}});
await new Promise(ok=>srv.listen(0,'127.0.0.1',ok));
const base='http://127.0.0.1:'+srv.address().port+'/',br=await chromium.launch({executablePath:exe,headless:true}),errs=[];
try{
 const p=await (await br.newContext({viewport:{width:1280,height:800}})).newPage();p.on('pageerror',e=>errs.push(e.message));
 await p.goto(base+'?start=paiN%20Gaming&tutorial=off',{waitUntil:'load'});await p.waitForSelector('#nav button[data-id="home"]');
 const r=await p.evaluate(async()=>{let called=0;const orig=window.photoFail;window.photoFail=i=>{called++;i.dataset.hit='1'};
  const box=document.createElement('div');document.body.appendChild(box);box.innerHTML='<img id="a" data-err="rm" src="nao-existe-1.png"><img id="b" data-err="pf" src="nao-existe-2.png"><img id="c" src="nao-existe-3.png">';
  await new Promise(r=>setTimeout(r,800));const out={a:!!document.getElementById('a'),b:!!document.getElementById('b'),bHit:document.getElementById('b')?.dataset.hit,c:!!document.getElementById('c'),called};window.photoFail=orig;box.remove();return out});
 assert.equal(r.a,false,'data-err=rm remove a imagem quebrada');assert.equal(r.bHit,'1','data-err=pf chama photoFail');assert.equal(r.c,true,'sem data-err nada acontece');
 // the real portraits/crests use it: no inline onerror anywhere in the rendered DOM
 assert.equal(await p.evaluate(()=>document.querySelectorAll('[onerror],[onclick],[onload]').length),0,'nenhum atributo inline no DOM');
 assert.deepEqual(errs,[]);console.log('img-fallback: ok');
}finally{await br.close();srv.close()}
