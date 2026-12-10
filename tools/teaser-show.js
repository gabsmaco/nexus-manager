// DOM showcase teaser (tools/teaser.mjs --style show; owner feedback 2026-12-04): captions instead of narration, soft music,
// one module at a time held long enough to read, and per module an effect that points at what makes it different:
// the camera eases toward the module's key element (captured box), a spotlight dims the rest, a gold frame and a caption
// card explain it, plus one effect of its own (light sweep, row highlights, pulses on the coach's picks, live kill
// counter from the real match, shimmer on the cards). Everything original: real captures, canvas drawing, WebAudio synthesis.
// Defines window.__show({F,B,W,H,priv,match}) -> {mime,size,dur,stills,timeline}.
window.__show=async({F,B,W,H,priv,match})=>{
 const load=b=>new Promise((ok,no)=>{const i=new Image();i.onload=()=>ok(i);i.onerror=no;i.src='data:image/jpeg;base64,'+b});
 const I={};for(const [k,v] of Object.entries(F))I[k]=Array.isArray(v)?await Promise.all(v.map(load)):await load(v);
 const c=document.createElement('canvas');c.width=W;c.height=H;document.body.append(c);const g=c.getContext('2d');
 // ---------- script: facts the game really shows; captions are the only text voice ----------
 const MODS=[
  {k:'home',img:'home',box:B.home,len:6.5,fx:'sweep',chapter:'CENTRAL DO CLUBE',title:'Clubes e elencos reais',line:'Dados da Leaguepedia; notas e finanças simuladas',sub:'Assuma um clube real e conduza a temporada inteira.'},
  {k:'market',img:'market',box:B.market,len:6.5,fx:'rows',chapter:'MERCADO',title:'Jogadores reais do mundo todo',line:'Valores e contratos simulados, rotulados como tal',sub:'Negocie reforços no mercado global.'},
  {k:'roster',img:'roster',box:B.roster,len:6,fx:'pulse',chapter:'ELENCO',title:'Escalação por posição',line:'Top, selva, meio, atirador e suporte',sub:'Monte a linha titular e prepare o time.'},
  {k:'draft',img:'draft1',box:B.draft1,len:6.5,fx:'rings',chapter:'DRAFT',title:'Sugestões do treinador',line:'Picks e bans alternados, como na transmissão',sub:'Vença a partida antes de ela começar.'},
  {k:'arena',img:'arena',box:B.arena,len:9,fx:'live',chapter:'DOM ARENA',title:'Cada lance vem do motor',line:'Nenhum movimento decorativo: só eventos reais da partida',sub:'Assista à partida simulada, lance a lance.'},
  {k:'cards',img:'cards',box:B.cards,len:6,fx:'shimmer',chapter:'ULTIMATE TEAM',title:'Cartas originais',line:'Química por posição e time · sem loot box paga',sub:'Monte squads e dispute a copa offline.'}];
 const OPEN=3.5,TITLE=4.5,XF=.7;let t=OPEN;const seg=[];for(const m of MODS){seg.push({...m,t0:t,t1:t+m.len});t+=m.len}const DUR=t+TITLE;
 // ---------- soft music (WebAudio only): low pad, gentle pulse, a whoosh per cut, a chime when the spotlight lands ----------
 const A=new AudioContext({sampleRate:48000});const dst=A.createMediaStreamDestination();const master=A.createGain();master.gain.value=.32;// owner: music was too loud
 const lim=A.createDynamicsCompressor();lim.threshold.value=-18;lim.ratio.value=4;master.connect(lim).connect(dst);
 let seed=7;const rnd=()=>(seed=(seed*16807)%2147483647)/2147483647;const T0=A.currentTime+.3,at=s=>T0+s;
 const env=(n,t,a,d,p)=>{n.gain.setValueAtTime(0,t);n.gain.linearRampToValueAtTime(p,t+a);n.gain.exponentialRampToValueAtTime(.0001,t+a+d)};
 const pad=(t,d,fs,p,cut)=>{for(const f of fs)for(const det of [-6,6]){const o=A.createOscillator();o.type='triangle';o.frequency.value=f;o.detune.value=det;const lp=A.createBiquadFilter();lp.type='lowpass';lp.frequency.value=cut;
  const v=A.createGain();v.gain.setValueAtTime(0,t);v.gain.linearRampToValueAtTime(p,t+1.5);v.gain.setValueAtTime(p,t+d-1.5);v.gain.linearRampToValueAtTime(0,t+d);o.connect(lp).connect(v).connect(master);o.start(t);o.stop(t+d+.1)}};
 const pluck=(t,f,p=.08)=>{const o=A.createOscillator(),v=A.createGain();o.type='sine';o.frequency.value=f;env(v,t,.005,.9,p);o.connect(v).connect(master);o.start(t);o.stop(t+1)};
 const thump=(t,p=.35)=>{const o=A.createOscillator(),v=A.createGain();o.frequency.setValueAtTime(80,t);o.frequency.exponentialRampToValueAtTime(40,t+.3);env(v,t,.004,.45,p);o.connect(v).connect(master);o.start(t);o.stop(t+.5)};
 const whoosh=t=>{const b=A.createBuffer(1,A.sampleRate*.8,A.sampleRate),x=b.getChannelData(0);for(let i=0;i<x.length;i++)x[i]=rnd()*2-1;const n=A.createBufferSource();n.buffer=b;const f=A.createBiquadFilter();f.type='bandpass';f.Q.value=1.4;
  f.frequency.setValueAtTime(400,t);f.frequency.exponentialRampToValueAtTime(2400,t+.6);const v=A.createGain();v.gain.setValueAtTime(0,t);v.gain.linearRampToValueAtTime(.12,t+.35);v.gain.linearRampToValueAtTime(0,t+.8);n.connect(f).connect(v).connect(master);n.start(t)};
 const chords=[[110,164.8,220],[87.3,130.8,174.6],[98,146.8,196],[130.8,196,261.6]];
 pad(at(0),OPEN+.5,[55,110],.05,700);
 seg.forEach((s,i)=>{pad(at(s.t0-.3),s.len+.6,chords[i%4],.04,900+i*120);whoosh(at(s.t0-.45));pluck(at(s.t0+1.2),[660,587.3,523.3,659.3,784,698.5][i],.07);
  const step=s.k==='arena'?.5:1;for(let x=s.t0;x<s.t1-.2;x+=step)thump(at(x),s.k==='arena'?.28:.18)});
 const ti=DUR-TITLE;whoosh(at(ti-.45));pad(at(ti),TITLE+.3,[110,164.8,220,329.6],.055,2000);pluck(at(ti+.4),880,.1);pluck(at(ti+.9),1318.5,.07);
 // ---------- picture ----------
 const ease=x=>x<.5?2*x*x:1-Math.pow(-2*x+2,2)/2,cl=(x,a=0,b=1)=>Math.max(a,Math.min(b,x)),BAR=96;
 const cam=(img,box,p,zmax)=>{// ease from the whole screen toward the key element, never outside the picture
  const z=1+(zmax-1)*ease(cl(p)),cx=box?box.x+box.w/2:W/2,cy=box?box.y+box.h/2:H/2,vw=W/z,vh=H/z;
  const ox=cl(W/2+(cx-W/2)*ease(cl(p))-vw/2,0,W-vw),oy=cl(H/2+(cy-H/2)*ease(cl(p))-vh/2,0,H-vh);g.drawImage(img,ox,oy,vw,vh,0,0,W,H);
  return box?{x:(box.x-ox)*z,y:(box.y-oy)*z,w:box.w*z,h:box.h*z}:null};
 const rr=(x,y,w,h,r)=>{g.beginPath();g.moveTo(x+r,y);g.arcTo(x+w,y,x+w,y+h,r);g.arcTo(x+w,y+h,x,y+h,r);g.arcTo(x,y+h,x,y,r);g.arcTo(x,y,x+w,y,r);g.closePath()};
 const spot=(b,a)=>{if(!b||a<=0)return;const p=14;g.save();g.fillStyle=`rgba(2,8,6,${.62*a})`;g.beginPath();g.rect(0,0,W,H);rr(b.x-p,b.y-p,b.w+2*p,b.h+2*p,12);g.fill('evenodd');g.restore()};
 const frame=(b,a,tt)=>{if(!b||a<=0)return;const p=14;g.save();g.globalAlpha=a;g.lineWidth=3;g.strokeStyle='#e8b54a';g.shadowColor='rgba(232,181,74,.8)';g.shadowBlur=18;
  g.setLineDash([22,10]);g.lineDashOffset=-tt*60;rr(b.x-p,b.y-p,b.w+2*p,b.h+2*p,12);g.stroke();g.setLineDash([]);g.lineWidth=5;g.strokeStyle='#4ee6d0';
  for(const [x,y,dx,dy] of [[b.x-p,b.y-p,1,1],[b.x+b.w+p,b.y-p,-1,1],[b.x-p,b.y+b.h+p,1,-1],[b.x+b.w+p,b.y+b.h+p,-1,-1]]){g.beginPath();g.moveTo(x,y+dy*28);g.lineTo(x,y);g.lineTo(x+dx*28,y);g.stroke()}g.restore()};
 const card=(b,m,a)=>{if(a<=0)return;const cw=560,ch=150;let x,y;
  // always outside the highlighted area: right, left, below, above; else the darkest corner
  const top=BAR+24,bot=H-BAR-24,gap=34,cy=cl(b?b.y+b.h/2-ch/2:0,top,bot-ch),cx=cl(b?b.x+b.w/2-cw/2:0,40,W-cw-40);
  const opts=b?[[b.x+b.w+gap,cy,b.x+b.w+gap+cw<=W-30],[b.x-gap-cw,cy,b.x-gap-cw>=30],[cx,b.y+b.h+gap,b.y+b.h+gap+ch<=bot],[cx,b.y-gap-ch,b.y-gap-ch>=top]]:[];
  const o=opts.find(z=>z[2]);if(o){x=o[0];y=o[1]}else{x=W-cw-50;y=bot-ch}
  const sl=(1-ease(a))*40;g.save();g.globalAlpha=a;g.translate(x+(x>W/2?sl:-sl),y);g.fillStyle='rgba(6,20,16,.92)';rr(0,0,cw,ch,14);g.fill();g.strokeStyle='rgba(232,181,74,.7)';g.lineWidth=2;g.stroke();
  g.fillStyle='#e8b54a';g.fillRect(0,18,6,ch-36);g.fillStyle='#4ee6d0';g.font='700 18px "Segoe UI",sans-serif';g.fillText('DIFERENCIAL',30,40);
  g.fillStyle='#fff';g.font='800 38px "Segoe UI",sans-serif';g.fillText(m.title,30,88);g.fillStyle='#cfe3db';g.font='400 22px "Segoe UI",sans-serif';g.fillText(m.line,30,124);g.restore()};
 // chapter label lives in the top letterbox bar, so it never covers the game's own headings
 const chapter=(txt,a,n)=>{g.save();g.globalAlpha=a;g.textBaseline='middle';g.fillStyle='#e8b54a';g.font='800 24px "Segoe UI",sans-serif';g.fillText(String(n).padStart(2,'0'),48,BAR/2);
  g.fillStyle='#fff';g.font='800 32px "Segoe UI",sans-serif';g.fillText(txt,92,BAR/2+1);g.fillStyle='#e8b54a';g.fillRect(48,BAR/2+24,40,3);g.restore()};
 const sub=(txt,a)=>{g.save();g.globalAlpha=a;g.fillStyle='#f1ede2';g.font='500 34px "Segoe UI",sans-serif';g.textAlign='center';g.textBaseline='middle';g.fillText(txt,W/2,H-BAR/2);g.restore()};
 const crest=(cx,cy,s,glow)=>{g.save();g.translate(cx,cy);g.scale(s,s);const r=g.createRadialGradient(0,0,10,0,0,300);r.addColorStop(0,`rgba(78,230,208,${.35*glow})`);r.addColorStop(1,'rgba(0,0,0,0)');g.fillStyle=r;g.fillRect(-320,-320,640,640);
  g.beginPath();g.moveTo(0,-120);g.lineTo(100,-82);g.lineTo(92,40);g.quadraticCurveTo(70,100,0,135);g.quadraticCurveTo(-70,100,-92,40);g.lineTo(-100,-82);g.closePath();const lg=g.createLinearGradient(0,-120,0,135);lg.addColorStop(0,'#123d33');lg.addColorStop(1,'#04110d');g.fillStyle=lg;g.fill();
  g.lineWidth=8;g.strokeStyle='#e8b54a';g.stroke();g.fillStyle='#e8b54a';g.font='900 118px Georgia,serif';g.textAlign='center';g.textBaseline='middle';g.fillText('D',0,12);g.restore()};
 const big=(txt,y,size,a,col='#f3efe4',sp=.2)=>{g.save();g.globalAlpha=a;g.fillStyle=col;g.font=`700 ${size}px Georgia,serif`;g.textBaseline='middle';const ch=[...txt],s=size*sp,w=ch.reduce((q,x)=>q+g.measureText(x).width+s,-s);let x=W/2-w/2;for(const k of ch){g.fillText(k,x,y);x+=g.measureText(k).width+s}g.restore()};
 const bg=()=>{const r=g.createRadialGradient(W/2,H/2,40,W/2,H/2,W*.7);r.addColorStop(0,'#0d2a22');r.addColorStop(1,'#020806');g.fillStyle=r;g.fillRect(0,0,W,H)};
 // module effects, drawn over the camera picture (b = key element on screen)
 const effect=(m,b,lt,tt)=>{if(!b)return;const a=cl((lt-1.2)/.6);
  if(m.fx==='sweep'){const x=b.x-200+((lt-1.2)%2.4)/2.4*(b.w+400);g.save();g.beginPath();g.rect(b.x,b.y,b.w,b.h);g.clip();const lgr=g.createLinearGradient(x-120,0,x+120,0);lgr.addColorStop(0,'rgba(255,255,255,0)');lgr.addColorStop(.5,`rgba(255,240,200,${.28*a})`);lgr.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=lgr;g.fillRect(b.x,b.y,b.w,b.h);g.restore()}
  if(m.fx==='rows'){const n=4,h=b.h/n,i=Math.floor(cl((lt-1.4)/.55,0,n-1));g.save();g.globalAlpha=a;g.fillStyle='rgba(78,230,208,.16)';g.fillRect(b.x,b.y+i*h,b.w,h);g.fillStyle='#4ee6d0';g.fillRect(b.x-8,b.y+i*h+6,5,h-12);g.restore()}
  if(m.fx==='pulse'){const r=(lt*1.2)%1;g.save();g.globalAlpha=a*(1-r);g.strokeStyle='#4ee6d0';g.lineWidth=3;rr(b.x-14-r*24,b.y-14-r*24,b.w+28+r*48,b.h+28+r*48,14);g.stroke();g.restore()}
  if(m.fx==='rings'){const r=(lt*1.4)%1;g.save();g.globalAlpha=a*(1-r);g.strokeStyle='#e8b54a';g.lineWidth=4;g.beginPath();g.arc(b.x+b.w/2,b.y+b.h/2,Math.max(b.w,b.h)*(.5+r*.5),0,7);g.stroke();g.restore()}
  if(m.fx==='shimmer'){const x=b.x+((lt*.6)%1)*(b.w+300)-150;g.save();g.beginPath();g.rect(b.x,b.y,b.w,b.h);g.clip();g.translate(x,0);g.rotate(-.35);const lgr=g.createLinearGradient(-60,0,60,0);lgr.addColorStop(0,'rgba(255,255,255,0)');lgr.addColorStop(.5,`rgba(255,250,230,${.35*a})`);lgr.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=lgr;g.fillRect(-60,-H,120,H*3);g.restore()}
  if(m.fx==='live'){const k=Math.round(match.kills*cl(lt/m.len)),e=Math.round(match.enemy*cl(lt/m.len));g.save();g.globalAlpha=a;g.fillStyle='rgba(4,12,10,.88)';rr(W/2-210,BAR+28,420,64,10);g.fill();g.fillStyle='#fff';g.font='800 34px "Segoe UI",sans-serif';g.textAlign='center';
   g.fillText(`${k}  ×  ${e}`,W/2,BAR+72);g.fillStyle='#ff6b6b';g.font='700 16px "Segoe UI",sans-serif';g.fillText('● ABATES AO VIVO · '+match.matchup,W/2,BAR+108);g.restore()}};
 const draw=tt=>{g.globalAlpha=1;g.fillStyle='#000';g.fillRect(0,0,W,H);
  if(tt<OPEN){bg();crest(W/2,H/2-60,.85+.08*ease(cl(tt/OPEN)),cl(tt/1.2));big('DOM ESPORTS MANAGER',H/2+130,58,cl((tt-.8)/.7));sub('Um manager de League of Legends feito com dados reais.',cl((tt-1)/.5)*cl((OPEN-tt)/.4))}
  else if(tt<DUR-TITLE){const i=seg.findIndex(s=>tt>=s.t0&&tt<s.t1),m=seg[i],lt=tt-m.t0,p=lt/m.len;
   const img=m.img==='arena'?I.arena[Math.min(I.arena.length-1,Math.floor(p*I.arena.length))]:I[m.img];
   const zmax=m.box?cl(Math.min(W/(m.box.w+260),H/(m.box.h+260)),1,1.45):1.08;const b=cam(img,m.box,cl((lt-.3)/(m.len*.55)),zmax);
   const a=cl((lt-1.2)/.6)*cl((m.len-lt-.4)/.5);spot(b,a);effect(m,b,lt,tt);frame(b,a,tt);card(b,m,cl((lt-1.6)/.5)*cl((m.len-lt-.4)/.5));
   if(lt<XF&&i>0){const pm=seg[i-1],pimg=pm.img==='arena'?I.arena[I.arena.length-1]:I[pm.img];g.globalAlpha=1-lt/XF;g.drawImage(pimg,0,0,W,H);g.globalAlpha=1}
   sub(m.sub,cl((lt-.3)/.4)*cl((m.len-lt-.2)/.4))}
  else{const lt=tt-(DUR-TITLE);bg();crest(W/2,H/2-110,.9,1);big('DOM ESPORTS MANAGER',H/2+90,66,cl(lt/.6));big('EM BREVE',H/2+170,34,cl((lt-.8)/.5),'#4ee6d0',.5);big('BETA EM DESENVOLVIMENTO',H/2+222,20,cl((lt-1.3)/.5),'#e8b54a',.45);
   if(lt<.4&&seg.length){const pm=seg[seg.length-1];g.globalAlpha=1-lt/.4;g.drawImage(I[pm.img],0,0,W,H);g.globalAlpha=1}}
  if(tt>DUR-.8){g.fillStyle=`rgba(0,0,0,${cl((tt-(DUR-.8))/.8)})`;g.fillRect(0,0,W,H)}
  g.fillStyle='#000';g.fillRect(0,0,W,BAR);g.fillRect(0,H-BAR,W,BAR);
  if(tt>=OPEN&&tt<DUR-TITLE){const s=seg.find(x=>tt>=x.t0&&tt<x.t1);if(s){sub(s.sub,cl((tt-s.t0-.3)/.4)*cl((s.t1-tt-.2)/.4));chapter(s.chapter,cl((tt-s.t0)/.5)*cl((s.t1-tt)/.4),seg.indexOf(s)+1)}}else if(tt<OPEN)sub('Um manager de League of Legends feito com dados reais.',cl((tt-1)/.5)*cl((OPEN-tt)/.4));
  g.save();g.globalAlpha=.6;g.fillStyle='#cfd8d3';g.font='400 15px "Segoe UI",sans-serif';g.textAlign='right';g.fillText('Imagens de versão em desenvolvimento'+(priv?' · avaliação privada, não distribuir':''),W-30,BAR-16);g.restore()};
 draw(0);
 const vs=c.captureStream(30);const stream=new MediaStream([...vs.getVideoTracks(),...dst.stream.getAudioTracks()]);
 const mime=['video/mp4;codecs=avc1.640028,mp4a.40.2','video/mp4;codecs=avc1,mp4a.40.2','video/mp4','video/webm;codecs=vp9,opus','video/webm'].find(x=>MediaRecorder.isTypeSupported(x));
 const rec=new MediaRecorder(stream,{mimeType:mime,videoBitsPerSecond:14e6,audioBitsPerSecond:160e3});const chunks=[];rec.ondataavailable=e=>e.data.size&&chunks.push(e.data);
 await A.resume();const done=new Promise(o=>rec.onstop=o);rec.start(500);
 await new Promise(ok=>{const tick=()=>{const tt=A.currentTime-T0;draw(Math.max(0,tt));if(tt<DUR)requestAnimationFrame(tick);else ok()};requestAnimationFrame(tick)});
 rec.stop();await done;const blob=new Blob(chunks,{type:mime});
 const url=URL.createObjectURL(blob),v=document.createElement('video');v.muted=true;v.src=url;await new Promise(o=>v.onloadedmetadata=o);
 let dur=v.duration;if(!isFinite(dur)){v.currentTime=1e6;await new Promise(o=>v.ontimeupdate=o);dur=v.duration}
 const stills=[];for(const s of [2,...seg.map(x=>x.t0+x.len*.6),DUR-1.5]){v.currentTime=Math.min(s,dur-.1);await new Promise(o=>v.onseeked=o);const k=document.createElement('canvas');k.width=960;k.height=540;k.getContext('2d').drawImage(v,0,0,960,540);stills.push(k.toDataURL('image/jpeg',.8).split(',')[1])}
 const buf=new Uint8Array(await blob.arrayBuffer());window.__vid=buf;
 return {mime,size:buf.length,dur,stills,timeline:[{k:'abertura',t0:0,t1:OPEN},...seg.map(s=>({k:s.k,t0:+s.t0.toFixed(2),t1:+s.t1.toFixed(2),caption:s.sub,diferencial:s.title+' — '+s.line,destaque:!!s.box})),{k:'título',t0:+(DUR-TITLE).toFixed(2),t1:+DUR.toFixed(2)}]};
};
