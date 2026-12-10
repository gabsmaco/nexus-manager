// Kit/camisa in Pre-jogo and Draft (Bloco A, MSG-102): every player portrait of the pre-game goes through the shared avatar(), so the club kit is drawn over the photo
// (it used to be a bare <img class="bd-photo"> with the old club's clothes). Real browser.
//   NEXUS_BROWSER="<edge/chrome>" node tests/browser/draft-kit.mjs dist
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {join,extname,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
const dist=resolve(process.argv[2]||'dist'),exe=process.env.NEXUS_BROWSER;
if(!exe){console.log('draft-kit: sem NEXUS_BROWSER, pulado');process.exit(0)}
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
 const r=await p.evaluate(()=>({photos:document.querySelectorAll('#view .bd-photo').length,wrap:document.querySelectorAll('#view .bd-kit').length,visible:[...document.querySelectorAll('#view .bd-kit .kit')].filter(k=>getComputedStyle(k).visibility==='visible').length,bare:document.querySelectorAll('#view img.bd-photo').length}));
 assert.ok(r.photos>=10,'dez retratos no pre-jogo: '+r.photos);
 assert.equal(r.bare,0,'nenhum retrato solto fora do helper');
 assert.ok(r.wrap>=10&&r.visible>=r.wrap-1,'camisa do clube desenhada sobre cada foto: '+JSON.stringify(r));
 assert.deepEqual(errs,[]);console.log('draft-kit: ok '+JSON.stringify(r));
}finally{await br.close();srv.close()}
