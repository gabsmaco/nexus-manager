import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {join,extname,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
const dist=resolve(process.argv[2]||'dist'),exe=process.env.NEXUS_BROWSER;
if(!exe){console.log('team-theme: sem NEXUS_BROWSER, pulado');process.exit(0)}
const {chromium}=await import(process.env.NEXUS_PLAYWRIGHT?pathToFileURL(resolve(process.env.NEXUS_PLAYWRIGHT)).href:'playwright-core');
const MIME={'.html':'text/html','.js':'text/javascript','.css':'text/css','.png':'image/png','.webp':'image/webp','.json':'application/json','.svg':'image/svg+xml'};
const srv=createServer(async(q,r)=>{try{const u=decodeURIComponent(q.url.split('?')[0]);const f=join(dist,u==='/'?'index.html':u);if(!resolve(f).startsWith(dist)){r.writeHead(403);return r.end()}
 const b=await readFile(f);r.writeHead(200,{'content-type':MIME[extname(f)]||'application/octet-stream'});r.end(b)}catch(e){r.writeHead(404);r.end()}});
await new Promise(ok=>srv.listen(0,'127.0.0.1',ok));
const base='http://127.0.0.1:'+srv.address().port+'/',br=await chromium.launch({executablePath:exe,headless:true}),errs=[];
const shots=process.argv[3]?resolve(process.argv[3]):null;
const read=p=>p.evaluate(()=>{const c=getComputedStyle(document.documentElement),v=n=>c.getPropertyValue(n).trim();return {theme:document.documentElement.dataset.teamTheme||'',br1:v('--br-1'),status:['--ok','--danger','--info','--warn','--side-blue','--side-red'].map(v).join()}});
const open=async(vw,vh,q)=>{const p=await (await br.newContext({viewport:{width:vw,height:vh}})).newPage();p.on('pageerror',e=>errs.push(e.message));await p.goto(base+q,{waitUntil:'load'});await p.waitForSelector('#nav button[data-id="home"]',{state:'attached'});return p};
try{
 let status=null;const seenColors=new Set();
 for(const [vw,vh] of [[1280,800],[390,780]])for(const team of ['paiN Gaming','LOUD','RED Canids']){
  const p=await open(vw,vh,'?start='+encodeURIComponent(team)+'&tutorial=off');
  const a=await read(p);assert.equal(a.theme,team);seenColors.add(a.br1);status??=a.status;assert.equal(a.status,status,'status colours identical in every theme');
  for(const pg of ['home','roster','market']){await p.evaluate(x=>go(x),pg);await p.waitForTimeout(500);if(shots)await p.screenshot({path:join(shots,`${team.split(' ')[0]}-${pg}-${vw}.png`)})}
  await p.evaluate(()=>{const R=['top','jungle','mid','adc','sup'];s.cards=R.map((r,i)=>({uid:'v'+i,id:NexusEngine.D.players.find(x=>x.role===r&&x.team).id,role:r,rating:80,rarity:'O'}));s.squad=Object.fromEntries(s.cards.map(c=>[c.role,c.uid]));save();render();go('cards')});
  await p.waitForSelector('[data-a="dcup"]');await p.click('[data-a="dcup"]');await p.waitForSelector('#domArenaScore');await p.waitForTimeout(700);
  if(shots)await p.screenshot({path:join(shots,`${team.split(' ')[0]}-arena-${vw}.png`)});
  await p.close();
 }
 assert.equal(seenColors.size,3,'each club has its own accent: '+[...seenColors]);
 // a club without measured palette keeps the DOM red
 let p=await open(1280,800,'?start='+encodeURIComponent('Bilibili Gaming')+'&tutorial=off');let a=await read(p);assert.equal(a.theme,'');assert.equal(a.br1,'#f25a6f');await p.close();
 // switch in Configurações
 p=await open(1280,800,'?start=LOUD&tutorial=off');await p.evaluate(()=>go('settings'));await p.waitForSelector('#teamTheme',{state:'attached'});
 await p.click('#teamTheme h3');await p.click('[data-tt="off"]');a=await read(p);assert.equal(a.theme,'');assert.equal(a.br1,'#f25a6f');
 await p.evaluate(()=>go('home'));assert.equal((await read(p)).theme,'','stays off');
 await p.evaluate(()=>go('settings'));await p.waitForSelector('#teamTheme',{state:'attached'});await p.click('#teamTheme h3').catch(()=>{});if(!await p.isVisible('[data-tt="on"]'))await p.click('#teamTheme h3');await p.click('[data-tt="on"]');assert.equal((await read(p)).theme,'LOUD');await p.close();
 // new career: neutral page, preview only on the selected sheet, one line, never repeated after confirming
 p=await (await br.newContext({viewport:{width:1280,height:800}})).newPage();p.on('pageerror',e=>errs.push(e.message));await p.goto(base+'?tutorial=off',{waitUntil:'load'});await p.waitForSelector('#nav button[data-id]',{state:'attached'});if(await p.locator('#accnew').count()){await p.fill('#accnewName','Teste');await p.click('#accnew button')}await p.waitForSelector('.nc-pick');await p.selectOption('#ncregion','Brazil');
 await p.click('[data-a="ncteam"][data-id="LOUD"]');assert.equal(await p.locator('.nc-theme').count(),1);assert.equal((await read(p)).theme,'','the page itself keeps the DOM red');assert.equal(await p.locator('.nc-sheet.nc-themed').count(),1);
 if(shots)await p.screenshot({path:join(shots,'nova-carreira-LOUD.png')});
 await p.click('[data-a="ncgo"]');await p.waitForFunction(()=>document.documentElement.dataset.teamTheme==='LOUD');assert.equal(await p.evaluate(()=>localStorage.getItem('nexus-team-theme-seen')),'1');
 await p.close();
 // a player who already saw the line does not see it again in the next new career
 const cx=await br.newContext({viewport:{width:1280,height:800}});await cx.addInitScript(()=>localStorage.setItem('nexus-team-theme-seen','1'));
 p=await cx.newPage();p.on('pageerror',e=>errs.push(e.message));await p.goto(base+'?tutorial=off',{waitUntil:'load'});await p.waitForSelector('#nav button[data-id]',{state:'attached'});
 if(await p.locator('#accnew').count()){await p.fill('#accnewName','Teste');await p.click('#accnew button')}await p.waitForSelector('#ncregion');await p.selectOption('#ncregion','Brazil');await p.click('[data-a="ncteam"][data-id="RED Canids"]');
 assert.equal(await p.locator('.nc-sheet.nc-themed').count(),1);assert.equal(await p.locator('.nc-theme').count(),0,'not repeated');await p.close();
 assert.deepEqual(errs,[],'page errors');console.log('team-theme browser: ok');
}finally{await br.close();srv.close()}
