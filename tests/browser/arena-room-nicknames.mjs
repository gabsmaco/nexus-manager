// S1 (MSG-118): a room match shows the players' nicknames in the Arena header and the end text, never "Adversário"/"voce".
//   NEXUS_BROWSER="<edge/chrome>" node tests/browser/arena-room-nicknames.mjs dist
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {join,extname,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
const dist=resolve(process.argv[2]||'dist'),exe=process.env.NEXUS_BROWSER;
if(!exe){console.log('arena-room-nicknames: sem NEXUS_BROWSER, pulado');process.exit(0)}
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
 const rep=await p.evaluate(()=>NexusArena.scene().report);
 const names=await p.evaluate(rep=>{NexusArena.closeExternal();const ok=NexusArena.openExternal({day:'amistoso',opponent:'ana_host × beto_guest',win:false,kills:3,enemy:9,minutes:30,report:rep,draft:null});page='arena';render();return ok},rep);
 assert.ok(names,'sala aberta na Arena');await p.waitForSelector('#domArenaScore .da-team.red b');
 await p.evaluate(()=>NexusArena.seek(NexusArena.state().duration));await p.waitForTimeout(800);
 const t=await p.evaluate(()=>({blue:document.querySelector('#domArenaScore .da-team.blue b').textContent,red:document.querySelector('#domArenaScore .da-team.red b').textContent,feed:document.getElementById('domArenaFeed').textContent}));
 assert.equal(t.blue,'ana_host');assert.equal(t.red,'beto_guest');
 assert.ok(!/Adversário/.test(t.red+t.feed),'sem "Adversário": '+JSON.stringify(t));
 assert.ok(/beto_guest vence/.test(t.feed),'vencedor pelo apelido: '+t.feed.slice(0,200));
 assert.deepEqual(errs,[]);console.log('arena-room-nicknames: ok');
}finally{await br.close();srv.close()}
