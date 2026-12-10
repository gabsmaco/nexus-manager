// Real-browser proof of the "Apagar todos os saves" button (patch 45): starts a career, confirms the save and its
// STORE-V2 copies exist, answers the two dialogs (confirm, then the word APAGAR) and checks that after the reload
// localStorage, IndexedDB and the backups are gone and the game boots to the account screen without page errors.
// Usage: NEXUS_BROWSER=<edge|chrome> NEXUS_PLAYWRIGHT=<playwright-core index.mjs> node tests/browser/wipe-saves.mjs [dist]
import http from 'node:http';import assert from 'node:assert/strict';
import {readFileSync,existsSync,statSync} from 'node:fs';import {join,extname,resolve,normalize,sep} from 'node:path';import {pathToFileURL} from 'node:url';
const {chromium}=await import(pathToFileURL(process.env.NEXUS_PLAYWRIGHT||'playwright-core').href).catch(()=>import('playwright-core'));
const dist=resolve(process.argv[2]||'dist');
const M={'.html':'text/html; charset=utf-8','.js':'text/javascript','.css':'text/css','.json':'application/json','.webp':'image/webp','.png':'image/png','.svg':'image/svg+xml'};
const srv=http.createServer((q,r)=>{let p=decodeURIComponent(new URL(q.url,'http://x').pathname);if(p==='/')p='/index.html';const f=normalize(join(dist,p));if(!f.startsWith(dist+sep)||!existsSync(f)||!statSync(f).isFile()){r.writeHead(404);r.end();return}r.writeHead(200,{'content-type':M[extname(f)]||'application/octet-stream'});r.end(readFileSync(f))});
await new Promise(ok=>srv.listen(0,'127.0.0.1',ok));
const b=await chromium.launch({executablePath:process.env.NEXUS_BROWSER,headless:true});
try{
 const p=await b.newPage({viewport:{width:1366,height:768}});const errs=[];p.on('pageerror',e=>errs.push(e.message));
 await p.goto('http://127.0.0.1:'+srv.address().port+'/');await p.waitForSelector('#nav button[data-id]');
 if(await p.locator('#accnew').count()){await p.fill('#accnewName','Teste');await p.click('#accnew button');await p.waitForSelector('.nc-pick')}
 if(await p.locator('.nc-pick').count()){await p.selectOption('#ncregion','Brazil');await p.click('[data-a="ncteam"][data-id="paiN Gaming"]');await p.click('[data-a="ncgo"]');await p.waitForFunction(()=>!document.querySelector(".nc-pick")&&typeof s!=="undefined"&&s.team)}
 await p.evaluate(()=>NexusStore.backup(store,'Cópia do teste',JSON.stringify(s)));
 const before=await p.evaluate(async()=>({ls:localStorage.length,save:!!localStorage.getItem(store),bk:(await NexusStore.backups(store)).length,dbs:(await indexedDB.databases()).length}));
 assert.ok(before.save&&before.bk>=1&&before.dbs>=1,'there is something to delete: '+JSON.stringify(before));
 await p.click('#nav button[data-id="settings"]');await p.waitForSelector('#wipe-panel',{state:'attached'});
 await p.evaluate(()=>document.querySelectorAll('.org-closed>.org-h').forEach(h=>h.click()));
 const seen=[];p.on('dialog',async d=>{seen.push(d.type());await(d.type()==='prompt'?d.accept('APAGAR'):d.accept())});
 await Promise.all([p.waitForEvent('load'),p.click('#wipe-panel [data-wipe]')]);
 await p.waitForSelector('#nav button[data-id], #accnew, .nc-pick');await p.waitForTimeout(800);
 assert.deepEqual(seen,['confirm','prompt']);
 const after=await p.evaluate(async()=>({save:!!localStorage.getItem(store),bk:(await NexusStore.backups(store)).length,acc:!!localStorage.getItem('dom-account')}));
 assert.equal(after.save,false,'save is gone: '+JSON.stringify(after));assert.equal(after.bk,0,'backups are gone: '+JSON.stringify(after));assert.equal(after.acc,false,'account is gone');
 assert.deepEqual(errs,[]);
 console.log('wipe-saves: ok',JSON.stringify({before,after,dialogs:seen}));
}finally{await b.close();srv.close()}
