// Player's real story comes FIRST (owner 09/12, 02-MSG-062/063): in the career's player modal it sits right under the name
// and country line, and in the Ultimate Nexus squad a tap on a card's photo or name opens it, while picking a position
// (tap elsewhere on the slot) and Escalar still work.
// Usage: NEXUS_BROWSER=<edge|chrome> NEXUS_PLAYWRIGHT=<playwright-core index.mjs> node tests/browser/player-story.mjs [dist]
import http from 'node:http';import assert from 'node:assert/strict';
import {readFileSync,existsSync,statSync} from 'node:fs';import {join,extname,resolve,normalize,sep} from 'node:path';import {pathToFileURL} from 'node:url';
const {chromium}=await import(pathToFileURL(process.env.NEXUS_PLAYWRIGHT||'playwright-core').href).catch(()=>import('playwright-core'));
const dist=resolve(process.argv[2]||'dist');
const M={'.html':'text/html; charset=utf-8','.js':'text/javascript','.css':'text/css','.json':'application/json','.webp':'image/webp','.png':'image/png','.svg':'image/svg+xml'};
const srv=http.createServer((q,r)=>{let p=decodeURIComponent(new URL(q.url,'http://x').pathname);if(p==='/')p='/index.html';const f=normalize(join(dist,p));if(!f.startsWith(dist+sep)||!existsSync(f)||!statSync(f).isFile()){r.writeHead(404);r.end();return}r.writeHead(200,{'content-type':M[extname(f)]||'application/octet-stream'});r.end(readFileSync(f))});
await new Promise(ok=>srv.listen(0,'127.0.0.1',ok));
const b=await chromium.launch({executablePath:process.env.NEXUS_BROWSER,headless:true});
try{
 const p=await b.newPage({viewport:{width:1366,height:900}});const errs=[];p.on('pageerror',e=>errs.push(e.message));
 await p.goto('http://127.0.0.1:'+srv.address().port+'/');await p.waitForSelector('#nav button[data-id], #accnew, .nc-pick');
 if(await p.locator('#accnew').count()){await p.fill('#accnewName','Teste');await p.click('#accnew button');await p.waitForSelector('.nc-pick')}
 if(await p.locator('.nc-pick').count()){await p.selectOption('#ncregion','Brazil');await p.click('[data-a="ncteam"][data-id="paiN Gaming"]');await p.click('[data-a="ncgo"]');await p.waitForFunction(()=>!document.querySelector('.nc-pick')&&typeof s!=='undefined'&&s.team)}
 const order=()=>p.evaluate(()=>{const m=document.getElementById('modal');return [...m.children].map(x=>x.tagName+(x.className?'.'+String(x.className).split(' ')[0]:''))});
 // 1. career modal: story right after the name row and the country line
 await p.click('#nav button[data-id="roster"]');await p.waitForSelector('[data-a="profile"]');await p.click('[data-a="profile"]');await p.waitForSelector('#modal[open]');
 const o1=await order();assert.equal(o1[0],'DIV.row');assert.equal(o1[1],'P');assert.equal(o1[2],'DIV.pl-tabs','tabs come right after the header: '+JSON.stringify(o1.slice(0,6)));
 assert.equal(await p.getAttribute('#modal [data-pltab="historia"]','aria-selected'),'true','História is the tab open first');assert.ok(await p.locator('#modal .pl-pane:not([hidden]) .pl-story, #modal .pl-pane:not([hidden]) .ut-career').count()>0,'the real story is inside the open tab');
 await p.click('#modal [data-a="close"]');
 // 2. Ultimate Nexus squad
 await p.evaluate(()=>{const E=NexusEngine,R=['top','jungle','mid','adc','sup'],pl=E.D.players;
  s.cards=R.map((r,i)=>({uid:'b'+i,id:pl.find(x=>x.team==='T1'&&x.role===r).id,role:r,rating:80,rarity:'OURO'})).concat(R.map((r,i)=>({uid:'c'+i,id:pl.filter(x=>x.team==='Gen.G'&&x.role===r)[0]?.id||pl.find(x=>x.role===r).id,role:r,rating:70,rarity:'PRATA'})));
  s.squad={top:'b0',jungle:'b1',mid:'b2',adc:'b3',sup:'b4'};save();render()});
 await p.click('#nav button[data-id="cards"]');await p.click('[data-a="utab"][data-id="squad"]');await p.waitForSelector('.ut-slot .ut-card[data-uid]');
 const slots=await p.locator('.ut-slot.on').count();
 await p.click('.ut-slot:first-of-type .ut-photo');await p.waitForSelector('#modal[open]');
 const o2=await order();assert.equal(await p.locator('#modal .ut-sheet > .pl-tabs').count(),1,'UT sheet has tabs: '+JSON.stringify(o2));
 assert.equal(await p.locator('.ut-slot.on').count(),slots,'tapping the photo did not pick the position');
 await p.click('#modal [data-a="close"]');
 // 3. tapping elsewhere on the slot still picks the position, and the pick list opens the story by name
 await p.click('.ut-slot:first-of-type .ut-top');await p.waitForSelector('.ut-slot.on');
 await p.waitForSelector('.ut-pick .ut-card[data-uid] .ut-name');await p.click('.ut-pick .ut-card[data-uid] .ut-name');await p.waitForSelector('#modal[open]');
 assert.equal(await p.locator('#modal .ut-sheet > .pl-tabs').count(),1,'pick-list sheet has tabs');await p.click('#modal [data-a="close"]');
 assert.ok(await p.locator('.ut-pick [data-a="cardassign"]').count()>0,'Escalar/Titular are still there');
 assert.deepEqual(errs,[]);
 console.log('player-story: ok');
}finally{await b.close();srv.close()}
