// DOM Arena header (MSG-141): the user crest and the opponent crest have the SAME size (no giant white tile), the logo is contained and visible, nothing is removed.
//   NEXUS_BROWSER="<edge/chrome>" node tests/browser/arena-crest-size.mjs dist [pasta-de-capturas]
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {join,extname,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
const dist=resolve(process.argv[2]||'dist'),exe=process.env.NEXUS_BROWSER;
if(!exe){console.log('arena-crest-size: sem NEXUS_BROWSER, pulado');process.exit(0)}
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
  await p.goto(base+'?start=paiN%20Gaming&tutorial=off',{waitUntil:'load'});await p.waitForSelector('#nav button[data-id="home"]',{state:'attached'});
  await p.evaluate(()=>{const R=['top','jungle','mid','adc','sup'];s.cards=R.map((r,i)=>({uid:'v'+i,id:NexusEngine.D.players.find(x=>x.role===r&&x.team).id,role:r,rating:80,rarity:'O'}));s.squad=Object.fromEntries(s.cards.map(c=>[c.role,c.uid]));save();render();go('cards')});
  await p.waitForSelector('[data-a="dcup"]');await p.click('[data-a="dcup"]');await p.waitForSelector('#domArenaScore');await p.waitForTimeout(900);
  if(shots)await p.locator('.da-score').first().screenshot({path:join(shots,'arena-header-'+vw+'.png')});
  const r=await p.evaluate(()=>[...document.querySelectorAll('.da-score .da-team')].map(t=>{const box=t.querySelector(':scope>.tc,:scope>img,:scope>.da-crest'),img=box&&(box.tagName==='IMG'?box:box.querySelector('img,svg'));
   const b=box&&box.getBoundingClientRect(),i=img&&img.getBoundingClientRect();return {tag:box&&box.tagName,w:b&&Math.round(b.width),h:b&&Math.round(b.height),iw:i&&Math.round(i.width),ih:i&&Math.round(i.height),loaded:img&&(img.tagName!=='IMG'||img.naturalWidth>0)}}));
  console.log('arena-crest-size',vw,JSON.stringify(r));
  if(process.env.CREST_MEASURE_ONLY){await p.close();continue}
  assert.equal(r.length,2,'two teams in the header');const [a,c]=r,max=vw>560?72:48;
  for(const x of r){assert.ok(x.w>=32&&x.w<=max&&Math.abs(x.w-x.h)<=1,'square crest box of a sane size: '+JSON.stringify(x));assert.ok(x.loaded,'logo loaded (not removed)');assert.ok(Math.max(x.iw,x.ih)>=x.w*.55,'the logo fills its box, not a dot in a white square: '+JSON.stringify(x))}
  assert.ok(Math.abs(a.w-c.w)<=1&&Math.abs(a.h-c.h)<=1,'both crests the same size: '+JSON.stringify(r));
  await p.close();
 }
 assert.deepEqual(errs,[],'page errors');console.log('arena-crest-size: ok');
}finally{await br.close();srv.close()}
