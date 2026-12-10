// MSG-119: with the Arena PAUSED, the header, the log (#domArenaFeed) and the player cards must receive zero DOM mutations (the log was rebuilt ~6x/s).
//   NEXUS_BROWSER="<edge/chrome>" node tests/browser/arena-idle-mutations.mjs dist
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {join,extname,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
const dist=resolve(process.argv[2]||'dist'),exe=process.env.NEXUS_BROWSER;
if(!exe){console.log('arena-idle-mutations: sem NEXUS_BROWSER, pulado');process.exit(0)}
const {chromium}=await import(process.env.NEXUS_PLAYWRIGHT?pathToFileURL(resolve(process.env.NEXUS_PLAYWRIGHT)).href:'playwright-core');
const MIME={'.html':'text/html','.js':'text/javascript','.css':'text/css','.png':'image/png','.webp':'image/webp','.json':'application/json','.svg':'image/svg+xml'};
const srv=createServer(async(q,r)=>{try{const u=decodeURIComponent(q.url.split('?')[0]);const f=join(dist,u==='/'?'index.html':u);if(!resolve(f).startsWith(dist)){r.writeHead(403);return r.end()}
 const b=await readFile(f);r.writeHead(200,{'content-type':MIME[extname(f)]||'application/octet-stream'});r.end(b)}catch(e){r.writeHead(404);r.end()}});
await new Promise(ok=>srv.listen(0,'127.0.0.1',ok));
const base='http://127.0.0.1:'+srv.address().port+'/',br=await chromium.launch({executablePath:exe,headless:true}),errs=[];
try{
 const p=await (await br.newContext({viewport:{width:1280,height:800}})).newPage();p.on('pageerror',e=>errs.push(e.message));
 await p.goto(base+'?start=paiN%20Gaming&tutorial=off',{waitUntil:'load'});await p.waitForSelector('#nav button[data-id="home"]');
 await p.evaluate(()=>{const R=['top','jungle','mid','adc','sup'];s.cards=R.map((r,i)=>({uid:'v'+i,id:NexusEngine.D.players.find(x=>x.role===r&&x.team&&x.photo||x.role===r&&x.team).id,role:r,rating:80,rarity:'O'}));s.squad=Object.fromEntries(R.map((r,i)=>[r,'v'+i]));s.sandbox=true;save();render()});
 await p.click('#nav button[data-id="cards"]');await p.waitForSelector('[data-a="dcup"]');await p.click('[data-a="dcup"]');await p.waitForSelector('#domArenaScore');await p.waitForTimeout(500);
 if(await p.locator('[data-a="daplay"]').count())await p.click('[data-a="daplay"]');await p.waitForTimeout(1500);
 await p.click('[data-a="daplay"]');await p.waitForTimeout(600);
 const r=await p.evaluate(()=>new Promise(done=>{const ids=['domArenaScore','domArenaFeed','domArenaSide0','domArenaSide1'],rec={};const t0=window.__domArena?.t;const mo=new MutationObserver(l=>{for(const m of l){const id=ids.find(x=>document.getElementById(x)?.contains(m.target));rec[id]=(rec[id]||0)+1}});
  ids.forEach(x=>mo.observe(document.getElementById(x),{childList:true,subtree:true,characterData:true,attributes:true}));
  setTimeout(()=>{mo.disconnect();done({rec,moved:(window.__domArena?.t||0)-t0,playing:window.__domArena?.playing})},4000)}));
 assert.equal(r.playing,false,'a Arena precisa estar pausada');
 assert.deepEqual(r.rec,{},'escritas no DOM com a Arena pausada: '+JSON.stringify(r.rec));
  assert.deepEqual(errs,[]);console.log('arena-idle-mutations: ok');
}finally{await br.close();srv.close()}
