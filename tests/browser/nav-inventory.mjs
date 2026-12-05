// Read-only inventory of the live navigation (ux-dedup-nav): label, headings, shortcuts and action count per screen.
// Manual (browser). Usage: NEXUS_BROWSER="<Edge/Chrome>" node tests/browser/nav-inventory.mjs dist
import http from 'node:http';import {readFileSync,existsSync} from 'node:fs';import {join,extname} from 'node:path';
const {chromium}=await import('playwright-core');
const dist=process.argv[2]||'dist',T={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css','.json':'application/json','.webp':'image/webp','.svg':'image/svg+xml'};
const srv=http.createServer((q,r)=>{let p=decodeURIComponent(new URL(q.url,'http://x').pathname);if(p==='/')p='/index.html';const f=join(dist,p);if(!existsSync(f)){r.writeHead(404);r.end();return}r.writeHead(200,{'content-type':T[extname(f)]||'application/octet-stream'});r.end(readFileSync(f))});
await new Promise(ok=>srv.listen(0,'127.0.0.1',ok));
const b=await chromium.launch({executablePath:process.env.NEXUS_BROWSER||undefined,headless:true});
const pg=await b.newPage({viewport:{width:1440,height:900}});await pg.route(u=>u.hostname!=='127.0.0.1',r=>r.abort());
await pg.goto(`http://127.0.0.1:${srv.address().port}/?start=paiN%20Gaming`);await pg.waitForTimeout(2500);
const ids=await pg.evaluate(()=>[...document.querySelectorAll('#nav button[data-id]')].map(b=>b.dataset.id));const out=[];
for(const id of ids){try{await pg.locator(`#nav button[data-id="${id}"]`).first().click({timeout:3000});await pg.waitForTimeout(600);
 out.push(await pg.evaluate(i=>{const main=document.querySelector('#view')||document.querySelector('main')||document.body;
  return {id:i,label:document.querySelector(`#nav button[data-id="${i}"]`)?.textContent.trim(),h:[...main.querySelectorAll('h1,h2,h3')].slice(0,6).map(x=>x.textContent.trim().slice(0,40)),
   go:[...new Set([...main.querySelectorAll('[data-a="go"],[data-a="nav"]')].map(b=>b.dataset.id))],acts:[...new Set([...main.querySelectorAll('[data-a]')].map(b=>b.dataset.a))].length}},id))}catch(e){out.push({id,err:e.message.slice(0,60)})}}
for(const x of out)console.log([x.id,x.label,(x.h||[]).join(' / '),'atalhos→'+(x.go||[]).join(','),'ações:'+x.acts].join(' | '));
await b.close();srv.close();
