// Deterministic reproduction of the CI failure of 9add154 (Live Demo "Partida: notas e MVP"): a handler writes into
// window.__domArena (timeline marker: done:false) and, before any frame runs, the clock returns to the value of the
// last drawn frame (jump to the end). Since f74f0a5 idle frames were skipped entirely, so the stale done:false stayed
// and the match flow never reached the post-game. The state must be rebuilt on EVERY frame; only the map drawing may
// be skipped. Usage: NEXUS_BROWSER=<edge|chrome> NEXUS_PLAYWRIGHT=<playwright-core index.mjs> node tests/browser/arena-idle-state.mjs [dist]
import http from 'node:http';import assert from 'node:assert/strict';
import {readFileSync,existsSync,statSync} from 'node:fs';import {join,extname,resolve,normalize,sep} from 'node:path';import {pathToFileURL} from 'node:url';
const {chromium}=await import(pathToFileURL(process.env.NEXUS_PLAYWRIGHT||'playwright-core').href).catch(()=>import('playwright-core'));
const dist=resolve(process.argv[2]||'dist');
const M={'.html':'text/html; charset=utf-8','.js':'text/javascript','.css':'text/css','.json':'application/json','.webp':'image/webp','.png':'image/png','.svg':'image/svg+xml'};
const srv=http.createServer((q,r)=>{let p=decodeURIComponent(new URL(q.url,'http://x').pathname);if(p==='/')p='/index.html';const f=normalize(join(dist,p));if(!f.startsWith(dist+sep)||!existsSync(f)||!statSync(f).isFile()){r.writeHead(404);return r.end()}r.writeHead(200,{'content-type':M[extname(f)]||'application/octet-stream'});r.end(readFileSync(f))});
await new Promise(ok=>srv.listen(0,'127.0.0.1',ok));
const b=await chromium.launch({executablePath:process.env.NEXUS_BROWSER,headless:true});
try{
 const p=await b.newPage({viewport:{width:1600,height:900}});const errs=[];p.on('pageerror',e=>errs.push(e.message));
 await p.goto('http://127.0.0.1:'+srv.address().port+'/');await p.waitForSelector('#nav button[data-id]');
 if(await p.locator('#accnew').count()){await p.fill('#accnewName','Teste');await p.click('#accnew button');await p.waitForSelector('.nc-pick')}
 if(await p.locator('.nc-pick').count()){await p.selectOption('#ncregion','Brazil');await p.click('[data-a="ncteam"][data-id="paiN Gaming"]');await p.click('[data-a="ncgo"]');await p.waitForFunction(()=>!document.querySelector('.nc-pick'))}
 await p.evaluate(()=>{const E=NexusEngine,R=['top','jungle','mid','adc','sup'];s.cards=R.map((r,i)=>({uid:'b'+i,id:E.D.players.find(x=>x.team==='T1'&&x.role===r).id,rating:80,rarity:'OURO'}));s.squad=Object.fromEntries(R.map((r,i)=>[r,'b'+i]));s.utCup=null;const g=DomUtCup.start(s).game;NexusArena.openExternal({day:'copa',opponent:'IA',label:'X',win:g.win,kills:g.kills,enemy:g.enemy,minutes:g.minutes,report:g.report,draft:g.draft});page='arena';render()});
 await p.waitForSelector('.da-shell canvas');
 // finished and idle
 await p.evaluate(()=>NexusArena.seek(NexusArena.state().duration));await p.waitForTimeout(600);
 assert.equal(await p.evaluate(()=>window.__domArena.done),true,'match at the end: done');
 // the race, in one task: marker click (writes done:false) then back to the end before any frame
 await p.evaluate(()=>{const m=document.querySelector('.da-tl .da-mk');m.click();NexusArena.seek(NexusArena.state().duration)});
 await p.waitForTimeout(600);
 const st=await p.evaluate(()=>({done:window.__domArena.done,t:window.__domArena.t,dur:window.__domArena.duration,idle:window.__domArena.idle}));
 assert.equal(st.done,true,'stale state corrected on the next frame: '+JSON.stringify(st));
 assert.ok(st.idle>0,'the frames after the end were idle (map not redrawn): '+JSON.stringify(st));
 assert.deepEqual(errs,[]);
 console.log('arena-idle-state ok: estado reconstruído a cada quadro, mesmo sem redesenhar o mapa '+JSON.stringify(st));
}finally{await b.close();srv.close()}
