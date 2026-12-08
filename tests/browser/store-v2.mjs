// STORE-V2 against a real IndexedDB (manual, like tests/browser/smoke.mjs):
// NEXUS_BROWSER="<Edge or Chrome>" node tests/browser/store-v2.mjs
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
const {chromium}=createRequire(new URL('../../live-demo/package.json',import.meta.url))('playwright-core');
const code=readFileSync(new URL('../../nexus-store-v2.js',import.meta.url));
const server=createServer((q,r)=>{if(q.url==='/s.js'){r.writeHead(200,{'content-type':'text/javascript'});return r.end(code)}r.writeHead(200,{'content-type':'text/html'});r.end('<script src="/s.js"></script>')});
await new Promise(ok=>server.listen(0,'127.0.0.1',ok));
const browser=await chromium.launch({executablePath:process.env.NEXUS_BROWSER,headless:true});
try{
 const context=await browser.newContext(),url=`http://127.0.0.1:${server.address().port}/`;
 const open=async()=>{const p=await context.newPage();await p.goto(url);await p.evaluate(()=>{window.st=NexusStoreV2.createStoreV2({db:NexusStoreV2.idbDb(indexedDB),valid:x=>x.v===1})});return p};
 const a=await open(),b=await open();
 assert.deepEqual(await a.evaluate(()=>st.importLegacy('s','{"v":1,"n":"antigo"}')),{ok:true,imported:true,rev:1});
 for(let rev=1;rev<=20;rev++){
  const out=await Promise.all([a,b].map((p,i)=>p.evaluate(([r,i])=>st.save('s',{v:1,n:r+'-'+i},r),[rev,i])));
  assert.equal(out.filter(o=>o.ok).length,1,'revisão '+rev+': '+JSON.stringify(out));
 }
 // a page closed right after asking to save leaves either the old or the new record, never a broken one
 const c=await open();await c.evaluate(()=>{st.save('s',{v:1,n:'fechando',big:'x'.repeat(2e6)},21)});await c.close();
 const after=await a.evaluate(()=>st.load('s'));assert.equal(after.from,'current');assert.ok(after.rev===21||after.rev===22);
 console.log('store-v2 no navegador: ok (20 disputas, 1 vencedor em cada; fechamento durante a gravação: revisão '+after.rev+' íntegra)');
}finally{await browser.close();server.close()}
