// P1-1 (MSG-101): the toast must not be covered by the tutorial chip ("Continuar tutorial") nor by the "?" button. Real hit-test at the toast center and corners.
//   NEXUS_BROWSER="<edge/chrome>" node tests/browser/toast-not-covered.mjs dist
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {join,extname,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
const dist=resolve(process.argv[2]||'dist'),exe=process.env.NEXUS_BROWSER;
if(!exe){console.log('toast-not-covered: sem NEXUS_BROWSER, pulado');process.exit(0)}
const {chromium}=await import(process.env.NEXUS_PLAYWRIGHT?pathToFileURL(resolve(process.env.NEXUS_PLAYWRIGHT)).href:'playwright-core');
const MIME={'.html':'text/html','.js':'text/javascript','.css':'text/css','.png':'image/png','.webp':'image/webp','.json':'application/json','.svg':'image/svg+xml'};
const srv=createServer(async(q,r)=>{try{const u=decodeURIComponent(q.url.split('?')[0]);const f=join(dist,u==='/'?'index.html':u);if(!resolve(f).startsWith(dist)){r.writeHead(403);return r.end()}
 const b=await readFile(f);r.writeHead(200,{'content-type':MIME[extname(f)]||'application/octet-stream'});r.end(b)}catch(e){r.writeHead(404);r.end()}});
await new Promise(ok=>srv.listen(0,'127.0.0.1',ok));
const base='http://127.0.0.1:'+srv.address().port+'/',br=await chromium.launch({executablePath:exe,headless:true}),errs=[];
const covered=()=>{const t=document.getElementById('toast');if(!t||getComputedStyle(t).display==='none')return 'toast oculto';const r=t.getBoundingClientRect(),bad=[];
 for(const [x,y] of [[.5,.5],[.1,.2],[.9,.2],[.1,.8],[.9,.8]]){const e=document.elementFromPoint(r.x+r.width*x,r.y+r.height*y);if(e&&!t.contains(e)&&e!==t)bad.push((e.className||e.tagName)+'')}return bad};
try{
 const p=await (await br.newContext({viewport:{width:1280,height:800}})).newPage();p.on('pageerror',e=>errs.push(e.message));
 await p.goto(base+'?start=paiN%20Gaming',{waitUntil:'load'});await p.waitForSelector('#nav button[data-id="home"]');
 // 1) with the chip (tutorial started then skipped)
 await p.evaluate(()=>window.nexusTutorial.start());await p.waitForSelector('.tut-card',{timeout:4000});await p.keyboard.press('Escape');await p.waitForSelector('.tut-chip',{timeout:3000});
 await p.evaluate(()=>toast('Teste do aviso sobre o chip'));await p.waitForTimeout(200);
 const a=await p.evaluate(covered);assert.deepEqual(a,[],'toast coberto com o chip: '+JSON.stringify(a));
 // 2) with the "?" button only
 await p.click('[data-tut="dismiss"]');await p.waitForSelector('.tut-q',{timeout:3000});await p.evaluate(()=>toast('Teste do aviso sobre o ?'));await p.waitForTimeout(200);
 const b=await p.evaluate(covered);assert.deepEqual(b,[],'toast coberto com o botão ?: '+JSON.stringify(b));
 assert.deepEqual(errs,[]);console.log('toast-not-covered: ok');
}finally{await br.close();srv.close()}
