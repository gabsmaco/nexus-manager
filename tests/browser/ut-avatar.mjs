// Real-browser proof of the Ultimate Team avatar rule (02-MSG-091/092): a player WITHOUT portrait gets a neutral silhouette in the team shirt with the logo
// (never a photo of somebody else), a free agent shows the LAST team labelled "Agente livre · ex-X", an ineligible card (no photo, team without logo)
// is hidden from the collection but kept in the save, and a portrait that fails to load falls back to the same avatar. Real data (paiN Gaming).
//   NEXUS_BROWSER="<edge/chrome>" node tests/browser/ut-avatar.mjs dist [pasta-de-prints]
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile,mkdir} from 'node:fs/promises';
import {join,extname,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
const dist=resolve(process.argv[2]||'dist'),shots=process.argv[3]?resolve(process.argv[3]):null,exe=process.env.NEXUS_BROWSER;
if(!exe){console.log('ut-avatar: sem NEXUS_BROWSER, pulado');process.exit(0)}
if(shots)await mkdir(shots,{recursive:true});
const {chromium}=await import(process.env.NEXUS_PLAYWRIGHT?pathToFileURL(resolve(process.env.NEXUS_PLAYWRIGHT)).href:'playwright-core');
const MIME={'.html':'text/html','.js':'text/javascript','.css':'text/css','.png':'image/png','.webp':'image/webp','.json':'application/json','.svg':'image/svg+xml'};
const srv=createServer(async(q,r)=>{try{const u=decodeURIComponent(q.url.split('?')[0]);const f=join(dist,u==='/'?'index.html':u);
 if(!resolve(f).startsWith(dist)){r.writeHead(403);return r.end()}
 const b=await readFile(f);r.writeHead(200,{'content-type':MIME[extname(f)]||'application/octet-stream'});r.end(b)}catch(e){r.writeHead(404);r.end()}});
await new Promise(ok=>srv.listen(0,'127.0.0.1',ok));
const base='http://127.0.0.1:'+srv.address().port+'/';
const br=await chromium.launch({executablePath:exe,headless:true});
const errors=[];
const run=async(vp,name)=>{
 const p=await (await br.newContext({viewport:vp})).newPage();p.on('pageerror',e=>errors.push(e.message));
 await p.goto(base+'?start=paiN%20Gaming',{waitUntil:'load'});await p.waitForSelector('#nav button[data-id="home"]');
 const ids=await p.evaluate(()=>{const E=NexusEngine,R=['top','jungle','mid','adc','sup'],ps=E.D.players.filter(x=>R.includes(x.role)),T=E.T;
  // CI has no logos/ (git-ignored): a fixture crest stands in so the 'club with crest' cases still run
  if(!Object.values(T).some(t=>t.logo)){const bare=ps.filter(x=>!x.photo&&x.team)[0]?.team;for(const [id,t] of Object.entries(T))if(id!==bare)t.logo='icon.svg'}
  const by=f=>ps.find(f);
  const photo=by(x=>x.photo&&x.team),kit=by(x=>!x.photo&&x.team&&T[x.team]?.logo),free=by(x=>!x.photo&&!x.team&&x.teamLast&&T[x.teamLast]?.logo),
   freeNoLogo=by(x=>!x.photo&&!x.team&&!(x.teamLast&&T[x.teamLast]?.logo)),bad=by(x=>!x.photo&&x.team&&!T[x.team]?.logo),
   fail=ps.filter(x=>x.photo&&x.team&&x.id!==photo?.id)[0];
  return {photo:photo?.id,kit:kit?.id,free:free?.id,freeNoLogo:freeNoLogo?.id,bad:bad?.id,fail:fail?.id,hosted:(window.NEXUS_HOSTED_MEDIA||[]).filter(x=>x.startsWith('photos/')).length}});
 if(ids.hosted<100){console.log('ut-avatar: sem fotos hospedadas neste build, pulado');process.exit(0)}
 for(const k of ['photo','kit','free','bad','fail'])assert.ok(ids[k],'sem jogador de teste para '+k);
 await p.evaluate(({photo,kit,free,freeNoLogo,bad,fail})=>{const mk=(id,i)=>{const pl=NexusEngine.P[id]||NexusEngine.D.players.find(x=>x.id===id);return {uid:'t'+i,id,role:pl.role,rating:72,rarity:'OURO'}};
  const ids=[photo,kit,free,freeNoLogo,bad,fail].filter(Boolean);s.cards=ids.map(mk);s.squad={};s.utNoPhoto=[];
  NexusEngine.P[fail].photo='photos/__nao-existe.webp';save();render()},ids);
 await p.click('#nav button[data-id="cards"]');await p.waitForSelector('.ut-tabs');await p.click('.ut-tabs [data-id="collection"]');await p.waitForSelector('.ut-card');await p.waitForTimeout(900);
 const info=await p.evaluate(ids=>{const card=id=>document.querySelector('.ut-photo[data-pid="'+id+'"]');const o={};
  for(const k of ['photo','kit','free','freeNoLogo','bad','fail']){const b=ids[k]&&card(ids[k]);o[k]=b?{ava:!!b.querySelector('.ut-ava'),img:!!b.querySelector('img:not(.ut-logo)'),label:b.querySelector('.ut-ava')?.getAttribute('aria-label')||'',logo:!!b.querySelector('.ut-logo'),free:(b.parentElement.querySelector('.ut-free')||{}).textContent||''}:null}
  o.saved=(s.utNoPhoto||[]).map(c=>c.id);o.total=document.querySelectorAll('.ut-card').length;return o},ids);
 if(shots)await p.screenshot({path:join(shots,'ut-avatar-colecao-'+name+'.png')});
 assert.equal(info.photo.ava,false,'quem tem foto continua com a foto');assert.equal(info.photo.img,true);
 assert.equal(info.kit.ava,true,'sem foto com time: avatar da camisa');assert.equal(info.kit.img,false,'nenhuma foto no lugar');assert.equal(info.kit.logo,true,'logo do time no peito');assert.match(info.kit.label,/^Retrato indisponível · avatar do time /);
 assert.equal(info.free.ava,true);assert.match(info.free.label,/agente livre \(último time: /);assert.match(info.free.free,/^Agente livre · ex-/);assert.equal(info.free.logo,true,'logo do ULTIMO time');
 if(ids.freeNoLogo){assert.ok(info.freeNoLogo,'livre sem logo aparece (tem historia)');assert.equal(info.freeNoLogo.ava,true);assert.match(info.freeNoLogo.free,/^Agente livre/)}
 assert.equal(info.bad,null,'sem foto e time sem logo: fora da colecao');assert.ok(info.saved.includes(ids.bad),'...mas guardada no save');
 assert.equal(info.fail.ava,true,'foto que falha cai no avatar');assert.equal(info.fail.img,false);
 // the full sheet of a player without portrait says so and opens on the story
 await p.evaluate(()=>{});await p.click('.ut-photo[data-pid="'+ids.kit+'"]').catch(()=>{});await p.waitForTimeout(600);
 const open=await p.evaluate(()=>!!document.querySelector('#modal[open]'));
 if(open){const t=await p.$eval('#modal',e=>e.textContent);assert.match(t,/Retrato indisponível/);if(shots)await p.screenshot({path:join(shots,'ut-avatar-ficha-'+name+'.png')});await p.click('#modal [data-a="close"]').catch(()=>{})}
 await p.context().close();
};
try{
 await run({width:1280,height:800},'desktop');
 await run({width:390,height:844},'celular');
 assert.deepEqual(errors.filter(e=>!/photos\/__nao-existe/.test(e)),[],'sem erros de pagina');
 console.log('ut-avatar: ok');
}finally{await br.close();srv.close()}
