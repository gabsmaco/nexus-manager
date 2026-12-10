// Lote M (MSG-137 M1/M2/M10): the Arena shows only what already happened (state of the last completed minute), text events use the exact engine second, and the narration/controls are accessible.
//   NEXUS_BROWSER="<edge/chrome>" node tests/browser/arena-fidelity.mjs dist
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {join,extname,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
const dist=resolve(process.argv[2]||'dist'),exe=process.env.NEXUS_BROWSER;
if(!exe){console.log('arena-fidelity: sem NEXUS_BROWSER, pulado');process.exit(0)}
const {chromium}=await import(process.env.NEXUS_PLAYWRIGHT?pathToFileURL(resolve(process.env.NEXUS_PLAYWRIGHT)).href:'playwright-core');
const MIME={'.html':'text/html','.js':'text/javascript','.css':'text/css','.png':'image/png','.webp':'image/webp','.json':'application/json','.svg':'image/svg+xml'};
const srv=createServer(async(q,r)=>{try{const u=decodeURIComponent(q.url.split('?')[0]);const f=join(dist,u==='/'?'index.html':u);if(!resolve(f).startsWith(dist)){r.writeHead(403);return r.end()}
 const b=await readFile(f);r.writeHead(200,{'content-type':MIME[extname(f)]||'application/octet-stream'});r.end(b)}catch(e){r.writeHead(404);r.end()}});
await new Promise(ok=>srv.listen(0,'127.0.0.1',ok));
const base='http://127.0.0.1:'+srv.address().port+'/',br=await chromium.launch({executablePath:exe,headless:true}),errs=[];
try{
 const p=await (await br.newContext({viewport:{width:1280,height:800}})).newPage();p.on("pageerror",e=>errs.push(e.message));
 await p.goto(base+'?start=paiN%20Gaming&tutorial=off',{waitUntil:'load'});await p.waitForSelector('#nav button[data-id="home"]');
 await p.evaluate(()=>{const R=['top','jungle','mid','adc','sup'];s.cards=R.map((r,i)=>({uid:'v'+i,id:NexusEngine.D.players.find(x=>x.role===r&&x.team&&x.photo||x.role===r&&x.team).id,role:r,rating:80,rarity:'O'}));s.squad=Object.fromEntries(R.map((r,i)=>[r,'v'+i]));s.sandbox=true;save();render()});
 await p.click('#nav button[data-id="cards"]');await p.waitForSelector('[data-a="dcup"]');await p.click('[data-a="dcup"]');await p.waitForSelector('#domArenaScore');await p.waitForTimeout(500);
 if(await p.locator('[data-a="daplay"]').count())await p.click('[data-a="daplay"]');await p.waitForTimeout(1500);
 // M1: at the start of minute m the score shows the state of the LAST COMPLETED minute (snapshot m-2), never the end of minute m (snapshot m-1)
 const r=await p.evaluate(async()=>{const L=window.NexusArena.latest(),rep=L.report||L.rep||L,sn=rep.snapshots,out=[];
  const sum=(s,i)=>s&&s.positions?s.positions[i].reduce((n,x)=>n+(x.gold||0),0):0,k=v=>(Math.round(v/100)/10).toFixed(1)+'k';
  for(const m of [3,6,8,10]){window.NexusArena.seek(m*60);await new Promise(r=>setTimeout(r,150));const shown=(document.getElementById('domArenaScore').innerText.match(/[0-9.,]+k ouro/g)||[])[0];out.push({m,shown,a:k(sum(sn[m-2],0))+' ouro',b:k(sum(sn[m-1],0))+' ouro'})}
  const withAt=rep.feed.filter(e=>e.text&&Number.isFinite(e.at)).length;
  // the coach pause (minute 10 of the cup match) cannot be skipped: jumping past it comes back to it
  window.NexusArena.seek(20*60);await new Promise(r=>setTimeout(r,400));out.pause=Math.floor(window.NexusArena.state().t/60);
  window.NexusArena.seek(125);await new Promise(r=>setTimeout(r,300));const sl=document.getElementById('domArenaSeek');
  return {pause:out.pause,out,withAt,feedRole:document.getElementById('domArenaFeed').getAttribute('role'),live:document.getElementById('domArenaFeed').getAttribute('aria-live'),canvasRole:document.getElementById('domArenaCanvas').getAttribute('role'),valuetext:sl&&sl.getAttribute('aria-valuetext'),pressed:[...document.querySelectorAll('.da-controls [aria-pressed]')].length}});
 assert.equal(r.pause,10,'the clock stops at the coach pause');
 for(const x of r.out){assert.equal(x.shown,x.a,'minuto '+x.m+': placar deve mostrar o último minuto concluído ('+x.a+'), mostrou '+x.shown+' (fim do minuto seria '+x.b+')');assert.notEqual(x.a,x.b)}
 assert.ok(r.withAt>0,'o relatório traz o segundo exato (at) dos eventos de texto, que a Arena usa (M2)');
 assert.equal(r.feedRole,'log');assert.equal(r.live,'polite');assert.equal(r.canvasRole,'img');assert.match(r.valuetext||'',/^\d\d:\d\d de \d\d:\d\d$/);assert.ok(r.pressed>=4,'botões de alternância expõem aria-pressed: '+r.pressed);
 assert.deepEqual(errs,[],'erros de pagina');console.log('arena-fidelity: ok');
}finally{await br.close();srv.close()}
