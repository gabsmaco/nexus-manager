// Lote S (MSG-137, audit P0-1/P0-2): a hostile or corrupted save in localStorage must not run code, must not crash, and must leave a copy of the original plus a warning.
//   NEXUS_BROWSER="<edge/chrome>" node tests/browser/save-malicious.mjs dist
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {join,extname,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
const dist=resolve(process.argv[2]||'dist'),exe=process.env.NEXUS_BROWSER;
if(!exe){console.log('save-malicious: sem NEXUS_BROWSER, pulado');process.exit(0)}
const {chromium}=await import(process.env.NEXUS_PLAYWRIGHT?pathToFileURL(resolve(process.env.NEXUS_PLAYWRIGHT)).href:'playwright-core');
const MIME={'.html':'text/html','.js':'text/javascript','.css':'text/css','.png':'image/png','.webp':'image/webp','.json':'application/json','.svg':'image/svg+xml'};
const srv=createServer(async(q,r)=>{try{const u=decodeURIComponent(q.url.split('?')[0]);const f=join(dist,u==='/'?'index.html':u);if(!resolve(f).startsWith(dist)){r.writeHead(403);return r.end()}
 const b=await readFile(f);r.writeHead(200,{'content-type':MIME[extname(f)]||'application/octet-stream'});r.end(b)}catch(e){r.writeHead(404);r.end()}});
await new Promise(ok=>srv.listen(0,'127.0.0.1',ok));
const base='http://127.0.0.1:'+srv.address().port+'/',br=await chromium.launch({executablePath:exe,headless:true}),errs=[];
try{
 const ctx=await br.newContext({viewport:{width:1280,height:800}});await ctx.addInitScript(()=>{try{localStorage.setItem('dom-menu-all','1')}catch(e){}});
 const XSS='<img src=x onerror=window.__pwn=1>',pageErrors=[];
 const open=async(seed)=>{const p=await ctx.newPage();p.on('pageerror',e=>pageErrors.push(e.message));await p.goto(base+'?tutorial=off',{waitUntil:'load'});await p.waitForFunction(()=>document.body.innerText.length>200);
  if(seed){await p.evaluate(seed);await p.reload({waitUntil:'load'});await p.waitForFunction(()=>document.body.innerText.length>200)}return p};
 // 1. hostile numeric fields + ghosts + huge day
 {const p=await open(()=>{const s=JSON.parse(JSON.stringify(NexusEngine.initial()));Object.assign(s,{day:'<img src=x onerror=window.__pwn=1>',wins:'<img src=x onerror=window.__pwn=1>',losses:'<img src=x onerror=window.__pwn=1>',coins:'<img src=x onerror=window.__pwn=1>'});
   s.roster=[...s.roster,'fantasma'];s.lineup.top='fantasma';s.sponsors={active:[{days:'<img src=x onerror=window.__pwn=1>',expires:'<b>'}],offers:[]};localStorage.setItem(store,JSON.stringify(s))});
  for(const id of ['home','roster','career','league','rooms','x-rota-inexistente']){await p.evaluate(i=>{try{go(i)}catch(e){window.__goerr=String(e)}},id);await p.waitForTimeout(250)}
  const r=await p.evaluate(()=>({pwn:window.__pwn||0,goerr:window.__goerr||'',html:document.body.innerHTML.includes('onerror'),text:document.body.innerText.length,backup:!!localStorage.getItem(store+'-backup-original'),page:typeof page==='string'?page:'?'}));
  assert.equal(r.pwn,0,'nenhum script do save pode executar');assert.equal(r.goerr,'','go() com rota invalida nao pode lancar');assert.equal(r.html,false,'nenhum onerror no DOM');assert.ok(r.text>200,'a tela continua renderizada');assert.ok(r.backup,'copia do save original guardada');
  const day=await p.evaluate(()=>s.day);assert.equal(day,1,'dia hostil virou 1');await p.close()}
 // 2. corrupted JSON and invalid shape: warn, keep a copy, open a fresh career
 for(const [name,raw] of [['ilegivel','{nao e json'],['formato','{"v":1,"team":"x"}']]){
  const p=await open(()=>{});await p.evaluate(([k,v])=>localStorage.setItem(k,v),[await p.evaluate(()=>store),raw]);await p.reload({waitUntil:'load'});await p.waitForFunction(()=>document.body.innerText.length>200);
  const r=await p.evaluate(()=>({backup:localStorage.getItem(store+'-backup-invalido'),page:document.body.innerText.length}));assert.equal(r.backup,raw,name+': copia do original');assert.ok(r.page>200,name+': tela renderizada');await p.close()}
 // 3. Sandbox save with day near the limit opens identical and fast; a player missing from the data is separated, not erased
 {const p=await open(()=>{const s=JSON.parse(JSON.stringify(NexusEngine.initial()));s.sandbox=true;s.day=19999;s.money=7777777;s.roster=[...s.roster,'Jogador-que-saiu-da-base'];window.__keep=JSON.stringify({d:s.day,m:s.money,n:s.roster.length-1});localStorage.setItem(store,JSON.stringify(s));localStorage.setItem('__keep',window.__keep)});
  const t0=Date.now();await p.reload({waitUntil:'load'});await p.waitForFunction(()=>document.body.innerText.length>200);const ms=Date.now()-t0;
  const r=await p.evaluate(()=>({sb:s.sandbox,day:s.day,money:s.money,n:s.roster.length,miss:s.missing||[],keep:localStorage.getItem('__keep'),bk:!!localStorage.getItem(store+'-backup-original')}));
  assert.equal(r.sb,true,'Sandbox continua');assert.equal(r.day,19999);assert.equal(r.money,7777777);assert.equal(JSON.stringify(r.miss),JSON.stringify(['Jogador-que-saiu-da-base']));assert.equal(r.n,JSON.parse(r.keep).n,'elenco igual ao original sem o ausente');assert.ok(r.bk,'copia do original');
  console.log('save-malicious: abrir save com day 19999 levou '+ms+' ms (Edge headless, local)');assert.ok(ms<8000);await p.close()}
 assert.deepEqual(pageErrors,[],'erros de pagina: '+pageErrors.join(' || '));
 console.log('save-malicious: ok');
} finally {await br.close();srv.close()}
