// Player sheet (02-MSG-088/089): a card in the Collection opens it; tabs Resumo | História | Estatísticas | Campeões with História open first;
// arrow keys move between tabs; Escalar / Tirar do squad work from the sheet; Enter on a focused card opens it.
//   NEXUS_BROWSER="<edge/chrome>" node tests/browser/ut-ficha.mjs dist [pasta-de-prints]
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile,mkdir} from 'node:fs/promises';
import {join,extname,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
const dist=resolve(process.argv[2]||'dist'),shots=process.argv[3]?resolve(process.argv[3]):null,exe=process.env.NEXUS_BROWSER;
if(!exe){console.log('ut-ficha: sem NEXUS_BROWSER, pulado');process.exit(0)}
if(shots)await mkdir(shots,{recursive:true});
const {chromium}=await import(process.env.NEXUS_PLAYWRIGHT?pathToFileURL(resolve(process.env.NEXUS_PLAYWRIGHT)).href:'playwright-core');
const MIME={'.html':'text/html','.js':'text/javascript','.css':'text/css','.png':'image/png','.webp':'image/webp','.json':'application/json','.svg':'image/svg+xml'};
const srv=createServer(async(q,r)=>{try{const u=decodeURIComponent(q.url.split('?')[0]);const f=join(dist,u==='/'?'index.html':u);if(!resolve(f).startsWith(dist)){r.writeHead(403);return r.end()}
 const b=await readFile(f);r.writeHead(200,{'content-type':MIME[extname(f)]||'application/octet-stream'});r.end(b)}catch(e){r.writeHead(404);r.end()}});
await new Promise(ok=>srv.listen(0,'127.0.0.1',ok));
const base='http://127.0.0.1:'+srv.address().port+'/',br=await chromium.launch({executablePath:exe,headless:true}),errs=[];
const run=async(vp,name)=>{
 const p=await (await br.newContext({viewport:vp})).newPage();p.on('pageerror',e=>errs.push(e.message));
 await p.goto(base+'?start=paiN%20Gaming',{waitUntil:'load'});await p.waitForSelector('#nav button[data-id="home"]');
 await p.evaluate(()=>{const R=['top','jungle','mid','adc','sup'],pl=NexusEngine.D.players.filter(x=>R.includes(x.role)&&x.team&&(x.history||[]).length&&x.stats&&x.pool);
  const pick=r=>pl.find(x=>x.role===r);s.cards=R.map((r,i)=>({uid:'f'+i,id:pick(r).id,role:r,rating:75,rarity:'OURO'}));s.squad={};s.utNoPhoto=[];save();render()});
 await p.click('#nav button[data-id="cards"]');await p.waitForSelector('.ut-tabs');await p.click('.ut-tabs [data-id="collection"]');await p.waitForSelector('.ut-card[data-uid]');
 // whole card opens the sheet
 await p.click('.ut-card[data-uid="f0"]');await p.waitForSelector('#modal[open] .pl-tabs');
 const tabs=await p.$$eval('#modal [role="tab"]',b=>b.map(x=>x.textContent));assert.deepEqual(tabs,['Resumo','História','Estatísticas','Campeões']);
 assert.equal(await p.getAttribute('#modal [data-pltab="historia"]','aria-selected'),'true');
 assert.equal(await p.locator('#modal .pl-pane:not([hidden])').count(),1,'one open pane');
 assert.ok((await p.textContent('#modal .pl-pane:not([hidden])')).trim().length>20,'História has content');
 if(shots)await p.screenshot({path:join(shots,'ficha-historia-'+name+'.png')});
 // keyboard: ArrowRight moves to Estatísticas
 await p.focus('#modal [data-pltab="historia"]');await p.keyboard.press('ArrowRight');
 assert.equal(await p.getAttribute('#modal [data-pltab="stats"]','aria-selected'),'true');assert.equal(await p.locator('#modal .pl-pane:not([hidden])').count(),1);
 await p.click('#modal [data-pltab="campeoes"]');assert.ok((await p.textContent('#modal .pl-pane:not([hidden])')).trim().length>5);
 if(shots)await p.screenshot({path:join(shots,'ficha-campeoes-'+name+'.png')});
 // Escalar from the sheet, then Tirar do squad
 await p.click('#modal [data-a="utassign"]');await p.waitForSelector('#modal [data-a="utunassign"]');assert.equal(await p.evaluate(()=>s.squad.top),'f0');
 await p.click('#modal [data-a="utunassign"]');await p.waitForSelector('#modal [data-a="utassign"]');assert.equal(await p.evaluate(()=>s.squad.top),undefined);
 await p.click('#modal [data-a="close"]');
 // Enter on a focused card
 await p.focus('.ut-card[data-uid="f1"]');await p.keyboard.press('Enter');await p.waitForSelector('#modal[open] .pl-tabs');await p.click('#modal [data-a="close"]');
 await p.context().close();
};
try{await run({width:1280,height:800},'desktop');await run({width:390,height:844},'celular');assert.deepEqual(errs,[]);console.log('ut-ficha: ok')}finally{await br.close();srv.close()}
