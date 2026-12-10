// M9: the draft search renders once per pause in typing, not once per key; focus and caret survive. Real browser.
//   NEXUS_BROWSER="<edge/chrome>" node tests/browser/draft-search-debounce.mjs dist
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {join,extname,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
const dist=resolve(process.argv[2]||'dist'),exe=process.env.NEXUS_BROWSER;
if(!exe){console.log('draft-search-debounce: sem NEXUS_BROWSER, pulado');process.exit(0)}
const {chromium}=await import(process.env.NEXUS_PLAYWRIGHT?pathToFileURL(resolve(process.env.NEXUS_PLAYWRIGHT)).href:'playwright-core');
const MIME={'.html':'text/html','.js':'text/javascript','.css':'text/css','.png':'image/png','.webp':'image/webp','.json':'application/json','.svg':'image/svg+xml'};
const srv=createServer(async(q,r)=>{try{const u=decodeURIComponent(q.url.split('?')[0]);const f=join(dist,u==='/'?'index.html':u);if(!resolve(f).startsWith(dist)){r.writeHead(403);return r.end()}
 const b=await readFile(f);r.writeHead(200,{'content-type':MIME[extname(f)]||'application/octet-stream'});r.end(b)}catch(e){r.writeHead(404);r.end()}});
await new Promise(ok=>srv.listen(0,'127.0.0.1',ok));
const base='http://127.0.0.1:'+srv.address().port+'/',br=await chromium.launch({executablePath:exe,headless:true}),errs=[];
try{
 const p=await (await br.newContext({viewport:{width:1280,height:800}})).newPage();p.on('pageerror',e=>errs.push(e.message));
 await p.goto(base+'?start=paiN%20Gaming&tutorial=off',{waitUntil:'load'});await p.waitForSelector('#nav button[data-id="home"]');
 await p.evaluate(()=>{E.autoLine(s);render()});await p.evaluate(()=>go('pickban'));await p.waitForTimeout(700);
 const start=await p.evaluate(()=>{const i=E.phaseInfo(s);return i&&!i.done});
 if(!start){await p.evaluate(()=>{E.phaseStart(s,'blue');render()});await p.waitForTimeout(500)}
 await p.waitForSelector('#pbsearch');
 await p.evaluate(()=>{window.__r=0;const o=window.render;window.render=function(){window.__r++;return o.apply(this,arguments)}});
 await p.click('#pbsearch');await p.keyboard.type('ahri',{delay:20});
 const during=await p.evaluate(()=>window.__r);
 await p.waitForTimeout(500);
 const r=await p.evaluate(()=>{const e=document.getElementById('pbsearch');return {renders:window.__r,focused:document.activeElement===e,val:e&&e.value,caret:e&&e.selectionStart}});
 assert.ok(r.renders<=2,'4 teclas rápidas = no máximo 2 renders: '+JSON.stringify({during,...r}));assert.ok(r.renders>=1,'renderizou depois da pausa');
 assert.equal(r.focused,true,'foco voltou à busca');assert.equal(r.val,'ahri');assert.equal(r.caret,4,'cursor no fim');
 assert.deepEqual(errs,[]);console.log('draft-search-debounce: ok '+JSON.stringify(r));
} finally{await br.close();srv.close()}
