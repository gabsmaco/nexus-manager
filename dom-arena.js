/* DOM Arena — 2D visual match, dedicated to DOM.
   Original renderer and map art. Every character movement comes from the engine's report:
   minute snapshots (zone, HP, level, gold, KDA, items, respawn), report.feed (kills with time, killer,
   victim, assists; objectives; structures) and structure HP. No decorative random movement of characters.
   Champion portraits: Riot Data Dragon (League of Legends fan-content policy), loaded by the browser;
   a monogram is drawn when an image is unavailable. */
(function(){
 'use strict';
 // club monogram: own 3-letter uppercase mark (short tag, else first letters of the name); same in the PI-neutral build
 const mono=t=>String(t?.short||String(t?.name||'?').replace(/[^A-Za-z0-9]/g,'')||'?').toUpperCase().slice(0,3);
 const views=window.NEXUS_VIEWS=window.NEXUS_VIEWS||{};
 nav.splice(Math.max(0,nav.findIndex(x=>x[0]==='league')),0,['arena','◉  DOM Arena']);

 /* ---------- Champion portraits (champion-art.js) ---------- */
 const imgCache=new Map();
 function img(src){if(!src)return null;let i=imgCache.get(src);if(!i){i=new Image();i.decoding='async';i.src=src;imgCache.set(src,i)}return i.complete&&i.naturalWidth?i:null}
 const champName=k=>D.champions.find(c=>c.key===k)?.name||k;
 const askVersion=()=>window.NexusChampionIcon?.('Annie');
 const champImg=k=>img(window.NexusChampionIcon(k));

 /* ---------- Map geometry (normalized 0..1, blue base bottom-left) ---------- */
 const LANES={top:[[.11,.82],[.11,.11],[.82,.11]],mid:[[.17,.83],[.83,.17]],bot:[[.18,.89],[.89,.89],[.89,.18]]};
 const ANCHOR={riverTop:[.31,.30],riverBot:[.69,.70],blueJungle:[.33,.67],redJungle:[.67,.33],blueBase:[.085,.915],redBase:[.915,.085]};
 const IN_ZONE=z=>(/^(selva|base)/.test(z)?'na ':'no ')+z;
 const ZONE_NAME={top:'topo',mid:'meio',bot:'bot',riverTop:'rio do Barão',riverBot:'rio do Dragão',blueJungle:'selva azul',redJungle:'selva vermelha',blueBase:'base azul',redBase:'base vermelha'};
 const TOWER_U=[.40,.27,.15],INHIB_U=.085;
 function lanePoint(z,u){const p=LANES[z];const seg=[];let L=0;for(let i=1;i<p.length;i++){const d=Math.hypot(p[i][0]-p[i-1][0],p[i][1]-p[i-1][1]);seg.push(d);L+=d}
  let x=u*L;for(let i=1;i<p.length;i++){if(x<=seg[i-1]||i===p.length-1){const f=Math.min(1,x/seg[i-1]);return [p[i-1][0]+(p[i][0]-p[i-1][0])*f,p[i-1][1]+(p[i][1]-p[i-1][1])*f]}x-=seg[i-1]}}
 // Lane front from the real structure state: each fallen tower pushes the fight toward that side.
 function front(snap,z){if(!snap)return .5;const down=i=>snap.structures?.[i]?.lanes?.[z]?.towers?.filter(h=>h<=0).length||0;return Math.max(.16,Math.min(.84,.5+.14*(down(1)-down(0))))}
 function zonePos(snap,z,side,j){
  let p;
  if(LANES[z]){const u=front(snap,z)+(side?.035:-.035);p=lanePoint(z,u)}else p=ANCHOR[z]||[.5,.5];
  const a=(j*72+side*36)*Math.PI/180,r=LANES[z]?.018:.032;
  return [p[0]+Math.cos(a)*r,p[1]+Math.sin(a)*r];
 }

 /* ---------- Match model built from the report ---------- */
 let M=null,clock=0,playing=false,speed=1,highlight=true,sound=false,archFx=true,lastFrame=0,loopOn=false,shown=0;
 const fx=[],banners=[],narration=[];
 let tilt=true;try{const tv=localStorage.getItem('dom-arena-tilt');tilt=tv===null?!(window.matchMedia&&window.matchMedia('(prefers-reduced-motion: reduce)').matches):tv!=='0'}catch(e){}// no saved choice + reduced motion = flat map
 const sideName=i=>i?'Vermelho':'Azul';
 function build(r){
  const rep=r.report,snaps=rep.snapshots||[],feed=rep.feed||[];
  const names=rep.players.map(side=>side.map(p=>({name:p.name,champion:p.champion,role:p.role})));
  const ids=rep.playerIds||[[],[]];
  const photos=ids.map(side=>side.map(id=>id&&P[id]?.photo||null));
  const AM=window.NexusArenaModel,deaths=AM.deaths(feed,snaps);
  const events=[];
  // Kill events with exact seconds; text events placed mid-minute (the engine records them per minute).
  const killCounts=[0,0];
  for(const e of feed){
   if(e.type==='kill'){killCounts[e.side]++;events.push({...e,t:e.t})}
   else if(e.text&&!/^First blood|^Luta ·/.test(e.text))events.push({t:Number.isFinite(e.at)?e.at:e.m*60+30,type:'text',text:e.text,m:e.m});
  }
  events.sort((a,b)=>a.t-b.t);
  // Structure falls from snapshot diffs (real HP reaching zero).
  const falls=[];
  for(let k=1;k<snaps.length;k++)for(let i=0;i<2;i++){const a=snaps[k-1].structures?.[i],b=snaps[k].structures?.[i];if(!a||!b)continue;
   for(const z of ['top','mid','bot']){a.lanes[z].towers.forEach((h,n)=>{if(h>0&&b.lanes[z].towers[n]<=0)falls.push({t:snaps[k].minute*60+50,side:i,z,n,kind:'tower'})});
    if(a.lanes[z].inhibitor>0&&b.lanes[z].inhibitor<=0)falls.push({t:snaps[k].minute*60+52,side:i,z,kind:'inhib'})}}
  return {r,rep,snaps,names,photos,deaths,events,falls,duration:AM.duration(r),teams:rep.teams||[s.team,null],ev:0,fallIdx:0,lastKill:[],winner:r.win?0:1,outcome:AM.outcome(r),feed};
 }
 // Snapshot k holds the state at the end of engine minute k+1; clock t lies inside engine minute floor(t/60).
 function snapAt(t){const m=Math.floor(t/60),n=M.snaps.length,at=k=>k<0?null:M.snaps[Math.min(n-1,k)]||null;return [at(m-2),at(m-1),(t%60)/60]}
 const ease=f=>f<.5?2*f*f:1-Math.pow(-2*f+2,2)/2;
 function deadAt(i,j,t){return window.NexusArenaModel.deadAt(M.deaths,i,j,t)}
 function playerState(i,j,t){
  const [a,b,f]=snapAt(t),pa=a?.positions?.[i]?.[j],pb=b?.positions?.[i]?.[j];
  const start=zonePos(null,{top:'top',jungle:i?'redJungle':'blueJungle',mid:'mid',adc:'bot',sup:'bot'}[M.names[i][j].role],i,j);
  const A=t<60||!pa?start:zonePos(a,pa.zone,i,j),B=pb?zonePos(b,pb.zone,i,j):A;
  const e=ease(f);let x=A[0]+(B[0]-A[0])*e,y=A[1]+(B[1]-A[1])*e;
  const d=deadAt(i,j,t),q=pa||{},gold=pa&&pb&&Number.isFinite(pa.gold)&&Number.isFinite(pb.gold)?Math.round(pa.gold+(pb.gold-pa.gold)*f):(pa?.gold||0);// M1: nothing from the end of the current minute shows before it happens
  let hp=pa&&pb?(pa.hp/pa.maxHp)*(1-f)+(pb.hp/pb.maxHp)*f:1;
  if(d){const at=d.deathPos||(d.deathPos=[x,y]);const base=ANCHOR[i?'redBase':'blueBase'];
   if(t-d.t<3){x=at[0];y=at[1]}else{x=base[0]+(j-2)*.012;y=base[1]-(i?-.012:.012)*(j%2)}hp=0}
  return {x,y,hp:Math.max(0,Math.min(1,hp)),dead:!!d,respawnIn:d?Math.ceil(d.until-t):0,level:q.level||1,gold,...window.NexusArenaModel.kdaAt(M.feed,i,j,t),items:q.items||[]};
 }

 /* ---------- Narration ---------- */
 const pick=(arr,seed)=>arr[Math.abs(seed)%arr.length];
 function say(t,text,cls=''){narration.unshift({t,text,cls});if(narration.length>40)narration.pop();callout(text,cls)}
 function nameOf(i,j){return M.names[i][j].name}
 function onEvent(e){
  if(e.type==='kill'){
   const killer=nameOf(e.side,e.killer),victim=nameOf(1-e.side,e.victim),champ=champName(M.names[e.side][e.killer].champion);
   const help=e.assists.length?' com '+e.assists.map(j=>nameOf(e.side,j)).join(', '):'';
   const first=M.events.filter(x=>x.type==='kill'&&x.t<=e.t).length===1;
   const zone=ZONE_NAME[e.zone]||e.zone;
   say(e.t,first?`PRIMEIRO SANGUE! ${killer} (${champ}) abate ${victim} ${IN_ZONE(zone)}${help}.`:pick([`${killer} encontra ${victim} ${IN_ZONE(zone)} e não perdoa${help}.`,`${champ} de ${killer} derruba ${victim}${help}!`,`Abate para o ${sideName(e.side)}: ${killer} elimina ${victim} ${IN_ZONE(zone)}.`],e.t+e.victim),first?'big':'');
   const A=playerState(e.side,e.killer,e.t),V=playerState(1-e.side,e.victim,e.t-0.01);
   fx.push({type:'kill',t:e.t,ax:A.x,ay:A.y,x:V.x,y:V.y,side:e.side});
   M.abilities=(M.abilities||0)+1;fx.push({type:'arch',arch:ARCH[e.killer]||'marksman',t:e.t,ax:A.x,ay:A.y,x:V.x,y:V.y,side:e.side});
   if(e.kind==='teamfight'&&!fx.some(f=>f.type==='clash'&&f.zone===e.zone&&e.t-f.t<8)){const p=ANCHOR[e.zone];if(p)fx.push({type:'clash',zone:e.zone,t:e.t,x:p[0],y:p[1]})}
   for(const j of e.assists){const S=playerState(e.side,j,e.t);fx.push({type:'assist',t:e.t,ax:S.x,ay:S.y,x:V.x,y:V.y,side:e.side})}
   // Multi-kills and team fights from the real kill sequence.
   M.lastKill=M.lastKill.filter(k=>e.t-k.t<=12);M.lastKill.push(e);
   const same=M.lastKill.filter(k=>k.side===e.side&&k.killer===e.killer).length;
   if(same>=2)banner(e.t,['','','ABATE DUPLO','ABATE TRIPLO','ABATE QUÁDRUPLO','PENTAKILL'][Math.min(5,same)]+' · '+killer,e.side);
   const recent=M.lastKill.length;
   if(recent===3){banner(e.t,'TEAMFIGHT',null);say(e.t,`TEAMFIGHT ${IN_ZONE(zone)}! As duas equipes se jogam na luta.`,'big');M.focus={x:V.x,y:V.y,until:e.t+14}}
   const deadAll=[0,1,2,3,4].every(j=>deadAt(1-e.side,j,e.t+0.01));
   if(deadAll){banner(e.t,'ACE · '+sideName(e.side).toUpperCase(),e.side);say(e.t,`ACE! O ${sideName(e.side)} limpou o time adversário.`,'big')}
   if(same>=2)sfx('multi');else sfx(e.side?'kill':'killme');
  }else if(e.type==='text'){
   const tx=e.text,side=/Vermelho/.test(tx)?1:/Azul/.test(tx)?0:null;
   if(/^Alma do dragão/.test(tx)){banner(e.t,'ALMA DO DRAGÃO',side);say(e.t,`O ${sideName(side)} garante a ALMA DO DRAGÃO! Poder permanente para o resto da partida.`,'big');pit('riverBot',e.t,'#f1556a');sfx('dragon')}
   else if(/^Dragão Ancião/.test(tx)){banner(e.t,'DRAGÃO ANCIÃO',side);say(e.t,`DRAGÃO ANCIÃO para o ${sideName(side)}! Três minutos de execução garantida.`,'big');pit('riverBot',e.t,'#c9a7ff');sfx('dragon')}
   else if(/^Dragão/.test(tx)){say(e.t,`Dragão para o ${sideName(side)}.`);pit('riverBot',e.t,'#f1586c');sfx('dragon')}
   else if(/^Barão/.test(tx)){banner(e.t,'BARÃO NASHOR',side);say(e.t,`BARÃO NASHOR com o ${sideName(side)}! Hora de empurrar as rotas.`,'big');pit('riverTop',e.t,'#a06bff');sfx('baron')}
   else if(/^Arauto/.test(tx)){say(e.t,`Arauto do Vale garantido pelo ${sideName(side)}.`);pit('riverTop',e.t,'#e87d8b');sfx('herald')}
   else if(/^Gank (\w+)/.test(tx)){const lane=tx.match(/^Gank (\w+)/)[1];say(e.t,`${nameOf(side??0,1)} aparece para o gank ${IN_ZONE(ZONE_NAME[lane]||lane)}!`)}
   else if(/^Invasão/.test(tx))say(e.t,`${nameOf(side??0,1)} invade a selva inimiga.`);
   else if(/^Torre do Nexus/.test(tx))say(e.t,`Torre do Nexus caiu! O ${sideName(side)} está na porta da base.`,'big');
   else if(/^Inibidor restaurado/.test(tx))say(e.t,tx+'.');
   else if(/^Limite de simulação/.test(tx))say(e.t,tx+'.');
  }
 }
 function onFall(f){
  const u=f.kind==='tower'?TOWER_U[f.n]:INHIB_U,pt=lanePoint(f.z,f.side?1-u:u);
  fx.push({type:'boom',t:f.t,x:pt[0],y:pt[1],side:f.side});
  say(f.t,f.kind==='tower'?`Torre ${f.n+1} do ${f.z==='bot'?'bot':f.z==='mid'?'meio':'topo'} ${f.side?'vermelha':'azul'} destruída.`:`Inibidor ${f.side?'vermelho':'azul'} do ${ZONE_NAME[f.z]} destruído! Supertropas a caminho.`,f.kind==='inhib'?'big':'');
  sfx(f.kind==='tower'?'tower':'inhib');
 }
 function pit(z,t,color){const p=ANCHOR[z];fx.push({type:'pit',t,x:p[0],y:p[1],color})}
 function banner(t,text,side){banners.push({t,text,side})}

 /* ---------- Optional sound (synthesized, off by default) ---------- */
 let ac=null;
 // LoL-style sound kit, all synthesized (original, no Riot audio): impact "ching", turret boom + rubble, inhibitor horn, dragon growl, baron roar, herald screech,
 // multikill brass rise, fanfare/defeat horn. Plus an optional announcer through the browser voice (pt-BR), never a copy of Riot voice lines.
 let nb=null;
 function ctx(){ac=ac||new (window.AudioContext||window.webkitAudioContext)();if(ac.state==='suspended')ac.resume();return ac}
 function noise(t,len,type,f0,f1,vol){const A=ctx();nb=nb||(()=>{const n=A.createBuffer(1,A.sampleRate,A.sampleRate),d=n.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1;return n})();
  const s=A.createBufferSource();s.buffer=nb;s.loop=true;const f=A.createBiquadFilter();f.type=type;f.frequency.setValueAtTime(f0,t);f.frequency.exponentialRampToValueAtTime(Math.max(30,f1),t+len);
  const g=A.createGain();g.gain.setValueAtTime(vol,t);g.gain.exponentialRampToValueAtTime(.0001,t+len);s.connect(f).connect(g).connect(A.destination);s.start(t);s.stop(t+len+.05)}
 function tone(t,len,type,f0,f1,vol,det=0){const A=ctx(),o=A.createOscillator(),g=A.createGain();o.type=type;o.frequency.setValueAtTime(f0,t);if(f1)o.frequency.exponentialRampToValueAtTime(f1,t+len);o.detune.value=det;
  g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(vol,t+.012);g.gain.exponentialRampToValueAtTime(.0001,t+len);o.connect(g).connect(A.destination);o.start(t);o.stop(t+len+.05)}
 function sfx(kind){if(!sound)return;try{const A=ctx(),t=A.currentTime+.01;
  if(kind==='kill'||kind==='killme'){const up=kind==='killme';tone(t,.22,'sawtooth',up?1320:990,up?1760:1180,.05,-8);tone(t,.22,'square',up?1320:990,0,.025,9);noise(t,.09,'highpass',3000,6000,.07);tone(t,.18,'sine',150,60,.09)}
  else if(kind==='tower'){tone(t,.9,'sine',110,32,.2);noise(t,.8,'lowpass',1400,120,.16);noise(t+.25,.6,'bandpass',700,200,.08)}
  else if(kind==='inhib'){tone(t,.9,'sine',90,28,.22);noise(t,.9,'lowpass',1200,100,.16);tone(t+.1,.7,'sawtooth',220,196,.05);tone(t+.1,.7,'sawtooth',330,294,.04)}
  else if(kind==='dragon'){const o=ctx().createOscillator();tone(t,1.2,'sawtooth',90,45,.1,-20);tone(t,1.2,'sawtooth',96,48,.08,15);noise(t,1.1,'lowpass',900,150,.14);tone(t+.5,.5,'sine',60,35,.14)}
  else if(kind==='baron'){tone(t,1.8,'sawtooth',60,30,.13,-18);tone(t,1.8,'sawtooth',64,32,.1,14);noise(t,1.6,'lowpass',700,100,.16);tone(t+.2,1.4,'square',120,60,.03)}
  else if(kind==='herald'){tone(t,.6,'sine',1000,300,.07);tone(t,.6,'sawtooth',900,280,.03);noise(t,.4,'bandpass',2500,900,.05)}
  else if(kind==='multi'){[392,494,587,784].forEach((f,i)=>{tone(t+i*.09,.35,'sawtooth',f,0,.05);tone(t+i*.09,.35,'square',f*2,0,.015)})}
  else if(kind==='win'){[262,330,392,523].forEach((f,i)=>tone(t+i*.16,.6,'sawtooth',f,0,.06));tone(t+.64,1.1,'sawtooth',523,0,.07);tone(t+.64,1.1,'sawtooth',659,0,.05);tone(t+.64,1.1,'sawtooth',784,0,.05)}
  else if(kind==='lose'){[392,330,262,196].forEach((f,i)=>tone(t+i*.2,.7,'sawtooth',f,f*.97,.055));noise(t+.8,.9,'lowpass',600,80,.08)}
 }catch{}}
 function blip(freq,len){sfx('kill')}
 let lastSpoke=0;
 function speak(txt){if(!sound||!('speechSynthesis' in window))return;try{const now=performance.now();if(now-lastSpoke<1500)return;lastSpoke=now;const u=new SpeechSynthesisUtterance(txt);u.lang='pt-BR';u.rate=.95;u.pitch=.55;u.volume=.9;const v=speechSynthesis.getVoices().find(x=>/pt[-_]BR/i.test(x.lang));if(v)u.voice=v;speechSynthesis.cancel();speechSynthesis.speak(u)}catch{}}
 function callout(text,cls){if(cls!=='big')return;const t=text;
  if(/PRIMEIRO SANGUE/.test(t))speak('Primeiro sangue!');else if(/ACE/.test(t))speak('Ace!');else if(/TEAMFIGHT/.test(t))speak('Luta em equipe!');
  else if(/ALMA DO DRAG/.test(t))speak('Alma do dragão!');else if(/DRAGÃO ANCIÃO/.test(t))speak('Dragão ancião abatido!');else if(/BARÃO/.test(t))speak('Barão Nashor abatido!');
  else if(/Inibidor/.test(t))speak('Inibidor destruído!');else if(/Torre/.test(t))speak('Torre destruída!')}

 /* ---------- Rendering ---------- */
 const COL=['#4aa3ff','#ff5d6c'];
 // slot order of the engine (top, jungle, mid, adc, sup) -> archetype of the ability effect
 const ARCH=['vanguard','duelist','arcanist','marksman','protector'];
 const reducedMotion=()=>!!(window.matchMedia&&window.matchMedia('(prefers-reduced-motion: reduce)').matches);
 function poly(g,x,y,r,n,rot=0){g.beginPath();for(let i=0;i<=n;i++){const a=rot+i*2*Math.PI/n;g[i?'lineTo':'moveTo'](x+r*Math.cos(a),y+r*Math.sin(a))}g.stroke()}
 function archDraw(g,S,e,age){const x=e.x*S,y=e.y*S,c=COL[e.side];g.strokeStyle=c;g.shadowColor=c;g.shadowBlur=12;
  if(e.arch==='vanguard'){g.lineWidth=4*(1-age/1.6)+1;poly(g,x,y,S*(.015+age*.05),8,Math.PI/8)}// shockwave
  else if(e.arch==='duelist'){const r=S*.03*Math.min(1,age*4);g.lineWidth=3;g.beginPath();g.moveTo(x-r,y-r);g.lineTo(x+r,y+r);g.moveTo(x+r,y-r);g.lineTo(x-r,y+r);g.stroke()}// cross slash
  else if(e.arch==='arcanist'){g.lineWidth=2;const r=S*(.02+age*.025);g.beginPath();g.arc(x,y,r,0,7);g.stroke();for(let k=0;k<3;k++){const a=age*4+k*2.094;g.beginPath();g.arc(x+r*Math.cos(a),y+r*Math.sin(a),S*.006,0,7);g.stroke()}}// rune vortex
  else if(e.arch==='protector'){g.lineWidth=2.5;g.globalAlpha*=.9;poly(g,e.ax*S,e.ay*S,S*(.025+age*.01),6,Math.PI/6)}// shield on the killer
  else{const u=Math.min(1,age/.45),px=e.ax*S+(x-e.ax*S)*u,py=e.ay*S+(y-e.ay*S)*u;g.lineWidth=3;g.beginPath();g.moveTo(px,py);g.lineTo(px-(x-e.ax*S)*.15,py-(y-e.ay*S)*.15);g.stroke()}// projectile with trail
 }
 function seeded(n){return ()=>{n=(Math.imul(n,1664525)+1013904223)>>>0;return n/4294967296}}
 let terrain=null;
 function drawTerrain(S){
  // Summoner's-Rift-like map, original art drawn with canvas primitives (no Riot images): jungle, stone walls, dirt lanes, river, brush, camps, base platforms.
  const c=document.createElement('canvas');c.width=c.height=S;const g=c.getContext('2d');const r=seeded(20261208);
  const path=(p,w,col,cap='round')=>{g.beginPath();g.moveTo(p[0][0]*S,p[0][1]*S);for(const q of p.slice(1))g.lineTo(q[0]*S,q[1]*S);g.lineWidth=w;g.strokeStyle=col;g.lineJoin='round';g.lineCap=cap;g.stroke()};
  // 1. ground: mossy green with large soft patches and brush strokes
  g.fillStyle='#1b2e22';g.fillRect(0,0,S,S);
  for(let k=0;k<90;k++){const x=r()*S,y=r()*S,rad=S*(.05+r()*.12),gr=g.createRadialGradient(x,y,0,x,y,rad);const t=r()<.5;gr.addColorStop(0,t?'rgba(52,84,52,.35)':'rgba(14,26,20,.45)');gr.addColorStop(1,'rgba(0,0,0,0)');g.fillStyle=gr;g.beginPath();g.arc(x,y,rad,0,7);g.fill()}
  for(let k=0;k<1400;k++){const x=r()*S,y=r()*S,l=S*(.004+r()*.012),a=r()*6.28;g.strokeStyle=`rgba(${30+r()*40|0},${60+r()*50|0},${36+r()*30|0},${.18+r()*.25})`;g.lineWidth=Math.max(1,S*.0025);g.beginPath();g.moveTo(x,y);g.lineTo(x+Math.cos(a)*l,y+Math.sin(a)*l);g.stroke()}
  // 2. river: diagonal, deep blue core, lighter banks, ripples
  const rv=[[.04,.04],[.30,.30],[.50,.50],[.70,.70],[.96,.96]];
  path(rv,S*.105,'rgba(30,60,48,.9)');path(rv,S*.085,'#1c5470');path(rv,S*.06,'#2a7a98');path(rv,S*.028,'rgba(140,215,235,.35)');
  g.lineWidth=Math.max(1,S*.002);for(let k=0;k<90;k++){const u=r(),x=S*(.05+u*.9)+(r()-.5)*S*.04,y=S*(.05+u*.9)+(r()-.5)*S*.04,l=S*(.01+r()*.02);g.strokeStyle='rgba(200,240,250,'+(.15+r()*.25)+')';g.beginPath();g.moveTo(x-l,y+l*.3);g.quadraticCurveTo(x,y-l*.4,x+l,y+l*.3);g.stroke()}
  // 3. lanes: stone walls on both sides (jungle channel), then packed dirt with worn centre
  const L=Object.values(LANES);
  for(const p of L)path(p,S*.108,'#0c100e');
  for(const p of L)path(p,S*.094,'#3a3a35');
  for(const p of L)path(p,S*.082,'#6f6048');
  for(const p of L)path(p,S*.05,'#8a7a5e');
  for(const p of L)path(p,S*.012,'rgba(60,48,34,.55)');
  g.fillStyle='rgba(40,32,24,.35)';for(let k=0;k<700;k++){const x=r()*S,y=r()*S;let near=false;for(const p of L){for(let i=1;i<p.length;i++){const ax=p[i-1][0]*S,ay=p[i-1][1]*S,bx=p[i][0]*S,by=p[i][1]*S,l=((x-ax)*(bx-ax)+(y-ay)*(by-ay))/((bx-ax)**2+(by-ay)**2),q=Math.max(0,Math.min(1,l));if(Math.hypot(x-(ax+(bx-ax)*q),y-(ay+(by-ay)*q))<S*.04){near=true;break}}if(near)break}if(near){g.beginPath();g.arc(x,y,S*(.001+r()*.003),0,7);g.fill()}}
  // 4. jungle: tree canopies (skip lanes, river and bases), rock walls between camps
  const clear=(x,y)=>{for(const p of L)for(let i=1;i<p.length;i++){const ax=p[i-1][0]*S,ay=p[i-1][1]*S,bx=p[i][0]*S,by=p[i][1]*S,l=((x-ax)*(bx-ax)+(y-ay)*(by-ay))/((bx-ax)**2+(by-ay)**2),q=Math.max(0,Math.min(1,l));if(Math.hypot(x-(ax+(bx-ax)*q),y-(ay+(by-ay)*q))<S*.07)return false}
   if(Math.abs((x-y)/S)<.07)return false;if(Math.hypot(x-S*.085,y-S*.915)<S*.15||Math.hypot(x-S*.915,y-S*.085)<S*.15)return false;return true};
  for(let k=0;k<520;k++){const x=r()*S,y=r()*S;if(!clear(x,y))continue;const rad=S*(.012+r()*.016);
   g.fillStyle='rgba(0,0,0,.28)';g.beginPath();g.arc(x+rad*.25,y+rad*.3,rad,0,7);g.fill();
   const gr=g.createRadialGradient(x-rad*.3,y-rad*.3,rad*.1,x,y,rad);gr.addColorStop(0,`rgb(${52+r()*20|0},${96+r()*30|0},${58+r()*20|0})`);gr.addColorStop(1,'rgb(22,48,32)');g.fillStyle=gr;g.beginPath();g.arc(x,y,rad,0,7);g.fill()}
  // 5. brush (bright tufts) along lanes and at river crossings
  const bush=(x,y,n=5)=>{for(let k=0;k<n;k++){const bx=x*S+(r()-.5)*S*.035,by=y*S+(r()-.5)*S*.035,rad=S*(.008+r()*.007);g.fillStyle='rgba(20,60,30,.9)';g.beginPath();g.arc(bx,by,rad*1.15,0,7);g.fill();g.fillStyle='rgb(58,128,66)';g.beginPath();g.arc(bx-rad*.15,by-rad*.2,rad*.85,0,7);g.fill()}};
  for(const q of [[.22,.62],[.38,.80],[.62,.20],[.78,.38],[.30,.40],[.70,.60],[.13,.40],[.87,.60],[.40,.13],[.60,.87],[.50,.36],[.50,.64]])bush(q[0],q[1],6);
  // 6. jungle camps (blue side + mirrored red side)
  const camp=(x,y,col)=>{g.fillStyle='rgba(30,22,16,.7)';g.beginPath();g.arc(x*S,y*S,S*.022,0,7);g.fill();g.strokeStyle=col;g.lineWidth=Math.max(1.5,S*.003);g.beginPath();g.arc(x*S,y*S,S*.022,0,7);g.stroke();g.fillStyle=col;g.beginPath();g.arc(x*S,y*S,S*.006,0,7);g.fill()};
  for(const [x,y] of [[.22,.52],[.30,.66],[.40,.56],[.34,.44],[.20,.70]]){camp(x,y,'rgba(120,170,255,.55)');camp(1-x,1-y,'rgba(255,130,140,.55)')}
  // 7. pits: dragon (bottom river) and baron (top river)
  for(const [z,col,glow] of [['riverTop','#7b4fd0','rgba(160,107,255,.45)'],['riverBot','#d27a2c','rgba(255,154,74,.45)']]){const p=ANCHOR[z],gr=g.createRadialGradient(p[0]*S,p[1]*S,0,p[0]*S,p[1]*S,S*.06);gr.addColorStop(0,glow);gr.addColorStop(1,'rgba(0,0,0,0)');g.fillStyle=gr;g.beginPath();g.arc(p[0]*S,p[1]*S,S*.06,0,7);g.fill();
   g.fillStyle='#17150f';g.strokeStyle=col;g.lineWidth=Math.max(2,S*.004);g.beginPath();g.arc(p[0]*S,p[1]*S,S*.034,0,7);g.fill();g.stroke()}
  // 8. bases: stone platform, rim in team colour, fountain
  for(const [i,p] of [[0,ANCHOR.blueBase],[1,ANCHOR.redBase]]){const col=i?'255,93,108':'74,163,255',x=p[0]*S,y=p[1]*S;
   const gr=g.createRadialGradient(x,y,0,x,y,S*.15);gr.addColorStop(0,`rgba(${col},.35)`);gr.addColorStop(1,'rgba(0,0,0,0)');g.fillStyle=gr;g.beginPath();g.arc(x,y,S*.15,0,7);g.fill();
   g.fillStyle='#2b2c30';g.beginPath();g.arc(x,y,S*.085,0,7);g.fill();g.strokeStyle='#17181b';g.lineWidth=S*.012;g.stroke();
   g.strokeStyle=`rgba(${col},.85)`;g.lineWidth=Math.max(2,S*.005);g.beginPath();g.arc(x,y,S*.075,0,7);g.stroke();
   g.fillStyle=`rgba(${col},.22)`;g.beginPath();g.arc(x,y,S*.05,0,7);g.fill();g.strokeStyle=`rgba(${col},.5)`;g.lineWidth=Math.max(1,S*.0025);for(let k=0;k<3;k++){g.beginPath();g.arc(x,y,S*(.018+k*.014),0,7);g.stroke()}}
  // 9. labels (subtle)
  const label=(t,x,y,col,size=.02)=>{g.font=`800 ${Math.round(S*size)}px system-ui,sans-serif`;g.textAlign='center';g.textBaseline='middle';g.lineWidth=Math.max(2,S*.005);g.strokeStyle='rgba(3,10,7,.8)';g.strokeText(t,x*S,y*S);g.fillStyle=col;g.fillText(t,x*S,y*S)};
  const lane='rgba(244,236,222,.8)';
  label('TOPO',.21,.2,lane);label('MEIO',.43,.67,lane);label('INFERIOR',.79,.8,lane);
  label('BARÃO',ANCHOR.riverTop[0],ANCHOR.riverTop[1]-.055,'rgba(206,176,255,.95)',.018);label('DRAGÃO',ANCHOR.riverBot[0],ANCHOR.riverBot[1]+.055,'rgba(255,196,140,.95)',.018);
  label('BASE AZUL',.13,.985,'rgba(140,195,255,.95)',.018);label('BASE VERMELHA',.85,.018,'rgba(255,150,160,.95)',.018);
  return c;
 }
 // Character: original simplified figure (shadow, legs, team-colored body, role weapon) with the champion
 // portrait as the head. Poses come only from engine data: walking while the interpolated position between
 // two minute snapshots changes, attacking/hit from the kill feed, lying down while dead.
 const WEAPON={top:'blade',jungle:'blade',mid:'orb',adc:'bow',sup:'orb'};
 function token(g,S,x,y,i,j,st,t){
  const R=S*.017,px=x*S,py=y*S,champ=M.names[i][j].champion,role=M.names[i][j].role,col=COL[i];
  const prev=st.dead?null:playerState(i,j,Math.max(0,t-.35)),moving=prev&&Math.hypot(prev.x-x,prev.y-y)>.0008;
  const act=st.dead?null:window.NexusArenaModel.actionAt(M.feed,i,j,t),face=prev&&prev.x>x?-1:1;
  const stride=moving?Math.sin(t*9+j)*.9:0,body=R*1.3,HR=R*.82;
  g.save();
  if(st.dead){g.globalAlpha=.5;g.translate(px,py+body*.55);g.rotate(Math.PI/2*(i?-1:1));g.translate(-px,-(py+body*.55))}
  // shadow
  g.fillStyle='#0008';g.beginPath();g.ellipse(px,py+R*1.45,R*1.1,R*.32,0,0,7);g.fill();
  // legs (stride only while moving)
  g.strokeStyle='#161213';g.lineWidth=Math.max(2,R*.32);g.lineCap='round';
  for(const k of [-1,1]){g.beginPath();g.moveTo(px+k*R*.3,py+R*.7);g.lineTo(px+k*R*.32+stride*k*R*.4,py+R*1.38);g.stroke()}
  // body: cloak/torso in team color
  const grd=g.createLinearGradient(px,py-R*.2,px,py+R*.85);grd.addColorStop(0,col);grd.addColorStop(1,i?'#5a1d27':'#3f3436');
  g.fillStyle=grd;g.strokeStyle='#0008';g.lineWidth=1;g.beginPath();g.moveTo(px-R*.5,py-R*.2);g.lineTo(px+R*.5,py-R*.2);g.lineTo(px+R*.85,py+R*.85);g.lineTo(px-R*.85,py+R*.85);g.closePath();g.fill();g.stroke();
  // weapon arm: rests at the side; swings only during a real kill event
  const swing=act==='attack'?Math.sin(t*14)*.9-.4:.35,wx=px+face*R*.8,wy=py+R*.2;
  g.save();g.translate(wx,wy);g.rotate(face*swing);g.strokeStyle='#e9eef9';g.fillStyle=col;g.lineWidth=Math.max(1.5,R*.18);
  const w=WEAPON[role]||'blade';
  if(w==='blade'){g.beginPath();g.moveTo(0,0);g.lineTo(face*R*.2,-R*1.2);g.stroke()}
  else if(w==='bow'){g.beginPath();g.arc(face*R*.25,-R*.35,R*.6,-1.3,1.3);g.stroke()}
  else{g.beginPath();g.moveTo(0,0);g.lineTo(0,-R*.9);g.stroke();g.shadowColor=col;g.shadowBlur=act?14:4;g.beginPath();g.arc(0,-R*1.05,R*.25,0,7);g.fill()}
  g.restore();
  // head: champion portrait
  const hy=py-R*1.05+(moving?Math.abs(stride)*-R*.1:0);
  if(act==='hit'){g.shadowColor='#fff';g.shadowBlur=16}else{g.shadowColor=col;g.shadowBlur=st.dead?0:10}
  g.beginPath();g.arc(px,hy,HR+2.5,0,7);g.fillStyle=act==='hit'?'#fff':col;g.fill();g.shadowBlur=0;
  g.save();g.beginPath();g.arc(px,hy,HR,0,7);g.clip();
  const im=champImg(champ);
  if(im){if(st.dead)g.filter='grayscale(1)';g.drawImage(im,px-HR,hy-HR,HR*2,HR*2);g.filter='none'}
  else{g.fillStyle='#161213';g.fillRect(px-HR,hy-HR,HR*2,HR*2);g.fillStyle='#e9eef9';g.font=`700 ${HR*.8}px system-ui`;g.textAlign='center';g.textBaseline='middle';g.fillText(champName(champ).slice(0,2),px,hy+1)}
  g.restore();g.restore();
  // HP bar, level, respawn and name stay upright
  const w2=R*2.6,top=hy-HR-3;g.fillStyle='#000a';g.fillRect(px-w2/2,top-6,w2,5);g.fillStyle=st.hp>.5?'#e15366':st.hp>.25?'#e84f64':'#ff5d6c';g.fillRect(px-w2/2,top-6,w2*st.hp,5);
  g.fillStyle='#0f0c0d';g.beginPath();g.arc(px+R*.95,hy+R*.75,R*.45,0,7);g.fill();g.fillStyle='#e9eef9';g.font=`700 ${R*.5}px system-ui`;g.textAlign='center';g.textBaseline='middle';g.fillText(st.level,px+R*.95,hy+R*.77);
  if(st.dead&&st.respawnIn>0){g.fillStyle='#fff';g.font=`800 ${R*.8}px system-ui`;g.fillText(st.respawnIn,px,py-R*.2)}
  g.fillStyle='rgba(233,238,249,.85)';g.font=`600 ${Math.max(9,S*.014)}px system-ui`;g.textAlign='center';g.textBaseline='alphabetic';g.fillText(M.names[i][j].name,px,py+R*1.45+13);
 }
 function structures(g,S,snapB){
  for(let i=0;i<2;i++){const st=snapB?.structures?.[i];
   for(const z of ['top','mid','bot']){
    TOWER_U.forEach((u,n)=>{const p=lanePoint(z,i?1-u:u),hp=st?st.lanes[z].towers[n]:1;const alive=hp>0;
     g.save();g.translate(p[0]*S,p[1]*S);g.fillStyle=alive?COL[i]:'#3a3f46';g.shadowColor=COL[i];g.shadowBlur=alive?10:0;
     g.beginPath();g.moveTo(0,-S*.016);g.lineTo(S*.011,S*.008);g.lineTo(-S*.011,S*.008);g.closePath();g.fill();g.restore()});
    const p=lanePoint(z,i?1-INHIB_U:INHIB_U),alive=!st||st.lanes[z].inhibitor>0;g.strokeStyle=alive?COL[i]:'#3a3f46';g.lineWidth=3;g.beginPath();g.arc(p[0]*S,p[1]*S,S*.011,0,7);g.stroke();
   }
   const b=ANCHOR[i?'redBase':'blueBase'],nx=st?st.nexus:2200,dead=M&&M.outcome.nexusDestroyed&&clock>=M.duration-1&&i===1-M.winner;
   g.save();g.translate(b[0]*S,b[1]*S);g.rotate(Math.PI/4);g.fillStyle=dead?'#3a3f46':COL[i];g.shadowColor=COL[i];g.shadowBlur=dead?0:24;g.fillRect(-S*.022,-S*.022,S*.044,S*.044);g.restore();
   void nx;
  }
 }
 function waves(g,S,snap){if(!snap?.waves)return;for(let i=0;i<2;i++)for(const z of ['top','mid','bot']){const n=Math.min(8,Math.ceil((snap.waves[i][z]||0)/4)),u=front(snap,z)+(i?.06:-.06),p=lanePoint(z,u);
  for(let k=0;k<n;k++){g.fillStyle=COL[i];g.globalAlpha=.7;g.beginPath();g.arc(p[0]*S+(k%4-1.5)*4,p[1]*S+(k>3?4:-2),2,0,7);g.fill()}g.globalAlpha=1}}
 function effects(g,S){
  for(let k=fx.length-1;k>=0;k--){const e=fx[k],age=clock-e.t;if(age<0)continue;if(age>4){fx.splice(k,1);continue}
   const a=Math.max(0,1-age/(e.type==='pit'?4:e.type==='boom'?2.5:1.6));g.save();g.globalAlpha=a;
   if(e.type==='kill'||e.type==='assist'){g.strokeStyle=COL[e.side];g.lineWidth=e.type==='kill'?3:1.5;g.setLineDash(e.type==='assist'?[4,4]:[]);g.beginPath();g.moveTo(e.ax*S,e.ay*S);g.lineTo(e.x*S,e.y*S);g.stroke();
    if(e.type==='kill'){g.setLineDash([]);g.strokeStyle='#fff';g.beginPath();g.arc(e.x*S,e.y*S,S*.02+age*S*.03,0,7);g.stroke();g.fillStyle='#f47183';g.font=`800 ${S*.022}px system-ui`;g.textAlign='center';g.fillText('+300',e.x*S,e.y*S-S*.04-age*12)}}
   else if(e.type==='arch'){if(archFx&&!reducedMotion())archDraw(g,S,e,age)}
   else if(e.type==='clash'){if(archFx&&!reducedMotion()){g.strokeStyle='#f47183';g.lineWidth=3;g.setLineDash([6,5]);g.beginPath();g.arc(e.x*S,e.y*S,S*(.09-Math.min(age,1.2)*.05),0,7);g.stroke();g.setLineDash([])}}
   else if(e.type==='boom'){for(let r=0;r<3;r++){g.strokeStyle=r?'#f1556a':'#fff';g.lineWidth=3-r;g.beginPath();g.arc(e.x*S,e.y*S,S*(.01+age*.03+r*.01),0,7);g.stroke()}}
   else if(e.type==='pit'){g.strokeStyle=e.color;g.lineWidth=4;g.shadowColor=e.color;g.shadowBlur=20;g.beginPath();g.arc(e.x*S,e.y*S,S*(.03+age*.015),0,7);g.stroke()}
   g.restore()}
 }
 function bannersDraw(g,S){
  for(let k=banners.length-1;k>=0;k--){const b=banners[k],age=clock-b.t;if(age<0)continue;if(age>3.2){banners.splice(k,1);continue}
   const a=age<.3?age/.3:age>2.6?Math.max(0,(3.2-age)/.6):1;g.save();g.globalAlpha=a;g.fillStyle='rgba(4,12,9,.72)';g.fillRect(0,S*.42,S,S*.12);
   g.fillStyle=b.side===null?'#e15366':COL[b.side];g.font=`900 ${S*.055}px system-ui`;g.textAlign='center';g.textBaseline='middle';g.shadowColor=g.fillStyle;g.shadowBlur=18;g.fillText(b.text,S/2,S*.48);g.restore();break}
 }
 let cam={x:.5,y:.5,z:1};
 function frame(now){
  const cv=document.getElementById('domArenaCanvas');
  if(!cv||!M){loopOn=false;return}
  const dt=Math.min(.1,(now-(lastFrame||now))/1000);lastFrame=now;
  if(external?.sync){const S=external.sync,tgt=syncTarget(S,performance.now(),M.duration);if(tgt>clock)clock=tgt;playing=clock<M.duration;if(clock>=M.duration&&S.revealed)finish()}
  else if(playing&&clock<M.duration){clock=Math.min(M.duration,clock+dt*speed*20);if(clock>=M.duration){playing=false;finish()}}
  // coach pause (UT cup): the match stops at the pause minute and cannot be skipped past it; see coachDue()
  // the pause cannot be skipped by seeking to the middle; jumping to the very END ('pular') ends the match with no instruction and no more pauses
  if(coachSrc()){if(coachOpen&&clock>=M.duration){const el=document.getElementById('domArenaCoach');if(el)el.remove();coachOpen=0}
   else if(coachOpen){clock=coachOpen*60;playing=false}
   else if(clock<M.duration){const p=coachDue();if(p&&clock>=p*60){clock=p*60;playing=false;openCoach(p)}}}
  advanceEvents();
  const S=cv.width,g=cv.getContext('2d');
  if(!terrain||terrain.width!==S)terrain=drawTerrain(S);
  const want=highlight&&M.focus&&clock<M.focus.until?{x:M.focus.x,y:M.focus.y,z:1.55}:{x:.5,y:.5,z:1};
  const k=Math.min(1,dt*2.5);cam={x:cam.x+(want.x-cam.x)*k,y:cam.y+(want.y-cam.y)*k,z:cam.z+(want.z-cam.z)*k};
  // idle frames draw nothing: paused or finished with no effect, banner or camera move left, the picture is unchanged
  // (a full redraw at 60 FPS while the owner only looks at a paused map kept the GPU busy for nothing)
  const camMoving=Math.abs(want.x-cam.x)+Math.abs(want.y-cam.y)+Math.abs(want.z-cam.z)>1e-3,sig=clock+'|'+S+'|'+highlight+'|'+archFx+'|'+(external?.sync?1:0);
  // only the MAP drawing is skipped: the HUD (post-game panel, MVP, buttons) and the state below always keep updating,
  // otherwise a match that ends inside the HUD's 200 ms throttle never shows its post-game (CI of 9add154)
  const idle=!playing&&!fx.length&&!banners.length&&!camMoving&&frame.sig===sig&&frame.cv===cv;
  if(!idle){frame.sig=sig;frame.cv=cv;// a redrawn arena brings a new blank canvas: always paint it
  g.setTransform(1,0,0,1,0,0);g.clearRect(0,0,S,S);g.save();
  const cx=Math.max(.5/cam.z,Math.min(1-.5/cam.z,cam.x)),cy=Math.max(.5/cam.z,Math.min(1-.5/cam.z,cam.y));
  g.translate(S/2,S/2);g.scale(cam.z,cam.z);g.translate(-cx*S,-cy*S);
  g.drawImage(terrain,0,0);
  const [snapA]=snapAt(clock);// last completed minute: a tower or a wave count from the end of the current minute must not appear before its event
  structures(g,S,snapA);waves(g,S,snapA);
  for(let i=0;i<2;i++)for(let j=0;j<5;j++){const st=playerState(i,j,clock);token(g,S,st.x,st.y,i,j,st,clock)}
  effects(g,S);g.restore();bannersDraw(g,S);
  if(clock>=M.duration){g.fillStyle='rgba(4,12,9,.78)';g.fillRect(0,S*.38,S,S*.2);g.fillStyle=M.winner===0?'#e15366':'#ff5d6c';g.font=`900 ${S*.07}px system-ui`;g.textAlign='center';g.textBaseline='middle';g.fillText(M.r.win?'VITÓRIA':'DERROTA',S/2,S*.46);g.fillStyle='#e9eef9';g.font=`600 ${S*.025}px system-ui`;g.fillText(`${M.outcome.label} · ${M.r.kills} × ${M.r.enemy} · MVP ${M.rep.mvp||''}`,S/2,S*.53)}
  }
  if(now-(frame.hud||0)>200){frame.hud=now;hud()}
  window.__domArena={draws:(window.__domArena?.draws||0)+(idle?0:1),idle:(window.__domArena?.idle||0)+(idle?1:0),t:clock,duration:M.duration,playing,speed,shownKills:shown,totalKills:M.events.filter(e=>e.type==='kill').length,narration:narration.length,abilities:M.abilities||0,done:clock>=M.duration};
  requestAnimationFrame(frame);
 }
 function advanceEvents(){
  while(M.ev<M.events.length&&M.events[M.ev].t<=clock){const e=M.events[M.ev++];if(e.type==='kill')shown++;onEvent(e)}
  while(M.fallIdx<M.falls.length&&M.falls[M.fallIdx].t<=clock)onFall(M.falls[M.fallIdx++]);
 }

 /* ---------- Coach pause (UT cup, pausa-coach): up to 2 per match at minute 10 and 20 (>= 8, 6 min apart). The advice is QUALITATIVE (no percentages: the estimate
    model is not calibrated yet); the engine decides the result. A choice recomputes the same match from the same seed with the posture changed from that minute on. ---------- */
 let careerCoach=null;// live career match only; set by the draft screen, never for a replay
 const coachSrc=()=>external?external.coach:(careerCoach&&M&&M.key===careerCoach.key?careerCoach:null);
 let coachOpen=0;
 const COACH_TAC=[['balanced','Equilibrado','Mantém o plano, sem forçar lutas nem objetivos.'],['aggressive','Agressivo','Mais lutas e abates; menos visão e objetivos.'],['objectives','Objetivos','Prioriza dragões, Barão e visão; luta menos.'],['split','Split','Pressão nas rotas laterais; menos lutas em grupo.'],['scaling','Escala','Evita lutas agora para chegar forte ao fim da partida.']];
 function coachDue(){const st=coachSrc().state();if(!st||st.used>=st.max)return 0;const p=st.used===0?10:Math.max(20,st.last+st.gap);return M.duration>=(p+3)*60?p:0}
 function coachAdvice(){const [a]=snapAt(clock),sc=window.NexusArenaModel.scoreAt(a,M.events,clock),d=(sc.gold[0]||0)-(sc.gold[1]||0),k=[0,1].map(i=>M.events.filter(e=>e.type==='kill'&&e.side===i&&e.t<=clock).length);
  const gold=Math.abs(d)<1500?'O ouro está equilibrado':(d>0?'Você está à frente em ouro (+':'Você está atrás em ouro (-')+(Math.abs(d)>=1500?Math.round(Math.abs(d)/100)/10+' mil)':'');
  const tip=d>=2500?['objectives','converta a vantagem em dragões, Barão e torres']:d<=-2500?['scaling','evite lutas agora e jogue para o fim da partida']:k[0]+2<k[1]?['split','evite lutas em grupo e abra pressão nas laterais']:k[0]>k[1]+2?['aggressive','aproveite a vantagem de abates para pressionar']:['balanced','sem sinal claro para mudar o plano'];
  return {text:gold+'; abates '+k[0]+'×'+k[1]+'. Sugestão do analista: '+COACH_TAC.find(x=>x[0]===tip[0])[1]+' ('+tip[1]+').',tip:tip[0]}}
 function openCoach(p){coachOpen=p;const host=document.querySelector('.da-map');if(!host){coachOpen=0;return}
  const st=coachSrc().state()||{},adv=coachAdvice(),cur=st.tactic||'balanced';
  const el=document.createElement('div');el.id='domArenaCoach';el.className='da-coach';el.setAttribute('role','dialog');el.setAttribute('aria-modal','true');el.setAttribute('aria-labelledby','daCoachT');
  el.innerHTML='<h3 id="daCoachT">Pausa para falar com o coach · minuto '+p+'</h3><p class="da-coach-adv">'+h(adv.text)+'</p><div class="da-coach-opts">'+COACH_TAC.map(([id,nm,ds])=>'<button type="button" data-a="dacoach" data-id="'+id+'" class="'+(id===adv.tip?'primary':'')+'"'+(id===cur?' aria-current="true"':'')+'><b>'+h(nm)+(id===cur?' (atual)':'')+(id===adv.tip?' · sugerido':'')+'</b><span>'+h(ds)+'</span></button>').join('')+'</div><p class="da-coach-note">'+(st.max-st.used)+' pausa(s) restante(s). Sugestão qualitativa a partir do placar de agora, sem porcentagem: o motor decide o resultado.</p>';
  host.appendChild(el);const first=el.querySelector('button.primary')||el.querySelector('button');if(first)first.focus()}
 function applyCoach(tac){const p=coachOpen,src=coachSrc();if(!p||!src)return;const x=src.decide(p,tac);
  if(x.error){try{toast(x.error)}catch(e){}return}
  const g=x.game,keep=clock;if(external)external={...external,win:g.win,kills:g.kills,enemy:g.enemy,minutes:g.minutes,report:g.report,draft:g.draft};
  const now=latest(),key=keyOf(now);M=build(now);M.key=key;if(!external)careerCoach.key=key;
  // the match before the pause is identical (engine guarantee): skip what was already narrated, keep the clock, count the kills already shown
  clock=keep;shown=0;while(M.ev<M.events.length&&M.events[M.ev].t<=clock){if(M.events[M.ev].type==='kill')shown++;M.ev++}while(M.fallIdx<M.falls.length&&M.falls[M.fallIdx].t<=clock)M.fallIdx++;
  const el=document.getElementById('domArenaCoach');if(el)el.remove();coachOpen=0;playing=true;say(clock,'Instrução do coach: '+(COACH_TAC.find(t=>t[0]===tac)||[0,tac])[1]+'.','coach');hud()}
 function finish(){if(!external&&M&&careerCoach&&M.key===careerCoach.key)careerCoach=null;if(!M.finished){M.finished=true;if(external&&typeof external.onEnd==='function'&&!external.ended){external.ended=true;try{external.onEnd()}catch(e){}}sfx(M.r.win?'win':'lose');speak(M.r.win?'Vitória!':'Derrota.');say(M.duration,`FIM DE JOGO! ${M.r.win?(nickOf(0)||T[M.teams[0]]?.name||team(s.team))+' vence':(nickOf(1)?nickOf(1)+' vence':T[M.teams[1]]?T[M.teams[1]].name+' vence':'Vitória do adversário')} em ${Math.max(1,Math.round(M.duration/60))} minutos${M.outcome.capped?' por desempate (nenhum Nexus caiu)':''}. MVP: ${M.rep.mvp||'—'}.`,'big');if(M.outcome.capped)banner(M.duration,'DESEMPATE AOS 60 MIN',M.winner);blip(520,.2)}}
 function seek(t){
  // Replay: rebuild derived state up to t without skipping any real event.
  clock=Math.max(0,Math.min(M.duration,t));M.ev=0;M.fallIdx=0;M.lastKill=[];M.focus=null;M.finished=false;shown=0;M.abilities=0;fx.length=0;banners.length=0;narration.length=0;
  for(const d of M.deaths.flat())delete d.deathPos;
  const keep=sound;sound=false;advanceEvents();sound=keep;
  fx.length=0;banners.length=0;if(clock>=M.duration)finish();
 }

 /* ---------- Item icons (original glyphs) ---------- */
 const GLYPH={boots:'<path d="M7 3h5v8l6 3v3H6z"/>',blade:'<path d="M19 3v4L10 16l-2-2 9-9zM6 13l5 5-1.5 1.5-1.2-1.2L5.6 21 3 18.4l2.7-2.7-1.2-1.2z"/>',bow:'<path d="M6 3c9 2 12 7 12 9s-3 7-12 9M6 3v18" fill="none" stroke="currentColor" stroke-width="2"/>',
  staff:'<circle cx="15" cy="7" r="4"/><path d="M13 10 5 20" stroke="currentColor" stroke-width="2.4"/>',shield:'<path d="M12 3 19 6v6c0 5-3 8-7 9-4-1-7-4-7-9V6z"/>',support:'<path d="M12 3l2.6 5.6 6 .6-4.5 4 1.3 6L12 16l-5.4 3.2 1.3-6-4.5-4 6-.6z"/>'};
 const GCOL={boots:'#9fe3c3',blade:'#ff9c7a',bow:'#e84f64',staff:'#c9a7ff',shield:'#e87d8b',support:'#de7684'};
 function itemIcon(name){const k=window.NexusArenaModel.itemKind(name)||'blade';return `<span class="da-it" title="${h(name)}" style="color:${GCOL[k]}"><svg viewBox="0 0 24 24" aria-hidden="true" fill="currentColor">${GLYPH[k]}</svg></span>`}

 /* ---------- HUD ---------- */
 const money=n=>n>=1000?(n/1000).toFixed(1)+'k':String(n);
 // S1 (MSG-118): in a room match the sides carry the players' nicknames ("host × guest"), never "Adversário"/"voce"
 function nickOf(i){const p=external&&external.external?String(external.opponent||'').split(' × '):null;return p&&p.length===2&&p[i]?p[i]:null}
 function put(el,html){if(el&&el._h!==html){el.innerHTML=html;el._h=html}}// MSG-117/119: no DOM write when nothing changed (paused/finished = zero mutations)
 function hud(){
  if(!document.getElementById('domArenaScore')||!M)return;
  const [b]=snapAt(clock),mm=String(Math.floor(clock/60)).padStart(2,'0'),ss=String(Math.floor(clock%60)).padStart(2,'0');
  const k=[0,1].map(i=>M.events.filter(e=>e.type==='kill'&&e.side===i&&e.t<=clock).length);
  const sc=window.NexusArenaModel.scoreAt(b,M.events,clock),gold=sc.gold;
  const teamName=i=>h(nickOf(i)||T[M.teams[i]]?.name||(i?'Adversário':team(s.team)));
  const logoOf=i=>T[M.teams[i]]?.logo?(window.NexusTeamPalette?window.NexusTeamPalette.crest(M.teams[i],`<img src="${h(T[M.teams[i]].logo)}" alt="">`):`<img src="${h(T[M.teams[i]].logo)}" alt="">`):(typeof crestSvg==='function'?`<span class="da-crest da-crest-svg">${crestSvg(M.teams[i])}</span>`:`<span class="da-crest">${h(mono(T[M.teams[i]]))}</span>`);
  const sec=x=>Math.floor(x/60)+':'+String(x%60).padStart(2,'0');
  const obj=i=>`<span class="da-o" title="Torres derrubadas">▲ ${sc.towers[i]}</span><span class="da-o" title="Inibidores derrubados no total (${sc.inhibsDown[i]} abatidos agora; o motor os restaura)">○ ${sc.inhibs[i]}</span><span class="da-o drake" title="Dragões (acúmulo)">${'●'.repeat(sc.drakes[i])||'—'}${sc.soul[i]?' <b>ALMA</b>':''}</span><span class="da-o baron" title="Barões">◆ ${sc.barons[i]}</span>`
   +(sc.baronLeft[i]?`<span class="da-buff baron" title="Bônus do Barão ativo (motor)">Barão ${sec(sc.baronLeft[i])}</span>`:'')+(sc.elderLeft[i]?`<span class="da-buff elder" title="Bônus do Ancião ativo (motor)">Ancião ${sec(sc.elderLeft[i])}</span>`:'');
  const lead=sc.lead,share=gold[0]+gold[1]?Math.round(gold[0]/(gold[0]+gold[1])*1000)/10:50;
  const scoreParts=[`<div class="da-team blue">${logoOf(0)}<b>${teamName(0)}</b></div>`,
   `<div class="da-mid"><div class="da-kills"><span class="blue">${k[0]}</span><em>${mm}:${ss}</em><span class="red">${k[1]}</span></div>
   <div class="da-sub"><span>${money(gold[0])} ouro</span><span class="da-lead ${lead>0?'blue':lead<0?'red':''}">${lead?(lead>0?'◀ ':'')+money(Math.abs(lead))+(lead<0?' ▶':''):'ouro igual'}</span><span>${money(gold[1])} ouro</span></div>
   <div class="da-goldbar" role="img" aria-label="Divisão do ouro: azul ${share}%"><i style="width:${share}%"></i></div>
   <div class="da-objs"><span class="blue">${obj(0)}</span><span class="red">${obj(1)}</span></div></div>
   `,`<div class="da-team red"><b>${teamName(1)}</b>${logoOf(1)}</div>`];
  {const sc0=document.getElementById('domArenaScore'),cache=sc0._parts;
   if(!cache||sc0.children.length!==3){sc0.innerHTML=scoreParts.join('');sc0._parts=scoreParts.slice()}
   else scoreParts.forEach((x,i)=>{if(cache[i]!==x){sc0.children[i].outerHTML=x;cache[i]=x}})}
  for(let i=0;i<2;i++){
   put(document.getElementById('domArenaSide'+i),[0,1,2,3,4].map(j=>{const st=playerState(i,j,clock),n=M.names[i][j],ic=window.NexusChampionIcon(n.champion),ph=M.photos[i][j];
    return `<div class="da-row ${st.dead?'dead':''}"><div class="da-por">${ic?`<img src="${h(ic)}" alt="" data-err="rm">`:''}<span>${h(champName(n.champion).slice(0,2))}</span><i>${st.level}</i></div>
     <div class="da-info"><div class="da-name">${ph?`<img class="da-ph" src="${h(ph)}" alt="" data-fb="da-ph da-nophoto" data-i="${h(String(n.name||'?').slice(0,1))}" data-err="pf">`:`<span class="da-ph da-nophoto" title="Sem retrato autorizado">${h(String(n.name||'?').slice(0,1))}</span>`}<b>${h(n.name)}</b><small>${h(champName(n.champion))}</small></div>
     <div class="da-hp"><div style="width:${Math.round(st.hp*100)}%"></div></div>
     <div class="da-stats"><span>${st.k}/${st.d}/${st.a}</span><span>${money(st.gold)}</span>${st.dead?`<span class="da-resp">${st.respawnIn}s</span>`:''}</div>
     <div class="da-items">${[0,1,2,3,4,5].map(x=>st.items[x]?itemIcon(st.items[x]):'<span class="e"></span>').join('')}</div></div></div>`}).join(''));
  }
  put(document.getElementById('domArenaFeed'),narration.slice(0,7).map(n=>`<p class="${n.cls}"><em>${String(Math.floor(n.t/60)).padStart(2,'0')}:${String(Math.floor(n.t%60)).padStart(2,'0')}</em>${h(n.text)}</p>`).join('')||'<p class="muted">A partida vai começar…</p>');
  const sl=document.getElementById('domArenaSeek');if(sl&&document.activeElement!==sl){sl.max=M.duration;sl.value=Math.floor(clock)}
  if(sl){const mmss=v=>String(Math.floor(v/60)).padStart(2,'0')+':'+String(Math.floor(v%60)).padStart(2,'0');sl.setAttribute('aria-valuetext',mmss(clock)+' de '+mmss(M.duration));if(!sl.getAttribute('aria-label'))sl.setAttribute('aria-label','Posição da partida')}
  document.querySelectorAll('[data-a="daplay"]').forEach(b=>b.textContent=playing?'⏸ Pausar':clock>=M.duration?'↺ Rever':'▶ Assistir');
  document.querySelectorAll('[data-a="daspeed"]').forEach(b=>b.classList.toggle('on',Number(b.dataset.id)===speed));
  for(const b of document.querySelectorAll('.da-controls [data-a="dahl"],.da-controls [data-a="dasound"],.da-controls [data-a="datilt"],.da-controls [data-a="dafx"],.da-controls [data-a="da3d"],.da-controls [data-a="daspeed"]'))b.setAttribute('aria-pressed',b.classList.contains('on')?'true':'false');
  const hl=document.querySelector('[data-a="dahl"]');if(hl)hl.classList.toggle('on',highlight);const sn=document.querySelector('[data-a="dasound"]');if(sn)sn.classList.toggle('on',sound);const fxb=document.querySelector('[data-a="dafx"]');if(fxb)fxb.classList.toggle('on',archFx&&!reducedMotion());const b3=document.querySelector('[data-a="da3d"]');if(b3)b3.classList.toggle('on',!!window.NexusAnim3D?.active());if(b3&&!b3.hidden&&!window.NexusAnim3D?.active()&&!window.__a3dAuto){window.__a3dAuto=1;let off=false;try{off=localStorage.getItem('nexus-3d')==='off'}catch(e){}const host=document.querySelector('.da-map');if(!off&&host)setTimeout(()=>{try{if(!window.NexusAnim3D.active()&&document.querySelector('.da-map')===host){window.NexusAnim3D.toggle(host,window.NexusArena.scene);b3.classList.add('on')}}catch(e){}},0)}
 }

 /* ---------- View ---------- */
 let external=null;// friendly replay from a room; never stored in s.history
 const valid=x=>!!(x&&x.report?.feed&&x.report?.snapshots?.length&&Array.isArray(x.report.players));
 function latest(){return external||s.history.find(x=>!x.card&&x.report?.feed&&x.report?.snapshots?.length)}
 function openExternal(x){if(!valid(x))return false;external={...x,external:true};M=null;return true}
 function closeExternal(){if(!external)return;if(external.sync)clearInterval(external.sync.timer);external=null;M=null}
 // UT online, step 2 (ut-online-sync): watch a room's match in the DOM Arena on the SERVER's presentation clock.
 // The server hands out only what already happened on that clock (/replay); the arena shows the instant
 // server_t - SYNC_LAG (same lag for both players, so the data is always there), cannot be sped up, paused or skipped,
 // and learns the winner only when the server reveals it. Each new reading extends the report; nothing is invented.
 const SYNC_LAG=3,SYNC_POLL=2000;
 function syncTarget(S,nowMs,duration){return Math.max(0,Math.min(duration,S.revealed?Infinity:S.until,S.t0+((nowMs-S.at)/1000-SYNC_LAG)*S.speed))}
 function syncFields(d,base){const p=d.presentation||{},rv=!!p.revealed,feed=d.report?.feed||[];
  const k=[0,1].map(i=>feed.filter(e=>e.type==='kill'&&e.side===i).length);
  return {day:'sala-sync',opponent:base.opponent,label:base.label,backLabel:base.backLabel,backPage:base.backPage,minutes:d.minutes,report:d.report,draft:d.draft,
   win:rv?d.winner===base.host:false,kills:rv?d.kills[0]:k[0],enemy:rv?d.kills[1]:k[1],
   syncInfo:{t0:p.t||0,at:performance.now(),speed:p.speed||1,until:d.report?.until??p.t??0,revealed:rv,total:p.total||0}}}
 function openSync(base,d){if(!d||!d.report?.snapshots?.length||!d.presentation)return false;
  const x=syncFields(d,base);if(!valid(x))return false;external={...x,external:true,sync:{...x.syncInfo,timer:0,refetch:base.refetch}};M=null;
  const me=external;me.sync.timer=setInterval(async()=>{if(external!==me||me.sync.revealed){clearInterval(me.sync.timer);return}
   let j;try{j=await base.refetch()}catch{return}if(external!==me||!j||j.error||!j.report)return;
   const y=syncFields(j,base),grew=(y.report.feed.length!==me.report.feed.length)||(y.report.snapshots.length!==me.report.snapshots.length)||y.syncInfo.revealed;
   Object.assign(me.sync,{t0:y.syncInfo.t0,at:y.syncInfo.at,speed:y.syncInfo.speed,until:y.syncInfo.until,revealed:y.syncInfo.revealed});
   if(grew&&M){const c=clock;Object.assign(me,{report:y.report,win:y.win,kills:y.kills,enemy:y.enemy,minutes:y.minutes});M=build(me);M.key=keyOf(me);seek(c)}
  },SYNC_POLL);return true}
 function ensure(){
  const r=latest();if(!r){M=null;return null}
  if(!M||M.r!==r&&(M.key!==r.day+':'+r.opponent+':'+r.kills+':'+r.enemy)){M=build(r);M.key=r.day+':'+r.opponent+':'+r.kills+':'+r.enemy;clock=0;shown=0;fx.length=0;banners.length=0;narration.length=0;playing=!!r.autoplay;cam={x:.5,y:.5,z:1}}
  return M;
 }
 const keyOf=r=>r?r.day+':'+r.opponent+':'+r.kills+':'+r.enemy:'';
 // TV mode (owner 02-MSG-086, Fase A): synchronised room matches and the Ultimate battle are a broadcast: no play/pause, speed buttons, seek bar, markers or "Rever".
 const tvMode=()=>!!(external&&(external.sync||external.tv));
 function arenaView(mode){
  askVersion();
  const m=ensure(),r=m?.r;
  const tag=m&&r.external?`<span class="da-mode ext">${h(r.sync?(r.label||'AO VIVO SINCRONIZADO')+' · relógio do servidor ('+r.sync.speed+'×), sem acelerar nem pular':(r.label||(r.live?'AO VIVO · amistoso de sala · ':'REPLAY · amistoso de sala · ')+(r.label?'':r.opponent)))} · sem efeito na carreira</span> ${btn(r.backLabel||'Voltar às salas','daextclose','')}`:mode==='live'?'<span class="da-mode live">● AO VIVO · partida recém-disputada</span> '+btn('Ir ao pós-jogo','mfpost',''):m?`<span class="da-mode">REPLAY · partida já disputada · dia ${r.day} vs ${h(r.opponent)}</span>`:'';
  const orient='<p class="da-orient" role="note">Dica: gire o celular para a horizontal para ver o mapa maior.</p>';
  const head=orient+`<div class="da-head"><div><div class="da-word">DOM <span>ARENA</span></div><div class="da-ded">✦ Dedicada ao DOM</div></div>${tag}<span class="spacer"></span><small class="muted">Visualização 2D dos eventos reais do motor · notas e efeitos simulados</small></div>`;
  if(!m)return `<section class="da-shell">${head}<div class="da-empty"><h2>Nenhuma partida para assistir ainda</h2><p>Faça o draft e jogue: a partida aparece aqui com os 10 campeões em campo.</p>${btn('Ir para o draft alternado','go','pickban','primary')}</div></section>`;
  setTimeout(()=>{const cv=document.getElementById('domArenaCanvas');if(!cv)return;const w=Math.max(320,Math.min(cv.parentElement.clientWidth,820,window.innerHeight-250)),dpr=Math.min(2,window.devicePixelRatio||1);cv.width=cv.height=Math.round(w*dpr);cv.style.width=cv.style.height=w+'px';terrain=null;if(!loopOn){loopOn=true;lastFrame=0;requestAnimationFrame(frame)}hud()},0);
  return `<section class="da-shell">${head}
   <div class="da-score" id="domArenaScore"></div>
   <div class="da-stage"><div class="da-side blue" id="domArenaSide0"></div><div class="da-map${tilt?' tilt':''}"><canvas id="domArenaCanvas" role="img" aria-label="Mapa 2D da partida"></canvas></div><div class="da-side red" id="domArenaSide1"></div></div>
   <div class="da-controls">${tvMode()?'<span class="da-tvnote" role="note">Transmissão ao vivo: sem pausar, acelerar nem pular.</span>':`${btn('▶ Assistir','daplay','','primary')} ${[.5,1,2,4,8].map(v=>btn(v+'x','daspeed',String(v))).join('')} <span class="da-tlw"><input type="range" id="domArenaSeek" min="0" max="${m.duration}" value="0" aria-label="Linha do tempo"><span class="da-tl" aria-label="Momentos da partida">${window.NexusArenaModel.timeline(m.events,m.falls,m.duration).map(x=>`<button type="button" class="da-mk ${x.kind} s${x.side}${x.n>2?' big':''}" style="left:${x.pct}%;--row:${x.row}" data-a="daseek" data-id="${x.t}" title="${String(Math.floor(x.t/60)).padStart(2,'0')}:${String(Math.floor(x.t%60)).padStart(2,'0')} · ${x.label}" aria-label="${x.label}"></button>`).join('')}</span></span>`} ${btn('Câmera de destaque','dahl')} ${btn('Inclinar mapa','datilt')} ${btn('Som','dasound')} ${btn('Habilidades','dafx')} ${window.NexusAnim3D?btn('Visão 3D (protótipo)','da3d').replace('<button','<button'+(window.NexusGfx&&!window.NexusGfx.current().three?' hidden':'')):''} ${window.NexusGfx?`<label class="da-gfx">Gráficos <select id="domArenaGfx" aria-label="Qualidade gráfica (só apresentação; não altera a partida)">${window.NexusGfx.PRESETS.map(p=>`<option value="${p}"${window.NexusGfx.read().preset===p?' selected':''}>${{auto:'Auto ('+window.NexusGfx.current().effective+')',economico:'Econômico',baixo:'Baixo',medio:'Médio',alto:'Alto'}[p]}</option>`).join('')}</select></label>`:''} ${mode==='live'?btn('Ver pós-jogo','mfpost','','primary'):(r.external?(r.day==='ut'?btn('Nova partida','cardplay'):btn(r.backLabel||'Voltar','daextclose')):btn('Nova partida','go','pickban'))}</div>
   <ul class="da-legend" aria-label="Legenda do mapa"><li><i class="b"></i>${r.external?'Anfitrião':'Seu time'} (azul)</li><li><i class="r"></i>${r.external?'Convidado':'Adversário'} (vermelho)</li><li><b>▲</b>Torre</li><li><b>○</b>Inibidor</li><li><b>◆</b>Nexus</li><li><i class="baron"></i>Barão</li><li><i class="drag"></i>Dragão</li><li>Personagem = campeão com o retrato; caído = morto até renascer</li><li>Cinza = estrutura destruída</li></ul>
   <div class="da-feed" id="domArenaFeed" role="log" aria-live="polite" aria-relevant="additions" aria-label="Narração da partida"></div>
   <small class="da-legal">Retratos de campeões: Riot Games Data Dragon, conforme a política de conteúdo de fãs de League of Legends. DOM Esports Manager não é endossado pela Riot Games. Trajetórias entre zonas são interpoladas; posições por minuto e eventos vêm do motor. Fotos de jogadores: acervo autorizado do projeto.</small></section>`;
 }
 // the career match just started from Partida plays here, live (one screen, owner 7439052752); otherwise a replay
 const careerLive=()=>{const f=typeof s!=='undefined'&&s&&s.matchFlow;return !external&&!!f&&f.stage==='live'&&f.key===keyOf(latest())};
 views.arena=()=>careerLive()?arenaView('live'):arenaView('replay');
 document.addEventListener('click',e=>{if(!external)return;const b=e.target.closest&&e.target.closest('[data-a="daextclose"],#nav button,[data-a="go"]');if(!b)return;
  const close=b.dataset.a==='daextclose',back=external.backPage||'rooms';closeExternal();if(close){e.stopImmediatePropagation();page=back;if(typeof render==='function')render()}},true);
 document.addEventListener('click',e=>{
  let b=e.target.closest('[data-a]');
  // markers are 6-9 px dots: a click on the timeline strip just beside one (<= 8 px) selects the nearest marker
  // (a real click landed 1 px off a marker, 7389486751); a visible dot is always hit directly
  if(!b&&e.target.closest?.('.da-tlw')&&e.target.id!=='domArenaSeek'){let best=null,bd=8;for(const m of document.querySelectorAll('.da-tl .da-mk')){const r=m.getBoundingClientRect(),dd=Math.hypot(e.clientX-(r.x+r.width/2),e.clientY-(r.y+r.height/2));if(dd<=bd){bd=dd;best=m}}b=best}
  if(!b||!b.dataset.a.startsWith('da'))return;
  e.stopImmediatePropagation();if(!M)return;const a=b.dataset.a;
  if(tvMode()&&['daplay','daspeed','daseek'].includes(a)){hud();return}// synchronised: nobody speeds up, pauses or skips
  if(a==='dacoach'){applyCoach(b.dataset.id);return}
  if(a==='daplay'){if(coachOpen)return;if(clock>=M.duration){seek(0);playing=true}else playing=!playing}
  else if(a==='daspeed')speed=Number(b.dataset.id)||1;
  else if(a==='daseek'){const j=window.NexusArenaModel.jumpTo(b.dataset.id,{clock,duration:M.duration,playing});if(j){seek(j.clock);playing=j.playing;if(window.__domArena)Object.assign(window.__domArena,{t:clock,done:j.done,playing})}}// timeline marker: jump to 4 s before the moment (paused stays paused)
  else if(a==='dahl')highlight=!highlight;
  else if(a==='datilt'){tilt=!tilt;try{localStorage.setItem('dom-arena-tilt',tilt?'1':'0')}catch(e){}document.querySelector('.da-map')?.classList.toggle('tilt',tilt)}
  else if(a==='dasound'){sound=!sound;if(sound)sfx('multi')}
  else if(a==='dafx')archFx=!archFx;
  // DOM ANIMATION ENGINE: an alternative view of the SAME match (same clock and positions); the 2D map stays the light mode
  else if(a==='da3d'){const host=document.querySelector('.da-map');if(host&&window.NexusAnim3D){const on=window.NexusAnim3D.toggle(host,window.NexusArena.scene);try{localStorage.setItem('nexus-3d',on?'on':'off')}catch(e){}}}
  hud();
 },true);
 document.addEventListener('input',e=>{if(e.target.id==='domArenaSeek'&&M){if(tvMode()){e.target.value=String(Math.floor(clock));return}seek(Number(e.target.value));hud()}});
 // graphics preset: saved apart from the save; Econômico closes an open 3D view; the match clock never changes
 document.addEventListener('change',e=>{if(e.target.id!=='domArenaGfx'||!window.NexusGfx)return;const g=window.NexusGfx.save({preset:e.target.value});
  if(!g.three&&window.NexusAnim3D?.active())window.NexusAnim3D.unmount();
  // updated in place (no page redraw: the match flow keeps its screen and the arena its clock)
  const b3=document.querySelector('[data-a="da3d"]');if(b3)b3.hidden=!g.three;const o=e.target.querySelector('option[value="auto"]');if(o)o.textContent='Auto ('+window.NexusGfx.current().effective+')'});
 // read-only view of the match for other renderers (3D): clock, names/champions and the arena's own positions
 const scene=()=>M?{t:clock,duration:M.duration,playing,speed,names:M.names,report:M.rep,pos:(i,j,t)=>playerState(i,j,t??clock),anchor:ANCHOR,falls:M.falls,events:M.events,nexusDown:M.outcome.nexusDestroyed?1-M.winner:null,logos:[0,1].map(i=>T[M.teams[i]]?.logo||null)}:null;
 window.NexusArena={terrain:S=>drawTerrain(S),lanes:LANES,anchor:ANCHOR,scene,openExternal,openSync,syncTarget,syncLag:SYNC_LAG,closeExternal,external:()=>!!external,seek:t=>{if(M){seek(t);hud()}},setCoach:x=>{careerCoach=x||null;coachOpen=0;if(careerCoach)careerCoach.key=keyOf(latest())},state:()=>window.__domArena,view:arenaView,key:keyOf,latest:()=>latest(),
  live:()=>{const m=ensure();if(m){seek(0);playing=true;window.__domArena={t:0,duration:m.duration,playing:true,speed,shownKills:0,totalKills:m.events.filter(e=>e.type==='kill').length,narration:0,done:false}}return !!m},stop:()=>{playing=false}};
})();
