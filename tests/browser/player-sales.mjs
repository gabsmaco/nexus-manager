// Sales and offers for our players (owner request): list, silly price refused, offer, cancel, accept.
//   NEXUS_BROWSER="<edge/chrome>" node tests/browser/player-sales.mjs dist [pasta-de-capturas]
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {join,extname,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
const dist=resolve(process.argv[2]||'dist'),exe=process.env.NEXUS_BROWSER;
if(!exe){console.log('player-sales: sem NEXUS_BROWSER, pulado');process.exit(0)}
const {chromium}=await import(process.env.NEXUS_PLAYWRIGHT?pathToFileURL(resolve(process.env.NEXUS_PLAYWRIGHT)).href:'playwright-core');
const MIME={'.html':'text/html','.js':'text/javascript','.css':'text/css','.png':'image/png','.webp':'image/webp','.json':'application/json','.svg':'image/svg+xml'};
const srv=createServer(async(q,r)=>{try{const u=decodeURIComponent(q.url.split('?')[0]);const f=join(dist,u==='/'?'index.html':u);if(!resolve(f).startsWith(dist)){r.writeHead(403);return r.end()}
 const b=await readFile(f);r.writeHead(200,{'content-type':MIME[extname(f)]||'application/octet-stream'});r.end(b)}catch(e){r.writeHead(404);r.end()}});
await new Promise(ok=>srv.listen(0,'127.0.0.1',ok));
const base='http://127.0.0.1:'+srv.address().port+'/',br=await chromium.launch({executablePath:exe,headless:true}),errs=[];
const shots=process.argv[3]?resolve(process.argv[3]):null;
try{
 for(const [vw,vh] of [[1280,800],[390,780]]){
  const p=await (await br.newContext({viewport:{width:vw,height:vh}})).newPage();p.on('pageerror',e=>errs.push(e.message));
  let ask=true;p.on('dialog',d=>ask?d.accept():d.dismiss());
  await p.goto(base+'?start=paiN%20Gaming&tutorial=off',{waitUntil:'load'});await p.waitForSelector('#nav button[data-id="home"]',{state:'attached'});
  // a squad above the minimum of five, so offers exist
  await p.evaluate(()=>{const extra=NexusEngine.D.players.filter(x=>!x.team&&['top','jungle','mid','adc','sup'].includes(x.role)&&!s.roster.includes(x.id)).slice(0,3);for(const x of extra){s.money=50000000;E.sign(s,x.id)}save();go('sales')});
  assert.ok(await p.evaluate(()=>DomShell.order().flatMap(([,x])=>x).indexOf('pickban')<9),'Partida keeps a number key');
  await p.waitForSelector('#salesRoster');assert.ok(await p.evaluate(()=>s.roster.length>5),'test squad above the minimum');
  const id=await p.locator('[data-sale="list"]').first().getAttribute('data-id');
  await p.fill('[data-ask="'+id+'"]','1000');await p.click('[data-sale="list"][data-id="'+id+'"]');assert.ok((await p.textContent('.sl-msg')).includes('entre 50% e 300%'),'silly price refused');
  await p.click('[data-sale="list"][data-id="'+id+'"]');assert.equal(await p.evaluate(()=>E.saleListed(s).length),1);
  assert.ok(await p.locator('[data-sale="accept"]').count()>=1,'a listed player gets an offer in the same week');
  if(shots)await p.screenshot({path:join(shots,'vendas-'+vw+'.png'),fullPage:true});
  const before=await p.evaluate(()=>({n:s.roster.length,m:s.money}));
  const offer=await p.locator('[data-sale="accept"]').first().getAttribute('data-id'),btn='[data-sale="accept"][data-id="'+offer+'"]';
  ask=false;await p.click(btn);assert.equal(await p.evaluate(()=>s.roster.length),before.n,'cancel keeps the player');
  ask=true;await p.click(btn);
  const after=await p.evaluate(()=>({n:s.roster.length,m:s.money}));assert.equal(after.n,before.n-1);assert.ok(after.m>before.m,'money in');
  assert.equal(await p.locator(btn).count(),0);
  const over=await p.evaluate(()=>document.documentElement.scrollWidth-innerWidth);assert.ok(over<=1,'no horizontal overflow: '+over);
  await p.close();
 }
 assert.deepEqual(errs,[],'page errors');console.log('player-sales browser: ok');
}finally{await br.close();srv.close()}
