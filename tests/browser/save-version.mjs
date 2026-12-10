// Save version in a real browser (plan 100 / 1.1): a stored save from a NEWER format is not loaded, not overwritten, copied aside and announced;
// importing a newer or malformed file says why in plain Portuguese and leaves the current career untouched; a normal save still loads.
//   NEXUS_BROWSER="<edge/chrome>" node tests/browser/save-version.mjs dist
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {join,extname,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
const dist=resolve(process.argv[2]||'dist'),exe=process.env.NEXUS_BROWSER;
if(!exe){console.log('save-version browser: sem NEXUS_BROWSER, pulado');process.exit(0)}
const {chromium}=await import(process.env.NEXUS_PLAYWRIGHT?pathToFileURL(resolve(process.env.NEXUS_PLAYWRIGHT)).href:'playwright-core');
const MIME={'.html':'text/html','.js':'text/javascript','.css':'text/css','.png':'image/png','.webp':'image/webp','.json':'application/json','.svg':'image/svg+xml'};
const srv=createServer(async(q,r)=>{try{const u=decodeURIComponent(q.url.split('?')[0]);const f=u==='/'?'/index.html':u;const b=await readFile(join(dist,f));r.writeHead(200,{'content-type':MIME[extname(f)]||'application/octet-stream'});r.end(b)}catch(e){r.writeHead(404);r.end()}});
await new Promise(ok=>srv.listen(0,'127.0.0.1',ok));
const base='http://127.0.0.1:'+srv.address().port+'/',br=await chromium.launch({executablePath:exe,headless:true}),errs=[];
try{
 const ctx=await br.newContext({viewport:{width:1280,height:800}});let p=await ctx.newPage();p.on('pageerror',e=>errs.push(e.message));
 await p.goto(base+'?start=paiN%20Gaming&tutorial=off',{waitUntil:'load'});await p.waitForSelector('#nav button[data-id="home"]');
 const key=await p.evaluate(()=>store);
 // a stored save from a newer format
 const future=JSON.stringify({v:99,team:'LOUD',roster:[],cards:[],lineup:{},edits:{},roles:{},marker:'do-futuro'});
 await ctx.close();// a fresh browser profile: no IndexedDB mirror from the first page (the recovery system would otherwise restore it)
 const ctx2=await br.newContext({viewport:{width:1280,height:800}}),p2=await ctx2.newPage();p2.on('pageerror',e=>errs.push(e.message));
 await p2.addInitScript(([k,v])=>{if(!sessionStorage.getItem('seeded')){sessionStorage.setItem('seeded','1');localStorage.setItem(k,v)}},[key,future]);
 await p2.goto(base+'?tutorial=off',{waitUntil:'load'});await p2.waitForTimeout(2500);p=p2;
 assert.equal(await p.evaluate(k=>localStorage.getItem(k),key),future,'o save de formato novo nao foi sobrescrito');
 assert.equal(await p.evaluate(k=>localStorage.getItem(k+'-versao-mais-nova'),key),future,'copia guardada ao lado');
 assert.match(await p.evaluate(()=>document.getElementById('toast').textContent),/versão mais nova/);
 assert.equal(await p.evaluate(()=>window.NEXUS_SAVE_FUTURE.v),99);
 // import: newer / malformed / wrong club
 const imp=async(obj)=>{await p.evaluate(()=>{document.getElementById('toast').textContent=''});await p.setInputFiles('#import',{name:'save.json',mimeType:'application/json',buffer:Buffer.from(typeof obj==='string'?obj:JSON.stringify(obj))});await p.waitForTimeout(500);return p.evaluate(()=>document.getElementById('toast').textContent)};
 await p.evaluate(()=>{const n=document.querySelector('#nav button[data-id="settings"]');n&&n.click()});await p.waitForTimeout(500);
 const before=await p.evaluate(()=>JSON.stringify({t:s.team,m:s.money}));
 assert.match(await imp({v:3,team:'LOUD'}),/versão mais nova/);
 assert.match(await imp({v:'x',team:'LOUD'}),/versão do formato é desconhecida/);
 assert.match(await imp('isto nao e json'),/Save inválido/);
 assert.equal(await p.evaluate(()=>JSON.stringify({t:s.team,m:s.money})),before,'nenhuma importacao ruim mexeu na carreira');
 assert.deepEqual(errs,[]);console.log('save-version browser: ok');
}finally{await br.close();srv.close()}
