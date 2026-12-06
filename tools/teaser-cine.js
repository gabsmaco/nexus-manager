// DOM cinematic teaser composer (runs inside the recording page; loaded by tools/teaser.mjs --style cine).
// Format reference given by the owner (2026-12-04): a narrated cinematic teaser in Portuguese. Everything here is original:
// the pictures are real captures of the game, the narration is the owner's local Windows voice (pt-BR), the music is
// synthesised in WebAudio (oscillators and generated noise, no samples). No third-party footage, art, music or text.
// Defines window.__cine({F,W,H,priv,match,voice}) -> {mime,size,dur,stills} with the same contract as the classic teaser.
window.__cine=async({F,W,H,priv,match,voice})=>{
 const load=b=>new Promise((ok,no)=>{const i=new Image();i.onload=()=>ok(i);i.onerror=no;i.src='data:image/jpeg;base64,'+b});
 const I={};for(const [k,v] of Object.entries(F))I[k]=Array.isArray(v)?await Promise.all(v.map(load)):await load(v);
 const c=document.createElement('canvas');c.width=W;c.height=H;document.body.append(c);const g=c.getContext('2d');
 const A=new AudioContext({sampleRate:48000});const dst=A.createMediaStreamDestination();
 const master=A.createGain();master.gain.value=.9;const comp=A.createDynamicsCompressor();comp.threshold.value=-14;comp.ratio.value=3;
 master.connect(comp).connect(dst);
 const music=A.createGain();music.gain.value=1;music.connect(master);
 // ---------- narration: decode, trim silence, reverb ----------
 const b64=s=>{const bin=atob(s),u=new Uint8Array(bin.length);for(let i=0;i<bin.length;i++)u[i]=bin.charCodeAt(i);return u.buffer};
 const lines=[];for(const l of voice.lines){const buf=await A.decodeAudioData(b64(l.data));const x=buf.getChannelData(0);let a=0,z=x.length-1;
  while(a<x.length&&Math.abs(x[a])<.01)a++;while(z>a&&Math.abs(x[z])<.01)z--;
  lines.push({buf,off:Math.max(0,a/buf.sampleRate-.04),len:Math.min(buf.duration,(z-a)/buf.sampleRate+.25),text:l.text})}
 const irLen=2.4,ir=A.createBuffer(2,A.sampleRate*irLen,A.sampleRate);let seed=99;const rnd=()=>(seed=(seed*16807)%2147483647)/2147483647;
 for(let ch=0;ch<2;ch++){const d=ir.getChannelData(ch);for(let i=0;i<d.length;i++)d[i]=(rnd()*2-1)*Math.pow(1-i/d.length,3.2)}
 const verb=A.createConvolver();verb.buffer=ir;const wet=A.createGain();wet.gain.value=.22;verb.connect(wet).connect(master);
 const vbus=A.createGain();vbus.gain.value=1.15;const hp=A.createBiquadFilter();hp.type='highpass';hp.frequency.value=90;vbus.connect(hp);hp.connect(master);hp.connect(verb);
 // ---------- timeline built from the real narration lengths ----------
 const PAD=.6;let t=.8;const seg=[];
 const add=(k,line,extra=0,o={})=>{const len=line==null?extra:lines[line].len+PAD+extra;seg.push({k,line,t0:t,t1:t+len,...o});t+=len};
 // V2 (7407421093): 20-25 s; one line per beat; the tour line runs over club, market and draft cuts
 add('open',0,.2);add('tour',1,.6);add('arena',2,1.6);add('cards',null,1.6);
 const hush=t;t+=.5;// a beat of silence before the reveal
 add('title',3,1.0);const DUR=t+.5;
 // ---------- music ----------
 const T0=A.currentTime+.3;
 const env=(n,t,a,d,p)=>{n.gain.setValueAtTime(0,t);n.gain.linearRampToValueAtTime(p,t+a);n.gain.exponentialRampToValueAtTime(.0001,t+a+d)};
 const noise=(t,d,p,f0,type='bandpass',q=.8)=>{const b=A.createBuffer(1,A.sampleRate*d,A.sampleRate),x=b.getChannelData(0);for(let i=0;i<x.length;i++)x[i]=rnd()*2-1;
  const n=A.createBufferSource();n.buffer=b;const f=A.createBiquadFilter();f.type=type;f.frequency.value=f0;f.Q.value=q;const v=A.createGain();env(v,t,.003,d,p);n.connect(f).connect(v).connect(music);n.start(t)};
 const drum=(t,p=1)=>{const o=A.createOscillator(),v=A.createGain();o.frequency.setValueAtTime(95,t);o.frequency.exponentialRampToValueAtTime(38,t+.5);env(v,t,.004,.9,.85*p);o.connect(v).connect(music);o.start(t);o.stop(t+1);noise(t,.25,.25*p,180)};
 const boom=(t,p=1)=>{const o=A.createOscillator(),v=A.createGain();o.frequency.setValueAtTime(70,t);o.frequency.exponentialRampToValueAtTime(24,t+2.4);env(v,t,.01,3,1.1*p);o.connect(v).connect(music);o.start(t);o.stop(t+3.2);noise(t,1.8,.4*p,900,'lowpass')};
 const pad=(t,d,fs,p,cut=700)=>{for(const f of fs)for(const det of [-9,0,9]){const o=A.createOscillator();o.type='sawtooth';o.frequency.value=f;o.detune.value=det;const lp=A.createBiquadFilter();lp.type='lowpass';lp.frequency.setValueAtTime(cut*.5,t);lp.frequency.linearRampToValueAtTime(cut,t+d*.7);
  const v=A.createGain();v.gain.setValueAtTime(0,t);v.gain.linearRampToValueAtTime(p,t+Math.min(2,d/3));v.gain.setValueAtTime(p,t+d-1.2);v.gain.linearRampToValueAtTime(0,t+d);o.connect(lp).connect(v).connect(music);o.start(t);o.stop(t+d+.1)}};
 const bell=(t,f,p=.12)=>{for(const [m,q] of [[1,1],[2.76,.35],[5.4,.15]]){const o=A.createOscillator(),v=A.createGain();o.type='sine';o.frequency.value=f*m;env(v,t,.004,2.6/m,p*q);o.connect(v).connect(music);o.connect(verb);o.start(t);o.stop(t+3)}};
 const riser=(t,d)=>{const b=A.createBuffer(1,A.sampleRate*d,A.sampleRate),x=b.getChannelData(0);for(let i=0;i<x.length;i++)x[i]=rnd()*2-1;const n=A.createBufferSource();n.buffer=b;
  const f=A.createBiquadFilter();f.type='bandpass';f.Q.value=2;f.frequency.setValueAtTime(300,t);f.frequency.exponentialRampToValueAtTime(5000,t+d);const v=A.createGain();v.gain.setValueAtTime(0,t);v.gain.linearRampToValueAtTime(.32,t+d);v.gain.linearRampToValueAtTime(0,t+d+.04);n.connect(f).connect(v).connect(music);n.start(t)};
 // D minor drone that opens up scene by scene; drums enter with the club, tighten in the arena, stop for the hush
 const at=s=>T0+s;
 pad(at(0),hush,[36.7,55],.05,420);bell(at(.8),293.7);bell(at(seg[0].t0+2.4),440,.09);
 const prog=[[73.4,110,146.8],[58.3,87.3,116.5],[65.4,98,130.8],[55,82.4,110]];
 seg.slice(1,4).forEach((sg,i)=>{pad(at(sg.t0),sg.t1-sg.t0+.3,prog[i%4],.022+i*.004,700+i*260);drum(at(sg.t0),.7+i*.08)});
 for(const sg of seg.slice(1,4)){const step=sg.k==='arena'?.5:sg.k==='cards'?.75:1.5;for(let x=sg.t0+step;x<sg.t1-.1;x+=step)drum(at(x),sg.k==='arena'?.55:.32)}
 const arena=seg.find(x=>x.k==='arena');for(let x=arena.t0;x<arena.t1;x+=.25)noise(at(x),.05,.07,7000,'highpass');
 riser(at(hush-2.2),2.2);
 const title=seg.find(x=>x.k==='title');boom(at(title.t0),1.2);pad(at(title.t0),title.t1-title.t0+.6,[73.4,110,146.8,220,293.7],.03,2600);bell(at(title.t0+.6),587.3,.14);bell(at(title.t0+1.4),880,.1);
 // narration on its lines; music ducks under the voice
 for(const sg of seg)if(sg.line!=null){const l=lines[sg.line],when=at(sg.t0+(sg.k==='open'?.5:sg.k==='title'?.7:.2));sg.vAt=when-T0;sg.vLen=l.len;
  const src=A.createBufferSource();src.buffer=l.buf;src.connect(vbus);src.start(when,l.off,l.len);
  music.gain.setTargetAtTime(.42,when-.15,.08);music.gain.setTargetAtTime(1,when+l.len,.35)}
 // ---------- picture ----------
 const ease=x=>x<.5?2*x*x:1-Math.pow(-2*x+2,2)/2,cl=(x,a=0,b=1)=>Math.max(a,Math.min(b,x));
 const BAR=Math.round((H-W/2.39)/2);
 const grain=document.createElement('canvas');grain.width=512;grain.height=512;{const gg=grain.getContext('2d'),im=gg.createImageData(512,512);for(let i=0;i<im.data.length;i+=4){const v=rnd()*255;im.data[i]=im.data[i+1]=im.data[i+2]=v;im.data[i+3]=22}gg.putImageData(im,0,0)}
 const shot=(img,p,z0=1.04,z1=1.13,fx=.5,fy=.42)=>{const z=z0+(z1-z0)*ease(p),w=W*z,h=H*z;g.drawImage(img,-(w-W)*fx,-(h-H)*fy,w,h)};
 const grade=(dark=.25)=>{g.save();g.globalCompositeOperation='multiply';g.fillStyle='rgb(214,232,222)';g.fillRect(0,0,W,H);g.globalCompositeOperation='source-over';
  const v=g.createRadialGradient(W/2,H/2,H*.25,W/2,H/2,W*.62);v.addColorStop(0,'rgba(0,0,0,0)');v.addColorStop(1,`rgba(0,0,0,${.32+dark})`);g.fillStyle=v;g.fillRect(0,0,W,H);
  g.globalCompositeOperation='screen';const l=g.createLinearGradient(0,0,W,H);l.addColorStop(0,'rgba(255,190,80,.10)');l.addColorStop(1,'rgba(40,200,170,.06)');g.fillStyle=l;g.fillRect(0,0,W,H);g.restore()};
 const embers=(tt,n,alpha)=>{g.save();for(let i=0;i<n;i++){const s=((i*7919)%1000)/1000,s2=((i*104729)%1000)/1000,y=H-((tt*(18+s*40)+s2*H)%(H+40)),x=(s*W+Math.sin(tt*.6+i)*30);
  g.globalAlpha=alpha*(.3+.7*((i*31)%10)/10)*(y/H);g.fillStyle=i%3?'#ffb347':'#4ee6d0';g.beginPath();g.arc(x,y,1.2+s2*2.2,0,7);g.fill()}g.restore()};
 const crest=(cx,cy,s,glow,alpha=1)=>{g.save();g.globalAlpha=alpha;g.translate(cx,cy);g.scale(s,s);
  if(glow>0){const r=g.createRadialGradient(0,0,10,0,0,320);r.addColorStop(0,`rgba(255,201,77,${.35*glow})`);r.addColorStop(.5,`rgba(78,230,208,${.18*glow})`);r.addColorStop(1,'rgba(0,0,0,0)');g.fillStyle=r;g.fillRect(-340,-340,680,680)}
  g.beginPath();g.moveTo(0,-120);g.lineTo(100,-82);g.lineTo(92,40);g.quadraticCurveTo(70,100,0,135);g.quadraticCurveTo(-70,100,-92,40);g.lineTo(-100,-82);g.closePath();
  const lg=g.createLinearGradient(0,-120,0,135);lg.addColorStop(0,'#123d33');lg.addColorStop(1,'#04110d');g.fillStyle=lg;g.fill();g.lineWidth=8;g.strokeStyle='#e8b54a';g.stroke();
  g.fillStyle='#e8b54a';g.font='900 118px Georgia,"Times New Roman",serif';g.textAlign='center';g.textBaseline='middle';g.fillText('D',0,12);g.restore()};
 const caps=(txt,y,size,alpha,color='#f3efe4',track=.32)=>{g.save();g.globalAlpha=alpha;g.fillStyle=color;g.font=`600 ${size}px Georgia,"Times New Roman",serif`;g.textBaseline='middle';
  const ch=[...txt],sp=size*track,w=ch.reduce((a,x)=>a+g.measureText(x).width+sp,-sp);let x=W/2-w/2;for(const k of ch){g.fillText(k,x,y);x+=g.measureText(k).width+sp}g.restore()};
 const sub=(tt)=>{const sg=seg.find(x=>x.vAt!=null&&tt>=x.vAt-.1&&tt<=x.vAt+x.vLen+.4);if(!sg||sg.k==='title')return;const a=cl((tt-sg.vAt+.1)/.3)*cl((sg.vAt+sg.vLen+.4-tt)/.3);
  g.save();g.globalAlpha=a*.92;g.fillStyle='#e9e4d6';g.font='italic 400 34px Georgia,"Times New Roman",serif';g.textAlign='center';g.textBaseline='middle';g.fillText(lines[sg.line].text,W/2,H-BAR/2);g.restore()};
 const pick=(k,p)=>{if(k==='tour'){const cuts=[[I.home,1.03,1.1,.5,.35],[I.roster,1.05,1.12,.45,.4],[I.market,1.3,1.42,0,.3],[I.draft1,1.06,1.14,.5,.45],[I.draft2,1.04,1.1,.5,.45]],n=cuts.length,i=Math.min(n-1,Math.floor(p*n)),q=p*n-i,x=cuts[i];return [x[0],q,x[1],x[2],x[3],x[4]]}
  if(k==='club')return p<.5?[I.home,p*2,1.03,1.1,.5,.35]:[I.roster,(p-.5)*2,1.05,1.12,.45,.4];
  if(k==='market')return [I.market,p,1.3,1.42,0,.3];if(k==='draft')return p<.5?[I.draft1,p*2,1.06,1.14,.5,.45]:[I.draft2,(p-.5)*2,1.04,1.1,.5,.45];
  if(k==='arena'){const fr=I.arena;return [fr[Math.min(fr.length-1,Math.floor(p*fr.length))],p,1.0,1.08,.5,.5]}if(k==='cards')return [I.cards,p,1.45,1.6,.5,.22];return null};
 const frame=tt=>{g.globalAlpha=1;g.fillStyle='#000';g.fillRect(0,0,W,H);
  const sg=seg.find(x=>tt>=x.t0&&tt<x.t1);
  if(tt<seg[0].t0){embers(tt,40,cl(tt/1.6))}
  else if(sg&&sg.k==='open'){const p=(tt-sg.t0)/(sg.t1-sg.t0);embers(tt,90,1);crest(W/2,H/2,.8+.12*ease(p),cl(p*1.5)*(.7+.3*Math.sin(tt*2)),cl(p*1.8)*cl((1-p)*5))}
  else if(sg&&sg.k!=='title'){const p=(tt-sg.t0)/(sg.t1-sg.t0),a=pick(sg.k,p);shot(...a);grade(sg.k==='arena'?.05:.18);
   if(sg.k==='arena')embers(tt,30,.5);
   const fin=cl((tt-sg.t0)/.55),fout=cl((sg.t1-tt)/.45);g.fillStyle=`rgba(0,0,0,${1-Math.min(fin,fout)})`;g.fillRect(0,0,W,H);
   if(sg.k==='tour'){const n=5,q=p*n-Math.floor(p*n),d=Math.min(q,1-q)*(sg.t1-sg.t0)/n;if(p>.02&&p<.98&&d<.12){g.fillStyle=`rgba(0,0,0,${.85*(1-d/.12)})`;g.fillRect(0,0,W,H)}}
   const tag={tour:['A CARREIRA','A CARREIRA','O MERCADO','O DRAFT','O DRAFT'][Math.min(4,Math.floor(p*5))],club:'A CARREIRA',market:'O MERCADO',draft:'O DRAFT',arena:'DOM ARENA',cards:'ULTIMATE TEAM'}[sg.k];caps(tag,BAR+70,26,cl((tt-sg.t0-.5)/.5)*fout*.85,'#e8b54a',.6)}
  else if(sg&&sg.k==='title'){const p=tt-sg.t0;embers(tt,120,1);const fl=cl(1-p/.5);
   crest(W/2,H/2-120,.95,1,cl(p/.4));caps('DOM ESPORTS MANAGER',H/2+110,74,cl((p-.5)/.8),'#f3efe4',.22);
   caps('EM BREVE',H/2+190,34,cl((p-1.6)/.6),'#4ee6d0',.6);caps('BETA EM DESENVOLVIMENTO',H/2+250,22,cl((p-2.2)/.6),'#e8b54a',.45);
   if(fl>0){g.fillStyle=`rgba(255,240,210,${.85*fl})`;g.fillRect(0,0,W,H)}}
  if(tt>DUR-.9){g.fillStyle=`rgba(0,0,0,${cl((tt-(DUR-.9))/.9)})`;g.fillRect(0,0,W,H)}
  g.globalAlpha=1;g.drawImage(grain,-(Math.floor(tt*24)*97)%512,-(Math.floor(tt*24)*61)%512,W+512,H+512);
  g.fillStyle='#000';g.fillRect(0,0,W,BAR);g.fillRect(0,H-BAR,W,BAR);sub(tt);
  g.save();g.globalAlpha=.55;g.fillStyle='#cfd8d3';g.font='400 16px "Segoe UI",sans-serif';g.textAlign='right';g.fillText('Imagens de versão em desenvolvimento · narração por voz sintética'+(priv?' · avaliação privada, não distribuir':''),W-36,BAR-18);g.restore()};
 frame(0);
 const vs=c.captureStream(30);const stream=new MediaStream([...vs.getVideoTracks(),...dst.stream.getAudioTracks()]);
 const mime=['video/mp4;codecs=avc1.640028,mp4a.40.2','video/mp4;codecs=avc1,mp4a.40.2','video/mp4','video/webm;codecs=vp9,opus','video/webm'].find(m=>MediaRecorder.isTypeSupported(m));
 const rec=new MediaRecorder(stream,{mimeType:mime,videoBitsPerSecond:16e6,audioBitsPerSecond:192e3});const chunks=[];rec.ondataavailable=e=>e.data.size&&chunks.push(e.data);
 await A.resume();const done=new Promise(o=>rec.onstop=o);rec.start(500);
 await new Promise(ok=>{const tick=()=>{const tt=A.currentTime-T0;frame(Math.max(0,tt));if(tt<DUR)requestAnimationFrame(tick);else ok()};requestAnimationFrame(tick)});
 rec.stop();await done;const blob=new Blob(chunks,{type:mime});
 const url=URL.createObjectURL(blob),v=document.createElement('video');v.muted=true;v.src=url;await new Promise(o=>v.onloadedmetadata=o);
 let dur=v.duration;if(!isFinite(dur)){v.currentTime=1e6;await new Promise(o=>v.ontimeupdate=o);dur=v.duration}
 const stills=[];for(const s of [seg[0].t0+2,...seg.slice(1).map(x=>(x.t0+x.t1)/2),DUR-1.5]){v.currentTime=Math.min(s,dur-.1);await new Promise(o=>v.onseeked=o);const k=document.createElement('canvas');k.width=960;k.height=540;k.getContext('2d').drawImage(v,0,0,960,540);stills.push(k.toDataURL('image/jpeg',.8).split(',')[1])}
 const buf=new Uint8Array(await blob.arrayBuffer());window.__vid=buf;
 return {mime,size:buf.length,dur,stills,timeline:seg.map(x=>({k:x.k,t0:+x.t0.toFixed(2),t1:+x.t1.toFixed(2),line:x.line!=null?lines[x.line].text:null}))};
};
