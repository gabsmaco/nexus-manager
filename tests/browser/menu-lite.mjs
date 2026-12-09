// Staged menu + Portuguese file button (plan 095-C), real browser: a young career shows Central, Elenco, Mercado, Partida, Temporada, Ultimate, Mensagens,
// Configurações and "Mais"; "Mais" opens everything for the session; "Mostrar o menu completo" persists; after 3 played matches the menu is complete;
// the tutorial shows everything while open; the native file input is replaced by "Escolher arquivo" without breaking the change event.
//   NEXUS_BROWSER="<edge/chrome>" node tests/browser/menu-lite.mjs dist [pasta-de-prints]
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile,mkdir} from 'node:fs/promises';
import {join,extname,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
const dist=resolve(process.argv[2]||'dist'),shots=process.argv[3]?resolve(process.argv[3]):null,exe=process.env.NEXUS_BROWSER;
if(!exe){console.log('menu-lite: sem NEXUS_BROWSER, pulado');process.exit(0)}
if(shots)await mkdir(shots,{recursive:true});
const {chromium}=await import(process.env.NEXUS_PLAYWRIGHT?pathToFileURL(resolve(process.env.NEXUS_PLAYWRIGHT)).href:'playwright-core');
const MIME={'.html':'text/html','.js':'text/javascript','.css':'text/css','.png':'image/png','.webp':'image/webp','.json':'application/json','.svg':'image/svg+xml'};
const srv=createServer(async(q,r)=>{try{const u=decodeURIComponent(q.url.split('?')[0]);const f=u==='/'?'/index.html':u;const b=await readFile(join(dist,f));r.writeHead(200,{'content-type':MIME[extname(f)]||'application/octet-stream'});r.end(b)}catch(e){r.writeHead(404);r.end()}});
await new Promise(ok=>srv.listen(0,'127.0.0.1',ok));
const base='http://127.0.0.1:'+srv.address().port+'/',br=await chromium.launch({executablePath:exe,headless:true}),errs=[];
const visible=p=>p.evaluate(()=>[...document.querySelectorAll('#nav .nav[data-id]')].filter(b=>{const r=b.getBoundingClientRect();return r.width>0&&r.height>0&&getComputedStyle(b).display!=='none'}).map(b=>b.dataset.id));
const CORE=['home','roster','market','pickban','league','cards','inbox','settings'];
try{
 // 1) young career
 const ctx=await br.newContext({viewport:{width:1280,height:800}});let p=await ctx.newPage();p.on('pageerror',e=>errs.push(e.message));
 await p.goto(base+'?start=paiN%20Gaming&tutorial=off',{waitUntil:'load'});await p.waitForSelector('#nav button[data-id="home"]');await p.waitForTimeout(500);
 let v=await visible(p);assert.deepEqual(v.sort(),[...CORE].sort(),'so o essencial: '+v);
 assert.equal(await p.locator('#nav .dm-more').count(),1,'botao Mais');
 if(shots)await p.screenshot({path:join(shots,'menu-escalonado-desktop.png')});
 // hidden pages stay reachable
 await p.evaluate(()=>go('staff'));await p.waitForTimeout(300);assert.ok(await p.evaluate(()=>page==='staff'),'go() ainda abre telas fora do menu');
 // 2) Mais
 await p.click('#nav .dm-more');await p.waitForTimeout(200);v=await visible(p);assert.ok(v.length>CORE.length,'Mais abre tudo: '+v.length);assert.equal(await p.locator('#nav .dm-more').count(),0);
 // 3) persistent setting (fresh context so the session flag is gone)
 await ctx.close();const c2=await br.newContext({viewport:{width:1280,height:800}});p=await c2.newPage();p.on('pageerror',e=>errs.push(e.message));
 await p.goto(base+'?start=paiN%20Gaming&tutorial=off',{waitUntil:'load'});await p.waitForSelector('#nav button[data-id="home"]');await p.waitForTimeout(400);
 assert.deepEqual((await visible(p)).sort(),[...CORE].sort());
 await p.evaluate(()=>go('settings'));await p.waitForTimeout(400);
 await p.evaluate(()=>{const o=[...document.querySelectorAll('section.panel.org')].find(x=>x.querySelector('#menuall'));if(o)o.open=true;const e=document.getElementById('menuall');e.click()});await p.waitForTimeout(300);
 assert.ok((await visible(p)).length>CORE.length,'Mostrar o menu completo');
 assert.equal(await p.evaluate(()=>localStorage.getItem('dom-menu-all')),'1');
 await p.evaluate(()=>{document.getElementById('menuall').click()});await p.waitForTimeout(300);assert.deepEqual((await visible(p)).sort(),[...CORE].sort(),'desmarcar volta ao essencial');
 // 4) 3 played matches -> complete
 await p.evaluate(()=>{s.history=[{win:true,kills:1,enemy:0,opponent:'X'},{win:false,kills:0,enemy:1,opponent:'Y'},{win:true,kills:2,enemy:1,opponent:'Z'}];render()});await p.waitForTimeout(300);
 assert.ok((await visible(p)).length>CORE.length,'apos 3 partidas o menu completo');
 await c2.close();
 // 5) tutorial shows everything
 const c3=await br.newContext({viewport:{width:1280,height:800}});p=await c3.newPage();p.on('pageerror',e=>errs.push(e.message));
 await p.goto(base+'?start=paiN%20Gaming&tutorial=1',{waitUntil:'load'});await p.waitForSelector('.tut-card',{timeout:8000});await p.waitForTimeout(300);
 assert.ok((await visible(p)).length>CORE.length,'tutorial mostra o menu inteiro');await c3.close();
 // 6) file button in Portuguese (Settings has two visible file inputs), change event intact
 {const c5=await br.newContext({viewport:{width:1280,height:800}}),q=await c5.newPage();q.on('pageerror',e=>errs.push(e.message));
  await q.goto(base+'?start=paiN%20Gaming&tutorial=off',{waitUntil:'load'});await q.waitForSelector('#nav button[data-id="home"]');await q.evaluate(()=>go('settings'));await q.waitForTimeout(600);
  const f=await q.evaluate(()=>[...document.querySelectorAll('.fp')].map(x=>({b:x.querySelector('.fp-btn').textContent,st:x.querySelector('.fp-st').textContent,id:x.querySelector('input[type=file]').id})));
  assert.ok(f.length>=2,'dois inputs traduzidos: '+JSON.stringify(f));for(const x of f){assert.match(x.b,/^Escolher arquivo/);assert.equal(x.st,'Nenhum arquivo escolhido')}
  // an input added later (no app handler) is picked up by the observer and reports the chosen file
  await q.evaluate(()=>{const i=document.createElement('input');i.type='file';i.id='zz';document.body.appendChild(i)});await q.waitForTimeout(300);
  await q.setInputFiles('#zz',{name:'ref.json',mimeType:'application/json',buffer:Buffer.from('[]')});await q.waitForTimeout(300);
  assert.equal(await q.evaluate(()=>document.getElementById('zz').closest('.fp').querySelector('.fp-st').textContent),'ref.json');
  assert.equal(await q.evaluate(()=>[...document.querySelectorAll('input[type=file]:not([hidden])')].filter(i=>!i.closest('.fp')).length),0,'nenhum input nativo sem traducao');await c5.close()}
 // 6b) first screen
 const c4=await br.newContext({viewport:{width:1280,height:800}});p=await c4.newPage();p.on('pageerror',e=>errs.push(e.message));
 await p.goto(base+'?tutorial=off',{waitUntil:'load'});await p.waitForSelector('.nc',{timeout:8000});await p.waitForTimeout(500);
 const fp=await p.evaluate(()=>[...document.querySelectorAll('.fp')].map(x=>({b:x.querySelector('.fp-btn')?.textContent,st:x.querySelector('.fp-st')?.textContent,hasInput:!!x.querySelector('input[type=file]')})));
 if(fp.length){assert.equal(fp[0].b,'Escolher arquivo');assert.equal(fp[0].st,'Nenhum arquivo escolhido');assert.ok(fp[0].hasInput);
  await p.setInputFiles('.fp input[type=file]',{name:'meu-save.json',mimeType:'application/json',buffer:Buffer.from('{}')});await p.waitForTimeout(300);
  assert.equal(await p.textContent('.fp-st'),'meu-save.json');if(shots)await p.screenshot({path:join(shots,'arquivo-pt-desktop.png')})}
 else console.log('  (primeira tela sem input de arquivo visivel neste momento)');
 assert.equal(await p.evaluate(()=>[...document.querySelectorAll('input[type=file]:not([hidden])')].filter(i=>!i.closest('.fp')).length),0,'nenhum input nativo sem tradução');
 await c4.close();
 assert.deepEqual(errs,[]);console.log('menu-lite: ok');
}finally{await br.close();srv.close()}
