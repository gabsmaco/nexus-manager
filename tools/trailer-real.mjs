// Trailer cut from the real game (owner, 2026-12-10): player faces and crests, only what exists today, short and fast.
//   node build.mjs && NEXUS_BROWSER=<edge> node tools/trailer-real.mjs <ffmpeg> <music.mp3> <out.mp4> <workdir>
// Uses the NORMAL build (photos and crests): the result is for the owner's private invitations, not for public posting while image rights are pending.
import {createServer} from 'node:http';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {join,extname,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {execFileSync} from 'node:child_process';
const [ffmpeg,music,out,work]=process.argv.slice(2).map(x=>resolve(x)),root=resolve('.'),dist=join(root,'dist');
const {chromium}=await import(pathToFileURL(join(root,'live-demo','node_modules','playwright-core','index.mjs')).href);
const MIME={'.html':'text/html','.js':'text/javascript','.css':'text/css','.png':'image/png','.webp':'image/webp','.json':'application/json','.svg':'image/svg+xml','.jpg':'image/jpeg'};
const srv=createServer(async(q,r)=>{try{const u=decodeURIComponent(q.url.split('?')[0]),f=join(dist,u==='/'?'index.html':u);if(!resolve(f).startsWith(dist))throw 0;const b=await readFile(f);r.writeHead(200,{'content-type':MIME[extname(f)]||'application/octet-stream'});r.end(b)}catch{r.writeHead(404);r.end()}});
await new Promise(ok=>srv.listen(0,'127.0.0.1',ok));
const base='http://127.0.0.1:'+srv.address().port+'/',br=await chromium.launch({executablePath:process.env.NEXUS_BROWSER,headless:true});
await mkdir(work,{recursive:true});
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const open=async team=>{if(process.env.TRAILER_DEBUG)console.log('abrindo',team);const p=await (await br.newContext({viewport:{width:1920,height:1080}})).newPage();p.on('dialog',d=>d.accept());
 await p.goto(base+'?start='+encodeURIComponent(team)+'&tutorial=off',{waitUntil:'load'});await p.waitForSelector('#nav button[data-id="home"]',{state:'attached'});await p.evaluate(()=>{E.autoLine(s);save();render()});await sleep(1200);return p};
const shot=async(p,name)=>{await p.evaluate(()=>{document.getElementById('toast').textContent='';window.scrollTo(0,0)});await sleep(500);await p.screenshot({path:join(work,name+'.jpg'),type:'jpeg',quality:94})};
const scrollTo=async(p,sel,off=90)=>{await p.evaluate(([q,o])=>{const e=document.querySelector(q);if(e)window.scrollTo(0,e.getBoundingClientRect().top+scrollY-o)},[sel,off]);await sleep(500)};
const missed=[];const attempt=async(name,fn)=>{try{await fn()}catch(e){missed.push(name+': '+String(e.message||e).split('\n')[0])}};

let p=await open('paiN Gaming');
await attempt('home',()=>shot(p,'home'));
await attempt('roster',async()=>{await p.evaluate(()=>go('roster'));await sleep(900);await shot(p,'roster')});
await attempt('market',async()=>{await p.evaluate(()=>go('market'));await sleep(900);await scrollTo(p,'#view h3, #view h2',140);await p.screenshot({path:join(work,'market.jpg'),type:'jpeg',quality:94})});
await attempt('sales',async()=>{await p.evaluate(()=>{const bench=s.roster.filter(x=>!Object.values(s.lineup).includes(x));for(const id of bench.slice(0,2))E.saleList(s,id,E.saleValue(s,id));go('sales')});await sleep(900);await shot(p,'sales')});
await attempt('pack',async()=>{await p.evaluate(()=>{s.coins=Math.max(s.coins||0,9000);go('cards')});await sleep(700);await p.click('[data-a="pack"]');await sleep(900);
 if(await p.locator('[data-a="utrevealall"]').count())await p.click('[data-a="utrevealall"]');await sleep(4000);await p.screenshot({path:join(work,'pack.jpg'),type:'jpeg',quality:94})});
await attempt('draft',async()=>{await p.evaluate(()=>go('pickban'));await sleep(700);await shot(p,'versus');await p.click('[data-a="pbstart"][data-id="blue"]');let n=0;
 for(let g=0;g<150;g++){const st=await p.evaluate(()=>{const i=E.phaseInfo(s);return i&&{done:i.done,you:i.yourTurn,step:i.step}});if(!st||st.done)break;if((st.you&&n>=3)||(st.you&&!await p.locator('.nx-tile.sug').count())){await p.click('[data-a="pbauto"]').catch(()=>{});await p.waitForSelector('[data-a="pbarena"]',{timeout:20000});break}
  if(!st.you){const sk=p.locator('[data-a="pbskip"]');if(await sk.count())await sk.click().catch(()=>{});await sleep(250);continue}
  await p.click('.nx-tile.sug');await sleep(350);if(await p.locator('[data-a="pbrole"]').count()){await p.click('[data-a="pbrole"]');await sleep(350)}
  if(st.step>=6&&n<3){await p.screenshot({path:join(work,'draft'+(n++)+'.jpg'),type:'jpeg',quality:94})}}
 await sleep(900);await p.screenshot({path:join(work,'draft3.jpg'),type:'jpeg',quality:94})});
// the match in motion: real frames from the browser, with their own timing
const frames=[];
await attempt('arena',async()=>{await p.click('[data-a="pbarena"]');await p.waitForSelector('#domArenaCanvas',{timeout:20000});await sleep(1500);
 if(await p.locator('[data-a="daspeed"][data-id="4"]').count())await p.click('[data-a="daspeed"][data-id="4"]');
 await p.evaluate(()=>window.NexusArena.seek(11*60));await sleep(400);await scrollTo(p,'#domArenaScore',70);
 const cdp=await p.context().newCDPSession(p);cdp.on('Page.screencastFrame',async f=>{frames.push({t:f.metadata.timestamp,data:f.data});await cdp.send('Page.screencastFrameAck',{sessionId:f.sessionId}).catch(()=>{})});
 await cdp.send('Page.startScreencast',{format:'jpeg',quality:92,maxWidth:1920,maxHeight:1080,everyNthFrame:1});await sleep(9000);await cdp.send('Page.stopScreencast')});
await p.close();
// extra novelties, each on its own page so one failure does not lose the others
const extra=async(name,fn)=>attempt(name,async()=>{const q=await open('paiN Gaming');try{await fn(q)}finally{await q.close()}});
const view=async(q,file,sel)=>{if(sel){await q.waitForSelector(sel,{timeout:8000,state:'attached'});await scrollTo(q,sel,130)}await q.evaluate(()=>{document.getElementById('toast').textContent=''});await sleep(500);await q.screenshot({path:join(work,file+'.jpg'),type:'jpeg',quality:94})};
await attempt('why',async()=>{const q=await open('Fluxo W7M');let lost=false;for(let i=0;i<16&&!lost;i++){const l=await q.evaluate(()=>{E.autoLine(s);go('pickban');return s.losses});await sleep(600);await q.click('[data-a="pbquick"]',{timeout:8000});await sleep(1500);lost=await q.evaluate(x=>s.losses>x,l)}
 if(!lost)throw new Error('sem derrota');await q.evaluate(()=>go('pickban'));await sleep(1200);
 const y=await q.evaluate(()=>{const e=[...document.querySelectorAll('#view *')].find(x=>x.children.length<3&&/Por que perdi/i.test(x.textContent||''));if(!e)return null;window.scrollTo(0,e.getBoundingClientRect().top+scrollY-260);return 1});if(!y)throw new Error('sem painel');await sleep(600);await q.screenshot({path:join(work,'why.jpg'),type:'jpeg',quality:94});
 await q.evaluate(()=>go('league'));await sleep(1000);await view(q,'season');await q.close()});
await extra('inbox',async q=>{const id=await q.evaluate(()=>{const R=['top','jungle','mid','adc','sup'];for(const r of R){const mine=s.roster.map(x=>E.player(s,x)).filter(x=>x.role===r).sort((a,b)=>b.overall-a.overall);if(mine.length>1){s.lineup[r]=mine[mine.length-1].id;save();render()}}go('inbox');const m=E.inbox(s).find(m=>String(m.id).startsWith('better:'));if(m){window.DomInboxOpen(m.id);return m.id}return null});if(!id)throw new Error('sem mensagem');await sleep(900);await view(q,'inbox')});
await extra('cup',async q=>{await q.evaluate(()=>{const R=['top','jungle','mid','adc','sup'];s.cards=R.map((r,i)=>({uid:'v'+i,id:NexusEngine.D.players.find(x=>x.role===r&&x.team&&x.photo).id,role:r,rating:82,rarity:'OURO'}));s.squad=Object.fromEntries(R.map((r,i)=>[r,'v'+i]));save();go('cards')});await sleep(900);await view(q,'cup');
 await q.click('[data-a="dcup"]');await q.waitForSelector('#domArenaScore',{timeout:15000});if(await q.locator('[data-a="daplay"]').count())await q.click('[data-a="daplay"]');if(await q.locator('[data-a="daspeed"][data-id="8"]').count())await q.click('[data-a="daspeed"][data-id="8"]');
 await q.waitForSelector('#domArenaCoach',{timeout:90000});await sleep(900);await scrollTo(q,'#domArenaScore',70);await q.screenshot({path:join(work,'coach.jpg'),type:'jpeg',quality:94})});
for(const [name,club] of [['loud','LOUD'],['leviatan','Leviatan']])await attempt(name,async()=>{const q=await open(club);await shot(q,name);await q.close()});

// captions and title cards, drawn by the browser (transparent PNG over the footage)
const cp=await (await br.newContext({viewport:{width:1920,height:1080}})).newPage();
const css='margin:0;width:1920px;height:1080px;overflow:hidden;font-family:Bahnschrift,Segoe UI,sans-serif;text-transform:uppercase;color:#fff';
const caption=async(file,big,small)=>{await cp.setContent(`<body style="${css};background:linear-gradient(0deg,rgba(10,2,4,.92) 0,rgba(10,2,4,0) 38%)">
 <div style="position:absolute;left:90px;bottom:80px;border-left:12px solid #ee2d47;padding-left:30px"><div style="font-size:84px;font-weight:700;letter-spacing:2px;line-height:1">${big}</div>${small?`<div style="font-size:38px;color:#f8adb7;margin-top:14px;letter-spacing:3px">${small}</div>`:''}</div></body>`);
 await cp.screenshot({path:join(work,file+'.png'),omitBackground:true})};
const card=async(file,big,small,foot)=>{await cp.setContent(`<body style="${css};background:radial-gradient(ellipse at 50% 45%,#4a0f1b 0,#12040a 55%,#060102 100%);display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center">
 <div style="font-size:140px;font-weight:700;letter-spacing:6px;line-height:1.05">${big}</div><div style="width:220px;height:8px;background:#ee2d47;margin:38px 0"></div><div style="font-size:52px;color:#f8adb7;letter-spacing:5px">${small}</div>
 ${foot?`<div style="position:absolute;bottom:48px;font-size:26px;color:#9d8f92;letter-spacing:2px;text-transform:none">${foot}</div>`:''}</body>`);await cp.screenshot({path:join(work,file+'.jpg'),type:'jpeg',quality:95})};
await card('intro','UMA SEMANA<br>NO COMANDO','Você é o manager');
await card('end','E A SUA SEMANA?','dom-manager-jogo.vercel.app','Projeto de fã, sem afiliação com a Riot Games ou com os clubes. Música: Soundridemusic.');
// [source, seconds, big caption, small caption, zoom focus x, y]
const SCENES=[['intro',2.4],
 ['home',2.6,'Segunda','você assume o clube',.62,.55],['loud',1,'Segunda','NOVO: o jogo nas cores do clube',.6,.55],['leviatan',1,'Segunda','NOVO: o jogo nas cores do clube',.6,.55],
 ['inbox',3,'Terça','NOVO: o jogo avisa quando o banco é melhor que o titular',.6,.4],['market',3,'Terça','NOVO: radar de transferências, rumor rotulado',.75,.4],['sales',3,'Quarta','NOVO: venda jogadores e receba propostas',.5,.3],
 ['roster',2.4,'Quinta','quem começa jogando?',.55,.45],['pack',3.4,'Sexta','NOVO: primeiro pacote cobre as cinco posições',.5,.55],['cup',2.6,'Sexta','NOVO: copa do Ultimate contra rivais',.5,.4],['coach',3.4,'Sexta','NOVO: pare a partida e fale com o coach',.5,.5],
 ['versus',2,'Sábado','NOVO: camisas dos clubes no pré-jogo',.5,.4],['draft0',1.1,'Sábado','banir quem?',.5,.5],['draft1',1.1,'Sábado','escolher quem?',.5,.5],['draft3',1.6,'Sábado','não dá mais para voltar',.5,.45],
 ['arena',8.5,'DOM Arena','agora é com eles'],['why',3.4,'Domingo','NOVO: por que perdi?',.5,.45],['season',2.4,'Domingo','NOVO: vitórias e derrotas na temporada',.5,.4],['end',4.5]];
const have=async f=>readFile(join(work,f)).then(()=>true,()=>false);
const parts=[];let i=0;
for(const [src,sec,big,small,fx,fy] of SCENES){
 const clip=join(work,'c'+String(i++).padStart(2,'0')+'.mp4');if(big)await caption('cap'+i,big,small);
 const enc=['-r','30','-c:v','libx264','-preset','veryfast','-crf','18','-pix_fmt','yuv420p','-t',String(sec),'-an',clip];
 if(src==='arena'){if(frames.length<20){missed.push('arena: poucos quadros '+frames.length);continue}
  let list='';for(let k=0;k<frames.length;k++){const f=join(work,'a'+String(k).padStart(4,'0')+'.jpg');await writeFile(f,Buffer.from(frames[k].data,'base64'));const d=k+1<frames.length?Math.min(.5,Math.max(.01,frames[k+1].t-frames[k].t)):.1;list+=`file '${f.replace(/\\/g,'/')}'\nduration ${d.toFixed(3)}\n`}
  await writeFile(join(work,'a.txt'),list);
  execFileSync(ffmpeg,['-hide_banner','-loglevel','error','-y','-f','concat','-safe','0','-i',join(work,'a.txt'),'-i',join(work,'cap'+i+'.png'),'-filter_complex','[0:v]scale=1920:1080:force_original_aspect_ratio=increase,crop=1920:1080,fps=30[b];[b][1:v]overlay=0:0',...enc]);parts.push(clip);continue}
 if(!await have(src+'.jpg')){missed.push('sem imagem: '+src);continue}
 const n=Math.round(sec*30),zoom=`scale=3840:2160,zoompan=z='1+0.10*on/${n}':x='(iw-iw/zoom)*${fx??.5}':y='(ih-ih/zoom)*${fy??.5}':d=${n}:s=1920x1080:fps=30`;
 const input=['-hide_banner','-loglevel','error','-y','-i',join(work,src+'.jpg')];
 execFileSync(ffmpeg,big?[...input,'-i',join(work,'cap'+i+'.png'),'-filter_complex',`[0:v]${zoom}[b];[b][1:v]overlay=0:0`,...enc]:[...input,'-vf',zoom+',fade=t=in:d=0.3',...enc]);parts.push(clip)}
await br.close();srv.close();
await writeFile(join(work,'parts.txt'),parts.map(f=>`file '${f.replace(/\\/g,'/')}'`).join('\n'));
const total=Number(execFileSync(ffmpeg,['-hide_banner','-loglevel','error','-f','concat','-safe','0','-i',join(work,'parts.txt'),'-c','copy','-y',join(work,'silent.mp4')])&&0)||SCENES.reduce((a,x)=>a+x[1],0);
execFileSync(ffmpeg,['-hide_banner','-loglevel','error','-y','-i',join(work,'silent.mp4'),'-i',music,'-map','0:v','-map','1:a','-c:v','copy','-c:a','aac','-b:a','192k','-af',`afade=t=out:st=${(total-3).toFixed(1)}:d=3`,'-shortest','-movflags','+faststart',out]);
execFileSync(ffmpeg,['-hide_banner','-loglevel','error','-y','-i',out,'-vf','fps=1/2.6,scale=480:270,tile=4x6','-frames:v','1',join(work,'sheet.jpg')]);
console.log('trailer ok',parts.length,'cenas',frames.length,'quadros da arena; faltou:',missed.join(' | ')||'nada');
