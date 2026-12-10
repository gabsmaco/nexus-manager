// Owner decision 2026-12-10: a save from an older version is discarded in EVERY layer (localStorage, IndexedDB mirror), a new career opens, one notice with "Entendi" shows once, an old file is refused on import.
//   NEXUS_BROWSER="<edge/chrome>" node tests/browser/save-reset.mjs dist
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {join,extname,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
const dist=resolve(process.argv[2]||'dist'),exe=process.env.NEXUS_BROWSER;
if(!exe){console.log('save-reset: sem NEXUS_BROWSER, pulado');process.exit(0)}
const {chromium}=await import(process.env.NEXUS_PLAYWRIGHT?pathToFileURL(resolve(process.env.NEXUS_PLAYWRIGHT)).href:'playwright-core');
const MIME={'.html':'text/html','.js':'text/javascript','.css':'text/css','.png':'image/png','.webp':'image/webp','.json':'application/json','.svg':'image/svg+xml'};
const srv=createServer(async(q,r)=>{try{const u=decodeURIComponent(q.url.split('?')[0]);const f=join(dist,u==='/'?'index.html':u);if(!resolve(f).startsWith(dist)){r.writeHead(403);return r.end()}
 const b=await readFile(f);r.writeHead(200,{'content-type':MIME[extname(f)]||'application/octet-stream'});r.end(b)}catch(e){r.writeHead(404);r.end()}});
await new Promise(ok=>srv.listen(0,'127.0.0.1',ok));
const base='http://127.0.0.1:'+srv.address().port+'/',br=await chromium.launch({executablePath:exe,headless:true}),errs=[];
try{
 const ctx=await br.newContext({viewport:{width:1280,height:800}});await ctx.addInitScript(()=>{try{localStorage.setItem('dom-menu-all','1')}catch(e){}});
 const open=async()=>{const p=await ctx.newPage();p.on('pageerror',e=>errs.push(e.message));await p.goto(base+'?tutorial=off',{waitUntil:'load'});await p.waitForFunction(()=>document.body.innerText.length>200);return p};
 const idbGet=(p,db,os,key)=>p.evaluate(([d,o,k])=>new Promise(ok=>{const r=indexedDB.open(d);r.onerror=()=>ok('erro');r.onsuccess=()=>{const db=r.result;if(!db.objectStoreNames.contains(o)){db.close();return ok(null)}const q=db.transaction(o).objectStore(o).get(k);q.onsuccess=()=>{db.close();ok(q.result??null)};q.onerror=()=>{db.close();ok('erro')}}}),[db,os,key]);
 let p=await open();const store=await p.evaluate(()=>store);
 // seed an OLD (v1) career in the primary slot AND in the IndexedDB mirror, as an older game would have left it
 await p.evaluate(async st=>{const s=JSON.parse(JSON.stringify(NexusEngine.initial()));s.v=1;s.day=77;localStorage.setItem(st,JSON.stringify(s));localStorage.setItem(st+'-backup-original','{}');
  await new Promise(ok=>{const r=indexedDB.open('nexus-store',1);r.onupgradeneeded=()=>{if(!r.result.objectStoreNames.contains('kv'))r.result.createObjectStore('kv')};r.onsuccess=()=>{const t=r.result.transaction('kv','readwrite');t.objectStore('kv').put({v:1,day:77,old:true},st);t.oncomplete=()=>{r.result.close();ok()}}})},store);
 await p.close();p=await open();
 const a=await p.evaluate(()=>({v:s.v,day:s.day,notice:!!document.getElementById('saveResetNotice'),text:document.getElementById('saveResetNotice')?.innerText||'',ls:(()=>{try{return JSON.parse(localStorage.getItem(store)||'null')}catch(e){return 'lixo'}})(),bk:localStorage.getItem(store+'-backup-original'),inv:localStorage.getItem(store+'-backup-invalido')}));
 assert.equal(a.v,2,'a nova carreira é do formato atual');assert.equal(a.day,1,'o save antigo (dia 77) não foi aberto');assert.ok(a.notice,'aviso visível');assert.match(a.text,/reinicia as carreiras salvas/);assert.match(a.text,/Entendi/);
 assert.ok(!a.ls||a.ls.v===2,'localStorage não guarda mais o save antigo');assert.equal(a.bk,null,'cópia antiga removida');assert.equal(a.inv,null,'save antigo NÃO vai para -backup-invalido');
 await p.waitForTimeout(1200);const m=await idbGet(p,'nexus-store','kv',store);assert.ok(!m||m.v===2,'o espelho IndexedDB não guarda mais o save antigo: '+JSON.stringify(m)?.slice(0,80));
 // one notice only: "Entendi" closes it and a reload shows nothing
 await p.click('#saveResetNotice [data-reset-ok]');assert.equal(await p.locator('#saveResetNotice').count(),0);
 await p.reload({waitUntil:'load'});await p.waitForFunction(()=>document.body.innerText.length>200);await p.waitForTimeout(500);
 assert.equal(await p.locator('#saveResetNotice').count(),0,'o aviso aparece uma vez só');assert.equal(await p.evaluate(()=>s.v),2);
 // a recent (v2) save opens as it is, with no notice
 await p.evaluate(()=>{const x=JSON.parse(JSON.stringify(NexusEngine.initial()));x.day=5;localStorage.setItem(store,JSON.stringify(x))});await p.reload({waitUntil:'load'});await p.waitForFunction(()=>document.body.innerText.length>200);await p.waitForTimeout(400);
 assert.equal(await p.evaluate(()=>s.day),5,'save v2 abre normalmente');assert.equal(await p.locator('#saveResetNotice').count(),0);
 // importing an OLD file is refused and does not replace the current career
 await p.evaluate(()=>go('settings'));await p.waitForSelector('#import',{state:'attached'});
 const old=await p.evaluate(()=>{const x=JSON.parse(JSON.stringify(NexusEngine.initial()));x.v=1;return JSON.stringify(x)});
 await p.setInputFiles('#import',{name:'antigo.json',mimeType:'application/json',buffer:Buffer.from(old)});await p.waitForTimeout(500);
 const t=await p.evaluate(()=>({toast:document.getElementById('toast').textContent,day:s.day}));assert.match(t.toast,/versão anterior/);assert.match(t.toast,/reinicia as carreiras salvas/);assert.equal(t.day,5,'a carreira atual não foi trocada');
 assert.deepEqual(errs,[],'erros de pagina');console.log('save-reset: ok');
}finally{await br.close();srv.close()}
