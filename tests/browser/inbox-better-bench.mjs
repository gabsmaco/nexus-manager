// P1-3 (MSG-101/105) in a real browser: a reserve clearly better than the starter shows up in the Mensagens screen as "X é melhor que Y" and one click swaps him in.
//   NEXUS_BROWSER="<edge/chrome>" node tests/browser/inbox-better-bench.mjs dist
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {join,extname,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
const dist=resolve(process.argv[2]||'dist'),exe=process.env.NEXUS_BROWSER;
if(!exe){console.log('inbox-better-bench: sem NEXUS_BROWSER, pulado');process.exit(0)}
const {chromium}=await import(process.env.NEXUS_PLAYWRIGHT?pathToFileURL(resolve(process.env.NEXUS_PLAYWRIGHT)).href:'playwright-core');
const MIME={'.html':'text/html','.js':'text/javascript','.css':'text/css','.png':'image/png','.webp':'image/webp','.json':'application/json','.svg':'image/svg+xml'};
const srv=createServer(async(q,r)=>{try{const u=decodeURIComponent(q.url.split('?')[0]);const f=join(dist,u==='/'?'index.html':u);if(!resolve(f).startsWith(dist)){r.writeHead(403);return r.end()}
 const b=await readFile(f);r.writeHead(200,{'content-type':MIME[extname(f)]||'application/octet-stream'});r.end(b)}catch(e){r.writeHead(404);r.end()}});
await new Promise(ok=>srv.listen(0,'127.0.0.1',ok));
const base='http://127.0.0.1:'+srv.address().port+'/',br=await chromium.launch({executablePath:exe,headless:true}),errs=[];
try{
 const p=await (await br.newContext({viewport:{width:1280,height:800}})).newPage();p.on('pageerror',e=>errs.push(e.message));
 await p.goto(base+'?start=paiN%20Gaming&tutorial=off',{waitUntil:'load'});await p.waitForSelector('#nav button[data-id="home"]');
 const info=await p.evaluate(()=>{const E=NexusEngine;E.autoLine(s);const best=E.player(s,s.lineup.mid),cand=E.D.players.filter(x=>x.role==='mid'&&!(s.roster||[]).includes(x.id)&&E.rating(x)-best.overall>=3).sort((a,b)=>E.rating(a)-E.rating(b))[0];if(!cand)return null;s.roster.push(cand.id);E.inboxSync(s);save();return {cand:cand.id,name:cand.name,old:s.lineup.mid}});
 assert.ok(info,'há um meia melhor para o teste');
 await p.evaluate(()=>go('inbox'));await p.waitForSelector('.ib-row');
 const row=p.locator('.ib-row',{hasText:'é melhor que'});assert.equal(await row.count(),1,'uma mensagem "X é melhor que Y"');
 await row.first().click();await p.waitForSelector('.ib-choices button');
 const labels=await p.locator('.ib-choices button').allInnerTexts();assert.equal(labels.length,2,'duas escolhas: '+labels.join(' | '));
 await p.locator('.ib-choices button').first().click();await p.waitForTimeout(400);
 const now=await p.evaluate(()=>s.lineup.mid);assert.equal(now,info.cand,'um clique coloca o reserva na escalação');
 assert.deepEqual(errs,[]);console.log('inbox-better-bench: ok');
}finally{await br.close();srv.close()}
