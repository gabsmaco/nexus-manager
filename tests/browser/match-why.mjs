// Post-game "Por que perdi?" / "O que decidiu a partida" (plan 095-B) in a real browser, desktop and 390 px: after a quick match the block shows
// 1-4 sentences without NaN/undefined, a tip on a loss, and the screen has no horizontal overflow. Plays up to 6 matches to see a loss.
//   NEXUS_BROWSER="<edge/chrome>" node tests/browser/match-why.mjs dist [pasta-de-prints]
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile,mkdir} from 'node:fs/promises';
import {join,extname,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
const dist=resolve(process.argv[2]||'dist'),shots=process.argv[3]?resolve(process.argv[3]):null,exe=process.env.NEXUS_BROWSER;
if(!exe){console.log('match-why: sem NEXUS_BROWSER, pulado');process.exit(0)}
if(shots)await mkdir(shots,{recursive:true});
const {chromium}=await import(process.env.NEXUS_PLAYWRIGHT?pathToFileURL(resolve(process.env.NEXUS_PLAYWRIGHT)).href:'playwright-core');
const MIME={'.html':'text/html','.js':'text/javascript','.css':'text/css','.png':'image/png','.webp':'image/webp','.json':'application/json','.svg':'image/svg+xml'};
const srv=createServer(async(q,r)=>{try{const u=decodeURIComponent(q.url.split('?')[0]);const f=u==='/'?'/index.html':u;const b=await readFile(join(dist,f));r.writeHead(200,{'content-type':MIME[extname(f)]||'application/octet-stream'});r.end(b)}catch(e){r.writeHead(404);r.end()}});
await new Promise(ok=>srv.listen(0,'127.0.0.1',ok));
const base='http://127.0.0.1:'+srv.address().port+'/',br=await chromium.launch({executablePath:exe,headless:true}),errs=[];
const run=async(vp,name,touch)=>{
 const p=await (await br.newContext({viewport:vp,hasTouch:touch,isMobile:touch})).newPage();p.on('pageerror',e=>errs.push(e.message));
 await p.goto(base+'?start=paiN%20Gaming&tutorial=off',{waitUntil:'load'});await p.waitForSelector('#nav button[data-id="home"]');
 await p.evaluate(()=>{s.sandbox=true;NexusEngine.autoLine(s);save();render()});
 let seenLoss=false,seenAny=false;
 for(let g=0;g<6&&!seenLoss;g++){
  await p.evaluate(()=>{go('pickban')});await p.waitForTimeout(500);
  await p.waitForSelector('[data-a="pbquick"]',{timeout:8000});await p.click('[data-a="pbquick"]');
  await p.waitForSelector('.mf-post',{timeout:15000});await p.waitForTimeout(300);
  const info=await p.evaluate(()=>{const w=document.querySelector('.mf-why');return {has:!!w,title:w?.querySelector('h3')?.textContent,lines:[...(w?.querySelectorAll('li')||[])].map(x=>x.textContent),tip:w?.querySelector('.mf-tip')?.textContent||'',lose:document.querySelector('.mf-post').classList.contains('lose'),over:document.documentElement.scrollWidth-innerWidth}});
  assert.ok(info.has,'bloco presente');seenAny=true;assert.ok(info.lines.length>=1&&info.lines.length<=4,JSON.stringify(info.lines));for(const l of info.lines)assert.ok(!/NaN|undefined|null|Infinity/.test(l),l);
  assert.ok(info.over<=2,'sem rolagem horizontal '+info.over);
  if(info.lose){seenLoss=true;assert.equal(info.title,'Por que perdi?');assert.match(info.tip,/O que mudar/);if(shots)await p.locator('.mf-post').screenshot({path:join(shots,'por-que-perdi-'+name+'.png')})}
  else assert.equal(info.title,'O que decidiu a partida');
  if(!seenLoss)await p.click('[data-a="mfnext"]').catch(()=>{});
 }
 assert.ok(seenAny);if(!seenLoss)console.log('  ('+name+': nenhuma derrota em 6 partidas; titulo de vitoria verificado)');
 await p.context().close()};
try{await run({width:1280,height:800},'desktop',false);await run({width:390,height:844},'celular',true);assert.deepEqual(errs,[]);console.log('match-why browser: ok')}finally{await br.close();srv.close()}
