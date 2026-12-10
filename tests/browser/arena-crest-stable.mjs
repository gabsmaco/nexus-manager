// "Logo piscando" (Bloco A, MSG-103/104): the DOM Arena header must NOT recreate the team crest <img> on every tick (it did ~10x per second:
// 60 rewrites and 60 new <img> in 6 s). While the match plays, the crest element stays the same, only the middle block (clock, gold) updates.
//   NEXUS_BROWSER="<edge/chrome>" node tests/browser/arena-crest-stable.mjs dist
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {join,extname,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
const dist=resolve(process.argv[2]||'dist'),exe=process.env.NEXUS_BROWSER;
if(!exe){console.log('arena-crest-stable: sem NEXUS_BROWSER, pulado');process.exit(0)}
const {chromium}=await import(process.env.NEXUS_PLAYWRIGHT?pathToFileURL(resolve(process.env.NEXUS_PLAYWRIGHT)).href:'playwright-core');
const MIME={'.html':'text/html','.js':'text/javascript','.css':'text/css','.png':'image/png','.webp':'image/webp','.json':'application/json','.svg':'image/svg+xml'};
const srv=createServer(async(q,r)=>{try{const u=decodeURIComponent(q.url.split('?')[0]);const f=join(dist,u==='/'?'index.html':u);if(!resolve(f).startsWith(dist)){r.writeHead(403);return r.end()}
 const b=await readFile(f);r.writeHead(200,{'content-type':MIME[extname(f)]||'application/octet-stream'});r.end(b)}catch(e){r.writeHead(404);r.end()}});
await new Promise(ok=>srv.listen(0,'127.0.0.1',ok));
const base='http://127.0.0.1:'+srv.address().port+'/',br=await chromium.launch({executablePath:exe,headless:true}),errs=[];
try{
 const p=await (await br.newContext({viewport:{width:1280,height:800}})).newPage();p.on('pageerror',e=>errs.push(e.message));
 await p.goto(base+'?start=paiN%20Gaming&tutorial=off',{waitUntil:'load'});await p.waitForSelector('#nav button[data-id="home"]');
// CI has no logos/ (git-ignored): a fixture crest stands in, only when no club has one
 await p.evaluate(()=>{const T=NexusEngine.T;if(!Object.values(T).some(t=>t.logo))for(const t of Object.values(T))t.logo='icon.svg';const R=['top','jungle','mid','adc','sup'];s.cards=R.map((r,i)=>({uid:'v'+i,id:NexusEngine.D.players.find(x=>x.role===r&&x.team&&x.photo||x.role===r&&x.team).id,role:r,rating:80,rarity:'O'}));s.squad=Object.fromEntries(R.map((r,i)=>[r,'v'+i]));s.sandbox=true;save();render()});
 await p.click('#nav button[data-id="cards"]');await p.waitForSelector('[data-a="dcup"]');await p.click('[data-a="dcup"]');await p.waitForSelector('#domArenaScore');await p.waitForTimeout(500);
 if(await p.locator('[data-a="daplay"]').count())await p.click('[data-a="daplay"]');await p.waitForTimeout(500);
 const r=await p.evaluate(()=>new Promise(done=>{const el=document.getElementById('domArenaScore'),teamImgs=()=>[...el.querySelectorAll('.da-team img')];let first=teamImgs(),replaced=0,rec=0;const t0=window.__domArena?.t||0;
  const mo=new MutationObserver(l=>{rec+=l.length;const now=teamImgs();if(first.length&&now.some((x,i)=>x!==first[i])){replaced++;first=now}});mo.observe(el,{childList:true,subtree:true});
  setTimeout(()=>{mo.disconnect();done({replaced,rec,advanced:(window.__domArena?.t||0)-t0,imgs:first.length,tile:el.querySelectorAll('.da-team .tc').length})},4000)}));
 assert.ok(r.advanced>1,'a partida precisa estar rodando: '+r.advanced);
 assert.ok(r.imgs>=1,'escudo presente');
 assert.equal(r.replaced,0,'o <img> do escudo foi recriado '+r.replaced+' vezes em 4 s (piscar)');
 assert.ok(r.tile>=1,'escudo no ladrilho do teamCrest');
 assert.ok(r.rec>0,'o bloco do meio (relogio/ouro) segue atualizando');
 assert.deepEqual(errs,[]);console.log('arena-crest-stable: ok '+JSON.stringify(r));
}finally{await br.close();srv.close()}
