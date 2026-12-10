// "Nova versão disponível": the page carries its version (<meta name="nexus-version">, stamped at publish); when the tab comes back
// and version.json says something else, a notice appears and NOTHING reloads by itself; Depois dismisses it and it stays
// away for that tab; a build without the stamp never reads version.json at all (no 404 noise in local or CI builds).
// Usage: NEXUS_BROWSER=<edge|chrome> NEXUS_PLAYWRIGHT=<playwright-core index.mjs> node tests/browser/update-notice.mjs [dist]
import http from 'node:http';import assert from 'node:assert/strict';
import {readFileSync,existsSync,statSync} from 'node:fs';import {join,extname,resolve,normalize,sep} from 'node:path';import {pathToFileURL} from 'node:url';
const {chromium}=await import(pathToFileURL(process.env.NEXUS_PLAYWRIGHT||'playwright-core').href).catch(()=>import('playwright-core'));
const dist=resolve(process.argv[2]||'dist');
const M={'.html':'text/html; charset=utf-8','.js':'text/javascript','.css':'text/css','.json':'application/json','.webp':'image/webp','.png':'image/png','.svg':'image/svg+xml'};
let ver='aaa1111',hasVer=true,hits=0;
const srv=http.createServer((q,r)=>{let p=decodeURIComponent(new URL(q.url,'http://x').pathname);
 if(p==='/version.json'){hits++;if(!hasVer){r.writeHead(404);r.end();return}r.writeHead(200,{'content-type':'application/json','cache-control':'no-store'});r.end(JSON.stringify({v:ver}));return}
 if(p==='/')p='/index.html';const f=normalize(join(dist,p));if(!f.startsWith(dist+sep)||!existsSync(f)||!statSync(f).isFile()){r.writeHead(404);r.end();return}
 let body=readFileSync(f);if(p==='/index.html'&&hasVer)body=Buffer.from(body.toString('utf8').replace('</head>',()=>`<meta name="nexus-version" content="${ver}"></head>`));
 r.writeHead(200,{'content-type':M[extname(f)]||'application/octet-stream'});r.end(body)});
await new Promise(ok=>srv.listen(0,'127.0.0.1',ok));
const b=await chromium.launch({executablePath:process.env.NEXUS_BROWSER,headless:true});
try{
 const p=await b.newPage({viewport:{width:1366,height:768}});const errs=[];p.on('pageerror',e=>errs.push(e.message));
 const url='http://127.0.0.1:'+srv.address().port+'/';
 const back=()=>p.evaluate(()=>document.dispatchEvent(new Event('visibilitychange')));
 // same version: no notice
 await p.goto(url);await p.waitForSelector('#nav button[data-id], #accnew, .nc-pick');await p.waitForTimeout(500);
 await p.evaluate(()=>{window.__same=1});await back();await p.waitForTimeout(400);
 assert.equal(await p.locator('#updateNotice').count(),0,'same version: nothing shown');
 // new release: notice, no reload by itself
 ver='bbb2222';await back();await p.waitForSelector('#updateNotice');
 assert.match(await p.locator('#updateNotice').innerText(),/Nova versão disponível/);
 await p.waitForTimeout(600);assert.equal(await p.evaluate(()=>window.__same),1,'the page did not reload by itself');
 // Depois dismisses it for this tab
 await p.click('#updateNotice [data-up="later"]');assert.equal(await p.locator('#updateNotice').count(),0);
 ver='ccc3333';await back();await p.waitForTimeout(400);assert.equal(await p.locator('#updateNotice').count(),0,'dismissed: stays away for this tab');
 // Recarregar reloads the page (a new tab state shows the new version as the running one)
 const q=await b.newPage();await q.goto(url);await q.waitForSelector('#nav button[data-id], #accnew, .nc-pick');await q.waitForTimeout(400);
 ver='ddd4444';await q.evaluate(()=>{window.__t=1;document.dispatchEvent(new Event('visibilitychange'))});await q.waitForSelector('#updateNotice');
 await Promise.all([q.waitForEvent('load'),q.click('#updateNotice [data-up="reload"]')]);
 assert.equal(await q.evaluate(()=>window.__t),undefined,'Recarregar reloaded the page');await q.waitForTimeout(400);assert.equal(await q.locator('#updateNotice').count(),0,'after the reload the new version is the running one');
 // build without the stamp: never reads version.json, never shows
 hasVer=false;hits=0;const r=await b.newPage();await r.goto(url);await r.waitForSelector('#nav button[data-id], #accnew, .nc-pick');await r.evaluate(()=>document.dispatchEvent(new Event('visibilitychange')));await r.waitForTimeout(500);
 assert.equal(await r.locator('#updateNotice').count(),0,'no stamp: nothing shown');assert.equal(hits,0,'no stamp: version.json is never requested');
 assert.deepEqual(errs,[]);
 console.log('update-notice: ok');
}finally{await b.close();srv.close()}
