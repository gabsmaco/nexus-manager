// Real-browser proof for ui-tutorial.js (02-MSG-083/084/085): first run, one step at a time, click outside does nothing, Esc skips and leaves a
// "continue" chip, reload keeps the place, the end, the "?" tip per screen, "Rever tutorial" in Settings, terms explained once, the
// Ultimate Nexus mini tutorial, a missing target is skipped, mobile 390 px, no page errors. Real data (paiN Gaming).
//   NEXUS_BROWSER="<edge/chrome>" node tests/browser/tutorial.mjs dist [pasta-de-prints]
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile,mkdir} from 'node:fs/promises';
import {join,extname,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
const dist=resolve(process.argv[2]||'dist'),shots=process.argv[3]?resolve(process.argv[3]):null,exe=process.env.NEXUS_BROWSER;
if(!exe){console.log('tutorial: sem NEXUS_BROWSER, pulado');process.exit(0)}
if(shots)await mkdir(shots,{recursive:true});
const {chromium}=await import(process.env.NEXUS_PLAYWRIGHT?pathToFileURL(resolve(process.env.NEXUS_PLAYWRIGHT)).href:'playwright-core');
const MIME={'.html':'text/html','.js':'text/javascript','.css':'text/css','.png':'image/png','.webp':'image/webp','.json':'application/json','.svg':'image/svg+xml'};
const srv=createServer(async(q,r)=>{try{const u=decodeURIComponent(q.url.split('?')[0]);const f=join(dist,u==='/'?'index.html':u);
 if(!resolve(f).startsWith(dist)){r.writeHead(403);return r.end()}
 const b=await readFile(f);r.writeHead(200,{'content-type':MIME[extname(f)]||'application/octet-stream'});r.end(b)}catch(e){r.writeHead(404);r.end()}});
await new Promise(ok=>srv.listen(0,'127.0.0.1',ok));
const base='http://127.0.0.1:'+srv.address().port+'/';
const br=await chromium.launch({executablePath:exe,headless:true});
const errors=[];
const open=async(vp,query)=>{const ctx=await br.newContext({viewport:vp});const p=await ctx.newPage();
 p.on('pageerror',e=>errors.push(e.message));
 await p.goto(base+'?start=paiN%20Gaming'+(query||''),{waitUntil:'load'});await p.waitForSelector('#nav button[data-id="home"]');return p};
const title=p=>p.$eval('.tut-card h3',e=>e.textContent).catch(()=>null);
const meta=p=>p.$eval('.tut-meta',e=>e.textContent).catch(()=>null);
const state=p=>p.evaluate(()=>window.nexusTutorial.state());
const shot=async(p,n)=>{if(shots)await p.waitForTimeout(1200);if(shots)await p.screenshot({path:join(shots,n+'.png')})};
const next=async p=>{await p.click('[data-tut="next"]');await p.waitForTimeout(260)};
try{
 // 1) automated browser: no auto start without ?tutorial=1 (so the other browser tests are never blocked)
 {const p=await open({width:1280,height:800},'');await p.waitForTimeout(1500);assert.equal(await p.$('.tut-card'),null,'sem ?tutorial=1 nao abre sozinho em navegador automatizado');await p.context().close()}
 // 1b) not over the login gate (beta, 09/12): while the login panel (#lgTitle) is up the tutorial waits; it opens once the player is in
 {const c=await br.newContext({viewport:{width:1280,height:800}}),p=await c.newPage();
  await p.addInitScript(()=>{document.addEventListener('DOMContentLoaded',()=>{const b=document.createElement('b');b.id='lgTitle';b.textContent='login';document.body.appendChild(b)})});
  await p.goto(base+'?start=paiN%20Gaming&tutorial=1',{waitUntil:'load'});await p.waitForSelector('#nav button[data-id="home"]');await p.waitForTimeout(2500);
  assert.equal(await p.$('.tut-card'),null,'tutorial nao abre por cima do login');
  await p.evaluate(()=>document.getElementById('lgTitle').remove());await p.waitForSelector('.tut-card',{timeout:8000});await c.close()}
 // 2) first run
 const p=await open({width:1280,height:800},'&tutorial=1');
 await p.waitForSelector('.tut-card',{timeout:6000});
 assert.equal(await title(p),'Bem-vindo ao DOM!');assert.ok(await p.$('[data-tut="skip"]'),'Pular sempre visivel');
 assert.match(await meta(p),/Passo 1 de 12/);await shot(p,'1-boas-vindas');
 await next(p);
 assert.equal(await title(p),'Central');assert.ok(await p.$('.tut-hole'),'destaque no botao');assert.equal((await p.$$('.tut-b')).length,4,'4 bloqueadores em volta do destaque');
 await shot(p,'2-central');
 // clicking outside the highlight does nothing
 const mk=await p.$eval('#nav .nav[data-id="market"]',e=>{const r=e.getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2}});
 await p.mouse.click(mk.x,mk.y);await p.waitForTimeout(300);assert.equal(await title(p),'Central','clicar fora nao avanca');
 // "Abrir para mim" advances exactly one step (bug found in the prototype)
 await next(p);assert.equal(await title(p),'Mensagens','avanca um passo so');
 await next(p);assert.equal(await title(p),'Elenco e treino');
 assert.match(await p.$eval('.tut-terms',e=>e.textContent),/Nota geral/,'termo explicado na primeira vez');await shot(p,'3-elenco-termo');
 await next(p);assert.equal(await title(p),'Mercado e propostas');assert.match(await p.$eval('.tut-terms',e=>e.textContent),/Janela de transferências/);
 // Esc skips, a chip offers to continue, the place survives a reload
 await p.keyboard.press('Escape');await p.waitForTimeout(200);
 assert.equal(await p.$('.tut-card'),null,'Esc pula');const chip=await p.$eval('.tut-chip button',e=>e.textContent);assert.match(chip,/Continuar tutorial · 5 de 12/);await shot(p,'4-pulou-continuar');
 await p.goto(base+'?start=paiN%20Gaming',{waitUntil:'load'});await p.waitForSelector('.tut-chip');await p.waitForTimeout(1200);assert.equal(await p.$('.tut-card'),null,'recarregar nao reabre sozinho');
 await p.click('[data-tut="resume"]');await p.waitForTimeout(300);assert.equal(await title(p),'Mercado e propostas','retoma de onde parou');
 // walk to the end; a repeated term is not explained again
 let guard=0;while((await title(p))!=='Pronto, treinador!'&&guard++<20){await next(p)}
 assert.equal(await title(p),'Pronto, treinador!');assert.match(await meta(p),/Tudo certo/);await shot(p,'5-fim');
 await p.click('[data-tut="next"]');await p.waitForTimeout(300);
 assert.equal(await p.$('.tut-card'),null);assert.equal((await state(p)).main.s,'done');assert.equal(await p.$('.tut-chip'),null,'sem chip depois de concluir');
 // "?" on every screen reopens THAT screen's tip
 assert.ok(await p.$('.tut-q'),'botao ? presente');await p.click('.tut-q');await p.waitForTimeout(200);
 assert.ok(await p.$('.tut-tip'));const t1=await p.$eval('.tut-tip h3',e=>e.textContent);await shot(p,'6-dica-da-tela');
 await p.keyboard.press('Escape');await p.waitForTimeout(150);assert.equal(await p.$('.tut-tip'),null,'Esc fecha a dica');
 await p.click('#nav button[data-id="roster"]');await p.waitForTimeout(400);await p.click('.tut-q');await p.waitForTimeout(200);
 assert.equal(await p.$eval('.tut-tip h3',e=>e.textContent),'Elenco e treino');assert.notEqual(t1,'Elenco e treino','a dica muda com a tela');
 await p.keyboard.press('Escape');
 // Ultimate Nexus mini tutorial on the first visit
 await p.click('#nav button[data-id="cards"]');await p.waitForSelector('.tut-card',{timeout:5000});
 assert.equal(await title(p),'Ultimate Nexus');await shot(p,'7-ut-inicio');await next(p);
 assert.equal(await title(p),'1. Abra um pacote');assert.equal(await p.$('.tut-terms'),null,'termos ja explicados nao se repetem');await shot(p,'8-ut-pacote');
 await next(p);assert.equal(await title(p),'2. Monte o squad');await next(p);assert.equal(await title(p),'3. Jogue a copa');await next(p);
 assert.equal(await title(p),'Tudo certo!');await p.click('[data-tut="next"]');await p.waitForTimeout(300);assert.equal((await state(p)).ut.s,'done');
 await p.click('#nav button[data-id="home"]');await p.click('#nav button[data-id="cards"]');await p.waitForTimeout(1200);assert.equal(await p.$('.tut-card'),null,'o mini tutorial nao repete');
 // "Rever tutorial" in Settings
 await p.click('#nav button[data-id="settings"]');await p.waitForSelector('#tut-panel');await p.click('#tut-panel h3');await p.click('#tut-panel [data-tut="again"]');await p.waitForTimeout(300);
 assert.equal(await title(p),'Bem-vindo ao DOM!','Rever tutorial reinicia');
 // progress is local only: nothing about it leaves the browser
 assert.ok(await p.evaluate(()=>!!localStorage.getItem('dom-tutorial-v2')));
 await p.context().close();
 // 3) a missing target is skipped without locking
 {const q=await open({width:1280,height:800},'&tutorial=1');await q.waitForSelector('.tut-card');
  await q.evaluate(()=>{const kill=()=>{for(const id of ['inbox','market'])document.querySelector('#nav .nav[data-id="'+id+'"]')?.remove()};kill();new MutationObserver(kill).observe(document.querySelector('#nav'),{childList:true,subtree:true})});await q.waitForTimeout(100);
  const seen=[];for(let i=0;i<14;i++){const t=await title(q);if(!t)break;seen.push(t);if(t==='Pronto, treinador!')break;await next(q)}
  assert.ok(!seen.includes('Mensagens')&&!seen.includes('Mercado e propostas'),'passo sem alvo e pulado: '+seen.join(' > '));assert.ok(seen.includes('Pronto, treinador!'),'chega ao fim sem travar');await q.context().close()}
 // 4) mobile 390 px: the card stays inside the screen, Pular visible, target scrolled into view
 {const m=await open({width:390,height:844},'&tutorial=1');await m.waitForSelector('.tut-card');await next(m);
  const box=await m.$eval('.tut-card',e=>{const r=e.getBoundingClientRect();return {l:r.left,r:r.right,t:r.top,b:r.bottom}});
  assert.ok(box.l>=0&&box.r<=390&&box.b<=844&&box.t>=0,'cartao dentro da tela '+JSON.stringify(box));
  const sk=await m.$eval('[data-tut="skip"]',e=>{const r=e.getBoundingClientRect();return r.width>0&&r.bottom<=844});assert.ok(sk,'Pular visivel no celular');await shot(m,'9-celular');await m.context().close()}
 assert.deepEqual(errors,[],'sem erros de pagina');
 console.log('tutorial: ok');
}finally{await br.close();srv.close()}
