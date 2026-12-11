// DOM trailer V4 composer (loaded by tools/trailer.mjs). Seven acts, ~90 s, captions only, original score.
// Real gameplay frames (F) and real game data (T: pack, chemistry, match feed and clock); motion graphics drawn here.
// Labels: GAMEPLAY REAL (BETA), CENA CONCEITUAL, EVENTO SIMULADO · RECURSO PLANEJADO, RECURSOS PLANEJADOS.
window.__trailer=async({F,T,W,H,neutral})=>{
 const load=b=>new Promise((ok,no)=>{const i=new Image();i.onload=()=>ok(i);i.onerror=no;i.src=b.startsWith('data:')?b:'data:image/jpeg;base64,'+b});
 const I={};for(const [k,v] of Object.entries(F))I[k]=Array.isArray(v)?await Promise.all(v.map(load)):await load(v);
 const c=document.createElement('canvas');c.width=W;c.height=H;document.body.append(c);const g=c.getContext('2d');
 let seed=20261204;const rnd=()=>(seed=(seed*16807)%2147483647)/2147483647;
 const ease=x=>x<.5?2*x*x:1-Math.pow(-2*x+2,2)/2,eo=x=>1-Math.pow(1-x,3),cl=(x,a=0,b=1)=>Math.max(a,Math.min(b,x)),win=(t,a,b,f=.4)=>cl((t-a)/f)*cl((b-t)/f);
 const GOLD='#ee2d47',TEAL='#f25a6f',INK='#f5f2f3';
 // ---------- acts ----------
 const A={open:[0,5],legend:[5,15],career:[15,30],ut:[30,50],arena:[50,65],future:[65,80],end:[80,90]},DUR=90;
 // ---------- audio: original score, crowd and effects ----------
 const AC=new AudioContext({sampleRate:48000});const dst=AC.createMediaStreamDestination();const master=AC.createGain();master.gain.value=.42;
 const lim=AC.createDynamicsCompressor();lim.threshold.value=-16;lim.ratio.value=5;master.connect(lim).connect(dst);
 const T0=AC.currentTime+.4,at=s=>T0+s;
 const ir=AC.createBuffer(2,AC.sampleRate*2.2,AC.sampleRate);for(let ch=0;ch<2;ch++){const d=ir.getChannelData(ch);for(let i=0;i<d.length;i++)d[i]=(rnd()*2-1)*Math.pow(1-i/d.length,3)}
 const verb=AC.createConvolver();verb.buffer=ir;const wet=AC.createGain();wet.gain.value=.25;verb.connect(wet).connect(master);
 const env=(n,t,a,d,p)=>{n.gain.setValueAtTime(0,t);n.gain.linearRampToValueAtTime(p,t+a);n.gain.exponentialRampToValueAtTime(.0001,t+a+d)};
 const noiseBuf=s=>{const b=AC.createBuffer(1,AC.sampleRate*s,AC.sampleRate),x=b.getChannelData(0);for(let i=0;i<x.length;i++)x[i]=rnd()*2-1;return b};const NB=noiseBuf(4);
 const pad=(t,d,fs,p,cut=900,type='sawtooth')=>{for(const f of fs)for(const det of [-8,0,8]){const o=AC.createOscillator();o.type=type;o.frequency.value=f;o.detune.value=det;const lp=AC.createBiquadFilter();lp.type='lowpass';lp.frequency.setValueAtTime(cut*.5,t);lp.frequency.linearRampToValueAtTime(cut,t+d*.6);
  const v=AC.createGain();v.gain.setValueAtTime(0,t);v.gain.linearRampToValueAtTime(p,t+Math.min(1.6,d/3));v.gain.setValueAtTime(p,t+Math.max(.1,d-1.2));v.gain.linearRampToValueAtTime(0,t+d);o.connect(lp).connect(v).connect(master);v.connect(verb);o.start(t);o.stop(t+d+.1)}};
 const hit=(t,p=1)=>{const o=AC.createOscillator(),v=AC.createGain();o.frequency.setValueAtTime(90,t);o.frequency.exponentialRampToValueAtTime(30,t+1.2);env(v,t,.006,1.4,.9*p);o.connect(v).connect(master);o.start(t);o.stop(t+1.6);
  const n=AC.createBufferSource();n.buffer=NB;const f=AC.createBiquadFilter();f.type='lowpass';f.frequency.value=1400;const nv=AC.createGain();env(nv,t,.003,.7,.35*p);n.connect(f).connect(nv).connect(master);nv.connect(verb);n.start(t,rnd()*2,1)};
 const drum=(t,p=.5)=>{const o=AC.createOscillator(),v=AC.createGain();o.frequency.setValueAtTime(120,t);o.frequency.exponentialRampToValueAtTime(45,t+.25);env(v,t,.003,.35,p);o.connect(v).connect(master);o.start(t);o.stop(t+.4)};
 const tick=(t,p=.08)=>{const n=AC.createBufferSource();n.buffer=NB;const f=AC.createBiquadFilter();f.type='highpass';f.frequency.value=7000;const v=AC.createGain();env(v,t,.001,.05,p);n.connect(f).connect(v).connect(master);n.start(t,rnd()*3,.1)};
 const riser=(t,d,p=.25)=>{const n=AC.createBufferSource();n.buffer=NB;const f=AC.createBiquadFilter();f.type='bandpass';f.Q.value=2;f.frequency.setValueAtTime(250,t);f.frequency.exponentialRampToValueAtTime(5200,t+d);const v=AC.createGain();v.gain.setValueAtTime(0,t);v.gain.linearRampToValueAtTime(p,t+d);v.gain.linearRampToValueAtTime(0,t+d+.05);n.connect(f).connect(v).connect(master);n.start(t,0,Math.min(4,d+.1))};
 const whoosh=t=>{const n=AC.createBufferSource();n.buffer=NB;const f=AC.createBiquadFilter();f.type='bandpass';f.Q.value=1.2;f.frequency.setValueAtTime(500,t);f.frequency.exponentialRampToValueAtTime(2600,t+.5);const v=AC.createGain();v.gain.setValueAtTime(0,t);v.gain.linearRampToValueAtTime(.16,t+.3);v.gain.linearRampToValueAtTime(0,t+.7);n.connect(f).connect(v).connect(master);n.start(t,rnd()*2,.8)};
 const bell=(t,f,p=.12)=>{for(const [m,q] of [[1,1],[2.76,.3],[5.4,.12]]){const o=AC.createOscillator(),v=AC.createGain();o.type='sine';o.frequency.value=f*m;env(v,t,.004,2.2/m,p*q);o.connect(v).connect(master);v.connect(verb);o.start(t);o.stop(t+2.5)}};
 // crowd: band-limited noise in several voices whose level follows a curve (murmur, boo, cheer); claps as short bursts
 const crowd=(t,d,curve,bright=1)=>{for(const [fc,q] of [[420,.7],[900,.8],[1700,.9],[2600,1.1]]){const n=AC.createBufferSource();n.buffer=NB;n.loop=true;const f=AC.createBiquadFilter();f.type='bandpass';f.frequency.value=fc*bright;f.Q.value=q;const v=AC.createGain();v.gain.setValueAtTime(0,t);
  for(let k=0;k<=24;k++){const x=k/24;v.gain.linearRampToValueAtTime(curve(x)*(.10+.04*Math.sin(k*1.7+fc)),t+x*d)}n.connect(f).connect(v).connect(master);v.connect(verb);n.start(t,rnd()*3);n.stop(t+d+.1)}};
 const clap=t=>{const n=AC.createBufferSource();n.buffer=NB;const f=AC.createBiquadFilter();f.type='bandpass';f.frequency.value=1500;f.Q.value=.9;const v=AC.createGain();env(v,t,.001,.09,.10);n.connect(f).connect(v).connect(master);n.start(t,rnd()*3,.12)};
 // score by act: tension -> melancholy -> resolve -> energy -> championship -> wonder -> anthem
 pad(at(0),5.4,[36.7,55],.05,500);riser(at(1),3.6,.22);crowd(at(0),5.2,x=>.3+.9*x);hit(at(3.9),1.1);bell(at(4.1),293.7,.1);
 pad(at(5),10.4,[55,65.4,82.4],.035,650);crowd(at(5),5,x=>.55*(1-x)+.15,.8);/* boos fading */for(const s of [6,7.2,8.4,9.6])drum(at(s),.35);bell(at(11),220,.12);bell(at(12.2),261.6,.1);riser(at(13.4),1.6,.2);hit(at(15),.8);
 const prog=[[110,164.8,220],[87.3,130.8,174.6],[130.8,196,261.6],[98,146.8,196]];
 for(let i=0;i<4;i++)pad(at(15+i*3.75),3.9,prog[i],.035,1100);for(let s=15;s<30;s+=.75)drum(at(s),.28);for(let s=15.375;s<30;s+=.75)tick(at(s),.05);
 whoosh(at(29.6));hit(at(30),1);for(let i=0;i<5;i++)pad(at(30+i*4),4.2,prog[(i+1)%4],.04,1500);for(let s=30;s<50;s+=.5)drum(at(s),.3);for(let s=30.25;s<50;s+=.5)tick(at(s),.06);
 whoosh(at(49.6));hit(at(50),1.1);pad(at(50),15,[73.4,110,146.8],.04,1300);for(let s=50;s<65;s+=.4286)drum(at(s),.36);crowd(at(56),9,x=>.25+.35*Math.sin(x*Math.PI),1.1);
 whoosh(at(64.6));hit(at(65),.6);pad(at(65),15.2,[130.8,196,246.9,329.6],.03,2400,'triangle');for(let i=0;i<12;i++)bell(at(66+i*1.05),[523.3,587.3,659.3,784,880,987.8][i%6],.06);
 riser(at(78),2,.25);hit(at(80),1.3);crowd(at(80),10,x=>.3+.9*Math.min(1,x*1.6),1.15);pad(at(80),10,[73.4,110,146.8,220,293.7],.045,2600);for(let s=82;s<89;s+=.5)clap(at(s));bell(at(82.5),587.3,.14);bell(at(84.5),880,.12);
 // ---------- drawing helpers ----------
 const BAR=70;
 const cover=(img,p,z0=1.02,z1=1.08,fx=.5,fy=.45)=>{const z=z0+(z1-z0)*ease(cl(p)),w=W*z,h=H*z;g.drawImage(img,-(w-W)*fx,-(h-H)*fy,w,h)};
 const vign=(a=.35)=>{const v=g.createRadialGradient(W/2,H/2,H*.35,W/2,H/2,W*.7);v.addColorStop(0,'rgba(0,0,0,0)');v.addColorStop(1,`rgba(0,0,0,${a})`);g.fillStyle=v;g.fillRect(0,0,W,H)};
 const rr=(x,y,w,h,r)=>{g.beginPath();g.moveTo(x+r,y);g.arcTo(x+w,y,x+w,y+h,r);g.arcTo(x+w,y+h,x,y+h,r);g.arcTo(x,y+h,x,y,r);g.arcTo(x,y,x+w,y,r);g.closePath()};
 const big=(txt,y,size,a,col=INK,sp=.12,weight=800,font='"Segoe UI",sans-serif')=>{if(a<=0)return;g.save();g.globalAlpha=a;g.fillStyle=col;g.font=`${weight} ${size}px ${font}`;g.textBaseline='middle';g.shadowColor='rgba(0,0,0,.7)';g.shadowBlur=24;
  const ch=[...txt],s=size*sp,w=ch.reduce((q,x)=>q+g.measureText(x).width+s,-s);let x=W/2-w/2;for(const k of ch){g.fillText(k,x,y);x+=g.measureText(k).width+s}g.restore()};
 const tag=(txt,a,col=GOLD)=>{if(a<=0)return;g.save();g.globalAlpha=a;g.font='700 18px "Segoe UI",sans-serif';const w=g.measureText(txt).width+36;g.fillStyle='rgba(12,4,5,.82)';rr(W-w-40,BAR+20,w,38,19);g.fill();g.strokeStyle=col;g.lineWidth=1.5;g.stroke();g.fillStyle=col;g.textBaseline='middle';g.fillText(txt,W-w-22,BAR+40);g.restore()};
 const sub=(txt,a)=>{if(a<=0||!txt)return;g.save();g.globalAlpha=a;g.fillStyle='#efe6e8';g.font='500 30px "Segoe UI",sans-serif';g.textAlign='center';g.textBaseline='middle';g.fillText(txt,W/2,H-BAR/2);g.restore()};
 const parts=[];const burst=(x,y,n,col,spd=9,life=1.6)=>{for(let i=0;i<n;i++){const a=rnd()*Math.PI*2,s=spd*(.3+rnd());parts.push({x,y,vx:Math.cos(a)*s,vy:Math.sin(a)*s-2,col,life,age:0,r:1.5+rnd()*3})}};
 let lastT=0;const stepParts=dt=>{for(const p of parts){p.age+=dt;p.x+=p.vx*dt*60;p.y+=p.vy*dt*60;p.vy+=.12*dt*60;p.vx*=.985}for(let i=parts.length-1;i>=0;i--)if(parts[i].age>parts[i].life)parts.splice(i,1)};
 const drawParts=()=>{g.save();g.globalCompositeOperation='lighter';for(const p of parts){g.globalAlpha=cl(1-p.age/p.life);g.fillStyle=p.col;g.beginPath();g.arc(p.x,p.y,p.r,0,7);g.fill()}g.restore()};
 const dust=(t,n,a,col=GOLD)=>{g.save();g.globalCompositeOperation='lighter';for(let i=0;i<n;i++){const s=((i*7919)%1000)/1000,s2=((i*104729)%1000)/1000,y=H-((t*(14+s*36)+s2*H)%(H+40)),x=s*W+Math.sin(t*.5+i)*26;g.globalAlpha=a*(.25+.75*((i*31)%10)/10);g.fillStyle=i%4?col:TEAL;g.beginPath();g.arc(x,y,1+s2*2.4,0,7);g.fill()}g.restore()};
 const crest=(cx,cy,s,glow=1,alpha=1)=>{g.save();g.globalAlpha=alpha;g.translate(cx,cy);g.scale(s,s);const r=g.createRadialGradient(0,0,10,0,0,340);r.addColorStop(0,`rgba(232,181,74,${.4*glow})`);r.addColorStop(.5,`rgba(242,90,111,${.15*glow})`);r.addColorStop(1,'rgba(0,0,0,0)');g.fillStyle=r;g.fillRect(-360,-360,720,720);
  g.beginPath();g.moveTo(0,-120);g.lineTo(100,-82);g.lineTo(92,40);g.quadraticCurveTo(70,100,0,135);g.quadraticCurveTo(-70,100,-92,40);g.lineTo(-100,-82);g.closePath();const lg=g.createLinearGradient(0,-120,0,135);lg.addColorStop(0,'#4a1721');lg.addColorStop(1,'#110406');g.fillStyle=lg;g.fill();g.lineWidth=8;g.strokeStyle=GOLD;g.stroke();
  g.lineWidth=3;g.strokeStyle='rgba(242,90,111,.8)';g.beginPath();g.moveTo(0,-98);g.lineTo(78,-66);g.lineTo(72,34);g.quadraticCurveTo(54,82,0,110);g.quadraticCurveTo(-54,82,-72,34);g.lineTo(-78,-66);g.closePath();g.stroke();
  g.fillStyle=GOLD;g.font='900 118px Georgia,serif';g.textAlign='center';g.textBaseline='middle';g.fillText('D',0,12);g.restore()};
 const stage=(hue='#2a0d13')=>{const r=g.createRadialGradient(W/2,H*.55,40,W/2,H/2,W*.75);r.addColorStop(0,hue);r.addColorStop(1,'#080203');g.fillStyle=r;g.fillRect(0,0,W,H);
  g.save();g.globalCompositeOperation='lighter';for(let i=0;i<5;i++){const x=W*(.1+i*.2);const lg=g.createLinearGradient(x,0,x+120,H);lg.addColorStop(0,'rgba(232,181,74,.10)');lg.addColorStop(1,'rgba(232,181,74,0)');g.fillStyle=lg;g.beginPath();g.moveTo(x-30,0);g.lineTo(x+30,0);g.lineTo(x+260,H);g.lineTo(x-200,H);g.fill()}g.restore()};
 // ---------- act 2: the legend returns (concept) ----------
 const legend=(lt)=>{stage('#2a1414');
  big('CENA CONCEITUAL',BAR+60,18,win(lt,.2,9.8),'#ffb4a8',.4,700);
  const chips=['D','D','D','D','D'];chips.forEach((k,i)=>{const a=cl((lt-.3-i*.22)/.25)*cl((4.2-lt)/.4);if(a<=0)return;const x=W/2-290+i*120,y=300;g.save();g.globalAlpha=a;g.fillStyle='#5b1414';rr(x,y,96,96,16);g.fill();g.strokeStyle='#ff6b6b';g.lineWidth=3;g.stroke();g.fillStyle='#ffdddd';g.font='900 52px "Segoe UI",sans-serif';g.textAlign='center';g.textBaseline='middle';g.fillText(k,x+48,y+50);g.restore()});
  big('5 DERROTAS SEGUIDAS',460,46,win(lt,1.2,4.2),'#ffd2cc',.18);big('A torcida cobra reforços. A diretoria quer respostas.',530,28,win(lt,1.8,4.2),'#e9d7d3',.02,500);
  // the message from a retired idol: unnamed, silhouetted, labelled simulated
  const ma=win(lt,4.2,9.9,.5);if(ma>0){const x=W/2-430,y=270-(1-eo(cl((lt-4.2)/.6)))*40;g.save();g.globalAlpha=ma;g.fillStyle='rgba(22,8,11,.95)';rr(x,y,860,300,20);g.fill();g.strokeStyle=GOLD;g.lineWidth=2;g.stroke();
   g.fillStyle='#35161c';g.beginPath();g.arc(x+110,y+120,62,0,7);g.fill();g.fillStyle='#110406';g.beginPath();g.arc(x+110,y+102,24,0,7);g.fill();g.beginPath();g.ellipse(x+110,y+168,42,30,0,Math.PI,0);g.fill();
   g.fillStyle=TEAL;g.font='700 20px "Segoe UI",sans-serif';g.fillText('MENSAGEM · ÍDOLO APOSENTADO DO CLUBE',x+200,y+70);g.fillStyle='#fff';g.font='italic 600 36px Georgia,serif';g.fillText('“Ainda tenho algo a dar.',x+200,y+130);g.fillText('Quero voltar e ajudar o clube.”',x+200,y+178);
   g.fillStyle='#ffb4a8';g.font='700 16px "Segoe UI",sans-serif';g.fillText('EVENTO SIMULADO · RECURSO PLANEJADO · NÃO É NOTÍCIA REAL',x+200,y+250);g.restore()}
  big('E SE UMA LENDA DECIDISSE VOLTAR?',650,54,win(lt,5.4,9.9),INK,.1,800,'Georgia,serif');
  const opts=['NEGOCIAR O RETORNO','PERÍODO DE TESTES','RECUSAR'],oa=win(lt,6.6,9.9);if(oa>0)opts.forEach((o,i)=>{const x=W/2-560+i*380,y=760,sel=i===1&&lt>8.2;g.save();g.globalAlpha=oa*cl((lt-6.6-i*.2)/.3);g.fillStyle=sel?'rgba(232,181,74,.22)':'rgba(22,8,11,.9)';rr(x,y,360,74,12);g.fill();g.strokeStyle=sel?GOLD:'rgba(232,181,74,.45)';g.lineWidth=sel?3:1.5;g.stroke();
   g.fillStyle=sel?GOLD:'#f2ecee';g.font='800 24px "Segoe UI",sans-serif';g.textAlign='center';g.textBaseline='middle';g.fillText(o,x+180,y+38);g.restore()});
  if(lt>7.4&&lt<9.9){const k=cl((lt-7.4)/.8),x=W/2-560+380+180+(1-eo(k))*-300,y=797+(1-eo(k))*90;g.save();g.globalAlpha=win(lt,7.4,9.9);g.fillStyle='#fff';g.beginPath();g.moveTo(x,y);g.lineTo(x+22,y+52);g.lineTo(x+32,y+30);g.lineTo(x+54,y+22);g.closePath();g.fill();g.restore()}};
 // ---------- act 3: career montage (real screens) ----------
 const CAREER=[['home',['Jogadores reais e históricos da Leaguepedia','História e títulos das organizações']],['themeA',['NOVO: o jogo veste as cores do seu clube']],['themeB',['NOVO: o jogo veste as cores do seu clube']],['sales',['NOVO: coloque jogadores à venda','Receba propostas de outros clubes']],['crew',['Comissão técnica com função e mercado','Auxiliares e analistas documentados']],['market',['Mercado de jogadores e comissão','Contratos, salários e propostas']],
  ['roster',['Treino, evolução e mudança de posição','Academia e peneiras de talentos']],['staff',['Assistente técnico e delegação','Simulação longa com controle']],['sponsors',['Patrocínios, finanças e diretoria','Valores simulados, rotulados']],['inbox',['Notícias, rumores e bastidores','Fato, rumor e ficção separados']]].filter(x=>I[x[0]]);
 const career=(lt)=>{const n=CAREER.length,per=12.6/n;if(lt<12.6){const i=Math.min(n-1,Math.floor(lt/per)),q=(lt-i*per)/per,[k,chips]=CAREER[i];cover(I[k],q,1.03,1.1,.5,.4);vign(.3);
   if(q<.12&&i>0){g.globalAlpha=1-q/.12;cover(I[CAREER[i-1][0]],1,1.03,1.1,.5,.4);g.globalAlpha=1}
   chips.forEach((t,j)=>{const a=cl((q-.08-j*.12)/.15)*cl((1-q)/.1);if(a<=0)return;g.save();g.globalAlpha=a;g.font='700 30px "Segoe UI",sans-serif';const w=g.measureText(t).width+60,x=70+(1-eo(cl((q-.08-j*.12)/.2)))*-60,y=H-BAR-200+j*76;g.fillStyle='rgba(14,4,6,.9)';rr(x,y,w,60,10);g.fill();g.fillStyle=GOLD;g.fillRect(x,y+10,5,40);g.fillStyle='#fff';g.textBaseline='middle';g.fillText(t,x+26,y+31);g.restore()});
   tag('GAMEPLAY REAL · BETA',1,TEAL);if(i===0)tag('',0)}
  else{const k=CAREER[n-1][0];cover(I[k],1,1.1,1.16);g.fillStyle='rgba(2,8,6,.72)';g.fillRect(0,0,W,H);const p=lt-12.6;big('VOCÊ NÃO CONTROLA APENAS UM TIME.',H/2-50,54,cl(p/.4),INK,.06);big('VOCÊ CONSTRÓI UMA ORGANIZAÇÃO.',H/2+30,62,cl((p-.6)/.4),GOLD,.06)}};
 // ---------- act 4: Ultimate Team — cinematic pack opening with real cards ----------
 const RAR={BRONZE:['#a8754a','#5a3a22'],PRATA:['#d6dde3','#6b7681'],OURO:['#f25a6f','#8f1125'],ELITE:['#b48cff','#4a2a8a'],FLASH:['#ff6b7d','#8f1125']};
 const pack=[...(T.pack||[])].sort((a,b)=>a.rating-b.rating);for(const cd of pack)cd.img=cd.pic?await load(cd.pic).catch(()=>null):null;const flipAt=i=>2.9+i*.75;
 const fired=new Set();
 const card=(x,y,w,h,cd,f,tt)=>{const s=Math.abs(Math.cos(f*Math.PI)),front=f>.5,[c1,c2]=RAR[cd.rarity]||RAR.BRONZE;g.save();g.translate(x+w/2,y+h/2);g.scale(Math.max(.02,s),1);
  if(!front){g.fillStyle='#240b10';rr(-w/2,-h/2,w,h,16);g.fill();g.strokeStyle=GOLD;g.lineWidth=4;g.stroke();g.fillStyle=GOLD;g.font='900 90px Georgia,serif';g.textAlign='center';g.textBaseline='middle';g.fillText('D',0,6)}
  else{const lg=g.createLinearGradient(0,-h/2,0,h/2);lg.addColorStop(0,c1);lg.addColorStop(1,c2);g.fillStyle=lg;rr(-w/2,-h/2,w,h,16);g.fill();g.strokeStyle='rgba(255,255,255,.7)';g.lineWidth=3;g.stroke();
   if(cd.img){g.save();g.beginPath();g.arc(0,-h*.08,w*.34,0,7);g.clip();const iw=w*.68,ih=iw*cd.img.height/cd.img.width;g.drawImage(cd.img,-iw/2,-h*.08-w*.34,iw,ih);g.restore();g.strokeStyle='rgba(255,255,255,.8)';g.lineWidth=3;g.beginPath();g.arc(0,-h*.08,w*.34,0,7);g.stroke()}else{g.fillStyle='rgba(0,0,0,.18)';g.beginPath();g.arc(0,-h*.08,w*.3,0,7);g.fill()}g.fillStyle='rgba(255,255,255,.85)';g.font='900 '+Math.round(w*.25)+'px "Segoe UI",sans-serif';g.textAlign='left';g.textBaseline='top';g.fillText(String(cd.rating),-w/2+16,-h/2+12);
   g.font='800 '+Math.round(w*.09)+'px "Segoe UI",sans-serif';g.textAlign='right';g.fillText(String(cd.role||'').toUpperCase(),w/2-16,-h/2+22);g.textAlign='center';g.fillStyle='#fff';g.font='800 '+Math.round(w*.12)+'px "Segoe UI",sans-serif';
   g.fillText(String(cd.name).split(' (')[0].slice(0,14),0,h*.2);g.font='600 '+Math.round(w*.07)+'px "Segoe UI",sans-serif';g.fillStyle='rgba(255,255,255,.85)';g.fillText(cd.rarity,0,h*.34);
   if(cd.rarity==='FLASH'||cd.rarity==='ELITE'){g.globalCompositeOperation='lighter';g.globalAlpha=.25+.2*Math.sin(tt*8);g.fillStyle=c1;rr(-w/2,-h/2,w,h,16);g.fill()}}
  g.restore()};
 const ut=(lt,tt)=>{
  if(lt<7.2){stage('#2d0f15');dust(tt,60,.7);const cx=W/2,cy=H/2+20;
   if(lt<1.7){const sh=lt>.6?Math.sin(lt*60)*6*cl((lt-.6)/1):0;g.save();g.translate(cx+sh,cy);const glow=cl(lt/1.6);const r=g.createRadialGradient(0,0,20,0,0,380);r.addColorStop(0,`rgba(232,181,74,${.55*glow})`);r.addColorStop(1,'rgba(0,0,0,0)');g.fillStyle=r;g.fillRect(-400,-400,800,800);
    g.fillStyle='#240b10';rr(-150,-210,300,420,24);g.fill();g.strokeStyle=GOLD;g.lineWidth=6;g.stroke();g.fillStyle=GOLD;g.font='900 140px Georgia,serif';g.textAlign='center';g.textBaseline='middle';g.fillText('D',0,0);g.font='800 22px "Segoe UI",sans-serif';g.fillText('PACOTE DOM',0,160);g.restore()}
   if(lt>=1.7&&!fired.has('burst')){fired.add('burst');burst(cx,cy,220,GOLD,14,2);burst(cx,cy,80,TEAL,10,1.6)}
   if(lt>=1.7&&lt<2.0){g.fillStyle=`rgba(255,240,210,${1-(lt-1.7)/.3})`;g.fillRect(0,0,W,H)}
   if(lt>=1.7){const w=230,h=330,gap=40,x0=W/2-(5*w+4*gap)/2;pack.forEach((cd,i)=>{const fly=eo(cl((lt-1.75-i*.08)/.6)),x=cx-w/2+(x0+i*(w+gap)-(cx-w/2))*fly,y=cy-h/2+(1-fly)*30;const f=cl((lt-flipAt(i))/.45);
     if(f>.5&&!fired.has('r'+i)){fired.add('r'+i);const col=(RAR[cd.rarity]||RAR.BRONZE)[0];burst(x+w/2,y+h/2,cd.rarity==='FLASH'?180:cd.rarity==='ELITE'?140:cd.rarity==='OURO'?100:40,col,cd.rarity==='BRONZE'?5:10,1.5)}
     if(f>.5&&(cd.rarity==='OURO'||cd.rarity==='ELITE'||cd.rarity==='FLASH')){g.save();g.globalCompositeOperation='lighter';const rr2=g.createRadialGradient(x+w/2,y+h/2,20,x+w/2,y+h/2,260);rr2.addColorStop(0,((RAR[cd.rarity]||RAR.OURO)[0])+'88');rr2.addColorStop(1,'rgba(0,0,0,0)');g.fillStyle=rr2;g.fillRect(x-200,y-200,w+400,h+400);g.restore()}
     card(x,y,w,h,cd,f,tt)})}
   big('COLECIONE. MONTE. COMPITA.',H-BAR-110,52,win(lt,5.9,7.2,.3),INK,.12);tag('CARTAS REAIS DO PACOTE ABERTO NO BETA',win(lt,2.8,7.2),TEAL)}
  else{const segs=[['packOpen',2.2,'Raridades: Bronze, Prata, Ouro, Elite e Flash'],['squad',2.6,'Monte o elenco dos sonhos'],['utExtras',3,'Química explicada · reciclagem de repetidas · copa offline'],['roomsLobby',1.6,'Salas públicas e privadas, com convite'],['roomReady',1.4,'Elencos travados antes da partida'],['roomResult',1.4,'Resultado único e imutável']].filter(x=>I[x[0]]);
   let t=7.2,cur=null;for(const sg of segs){if(lt<t+sg[1]){cur={...sg,q:(lt-t)/sg[1]};break}t+=sg[1]}
   if(cur){cover(I[cur[0]],cur.q,1.02,1.08);vign(.3);sub(cur[2],win(cur.q*cur[1],.1,cur[1]-.05,.25));tag(/^room/.test(cur[0])?'GAMEPLAY REAL · SALAS EM TESTE LOCAL':'GAMEPLAY REAL · BETA',1,TEAL)}
   else{const fr=I.roomReplay&&I.roomReplay.length?I.roomReplay:I.arena,q=cl((lt-t)/(20-t)),img=fr[Math.min(fr.length-1,Math.floor(q*fr.length))];cover(img,q,1,1.05,.5,.4);vign(.35);
    big('SEU ELENCO DOS SONHOS. SUAS PRÓPRIAS LENDAS.',H/2-30,48,win(lt,t+.2,20),INK,.05);big('Sem vantagem competitiva comprada com dinheiro real.',H/2+40,28,win(lt,t+.6,20),TEAL,.02,600);tag('REPLAY DO AMISTOSO NA DOM ARENA',1,TEAL)}}};
 // ---------- act 5: draft and DOM Arena (moving frames, engine events) ----------
 const feed=(T.match&&T.match.feed)||[],clock=(T.match&&T.match.clock)||[];
 const label=e=>{const s=e.text||'';if(e.type==='kill')return null;if(/bar[ãa]o|baron/i.test(s))return 'BARÃO';if(/drag/i.test(s))return 'DRAGÃO';if(/nexus/i.test(s))return 'NEXUS';if(/inib/i.test(s))return 'INIBIDOR';if(/torre|tower/i.test(s))return 'TORRE';return null};
 const objs=feed.map(e=>({...e,lab:label(e)})).filter(e=>e.lab);
 const arena=(lt,tt)=>{
  if(lt<5.6){const fr=I.draft||[],q=lt/5.6,img=fr[Math.min(fr.length-1,Math.floor(q*fr.length))];if(img){cover(img,q,1.0,1.06);vign(.3)}sub('Bans, picks, counters e sinergias, com sugestões do treinador.',win(lt,.2,5.5));tag('GAMEPLAY REAL · DRAFT',1,TEAL);big('DRAFT',BAR+70,30,win(lt,0,5.6),GOLD,.6)}
  else if(lt<13.2){const fr=I.arena,q=(lt-5.6)/7.6,i=Math.min(fr.length-1,Math.floor(q*fr.length));cover(fr[i],q,1.0,1.04,.5,.45);vign(.25);const gt=(clock[i]&&clock[i].t)||0;
   const kb=[0,0];for(const e of feed)if(e.type==='kill'&&e.t<=gt)kb[e.side===1?1:0]++;
   g.save();g.fillStyle='rgba(12,4,5,.88)';rr(W/2-230,BAR+20,460,80,12);g.fill();g.strokeStyle=GOLD;g.lineWidth=1.5;g.stroke();g.fillStyle='#fff';g.font='900 44px "Segoe UI",sans-serif';g.textAlign='center';g.textBaseline='middle';g.fillText(`${kb[0]}  ×  ${kb[1]}`,W/2,BAR+56);
   g.fillStyle='#ff7b7b';g.font='700 15px "Segoe UI",sans-serif';g.fillText(`● AO VIVO · ${T.match.matchup} · ${Math.floor(gt/60)}:${String(Math.floor(gt%60)).padStart(2,'0')}`,W/2,BAR+90);g.restore();
   const ev=objs.filter(e=>e.t<=gt&&e.t>gt-75).pop();if(ev){g.save();g.globalAlpha=.95;g.fillStyle='rgba(12,4,5,.9)';rr(70,H-BAR-170,520,92,12);g.fill();g.fillStyle=GOLD;g.fillRect(70,H-BAR-160,6,72);g.fillStyle=GOLD;g.font='900 34px "Segoe UI",sans-serif';g.textBaseline='middle';g.fillText(ev.lab,96,H-BAR-140);g.fillStyle='#e9e0e2';g.font='500 19px "Segoe UI",sans-serif';g.fillText(ev.text.slice(0,48),96,H-BAR-104);g.restore()}
   sub('Cada lance vem do motor: movimento, abates, objetivos, torres e Nexus.',win(lt,5.8,13.1));tag('PARTIDA SIMULADA PELO MOTOR · DOM ARENA',1,TEAL)}
  else{const img=I.post||I.arena[I.arena.length-1];cover(img,(lt-13.2)/1.8,1.03,1.08);g.fillStyle='rgba(2,8,6,.55)';g.fillRect(0,0,W,H);big('CADA ESCOLHA TEM UMA CONSEQUÊNCIA.',H/2,58,cl((lt-13.3)/.4),INK,.06);tag('PÓS-JOGO E ESTATÍSTICAS',1,TEAL)}};
 // ---------- act 6: planned features ----------
 const FUT=[['🌎','Seleções nacionais e convocações'],['🏆','Competições internacionais e Mundial'],['🎓','Circuitos de acesso e Academy'],['↩','Retorno de jogadores aposentados'],['📋','Ex-jogadores virando treinadores'],['🤖','IA adaptativa'],['🏢','Compra de organizações e vagas'],['💼','Investidores, SAFs e parcerias'],['🔭','Scouting internacional'],['⭐','DOM Fantasy'],['📊','Rankings e ligas online'],['💻','Versão instalável para PC']];
 const future=(lt,tt)=>{stage('#260d12');dust(tt,50,.5,TEAL);big('RECURSOS PLANEJADOS',BAR+90,54,cl(lt/.5),GOLD,.2);big('Em desenvolvimento · não fazem parte do BETA atual',BAR+150,24,cl((lt-.4)/.5),'#e3d3d6',.04,500);
  FUT.forEach(([ic,t],i)=>{const col=i%4,row=Math.floor(i/4),x=150+col*420,y=330+row*190,a=cl((lt-.9-i*.45)/.35);if(a<=0)return;const yy=y+(1-eo(a))*30;g.save();g.globalAlpha=a*cl((15-lt)/.5);g.fillStyle='rgba(26,6,10,.9)';rr(x,yy,380,150,16);g.fill();g.strokeStyle='rgba(242,90,111,.5)';g.lineWidth=1.5;g.stroke();
   g.font='48px "Segoe UI Emoji","Segoe UI",sans-serif';g.textBaseline='middle';g.fillText(ic,x+28,yy+56);g.fillStyle='#fff';g.font='700 26px "Segoe UI",sans-serif';const words=t.split(' ');let l1='',l2='';for(const w of words)((l1+' '+w).trim().length<=22&&!l2?l1=(l1+' '+w).trim():l2=(l2+' '+w).trim());g.fillText(l1,x+28,yy+108);if(l2){g.font='500 20px "Segoe UI",sans-serif';g.fillStyle='#e3d3d6';g.fillText(l2,x+28,yy+136)}
   g.fillStyle=TEAL;g.font='700 13px "Segoe UI",sans-serif';g.fillText('PLANEJADO',x+380-110,yy+26);g.restore();
   if(Math.abs(lt-(.9+i*.45))<.02&&!fired.has('f'+i)){fired.add('f'+i)}})};
 // ---------- act 7: finale ----------
 const trophy=(cx,cy,s,a)=>{g.save();g.globalAlpha=a;g.translate(cx,cy);g.scale(s,s);const lg=g.createLinearGradient(-120,0,120,0);lg.addColorStop(0,'#8f1125');lg.addColorStop(.5,'#ffd9de');lg.addColorStop(1,'#8f1125');g.fillStyle=lg;
  g.beginPath();g.moveTo(-110,-140);g.lineTo(110,-140);g.quadraticCurveTo(105,20,0,60);g.quadraticCurveTo(-105,20,-110,-140);g.fill();g.lineWidth=14;g.strokeStyle=lg;g.beginPath();g.arc(-118,-80,48,Math.PI*.5,Math.PI*1.5);g.stroke();g.beginPath();g.arc(118,-80,48,-Math.PI*.5,Math.PI*.5);g.stroke();
  g.fillRect(-18,58,36,70);g.fillRect(-80,126,160,26);g.fillRect(-100,150,200,30);g.fillStyle='rgba(255,255,255,.35)';g.beginPath();g.ellipse(-50,-70,14,55,.2,0,7);g.fill();g.restore()};
 const end=(lt,tt)=>{stage('#271015');dust(tt,120,1);const rays=cl(lt/2);g.save();g.globalCompositeOperation='lighter';for(let i=0;i<14;i++){const a=i/14*Math.PI*2+tt*.1;g.fillStyle=`rgba(255,220,140,${.05*rays})`;g.beginPath();g.moveTo(W/2,H/2-60);g.lineTo(W/2+Math.cos(a)*1400,H/2-60+Math.sin(a)*1400);g.lineTo(W/2+Math.cos(a+.08)*1400,H/2-60+Math.sin(a+.08)*1400);g.fill()}g.restore();
  if(lt<4.6){trophy(W/2,H/2+40-eo(cl(lt/2.4))*80,1.15,cl(lt/1.2));big('CONSTRUA SUA DINASTIA.',H-BAR-120,58,win(lt,1.6,4.6),INK,.12,800,'Georgia,serif')}
  else{const p=lt-4.6;crest(W/2,H/2-150,.85,1,cl(p/.5));big('DOM ESPORTS MANAGER',H/2+30,72,cl((p-.3)/.5),INK,.18,800,'Georgia,serif');big('SEU CLUBE. SUAS DECISÕES. SEU LEGADO.',H/2+115,30,cl((p-1)/.5),GOLD,.12);
   big('EM BREVE',H/2+190,40,cl((p-1.8)/.5),TEAL,.5);big('@DOMManagerNexus',H/2+262,26,cl((p-2.4)/.5),'#f2ecee',.06,600)}};
 // ---------- frame ----------
 const frame=tt=>{const dt=Math.max(0,Math.min(.1,tt-lastT));lastT=tt;stepParts(dt);g.globalAlpha=1;g.fillStyle='#000';g.fillRect(0,0,W,H);
  if(tt<5){stage();dust(tt,90,cl(tt/1.5));const p=cl((tt-2.6)/1.2);if(p>0)crest(W/2,H/2-40,.7+.25*eo(p),1,p);if(tt>3.9&&!fired.has('c')){fired.add('c');burst(W/2,H/2-40,160,GOLD,12,2)}big('TODA LENDA COMEÇA COM UM SONHO.',H/2+230,46,win(tt,3.6,5,.35),INK,.14,700,'Georgia,serif');if(tt>3.85&&tt<4.1){g.fillStyle=`rgba(255,240,210,${.8*(1-(tt-3.85)/.25)})`;g.fillRect(0,0,W,H)}}
  else if(tt<15)legend(tt-5);else if(tt<30)career(tt-15);else if(tt<50)ut(tt-30,tt);else if(tt<65)arena(tt-50,tt);else if(tt<80)future(tt-65,tt);else end(tt-80,tt);
  drawParts();
  for(const cut of [5,15,30,50,65,80]){const d=tt-cut;if(d>=-.25&&d<.35){g.fillStyle=`rgba(0,0,0,${cl(1-Math.abs(d)/.3)})`;g.fillRect(0,0,W,H)}}
  if(tt>DUR-1){g.fillStyle=`rgba(0,0,0,${cl(tt-(DUR-1))})`;g.fillRect(0,0,W,H)}
  g.fillStyle='#000';g.fillRect(0,0,W,BAR);g.fillRect(0,H-BAR,W,BAR);
  g.save();g.globalAlpha=.55;g.fillStyle='#d8cfd1';g.font='400 15px "Segoe UI",sans-serif';g.textAlign='right';g.textBaseline='middle';g.fillText(neutral?'Imagens da versão BETA em desenvolvimento · build neutra de PI · cenas conceituais rotuladas':'Imagens da versão BETA em desenvolvimento · cenas conceituais rotuladas',W-30,BAR/2);g.restore()};
 frame(0);
 const FPS=30,vs=c.captureStream(FPS);const stream=new MediaStream([...vs.getVideoTracks(),...dst.stream.getAudioTracks()]);
 const mime=['video/mp4;codecs=avc1.640028,mp4a.40.2','video/mp4;codecs=avc1,mp4a.40.2','video/mp4','video/webm;codecs=vp9,opus','video/webm'].find(x=>MediaRecorder.isTypeSupported(x));
 const rec=new MediaRecorder(stream,{mimeType:mime,videoBitsPerSecond:16e6,audioBitsPerSecond:192e3});const chunks=[];rec.ondataavailable=e=>e.data.size&&chunks.push(e.data);
 await AC.resume();const done=new Promise(o=>rec.onstop=o);rec.start(500);
 await new Promise(ok=>{const loop=()=>{const tt=AC.currentTime-T0;frame(Math.max(0,tt));if(tt<DUR)requestAnimationFrame(loop);else ok()};requestAnimationFrame(loop)});
 rec.stop();await done;const blob=new Blob(chunks,{type:mime});
 const url=URL.createObjectURL(blob),v=document.createElement('video');v.muted=true;v.src=url;await new Promise(o=>v.onloadedmetadata=o);
 let dur=v.duration;if(!isFinite(dur)){v.currentTime=1e6;await new Promise(o=>v.ontimeupdate=o);dur=v.duration}
 const stills=[];for(const s of [4.6,8,12.5,18,24,29.5,35.5,40,45,48.5,53,59,64,72,83,88.5]){v.currentTime=Math.min(s,dur-.1);await new Promise(o=>v.onseeked=o);const k=document.createElement('canvas');k.width=960;k.height=540;k.getContext('2d').drawImage(v,0,0,960,540);stills.push(k.toDataURL('image/jpeg',.8).split(',')[1])}
 const buf=new Uint8Array(await blob.arrayBuffer());window.__vid=buf;
 return {mime,size:buf.length,dur,fps:FPS,stills,acts:Object.entries(A).map(([k,[a,b]])=>({k,t0:a,t1:b}))};
};
