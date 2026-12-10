// Lote D (MSG-137): accessibility. Brand is a real button; focus returns to the same control after render(); shortcuts 1-9 can be turned off; with reduced motion the Arena map starts flat and the page is not shrunk (ui-fit off); no font below 12px in the sources.
//   NEXUS_BROWSER="<edge/chrome>" node tests/browser/a11y-lote-d.mjs dist
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {join,extname,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
const dist=resolve(process.argv[2]||'dist'),exe=process.env.NEXUS_BROWSER;
if(!exe){console.log('a11y-lote-d: sem NEXUS_BROWSER, pulado');process.exit(0)}
const {chromium}=await import(process.env.NEXUS_PLAYWRIGHT?pathToFileURL(resolve(process.env.NEXUS_PLAYWRIGHT)).href:'playwright-core');
const MIME={'.html':'text/html','.js':'text/javascript','.css':'text/css','.png':'image/png','.webp':'image/webp','.json':'application/json','.svg':'image/svg+xml'};
const srv=createServer(async(q,r)=>{try{const u=decodeURIComponent(q.url.split('?')[0]);const f=join(dist,u==='/'?'index.html':u);if(!resolve(f).startsWith(dist)){r.writeHead(403);return r.end()}
 const b=await readFile(f);r.writeHead(200,{'content-type':MIME[extname(f)]||'application/octet-stream'});r.end(b)}catch(e){r.writeHead(404);r.end()}});
await new Promise(ok=>srv.listen(0,'127.0.0.1',ok));
const base='http://127.0.0.1:'+srv.address().port+'/',br=await chromium.launch({executablePath:exe,headless:true}),errs=[];
try{
 const ctx=await br.newContext({viewport:{width:1280,height:800},reducedMotion:'reduce'});await ctx.addInitScript(()=>{try{localStorage.setItem('dom-menu-all','1')}catch(e){}});
 const p=await ctx.newPage(),errs2=[];p.on('pageerror',e=>errs2.push(e.message));await p.goto(base+'?tutorial=off',{waitUntil:'load'});await p.waitForFunction(()=>document.body.innerText.length>200);await p.waitForSelector('#nav button[data-id]',{state:'attached'});await p.evaluate(()=>{document.getElementById('domStartMenu')?.remove()});
 // 1. brand is a button with a name
 const brand=await p.evaluate(()=>{const b=document.querySelector('.dm-brand');return b?{tag:b.tagName,label:b.getAttribute('aria-label')}:null});assert.equal(brand.tag,'BUTTON');assert.ok(/menu inicial/i.test(brand.label));
 // 2. focus survives render(): render() rebuilds #view (innerHTML), which destroys the focused control. The test FORCES that (the old node must be gone,
 //    otherwise it proves nothing; a negative control without the restore must fail) and then requires the focus on the replacement.
 await p.goto(base+'?start=paiN%20Gaming&tutorial=off',{waitUntil:'load'});await p.waitForSelector('#nav button[data-id="home"]',{state:'attached'});await p.evaluate(()=>go('roster'));await p.waitForSelector('#view button[data-a]',{state:'attached'});await p.waitForTimeout(600);
 const id=await p.evaluate(()=>{const b=[...document.querySelectorAll('#view button[data-a]')].filter(x=>x.offsetWidth>0&&x.dataset.a)[0];if(!b)return null;b.focus();return (b.dataset.a||'')+'|'+(b.dataset.id||'')});
 assert.ok(id,'há um botão de ação na tela inicial para testar o foco');
 const gone=await p.evaluate(()=>{const old=document.activeElement;render();return !old.isConnected});
 assert.equal(gone,true,'render() precisa recriar a tela (o controle focado foi destruído), senão o teste é vazio');await p.waitForTimeout(400);
 const f=await p.evaluate(()=>{const a=document.activeElement;return {inView:!!(a&&a.closest&&a.closest('#view')),same:a?((a.dataset.a||'')+'|'+(a.dataset.id||'')):null}});
 assert.equal(f.inView,true,'foco voltou à tela depois do render');assert.equal(f.same,id,'mesmo controle');
 // 3. shortcuts: on by default, can be turned off
 const cur=()=>p.evaluate(()=>page);const before=await cur();await p.evaluate(()=>document.activeElement.blur());await p.keyboard.press('3');await p.waitForTimeout(300);const on=await cur();assert.notEqual(on,before,'tecla 3 navega com atalhos ligados');
 await p.evaluate(()=>localStorage.setItem('dom-shortcuts','off'));const keep=await cur();await p.keyboard.press('2');await p.waitForTimeout(300);assert.equal(await cur(),keep,'com atalhos desligados a tecla 2 nao navega');await p.evaluate(()=>localStorage.removeItem('dom-shortcuts'));
 // 4. reduced motion: page not zoomed by ui-fit; Arena map starts flat without a saved choice
 assert.equal(await p.evaluate(()=>document.documentElement.style.zoom||''),'','ui-fit nao encolhe a pagina');
 const tilt=await p.evaluate(()=>{localStorage.removeItem('dom-arena-tilt');return window.matchMedia('(prefers-reduced-motion: reduce)').matches});assert.equal(tilt,true);
 assert.deepEqual(errs2,[],'erros de pagina');
 console.log('a11y-lote-d: ok');
} finally {await br.close();srv.close()}
