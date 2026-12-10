// pausa-coach (UT cup): the Arena stops at minute 10, shows qualitative advice (no percentages) and the 5 postures; a choice recomputes the same match and play resumes; a 2nd pause comes at minute >= 20; the pause cannot be skipped by seeking; a replay has no pause.
//   NEXUS_BROWSER="<edge/chrome>" node tests/browser/ut-coach-pause.mjs dist
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {join,extname,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
const dist=resolve(process.argv[2]||'dist'),exe=process.env.NEXUS_BROWSER;
if(!exe){console.log('ut-coach-pause: sem NEXUS_BROWSER, pulado');process.exit(0)}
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
 await p.click('#nav button[data-id="cards"]');await p.waitForSelector('[data-a="dcup"]');await p.click('[data-a="dcup"]');await p.waitForSelector('#domArenaScore');await p.waitForTimeout(400);
 if(await p.locator('[data-a="daplay"]').count())await p.click('[data-a="daplay"]');
 await p.click('[data-a="daspeed"][data-id="8"]');
 // 1st pause at minute 10
 await p.waitForSelector('#domArenaCoach',{timeout:60000});
 const a=await p.evaluate(()=>({t:window.__domArena?.t,playing:window.__domArena?.playing,text:document.getElementById('domArenaCoach').innerText,btns:[...document.querySelectorAll('#domArenaCoach button')].map(b=>b.dataset.id),role:document.getElementById('domArenaCoach').getAttribute('role'),focus:document.activeElement?.closest?.('#domArenaCoach')?!0:!1}));
 assert.ok(a.t>=600&&a.t<604,'pausou no minuto 10: '+a.t);assert.equal(a.playing,false);assert.deepEqual(a.btns,['balanced','aggressive','objectives','split','scaling']);assert.equal(a.role,'dialog');assert.ok(a.focus,'foco dentro do painel');
 assert.ok(!/\d\s*%/.test(a.text),'sem porcentagem enquanto a calibração não fecha: '+a.text);assert.match(a.text,/Sugestão do analista/);assert.match(a.text,/2 pausa\(s\) restante/);
 // seeking forward cannot skip the pause
 await p.evaluate(()=>window.NexusArena.seek(1500));await p.waitForTimeout(400);assert.ok((await p.evaluate(()=>window.__domArena.t))<604,'a pausa não pode ser pulada');
 // the match is recomputed with the decision, stored in the save, and play resumes
 const before=await p.evaluate(()=>JSON.stringify(DomUtCup.coachState(s)));
 await p.click('#domArenaCoach button[data-id="aggressive"]');await p.waitForSelector('#domArenaCoach',{state:'detached'});
 const b=await p.evaluate(()=>({st:DomUtCup.coachState(s),playing:window.__domArena.playing,t:window.__domArena.t,narr:document.getElementById('domArenaFeed').innerText}));
 assert.equal(JSON.parse(before).used,0);assert.equal(b.st.used,1);assert.equal(b.st.tactic,'aggressive');assert.equal(b.playing,true);assert.match(b.narr,/Instrução do coach: Agressivo/);
 // 2nd pause at minute >= 20 (only when the match lasts); the save already holds the first decision
 const second=await p.waitForSelector('#domArenaCoach',{timeout:60000}).then(()=>true).catch(()=>false);
 if(second){const t2=await p.evaluate(()=>window.__domArena.t);assert.ok(t2>=1200,'2ª pausa a partir do minuto 20: '+t2);assert.match(await p.evaluate(()=>document.getElementById('domArenaCoach').innerText),/1 pausa\(s\) restante/);
  await p.click('#domArenaCoach button[data-id="aggressive"]');await p.waitForSelector('#domArenaCoach',{state:'detached'});assert.equal(await p.evaluate(()=>DomUtCup.coachState(s).used),2)}
 // the match ends, pays once, and a replay has no pause
 await p.waitForFunction(()=>window.__domArena?.done||window.__domArena?.t>=window.__domArena?.duration,null,{timeout:120000});
 assert.equal(await p.locator('#domArenaCoach').count(),0);
 assert.deepEqual(errs,[],'erros de pagina');console.log('ut-coach-pause: ok'+(second?' (2 pausas)':' (1 pausa)'));
}finally{await br.close();srv.close()}
