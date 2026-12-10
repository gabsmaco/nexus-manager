// S3 + S6 (MSG-118) in a real browser: the Arena end text says the minutes of the clock; Season "Resultados recentes" marks the winner with text (V) and own Vitória/Derrota, not only bold.
//   NEXUS_BROWSER="<edge/chrome>" node tests/browser/arena-s3-s6.mjs dist
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {join,extname,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
const dist=resolve(process.argv[2]||'dist'),exe=process.env.NEXUS_BROWSER;
if(!exe){console.log('arena-s3-s6: sem NEXUS_BROWSER, pulado');process.exit(0)}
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
 await p.evaluate(()=>NexusArena.seek(NexusArena.state().duration));await p.waitForTimeout(800);
 const t=await p.evaluate(()=>({feed:document.getElementById('domArenaFeed').textContent,dur:NexusArena.state().duration,clock:document.querySelector('#domArenaScore .da-kills em').textContent}));
 const m=/em (\d+) minutos/.exec(t.feed);assert.ok(m,'texto de fim com minutos: '+t.feed.slice(0,160));
 assert.equal(Number(m[1]),Math.max(1,Math.round(t.dur/60)),'minutos do texto = relógio ('+t.clock+')');
 assert.equal(t.clock.slice(0,2),String(Math.floor(t.dur/60)).padStart(2,'0'),'relógio mostra o mesmo minuto');
 await p.evaluate(()=>{NexusArena.closeExternal();const q=NexusEngine.seasonInfo(s);const o=q.standings.find(x=>x.id!==s.team).id;s.season.results.push({round:1,a:s.team,b:o,winner:s.team},{round:2,a:o,b:s.team,winner:o});save();go('league')});
 await p.waitForSelector('.lg-res li');
 const rows=await p.locator('.lg-res li').allInnerTexts();
 assert.ok(rows.some(x=>/(^|\s)V(\s|$)/.test(x)),'marcador V do vencedor: '+JSON.stringify(rows));
 assert.ok(rows.some(x=>/Vitória/i.test(x))&&rows.some(x=>/Derrota/i.test(x)),'Vitória e Derrota do seu time: '+JSON.stringify(rows));
 assert.deepEqual(errs,[]);console.log('arena-s3-s6: ok');
}finally{await br.close();srv.close()}
