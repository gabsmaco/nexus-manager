// DOM teaser (CHATGPT-REVIEW 7400833415 / 7400875892): 20-25 s, 16:9, real gameplay frames + original opening.
//   NEXUS_BROWSER=<edge> node tools/teaser.mjs [--out <file-without-ext>] [--team "Fluxo W7M"] [--frames <dir>]
// 1. serves dist/ on 127.0.0.1 and captures REAL screens of the game (Central, Complexo, Mercado, Elenco, draft,
//    a full simulated match in the DOM Arena, Ultimate Team) in a fresh headless browser;
// 2. composes them in a canvas page with an original intro/outro (DOM crest drawn in code) and an original WebAudio
//    soundtrack (synthesised, no samples), records with MediaRecorder (mp4 when supported, else webm);
// 3. writes the video and a manifest next to it. Nothing is installed, downloaded or published.
// Private evaluation build: when the build has real portraits the video carries an "avaliação privada" mark.
import http from 'node:http';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {join,normalize,extname,resolve,dirname,basename} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {homedir} from 'node:os';
import {progress,event} from './dev-status.mjs';

const root=resolve(dirname(fileURLToPath(import.meta.url)),'..'),dist=join(root,'dist');
const arg=(k,d)=>{const i=process.argv.indexOf(k);return i>0?process.argv[i+1]:d};
const style=arg('--style','classic'),voiceDir=arg('--voice',null);// --style cine: narrated cinematic cut (tools/teaser-cine.js), needs --voice from tools/teaser-voice.ps1
const outBase=resolve(arg('--out',join(homedir(),'Desktop',style==='show'?'DOM_TEASER_BETA_V3':style==='cine'?'DOM_TEASER_BETA_V2':'DOM_TEASER_BETA'))),team=arg('--team','Fluxo W7M'),matchTeam=arg('--match-team','T1'),framesDir=arg('--frames',null);
const W=1920,H=1080;
const types={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css','.webp':'image/webp','.png':'image/png','.jpg':'image/jpeg','.svg':'image/svg+xml','.json':'application/json'};
const srv=http.createServer(async(q,r)=>{try{let p=decodeURIComponent(new URL(q.url,'http://x').pathname);if(p==='/')p='/index.html';
 if(p==='/__teaser.html'){r.writeHead(200,{'content-type':types['.html']});r.end('<!DOCTYPE html><html><body style="margin:0;background:#000"></body></html>');return}
 const f=normalize(join(dist,p));if(!f.startsWith(normalize(dist)))throw 0;const b=await readFile(f);r.writeHead(200,{'content-type':types[extname(f)]||'application/octet-stream'});r.end(b)}catch{r.writeHead(404);r.end()}});
await new Promise(ok=>srv.listen(0,'127.0.0.1',ok));const base=`http://127.0.0.1:${srv.address().port}`;
const {chromium}=await import(pathToFileURL(join(root,'live-demo','node_modules','playwright-core','index.mjs')).href);
const browser=await chromium.launch({executablePath:process.env.NEXUS_BROWSER,headless:true,args:['--autoplay-policy=no-user-gesture-required']});
const sleep=ms=>new Promise(o=>setTimeout(o,ms));
const manifest={generated:new Date().toISOString(),team,matchTeam,size:`${W}x${H}`,scenes:[],limits:[]};
try{
 progress('teaser',{phase:'capturando telas',done:0,total:3,detail:style});
 // ---------- 1. capture real frames ----------
 let ctx=await browser.newContext({viewport:{width:W,height:H}}),page=await ctx.newPage();
 const fresh=async t=>{await ctx.close();ctx=await browser.newContext({viewport:{width:W,height:H}});page=await ctx.newPage();page.on('pageerror',e=>errors.push(String(e)));await page.goto(`${base}/?start=${encodeURIComponent(t)}`);await page.waitForFunction(()=>typeof s!=='undefined'&&s.team,null,{timeout:30000})};
 const errors=[];page.on('pageerror',e=>errors.push(String(e)));
 await page.goto(`${base}/?start=${encodeURIComponent(team)}`);
 await page.waitForFunction(()=>typeof s!=='undefined'&&s.team,null,{timeout:30000});
 const realMedia=await page.evaluate(()=>(window.NEXUS_HOSTED_MEDIA||[]).length>0);
 const shot=async()=>(await page.screenshot({type:'jpeg',quality:84})).toString('base64');
 const nav=async v=>{await page.locator(`#nav button[data-id="${v}"]`).click();await sleep(900);await page.evaluate(()=>window.scrollTo(0,0))};
 const forbidden=async()=>page.evaluate(()=>{const t=document.body.innerText;return [/Reserva IA/,/VAGA/].filter(w=>w.test(t)).map(String)});
 // where each module's differentiator is on screen (for the showcase spotlight); union of the first matches, viewport px
 const B={};const box=async(k,sel,n=1)=>{B[k]=await page.evaluate(([sel,n])=>{const els=[...document.querySelectorAll(sel)].filter(e=>{const r=e.getBoundingClientRect();return r.width>8&&r.height>8&&r.bottom>0&&r.top<innerHeight}).slice(0,n);if(!els.length)return null;
  const rs=els.map(e=>e.getBoundingClientRect());const x=Math.min(...rs.map(r=>r.left)),y=Math.min(...rs.map(r=>r.top)),X=Math.max(...rs.map(r=>r.right)),Y=Math.max(...rs.map(r=>r.bottom));return {x:Math.max(0,x),y:Math.max(0,y),w:Math.min(innerWidth,X)-Math.max(0,x),h:Math.min(innerHeight,Y)-Math.max(0,y)}},[sel,n])};
 const F={};const check=async k=>{const bad=await forbidden();if(bad.length)manifest.limits.push(`cena ${k}: texto a evitar visível (${bad.join(', ')})`)};
 await nav('home');await check('central');await box('home','.v4-stage');F.home=await shot();
 await nav('complex');await sleep(600);await check('complexo');F.complex=await shot();
 await nav('market');await check('mercado');await box('market','.mk-row',4);F.market=await shot();
 await nav('roster');if(await page.evaluate(()=>E.lineup(s).length)<5)await page.click('[data-a="autoline"]');await sleep(500);await check('elenco');await box('roster','.er-stage');if(!B.roster)await box('roster','.lineup');F.roster=await shot();
 await fresh(matchTeam);
 const opp=await page.evaluate(()=>{const R=['top','jungle','mid','adc','sup'],o=E.next(s);return {id:o&&o.id,roles:o?new Set(E.D.players.filter(x=>E.clubOf(s,x)===o.id&&R.includes(x.role)).map(x=>x.role)).size:0,mine:E.lineup(s).length}});
 if(opp.roles<5||opp.mine<5)throw new Error('confronto incompleto para filmar: '+JSON.stringify(opp));manifest.matchup=matchTeam+' x '+opp.id;
 await nav('pickban');if(await page.locator('[data-a="pbcancel"]').count())await page.click('[data-a="pbcancel"]');
 await page.click('[data-a="pbstart"][data-id="blue"]');let n=0;
 for(let g=0;g<40;g++){const st=await page.evaluate(()=>{const i=E.phaseInfo(s);return i&&{done:i.done,you:i.yourTurn}});if(!st||st.done)break;if(!st.you){await sleep(250);continue}
  await page.click('.nx-tile.sug');n++;if(n===7){await sleep(400);await box('draft1','.nx-tile.sug',3);if(!B.draft1)await box('draft1','.nx-tiles');F.draft1=await shot()}}
 await sleep(500);await check('draft');F.draft2=await shot();
 await page.click('[data-a="pbarena"]');await page.waitForSelector('#domArenaCanvas',{timeout:15000});
 const r=await page.evaluate(()=>{const x=s.history[0];return {opponent:x.opponent,kills:x.kills,enemy:x.enemy,win:x.win}});
 await page.click('[data-a="daspeed"][data-id="8"]').catch(()=>{});
 await box('arena','.da-map');F.arena=[];const t0=Date.now();
 for(;;){const st=await page.evaluate(()=>window.__domArena&&{t:window.__domArena.t,d:window.__domArena.duration,done:window.__domArena.done});
  F.arena.push(await shot());if(!st||st.done||F.arena.length>=150||Date.now()-t0>180000)break}
 await check('arena');
 await fresh(team);
 await nav('cards');await page.evaluate(()=>{s.coins=Math.max(s.coins||0,1000);render()});
 if(await page.locator('[data-a="pack"]').count()){await page.click('[data-a="pack"]');await page.waitForSelector('.ut-pack .ut-flip',{timeout:6000}).catch(()=>{});
  for(let i=0;i<5;i++){const c=page.locator('.ut-pack .ut-flip:not(.on):not(.open)').first();if(!await c.count())break;await c.click().catch(()=>{});await sleep(350)}}
 await sleep(900);await check('cartas');await box('cards','.ut-pack');if(!B.cards)await box('cards','.ut-hero');F.cards=await shot();
 if(errors.length)manifest.limits.push('erros de página durante a captura: '+errors.slice(0,3).join(' | '));
 r.matchup=manifest.matchup;manifest.match=r;manifest.realMedia=realMedia;manifest.arenaFrames=F.arena.length;
 if(framesDir){await mkdir(framesDir,{recursive:true});for(const [k,v] of Object.entries(F))for(const [i,b] of (Array.isArray(v)?v:[v]).entries())if(!Array.isArray(v)||i%15===0)await writeFile(join(framesDir,`${k}${Array.isArray(v)?'-'+i:''}.jpg`),Buffer.from(b,'base64'))}
 await ctx.close();

 progress('teaser',{phase:'gravando vídeo',done:1,total:3,detail:F.arena.length+' quadros da Arena'});
 // ---------- 2. compose + record ----------
 const rp=await browser.newPage({viewport:{width:W,height:H}});await rp.goto(`${base}/__teaser.html`);
 let res;
 if(style==='cine'){
  if(!voiceDir)throw new Error('--style cine precisa de --voice <pasta> (tools/teaser-voice.ps1)');
  const vj=JSON.parse((await readFile(join(voiceDir,'voice.json'),'utf8')).replace(/^﻿/,''));
  const voice={name:vj.voice,lines:[]};for(const l of vj.lines)voice.lines.push({text:l.text,data:(await readFile(join(voiceDir,l.file))).toString('base64')});
  await rp.addScriptTag({content:await readFile(join(root,'tools','teaser-cine.js'),'utf8')});
  res=await rp.evaluate(a=>window.__cine(a),{F,W,H,priv:realMedia,match:r,voice});
  manifest.voice=voice.name+' (voz pt-BR instalada no Windows, sintetizada localmente)';manifest.timeline=res.timeline;
 }else if(style==='show'){// showcase (owner 2026-12-04): captions only, soft music, one slow module at a time with a spotlight on its differentiator
  await rp.addScriptTag({content:await readFile(join(root,'tools','teaser-show.js'),'utf8')});
  res=await rp.evaluate(a=>window.__show(a),{F,B,W,H,priv:realMedia,match:r});manifest.timeline=res.timeline;manifest.boxes=B;
 }else res=await rp.evaluate(async({F,W,H,priv,match})=>{
  const load=b=>new Promise((ok,no)=>{const i=new Image();i.onload=()=>ok(i);i.onerror=no;i.src='data:image/jpeg;base64,'+b});
  const I={};for(const [k,v] of Object.entries(F))I[k]=Array.isArray(v)?await Promise.all(v.map(load)):await load(v);
  const c=document.createElement('canvas');c.width=W;c.height=H;document.body.append(c);const g=c.getContext('2d');
  const DUR=24.5;
  // ----- original soundtrack (WebAudio synthesis only) -----
  const A=new AudioContext({sampleRate:48000});const dst=A.createMediaStreamDestination();const master=A.createGain();master.gain.value=.8;master.connect(dst);
  const comp=A.createDynamicsCompressor();comp.connect(master);
  const T0=A.currentTime+.25,bpm=118,beat=60/bpm;
  const env=(node,t,a,d,peak)=>{node.gain.setValueAtTime(0,t);node.gain.linearRampToValueAtTime(peak,t+a);node.gain.exponentialRampToValueAtTime(.0001,t+a+d)};
  const kick=t=>{const o=A.createOscillator(),v=A.createGain();o.frequency.setValueAtTime(140,t);o.frequency.exponentialRampToValueAtTime(42,t+.18);env(v,t,.004,.32,.9);o.connect(v).connect(comp);o.start(t);o.stop(t+.4)};
  const noise=(t,d,peak,hp)=>{const b=A.createBuffer(1,A.sampleRate*d,A.sampleRate),x=b.getChannelData(0);let s=12345;for(let i=0;i<x.length;i++){s=(s*1103515245+12345)&0x7fffffff;x[i]=s/0x3fffffff-1}
   const n=A.createBufferSource();n.buffer=b;const f=A.createBiquadFilter();f.type='highpass';f.frequency.value=hp;const v=A.createGain();env(v,t,.002,d,peak);n.connect(f).connect(v).connect(comp);n.start(t)};
  const pad=(t,d,freqs,peak)=>{for(const fq of freqs)for(const det of [-7,7]){const o=A.createOscillator();o.type='sawtooth';o.frequency.value=fq;o.detune.value=det;const f=A.createBiquadFilter();f.type='lowpass';f.frequency.setValueAtTime(400,t);f.frequency.linearRampToValueAtTime(1800,t+d*.6);const v=A.createGain();v.gain.setValueAtTime(0,t);v.gain.linearRampToValueAtTime(peak,t+.6);v.gain.setValueAtTime(peak,t+d-.5);v.gain.linearRampToValueAtTime(0,t+d);o.connect(f).connect(v).connect(comp);o.start(t);o.stop(t+d)}};
  const boom=t=>{const o=A.createOscillator(),v=A.createGain();o.frequency.setValueAtTime(90,t);o.frequency.exponentialRampToValueAtTime(28,t+1.4);env(v,t,.01,1.6,1);o.connect(v).connect(comp);o.start(t);o.stop(t+1.8);noise(t,.9,.35,1200)};
  const riser=(t,d)=>{const o=A.createOscillator(),v=A.createGain();o.type='triangle';o.frequency.setValueAtTime(180,t);o.frequency.exponentialRampToValueAtTime(1400,t+d);v.gain.setValueAtTime(0,t);v.gain.linearRampToValueAtTime(.12,t+d);v.gain.linearRampToValueAtTime(0,t+d+.05);o.connect(v).connect(comp);o.start(t);o.stop(t+d+.1)};
  const chime=(t,f)=>{const o=A.createOscillator(),v=A.createGain();o.type='sine';o.frequency.value=f;env(v,t,.005,1.2,.18);o.connect(v).connect(comp);o.start(t);o.stop(t+1.3)};
  // A minor: Am F C G, then a lift for the match
  const ch=[[110,220,261.6],[87.3,174.6,220],[130.8,261.6,329.6],[98,196,246.9]];
  riser(T0,2.7);chime(T0+.9,880);chime(T0+1.8,1318.5);boom(T0+3);
  for(let i=0;i<5;i++)pad(T0+3+i*beat*8,beat*8+.1,ch[i%4],.035);
  for(let t=T0+3;t<T0+21;t+=beat){kick(t);if(t>T0+7)noise(t+beat/2,.06,.18,6000)}
  for(let t=T0+11;t<T0+17;t+=beat/2)noise(t+beat/4,.03,.12,8000);
  riser(T0+19,2);boom(T0+21);pad(T0+21,3.5,[110,164.8,220,329.6],.05);chime(T0+21.6,659.3);chime(T0+22.2,880);
  // ----- picture -----
  const ease=x=>x<.5?2*x*x:1-Math.pow(-2*x+2,2)/2,cl=(x,a=0,b=1)=>Math.max(a,Math.min(b,x));
  const kb=(img,p,z0=1,z1=1.07,fx=.5,fy=.4)=>{const z=z0+(z1-z0)*ease(p),w=W*z,h=H*z;g.drawImage(img,-(w-W)*fx,-(h-H)*fy,w,h)};
  const label=(txt,sub,p)=>{const a=cl(p*4)*cl((1-p)*6);g.save();g.globalAlpha=a;g.fillStyle='rgba(4,12,10,.78)';g.fillRect(64,H-196,Math.max(520,txt.length*38),104);g.fillStyle='#ffc94d';g.fillRect(64,H-196,8,104);
   g.fillStyle='#fff';g.font='900 54px "Segoe UI",sans-serif';g.fillText(txt,96,H-132);if(sub){g.fillStyle='#4ee6d0';g.font='700 24px "Segoe UI",sans-serif';g.fillText(sub,98,H-104)}g.restore()};
  const crest=(cx,cy,s,glow,crown)=>{g.save();g.translate(cx,cy);g.scale(s,s);
   if(glow>0){const r=g.createRadialGradient(0,0,10,0,0,260);r.addColorStop(0,`rgba(78,230,208,${.55*glow})`);r.addColorStop(1,'rgba(78,230,208,0)');g.fillStyle=r;g.fillRect(-300,-300,600,600)}
   g.beginPath();g.moveTo(0,-120);g.lineTo(100,-82);g.lineTo(92,40);g.quadraticCurveTo(70,100,0,135);g.quadraticCurveTo(-70,100,-92,40);g.lineTo(-100,-82);g.closePath();
   const lg=g.createLinearGradient(0,-120,0,135);lg.addColorStop(0,'#123d33');lg.addColorStop(1,'#05140f');g.fillStyle=lg;g.fill();g.lineWidth=9;g.strokeStyle='#ffc94d';g.stroke();
   g.lineWidth=3;g.strokeStyle='rgba(78,230,208,.8)';g.beginPath();g.moveTo(0,-98);g.lineTo(78,-66);g.lineTo(72,34);g.quadraticCurveTo(54,82,0,110);g.quadraticCurveTo(-54,82,-72,34);g.lineTo(-78,-66);g.closePath();g.stroke();
   g.fillStyle='#ffc94d';g.font='900 120px "Segoe UI",sans-serif';g.textAlign='center';g.textBaseline='middle';g.fillText('D',0,14);
   if(crown>0){g.globalAlpha=crown;g.translate(0,-150-20*(1-crown));g.beginPath();g.moveTo(-60,20);g.lineTo(-66,-30);g.lineTo(-32,-2);g.lineTo(0,-44);g.lineTo(32,-2);g.lineTo(66,-30);g.lineTo(60,20);g.closePath();g.fillStyle='#ffc94d';g.fill();
    g.fillStyle='#4ee6d0';for(const x of [-66,0,66])g.beginPath(),g.arc(x,x?-30:-44,7,0,7),g.fill()}
   g.restore()};
  const bg=()=>{const r=g.createRadialGradient(W/2,H/2,50,W/2,H/2,W*.7);r.addColorStop(0,'#0c2a22');r.addColorStop(1,'#020806');g.fillStyle=r;g.fillRect(0,0,W,H)};
  const scenes=[
   [3,5.2,'home','CENTRAL DO CLUBE','carreira real · calendário · elenco'],[5.2,7,'complex','COMPLEXO','estrutura do clube'],
   [7,8.3,'market','MERCADO','negociação em fases'],[8.3,9.6,'roster','ELENCO','escalação e treino'],[9.6,10.3,'draft1','DRAFT','bans e picks alternados'],[10.3,11,'draft2','DRAFT','bans e picks alternados'],
   [11,17,'arena','DOM ARENA',`partida simulada pelo motor · ${match.matchup} · ${match.kills}×${match.enemy}`],
   [17,21,'cards','ULTIMATE TEAM','protótipo · cartas originais, sem loot box paga']];
  const frame=t=>{g.globalAlpha=1;g.fillStyle='#000';g.fillRect(0,0,W,H);
   if(t<3){bg();const p=t/3;const pulse=.5+.5*Math.sin(t*6);crest(W/2,H/2+30,.9+.25*ease(cl(p*1.3)),cl(p*2)*(.6+.4*pulse),cl((t-1.4)/.8));
    g.globalAlpha=cl((t-2)/.6);g.fillStyle='#e9fff9';g.font='800 46px "Segoe UI",sans-serif';g.textAlign='center';g.fillText('DOM ESPORTS MANAGER',W/2,H/2+290);g.textAlign='left';g.globalAlpha=1}
   else if(t<21){const sc=scenes.find(x=>t>=x[0]&&t<x[1])||scenes[scenes.length-1];const p=(t-sc[0])/(sc[1]-sc[0]);
    if(sc[2]==='cards'){kb(I.cards,p,1.5,1.62,.5,.22)}else if(sc[2]==='market'){kb(I.market,p,1.32,1.4,.0,.3)}else if(sc[2]==='arena'){const fr=I.arena,i=Math.min(fr.length-1,Math.floor(p*fr.length));kb(fr[i],p,1.0,1.06,.5,.5)}else kb(I[sc[2]],p);
    const prev=scenes[scenes.indexOf(sc)-1];if(prev&&t-sc[0]<.3&&prev[2]!=='arena'){g.globalAlpha=1-(t-sc[0])/.3;kb(I[prev[2]],1);g.globalAlpha=1}
    const grp=sc[3];const first=scenes.find(x=>x[3]===grp);label(grp,sc[4],(t-first[0])/((scenes.filter(x=>x[3]===grp).pop()[1])-first[0]));
    for(const cut of [3,7,11,17]){const d=t-cut;if(d>=0&&d<.35){g.fillStyle=`rgba(78,230,208,${.5*(1-d/.35)})`;g.fillRect(0,0,W,H)}}}
   else{bg();const p=cl((t-21)/3.5);crest(W/2,H/2-150,.75,.5+.3*Math.sin(t*5),1);g.textAlign='center';
    g.globalAlpha=cl((t-21.4)/.6);g.fillStyle='#fff';g.font='900 64px "Segoe UI",sans-serif';g.fillText('Seu clube. Suas decisões. Seu legado.',W/2,H/2+150);
    g.globalAlpha=cl((t-22.2)/.6);g.fillStyle='#ffc94d';g.font='800 40px "Segoe UI",sans-serif';g.fillText('EM BREVE — em desenvolvimento',W/2,H/2+226);g.textAlign='left';g.globalAlpha=1;
    if(t>DUR-.6){g.fillStyle=`rgba(0,0,0,${cl((t-(DUR-.6))/.6)})`;g.fillRect(0,0,W,H)}}
   g.globalAlpha=t<DUR-.6?.85:0;g.fillStyle='#cfe';g.font='500 20px "Segoe UI",sans-serif';g.textAlign='right';g.fillText('Imagens de versão em desenvolvimento'+(priv?' · avaliação privada, não distribuir':''),W-40,H-30);g.textAlign='left';g.globalAlpha=1};
  frame(0);
  const vs=c.captureStream(30);const stream=new MediaStream([...vs.getVideoTracks(),...dst.stream.getAudioTracks()]);
  const mime=['video/mp4;codecs=avc1.640028,mp4a.40.2','video/mp4;codecs=avc1,mp4a.40.2','video/mp4','video/webm;codecs=vp9,opus','video/webm'].find(m=>MediaRecorder.isTypeSupported(m));
  const rec=new MediaRecorder(stream,{mimeType:mime,videoBitsPerSecond:14e6,audioBitsPerSecond:192e3});const chunks=[];rec.ondataavailable=e=>e.data.size&&chunks.push(e.data);
  await A.resume();const done=new Promise(o=>rec.onstop=o);rec.start(500);
  await new Promise(ok=>{const tick=()=>{const t=A.currentTime-T0;frame(Math.max(0,t));if(t<DUR)requestAnimationFrame(tick);else ok()};requestAnimationFrame(tick)});
  rec.stop();await done;const blob=new Blob(chunks,{type:mime});
  // verification stills from the recorded file itself
  const url=URL.createObjectURL(blob),v=document.createElement('video');v.muted=true;v.src=url;await new Promise(o=>v.onloadedmetadata=o);
  let dur=v.duration;if(!isFinite(dur)){v.currentTime=1e6;await new Promise(o=>v.ontimeupdate=o);dur=v.duration;}
  const stills=[];for(const at of [1.6,4,9,13.5,19,23]){v.currentTime=Math.min(at,dur-.1);await new Promise(o=>v.onseeked=o);const k=document.createElement('canvas');k.width=960;k.height=540;k.getContext('2d').drawImage(v,0,0,960,540);stills.push(k.toDataURL('image/jpeg',.8).split(',')[1])}
  const buf=new Uint8Array(await blob.arrayBuffer());window.__vid=buf;return {mime,size:buf.length,dur,stills};
 },{F,W,H,priv:realMedia,match:r});
 // pull the video bytes in slices
 const parts=[];for(let o=0;o<res.size;o+=4e6)parts.push(Buffer.from(await rp.evaluate(([o])=>{const s=window.__vid.subarray(o,o+4e6);let b='';for(let i=0;i<s.length;i+=32768)b+=String.fromCharCode(...s.subarray(i,i+32768));return btoa(b)},[o]),'base64'));
 const ext=res.mime.startsWith('video/mp4')?'.mp4':'.webm',file=outBase+ext;await writeFile(file,Buffer.concat(parts));
 if(framesDir)for(const [i,b] of res.stills.entries())await writeFile(join(framesDir,`video-still-${i}.jpg`),Buffer.from(b,'base64'));
 manifest.file=file;manifest.mime=res.mime;manifest.bytes=res.size;manifest.duration=Math.round(res.dur*100)/100;
if(style==='show'){manifest.style='vitrine legendada sem narração: um módulo por vez, holofote no diferencial de cada tela, trilha suave';manifest.scenes=res.timeline}else if(style==='cine'){manifest.style='cinematográfico narrado em pt-BR; formato inspirado em teaser de referência indicado pelo titular, sem nenhum material dele';manifest.scenes=res.timeline}else manifest.scenes=[['0-3','abertura original: escudo DOM desenhado em código, coroa dourada e pulso turquesa'],['3-7','Central e Complexo (capturas reais)'],['7-11','Mercado, Elenco e draft alternado (capturas reais)'],['11-17','partida simulada pelo motor e reproduzida na DOM Arena (frames reais)'],['17-21','Ultimate Team (protótipo)'],['21-24.5','marca DOM, slogan e EM BREVE']].map(([t,d])=>({t,d}));
 manifest.soundtrack=(style==='cine'?'trilha cinematográfica ':'')+'trilha original sintetizada em WebAudio (osciladores e ruído gerados no código, sem amostras de terceiros)';
 manifest.licenses=realMedia?'contém retratos do acervo local com direitos pendentes: uso privado do titular, não publicar':'build neutra: sem retratos nem escudos de terceiros';
 manifest.limits.push('moedas do Ultimate Team ajustadas só na sessão de captura para abrir um pacote','fonte do texto: Segoe UI do sistema');
 progress('teaser',{phase:'concluído',done:3,total:3,detail:basename(file)+' · '+manifest.duration+' s'});event('ok','teaser gravado: '+manifest.duration+' s');
 await writeFile(outBase+'.manifest.json',JSON.stringify(manifest,null,1));
 console.log(JSON.stringify({file,mime:res.mime,bytes:res.size,duration:manifest.duration,arenaFrames:manifest.arenaFrames,limits:manifest.limits}));
}finally{await browser.close();srv.close()}
