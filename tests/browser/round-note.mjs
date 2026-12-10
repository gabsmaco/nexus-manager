// "Folga na rodada N" (plan 095-H), real browser: a club whose league has a bye shows the note on Central and Temporada; a club without a bye shows none.
//   NEXUS_BROWSER="<edge/chrome>" node tests/browser/round-note.mjs dist
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {join,extname,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
const dist=resolve(process.argv[2]||'dist'),exe=process.env.NEXUS_BROWSER;
if(!exe){console.log('round-note browser: sem NEXUS_BROWSER, pulado');process.exit(0)}
const {chromium}=await import(process.env.NEXUS_PLAYWRIGHT?pathToFileURL(resolve(process.env.NEXUS_PLAYWRIGHT)).href:'playwright-core');
const MIME={'.html':'text/html','.js':'text/javascript','.css':'text/css','.png':'image/png','.webp':'image/webp','.json':'application/json','.svg':'image/svg+xml'};
const srv=createServer(async(q,r)=>{try{const u=decodeURIComponent(q.url.split('?')[0]);const f=u==='/'?'/index.html':u;const b=await readFile(join(dist,f));r.writeHead(200,{'content-type':MIME[extname(f)]||'application/octet-stream'});r.end(b)}catch(e){r.writeHead(404);r.end()}});
await new Promise(ok=>srv.listen(0,'127.0.0.1',ok));
const base='http://127.0.0.1:'+srv.address().port+'/',br=await chromium.launch({executablePath:exe,headless:true}),errs=[];
try{
 const look=async(club)=>{const p=await (await br.newContext({viewport:{width:1280,height:800}})).newPage();p.on('pageerror',e=>errs.push(e.message));
  await p.goto(base+'?start='+encodeURIComponent(club)+'&tutorial=off',{waitUntil:'load'});await p.waitForSelector('#nav button[data-id="home"]');await p.waitForTimeout(500);
  const home=await p.evaluate(()=>document.querySelector('.v4-bye')?.textContent||'');await p.evaluate(()=>go('league'));await p.waitForTimeout(400);
  const lg=await p.evaluate(()=>[...document.querySelectorAll('#view p[role=note]')].map(x=>x.textContent).find(t=>/Folga/.test(t))||'');await p.context().close();return {home,lg}};
 const a=await look('Sponge Gaming');assert.match(a.home,/^Folga na rodada \d+: a liga tem número ímpar de times/);assert.match(a.lg,/^Folga na rodada/);
 const b=await look('paiN Gaming');assert.equal(b.home,'');assert.equal(b.lg,'');
 assert.deepEqual(errs,[]);console.log('round-note browser: ok');
}finally{await br.close();srv.close()}
