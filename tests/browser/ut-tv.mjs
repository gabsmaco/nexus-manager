// TV mode (02-MSG-086 Fase A): the Ultimate battle in the DOM Arena has no play/pause, speed buttons (0.5x-8x), seek bar, markers or "Rever"; it starts by itself
// and advances on the engine clock; the career Arena keeps its controls. Real browser.
//   NEXUS_BROWSER="<edge/chrome>" node tests/browser/ut-tv.mjs dist [pasta-de-prints]
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile,mkdir} from 'node:fs/promises';
import {join,extname,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
const dist=resolve(process.argv[2]||'dist'),shots=process.argv[3]?resolve(process.argv[3]):null,exe=process.env.NEXUS_BROWSER;
if(!exe){console.log('ut-tv: sem NEXUS_BROWSER, pulado');process.exit(0)}
if(shots)await mkdir(shots,{recursive:true});
const {chromium}=await import(process.env.NEXUS_PLAYWRIGHT?pathToFileURL(resolve(process.env.NEXUS_PLAYWRIGHT)).href:'playwright-core');
const MIME={'.html':'text/html','.js':'text/javascript','.css':'text/css','.png':'image/png','.webp':'image/webp','.json':'application/json','.svg':'image/svg+xml'};
const srv=createServer(async(q,r)=>{try{const u=decodeURIComponent(q.url.split('?')[0]);const f=join(dist,u==='/'?'index.html':u);if(!resolve(f).startsWith(dist)){r.writeHead(403);return r.end()}
 const b=await readFile(f);r.writeHead(200,{'content-type':MIME[extname(f)]||'application/octet-stream'});r.end(b)}catch(e){r.writeHead(404);r.end()}});
await new Promise(ok=>srv.listen(0,'127.0.0.1',ok));
const base='http://127.0.0.1:'+srv.address().port+'/',br=await chromium.launch({executablePath:exe,headless:true}),errs=[];
try{
 const p=await (await br.newContext({viewport:{width:1280,height:800}})).newPage();p.on('pageerror',e=>errs.push(e.message));
 await p.goto(base+'?start=paiN%20Gaming',{waitUntil:'load'});await p.waitForSelector('#nav button[data-id="home"]');
 // full squad so the battle can run
 await p.evaluate(()=>{const R=['top','jungle','mid','adc','sup'];s.cards=R.map((r,i)=>({uid:'v'+i,id:NexusEngine.D.players.find(x=>x.role===r&&x.team&&x.photo||x.role===r&&x.team).id,role:r,rating:80,rarity:'OURO'}));
  s.squad=Object.fromEntries(R.map((r,i)=>[r,'v'+i]));s.sandbox=true;save();render()});
 await p.click('#nav button[data-id="cards"]');await p.waitForSelector('[data-a="cardplay"]');await p.click('[data-a="cardplay"]');
 await p.waitForSelector('#domArenaCanvas');
 for(const sel of ['[data-a="daplay"]','[data-a="daspeed"]','#domArenaSeek','.da-tl .da-mk','[data-a="daseek"]'])assert.equal(await p.locator(sel).count(),0,'sem '+sel);
 assert.match(await p.textContent('.da-controls'),/Transmissão ao vivo/);
 assert.ok(!/Rever|0\.5x|8x/.test(await p.textContent('.da-shell')),'sem Rever nem 0.5x-8x');
 const t0=await p.evaluate(()=>window.__domArena.t);await p.waitForTimeout(1500);const t1=await p.evaluate(()=>window.__domArena.t);
 assert.ok(t1>t0,'a partida anda sozinha: '+t0+' -> '+t1);
 if(shots)await p.screenshot({path:join(shots,'ut-tv-desktop.png')});
 assert.deepEqual(errs,[]);console.log('ut-tv: ok');
}finally{await br.close();srv.close()}
