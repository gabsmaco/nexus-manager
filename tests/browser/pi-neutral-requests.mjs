// pi-neutro build: browsing the main screens requests nothing outside the page and throws no page errors.
// Manual (browser), not in CI. Usage:
//   node build.mjs --pi-neutro   (in a worktree: it removes dist/photos and dist/logos)
//   NEXUS_BROWSER="C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe" node tests/browser/pi-neutral-requests.mjs <dist>
// External requests are aborted, never fetched; exits 1 if any was attempted or a page error happened.
import {chromium} from 'playwright-core';
import http from 'node:http';import {readFileSync,existsSync} from 'node:fs';import {join,extname,normalize} from 'node:path';
const root=normalize(process.argv[2]||'dist'),T={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css','.json':'application/json','.webp':'image/webp','.svg':'image/svg+xml'};
if(!existsSync(join(root,'media-hosted.js'))||!/NEXUS_PI_NEUTRAL=true/.test(readFileSync(join(root,'media-hosted.js'),'utf8'))){console.error('não é uma build --pi-neutro: '+root);process.exit(2)}
const srv=http.createServer((q,r)=>{let p=decodeURIComponent(new URL(q.url,'http://x').pathname);if(p==='/')p='/index.html';const f=normalize(join(root,p));if(!f.startsWith(root)||!existsSync(f)){r.writeHead(404);r.end();return}r.writeHead(200,{'content-type':T[extname(f)]||'application/octet-stream'});r.end(readFileSync(f))});
await new Promise(ok=>srv.listen(0,'127.0.0.1',ok));
const b=await chromium.launch({executablePath:process.env.NEXUS_BROWSER||undefined,headless:true});
const pg=await b.newPage({viewport:{width:1440,height:900}});const ext={},errs=[];
pg.on('request',q=>{const u=new URL(q.url());if(u.hostname!=='127.0.0.1'&&u.protocol.startsWith('http')){const k=u.hostname+' ['+q.resourceType()+']';ext[k]=(ext[k]||0)+1}});
pg.on('pageerror',e=>errs.push(e.message));
await pg.route(u=>u.hostname!=='127.0.0.1',r=>r.abort());
await pg.goto(`http://127.0.0.1:${srv.address().port}/?start=paiN%20Gaming`);await pg.waitForTimeout(2500);
const ids=await pg.evaluate(()=>[...document.querySelectorAll('#nav button[data-id]')].map(b=>b.dataset.id));
for(const id of ids){try{await pg.locator(`#nav button[data-id="${id}"]`).first().click({timeout:3000});await pg.waitForTimeout(700)}catch{}}
await b.close();srv.close();
const ok=!Object.keys(ext).length&&!errs.length;
console.log(`pi-neutro: ${ids.length} telas; pedidos externos: ${JSON.stringify(ext)}; erros de página: ${errs.length}${errs.length?' ('+errs.slice(0,3).join(' | ')+')':''} → ${ok?'ok':'FALHOU'}`);
process.exit(ok?0:1);
