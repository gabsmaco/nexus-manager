// DOM ESPORTS MANAGER — trailer V4 (owner brief 2026-12-04). Real gameplay of the current build + original motion graphics.
//   node build.mjs --pi-neutro && NEXUS_BROWSER=<edge> node tools/trailer.mjs [--out <file-without-ext>] [--team "Fluxo W7M"]
// Public-facing piece: captured from the PI-neutral build (no third-party portraits, crests or champion art; rights are
// pending), conceptual scenes are labelled, planned features are labelled RECURSOS PLANEJADOS, no real person is shown
// doing anything that did not happen (the "legend returns" scene uses an unnamed, silhouetted idol and says SIMULADO).
// Captions only (no voice), original WebAudio score and effects (crowd, hits, risers), 1080p, MP4. Nothing is published.
import http from 'node:http';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {join,normalize,extname,resolve,dirname,basename} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {homedir} from 'node:os';
import {progress,event} from './dev-status.mjs';

const root=resolve(dirname(fileURLToPath(import.meta.url)),'..'),dist=join(root,'dist');
const arg=(k,d)=>{const i=process.argv.indexOf(k);return i>0?process.argv[i+1]:d};
const outBase=resolve(arg('--out',join(homedir(),'Desktop','DOM_TRAILER_V4_COMPLETO'))),team=arg('--team','Fluxo W7M'),matchTeam=arg('--match-team','T1'),framesDir=arg('--frames',null);
const W=1920,H=1080;
const types={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css','.webp':'image/webp','.png':'image/png','.jpg':'image/jpeg','.svg':'image/svg+xml','.json':'application/json'};
const srv=http.createServer(async(q,r)=>{try{let p=decodeURIComponent(new URL(q.url,'http://x').pathname);if(p==='/')p='/index.html';
 if(p==='/__trailer.html'){r.writeHead(200,{'content-type':types['.html']});r.end('<!DOCTYPE html><html><body style="margin:0;background:#000"></body></html>');return}
 const f=normalize(join(dist,p));if(!f.startsWith(normalize(dist)))throw 0;const b=await readFile(f);r.writeHead(200,{'content-type':types[extname(f)]||'application/octet-stream'});r.end(b)}catch{r.writeHead(404);r.end()}});
await new Promise(ok=>srv.listen(0,'127.0.0.1',ok));const base=`http://127.0.0.1:${srv.address().port}`;
const {chromium}=await import(pathToFileURL(join(root,'live-demo','node_modules','playwright-core','index.mjs')).href);
const browser=await chromium.launch({executablePath:process.env.NEXUS_BROWSER,headless:true,args:['--autoplay-policy=no-user-gesture-required']});
const sleep=ms=>new Promise(o=>setTimeout(o,ms));
const manifest={generated:new Date().toISOString(),team,matchTeam,size:`${W}x${H}`,limits:[]};
try{
 progress('trailer',{phase:'capturando telas',done:0,total:4,detail:'build neutra de PI'});
 let ctx,page;const errors=[];
 const fresh=async t=>{if(ctx)await ctx.close();ctx=await browser.newContext({viewport:{width:W,height:H}});page=await ctx.newPage();page.on('pageerror',e=>errors.push(String(e)));
  await page.goto(`${base}/?start=${encodeURIComponent(t)}`);await page.waitForFunction(()=>typeof s!=='undefined'&&s.team,null,{timeout:30000});
  await page.evaluate(()=>{sessionStorage.setItem('dom-menu-seen','1');document.querySelector('.dsm-veil')?.remove()})};
 await fresh(team);
 const neutral=await page.evaluate(()=>(window.NEXUS_HOSTED_MEDIA||[]).length===0);manifest.piNeutral=neutral;
 const shot=async(q=82)=>(await page.screenshot({type:'jpeg',quality:q})).toString('base64');
 const nav=async v=>{const b=page.locator(`#nav button[data-id="${v}"]`);if(!await b.count())return false;if(!await b.isVisible()&&await page.isVisible('[data-a="menumore"]'))await page.click('[data-a="menumore"]');if(await b.isVisible())await b.click();else await page.evaluate(x=>go(x),v);await sleep(900);await page.evaluate(()=>window.scrollTo(0,0));return true};
 const F={},T={};
 // career screens (real), in the order of the montage
 // what is new: the same Central in two other clubs' colours, and the sales screen with a player listed
 for(const [key,club] of [['themeA','LOUD'],['themeB','Leviatan']]){const p2=await (await browser.newContext({viewport:{width:W,height:H}})).newPage();
  await p2.goto(base+'/?start='+encodeURIComponent(club)+'&tutorial=off',{waitUntil:'load'});await p2.waitForSelector('#nav button[data-id="home"]',{state:'attached'});
  await p2.evaluate(()=>{E.autoLine(s);go('home')});await sleep(1500);F[key]=(await p2.screenshot({type:'jpeg',quality:82})).toString('base64');await p2.close()}
 await page.evaluate(()=>{E.autoLine(s);const id=s.roster.find(x=>!Object.values(s.lineup).includes(x))||s.roster[0];E.saleList(s,id,E.saleValue(s,id));save();go('sales')});await sleep(900);F.sales=await shot();
 for(const v of ['home','complex','crew','market','roster','staff','sponsors','inbox','league']){if(await nav(v)){if(v==='roster'&&await page.evaluate(()=>E.lineup(s).length)<5)await page.click('[data-a="autoline"]').catch(()=>{});await sleep(400);F[v]=await shot()}else manifest.limits.push('tela ausente: '+v)}
 // Ultimate Team: a real pack (names, ratings, rarities from the game state), then the squad, chemistry and cup
 await nav('cards');await page.evaluate(()=>{s.coins=Math.max(s.coins||0,5000);render()});
 await page.click('[data-a="pack"]');await sleep(700);
 T.pack=await page.evaluate(()=>s.cards.slice(-5).map(c=>{const p=E.D.players.find(x=>x.id===c.id)||{};return {name:p.name||p.id||c.id,team:p.team||'',role:c.role,rating:c.rating,rarity:c.rarity}}));
 if(await page.locator('[data-a="utrevealall"]').count())await page.click('[data-a="utrevealall"]');await sleep(3500);F.packOpen=await shot();
 // real portrait of each pack card: the same <img> the game renders on the card (photos/ acervo); none -> no portrait
 const pics=await page.evaluate(async()=>{const out={};for(const b of document.querySelectorAll('.ut-flip[data-id]')){const im=b.querySelector('.ut-photo img');if(!im||!im.src)continue;
  try{const bl=await (await fetch(im.src)).blob();out[b.dataset.id]=await new Promise(o=>{const r=new FileReader();r.onload=()=>o(r.result);r.readAsDataURL(bl)})}catch{}}return out});
 const uids=await page.evaluate(()=>s.cards.slice(-5).map(c=>c.uid));T.pack.forEach((c,i)=>{c.pic=pics[uids[i]]||null});
 manifest.packPortraits=T.pack.filter(c=>c.pic).length+'/'+T.pack.length;
 for(let i=0;i<8&&!await page.evaluate(()=>window.DomUtCup&&DomUtCup.chem(s).complete);i++){
  if(!await page.evaluate(()=>E.R.every(r=>s.cards.some(c=>c.role===r)))){await page.click('[data-a="pack"]');await sleep(500);if(await page.locator('[data-a="utrevealall"]').count())await page.click('[data-a="utrevealall"]')}
  await page.click('[data-a="utab"][data-id="squad"]');await page.click('[data-a="utauto"]').catch(()=>{});await page.click('[data-a="utab"][data-id="lobby"]');await sleep(300)}
 await page.click('[data-a="utab"][data-id="squad"]').catch(()=>{});await sleep(500);F.squad=await shot();
 await page.click('[data-a="utab"][data-id="lobby"]').catch(()=>{});await sleep(500);await page.evaluate(()=>document.querySelector('.ut-extras')?.scrollIntoView({block:'center'}));await sleep(400);F.utExtras=await shot();
 T.chem=await page.evaluate(()=>window.DomUtCup?DomUtCup.chem(s):null);
 // Rooms: the local test flow (both sides in this browser, labelled "não é multiplayer" on screen), result and replay
 if(await nav('rooms')){await page.evaluate(()=>{window.NEXUS_SALAS_LOCAL=true;render()});await sleep(400);F.roomsLobby=await shot();
  try{await page.check('input[name="rmvis"][value="private"]');await page.click('[data-a="rmcreate"]');await sleep(300);await page.click('[data-a="rmguestjoin"]');await sleep(300);
   await page.click('[data-a="rmconfirm"]');await page.click('[data-a="rmready"]');await page.click('[data-a="rmguestready"]');await sleep(300);F.roomReady=await shot();
   await page.click('[data-a="rmplay"]');await sleep(600);F.roomResult=await shot();
   if(await page.locator('[data-a="rmreplay"]').count()){await page.click('[data-a="rmreplay"]');await page.waitForSelector('#domArenaCanvas',{timeout:8000});await page.click('[data-a="daplay"]').catch(()=>{});await page.click('[data-a="daspeed"][data-id="8"]').catch(()=>{});
    F.roomReplay=[];for(let i=0;i<24;i++){await sleep(220);F.roomReplay.push(await shot(78))}}}
  catch(e){manifest.limits.push('fluxo de salas incompleto: '+String(e.message).slice(0,80))}}
 progress('trailer',{phase:'capturando partida',done:1,total:4,detail:'draft e DOM Arena'});
 // Draft (movement: one frame per pick) and a full match in the DOM Arena with clock and engine events
 await fresh(matchTeam);
 await nav('pickban');if(await page.locator('[data-a="pbcancel"]').count())await page.click('[data-a="pbcancel"]');
 await page.click('[data-a="pbstart"][data-id="blue"]');F.draft=[];
 for(let g=0;g<150;g++){const st=await page.evaluate(()=>{const i=E.phaseInfo(s);return i&&{done:i.done,you:i.yourTurn}});if(!st||st.done)break;if(!st.you){const sk=page.locator('[data-a="pbskip"]');if(await sk.count())await sk.click().catch(()=>{});await sleep(250);continue}
  await page.click('.nx-tile.sug');await sleep(350);if(await page.locator('[data-a="pbrole"]').count()){await page.click('[data-a="pbrole"]');await sleep(350)}F.draft.push(await shot(80))}
 await sleep(600);F.draft.push(await shot(80));
 await page.click('[data-a="pbarena"]');await page.waitForSelector('#domArenaCanvas',{timeout:15000});
 const rep=await page.evaluate(()=>{const x=s.history[0],r=x.report||{};return {opponent:x.opponent,kills:x.kills,enemy:x.enemy,win:x.win,minutes:x.minutes,
  feed:(r.feed||[]).map(e=>({t:Number.isFinite(e.t)?e.t:e.m*60+30,type:e.type||'text',text:String(e.text||'').slice(0,90),side:e.side})).slice(0,400)}});
 await page.click('[data-a="daspeed"][data-id="8"]').catch(()=>{});
 F.arena=[];const clock=[];const t0=Date.now();
 for(;;){const st=await page.evaluate(()=>window.__domArena&&{t:window.__domArena.t,done:window.__domArena.done,k:window.__domArena.shownKills});F.arena.push(await shot(78));clock.push(st||{});if(!st||st.done||F.arena.length>=170||Date.now()-t0>200000)break}
 if(await page.locator('[data-a="mfpost"]').count()){await page.click('[data-a="mfpost"]');await sleep(900);F.post=await shot()}
 T.match={...rep,clock,matchup:matchTeam+' x '+rep.opponent};
 if(errors.length)manifest.limits.push('erros de página durante a captura: '+errors.slice(0,3).join(' | '));
 manifest.capture={screens:Object.keys(F).filter(k=>!Array.isArray(F[k])),draftFrames:F.draft.length,arenaFrames:F.arena.length,replayFrames:(F.roomReplay||[]).length,pack:T.pack.map(({pic,...c})=>({...c,portrait:!!pic}))};
 if(framesDir){await mkdir(framesDir,{recursive:true});for(const [k,v] of Object.entries(F))for(const [i,b] of (Array.isArray(v)?v:[v]).entries())if(!Array.isArray(v)||i%20===0)await writeFile(join(framesDir,`${k}${Array.isArray(v)?'-'+i:''}.jpg`),Buffer.from(b,'base64'))}
 await ctx.close();
 // ---------- compose + record ----------
 progress('trailer',{phase:'gravando vídeo',done:2,total:4,detail:'~90 s em tempo real'});
 const rp=await browser.newPage({viewport:{width:W,height:H}});await rp.goto(`${base}/__trailer.html`);
 await rp.addScriptTag({content:await readFile(join(root,'tools','trailer-compose.js'),'utf8')});
 const res=await rp.evaluate(a=>window.__trailer(a),{F,T,W,H,neutral});
 const parts=[];for(let o=0;o<res.size;o+=4e6)parts.push(Buffer.from(await rp.evaluate(([o])=>{const s=window.__vid.subarray(o,o+4e6);let b='';for(let i=0;i<s.length;i+=32768)b+=String.fromCharCode(...s.subarray(i,i+32768));return btoa(b)},[o]),'base64'));
 const ext=res.mime.startsWith('video/mp4')?'.mp4':'.webm',file=outBase+ext;await writeFile(file,Buffer.concat(parts));
 if(framesDir)for(const [i,b] of res.stills.entries())await writeFile(join(framesDir,`video-still-${String(i).padStart(2,'0')}.jpg`),Buffer.from(b,'base64'));
 Object.assign(manifest,{file,mime:res.mime,bytes:res.size,duration:Math.round(res.dur*100)/100,fps:res.fps,acts:res.acts,
  audio:'trilha, torcida e efeitos originais sintetizados em WebAudio (osciladores e ruído gerados no código, sem amostras)',
  rights:neutral?'build neutra de PI: sem retratos, escudos ou arte de campeão de terceiros':'versão de avaliação do titular com a identidade original (escudos, fotos de jogadores e comissão do acervo): uso privado; divulgação só após verificação de direitos ativo a ativo',
  labels:['cena conceitual e evento simulado rotulados','RECURSOS PLANEJADOS separados do BETA','Salas mostradas no modo de teste local, rotulado']});
 manifest.limits.push('moedas do Ultimate Team ajustadas só na sessão de captura para abrir pacotes');
 progress('trailer',{phase:'concluído',done:4,total:4,detail:basename(file)+' · '+manifest.duration+' s'});event('ok','trailer V4 gravado: '+manifest.duration+' s');
 await writeFile(outBase+'.manifest.json',JSON.stringify(manifest,null,1));
 console.log(JSON.stringify({file,mime:res.mime,bytes:res.size,duration:manifest.duration,fps:res.fps,capture:{...manifest.capture,pack:undefined},limits:manifest.limits}));
}finally{await browser.close();srv.close()}
