// Open rooms like a game lobby (02-MSG-069): a signed-in player creates a PUBLIC room and waits ("Aguardando adversário…");
// another player sees it in "Salas abertas" with the host, format, seats (1/2) and how long it has been waiting, taps Entrar
// and both are in the room; the host's own entry says Abrir; a cancelled room leaves the list. Lab server in memory (no port
// outside 127.0.0.1, no cost). Expiry of open rooms is covered by the kernel tests.
// Usage: NEXUS_BROWSER=<edge|chrome> NEXUS_PLAYWRIGHT=<playwright-core index.mjs> node tests/browser/rooms-open-lobby.mjs [dist]
import assert from 'node:assert/strict';import {resolve} from 'node:path';import {pathToFileURL} from 'node:url';
const {chromium}=await import(pathToFileURL(process.env.NEXUS_PLAYWRIGHT||'playwright-core').href).catch(()=>import('playwright-core'));
const dist=resolve(process.argv[2]||'dist');
const S=await import('../../server/rooms-server.mjs');const {E:SE,K:SK}=S.loadEngine();const db=S.openStore(':memory:');
const lab=S.createServer({db,E:SE,K:SK,testAuth:true,staticDir:dist});await new Promise(ok=>lab.listen(0,'127.0.0.1',ok));
const LAB=`http://127.0.0.1:${lab.address().port}/?start=paiN%20Gaming`;
const b=await chromium.launch({executablePath:process.env.NEXUS_BROWSER,headless:true});
try{
 const errs=[];
 const open=async()=>{const c=await b.newContext({viewport:{width:1440,height:900}});const p=await c.newPage();p.on('pageerror',e=>errs.push(e.message));await p.goto(LAB);
  await p.waitForFunction(()=>typeof s!=='undefined'&&s.team&&window.DomRooms,null,{timeout:30000});
  if(await p.locator('#nav .dm-more').count())await p.click('#nav .dm-more');// staged menu: Salas lives under "Mais" on a young career
  await p.click('#nav button[data-id="rooms"]');await p.waitForSelector('.rm-hero');return p};
 const login=async(p,u,pin)=>{await p.fill('#rmUser',u);await p.fill('#rmPin',pin);await p.click('[data-a="rmlogin"]');await p.waitForSelector('.rm-banner >> text=conectado como')};
 const a=await open(),c=await open();
 assert.equal(await a.evaluate(()=>DomRooms.transport()),'http');
 await login(a,'ana','1234');await login(c,'beto','5678');
 // ana creates a public room (the default) and waits
 assert.equal(await a.locator('input[name="rmvis"][value="public"]').isChecked(),true,'public is the default');
 await a.click('[data-a="rmcreate"]');await a.waitForSelector('.rm-room');
 assert.match(await a.locator('.rm-room').innerText(),/Aguardando adversário/);
 assert.equal(await a.locator('.rm-room [data-a="rmenter"]').count(),0,'the host has no Entrar on their own room');
 // beto sees it in the lobby list with the details, and can enter with one tap
 await c.waitForSelector('.rm-open li',{timeout:15000});
 const row=await c.locator('.rm-open li').first().innerText();
 assert.match(row,/ana/);assert.match(row,/BO1/);assert.match(row,/1\/2/);assert.match(row,/aberta há \d+:\d\d/);
 assert.equal(await c.locator('.rm-open li [data-a="rmenter"]').count(),1);
 // ana's own list entry (back in the lobby) says Abrir, not Entrar
 await a.click('[data-a="rmback"]');await a.waitForSelector('.rm-open li');
 assert.equal(await a.locator('.rm-open li [data-a="rmenter"]').count(),0);assert.equal(await a.locator('.rm-open li [data-a="rmopen"]').count(),1);
 await c.click('.rm-open li [data-a="rmenter"]');await c.waitForSelector('.rm-state.rm-full');
 await a.click('.rm-open li [data-a="rmopen"]');await a.waitForSelector('.rm-state.rm-full',{timeout:15000});
 assert.match(await a.locator('.rm-sides').innerText(),/beto/);assert.match(await c.locator('.rm-sides').innerText(),/ana/);
 // beto leaves: the room opens again for others; ana cancels it and it leaves the list
 await c.click('[data-a="rmleave"]');await c.click('[data-a="rmback"]');await c.waitForSelector('.rm-open li',{timeout:15000});
 await a.waitForSelector('.rm-state.rm-open',{timeout:15000});
 await a.click('[data-a="rmleave"]');await a.waitForSelector('.rm-state.rm-cancelled',{timeout:15000});
 await c.waitForFunction(()=>!document.querySelector('.rm-open li'),null,{timeout:20000});
 assert.deepEqual(errs,[]);
 console.log('rooms-open-lobby: ok');
}finally{await b.close();lab.close()}
