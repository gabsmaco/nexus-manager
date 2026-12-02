/* DOM Arena — 2D visual match, dedicated to DOM.
   Original renderer and map art. Every character movement comes from the engine's report:
   minute snapshots (zone, HP, level, gold, KDA, items, respawn), report.feed (kills with time, killer,
   victim, assists; objectives; structures) and structure HP. No decorative random movement of characters.
   Champion portraits: Riot Data Dragon (League of Legends fan-content policy), loaded by the browser;
   a monogram is drawn when an image is unavailable. */
(function(){
 'use strict';
 const views=window.NEXUS_VIEWS=window.NEXUS_VIEWS||{};
 nav.splice(Math.max(0,nav.findIndex(x=>x[0]==='league')),0,['arena','◉  DOM Arena']);

 /* ---------- Champion portraits ---------- */
 const DD_FIX={Wukong:'MonkeyKing','Nunu & Willump':'Nunu','Renata Glasc':'Renata',LeBlanc:'Leblanc',"Cho'Gath":'Chogath',"Kai'Sa":'Kaisa',"Kha'Zix":'Khazix',"Vel'Koz":'Velkoz',"Bel'Veth":'Belveth',"K'Sante":'KSante','Dr. Mundo':'DrMundo',"Rek'Sai":'RekSai',"Kog'Maw":'KogMaw'};
 const ddId=name=>DD_FIX[name]||String(name).replace(/[^A-Za-z0-9]/g,'');
 let ddVersion=localStorage.getItem('nexus-ddragon-version')||null,ddAsked=false;
 function askVersion(){if(ddAsked)return;ddAsked=true;fetch('https://ddragon.leagueoflegends.com/api/versions.json').then(r=>r.json()).then(v=>{if(Array.isArray(v)&&/^\d+\.\d+\.\d+$/.test(v[0])){ddVersion=v[0];localStorage.setItem('nexus-ddragon-version',v[0])}}).catch(()=>{})}
 const imgCache=new Map();
 function img(src){if(!src)return null;let i=imgCache.get(src);if(!i){i=new Image();i.decoding='async';i.src=src;imgCache.set(src,i)}return i.complete&&i.naturalWidth?i:null}
 const champName=k=>D.champions.find(c=>c.key===k)?.name||k;
 window.NexusChampionIcon=k=>{askVersion();return ddVersion?`https://ddragon.leagueoflegends.com/cdn/${ddVersion}/img/champion/${ddId(champName(k))}.png`:null};
 const champImg=k=>img(window.NexusChampionIcon(k));

 /* ---------- Map geometry (normalized 0..1, blue base bottom-left) ---------- */
 const LANES={top:[[.11,.82],[.11,.11],[.82,.11]],mid:[[.17,.83],[.83,.17]],bot:[[.18,.89],[.89,.89],[.89,.18]]};
 const ANCHOR={riverTop:[.31,.30],riverBot:[.69,.70],blueJungle:[.33,.67],redJungle:[.67,.33],blueBase:[.085,.915],redBase:[.915,.085]};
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
 let M=null,clock=0,playing=false,speed=1,highlight=true,sound=false,lastFrame=0,loopOn=false,shown=0;
 const fx=[],banners=[],narration=[];
 const sideName=i=>i?'Vermelho':'Azul';
 function build(r){
  const rep=r.report,snaps=rep.snapshots||[],feed=rep.feed||[];
  const names=rep.players.map(side=>side.map(p=>({name:p.name,champion:p.champion,role:p.role})));
  const ids=rep.playerIds||[[],[]];
  const photos=ids.map(side=>side.map(id=>id&&P[id]?.photo||null));
  const deaths=[[],[],[],[],[],[],[],[],[],[]];
  const events=[];
  // Kill events with exact seconds; text events placed mid-minute (the engine records them per minute).
  const killCounts=[0,0];
  for(const e of feed){
   if(e.type==='kill'){killCounts[e.side]++;events.push({...e,t:e.t});
    const v=(1-e.side)*5+e.victim,lvl=snaps[Math.max(0,e.m-1)]?.positions?.[1-e.side]?.[e.victim]?.level||6;
    deaths[v].push({t:e.t,until:e.t+Math.min(60,12+lvl*2)});}
   else if(e.text&&!/^First blood|^Luta ·/.test(e.text))events.push({t:e.m*60+30,type:'text',text:e.text,m:e.m});
  }
  events.sort((a,b)=>a.t-b.t);
  // Structure falls from snapshot diffs (real HP reaching zero).
  const falls=[];
  for(let k=1;k<snaps.length;k++)for(let i=0;i<2;i++){const a=snaps[k-1].structures?.[i],b=snaps[k].structures?.[i];if(!a||!b)continue;
   for(const z of ['top','mid','bot']){a.lanes[z].towers.forEach((h,n)=>{if(h>0&&b.lanes[z].towers[n]<=0)falls.push({t:snaps[k].minute*60+50,side:i,z,n,kind:'tower'})});
    if(a.lanes[z].inhibitor>0&&b.lanes[z].inhibitor<=0)falls.push({t:snaps[k].minute*60+52,side:i,z,kind:'inhib'})}}
  return {r,rep,snaps,names,photos,deaths,events,falls,duration:Math.max(120,((r.minutes||snaps.length)+1)*60),teams:rep.teams||[s.team,null],ev:0,fallIdx:0,lastKill:[],winner:r.win?0:1};
 }
 // Snapshot k holds the state at the end of engine minute k+1; clock t lies inside engine minute floor(t/60).
 function snapAt(t){const m=Math.floor(t/60),n=M.snaps.length,at=k=>k<0?null:M.snaps[Math.min(n-1,k)]||null;return [at(m-2),at(m-1),(t%60)/60]}
 const ease=f=>f<.5?2*f*f:1-Math.pow(-2*f+2,2)/2;
 function deadAt(i,j,t){return M.deaths[i*5+j].find(d=>t>=d.t&&t<d.until)}
 function playerState(i,j,t){
  const [a,b,f]=snapAt(t),pa=a?.positions?.[i]?.[j],pb=b?.positions?.[i]?.[j];
  const start=zonePos(null,{top:'top',jungle:i?'redJungle':'blueJungle',mid:'mid',adc:'bot',sup:'bot'}[M.names[i][j].role],i,j);
  const A=t<60||!pa?start:zonePos(a,pa.zone,i,j),B=pb?zonePos(b,pb.zone,i,j):A;
  const e=ease(f);let x=A[0]+(B[0]-A[0])*e,y=A[1]+(B[1]-A[1])*e;
  const d=deadAt(i,j,t),q=pb||pa||{};
  let hp=pa&&pb?(pa.hp/pa.maxHp)*(1-f)+(pb.hp/pb.maxHp)*f:1;
  if(d){const at=d.deathPos||(d.deathPos=[x,y]);const base=ANCHOR[i?'redBase':'blueBase'];
   if(t-d.t<3){x=at[0];y=at[1]}else{x=base[0]+(j-2)*.012;y=base[1]-(i?-.012:.012)*(j%2)}hp=0}
  return {x,y,hp:Math.max(0,Math.min(1,hp)),dead:!!d,respawnIn:d?Math.ceil(d.until-t):0,level:q.level||1,gold:q.gold||0,k:q.k||0,d:q.d||0,a:q.a||0,items:q.items||[]};
 }

 /* ---------- Narration ---------- */
 const pick=(arr,seed)=>arr[Math.abs(seed)%arr.length];
 function say(t,text,cls=''){narration.unshift({t,text,cls});if(narration.length>40)narration.pop()}
 function nameOf(i,j){return M.names[i][j].name}
 function onEvent(e){
  if(e.type==='kill'){
   const killer=nameOf(e.side,e.killer),victim=nameOf(1-e.side,e.victim),champ=champName(M.names[e.side][e.killer].champion);
   const help=e.assists.length?' com '+e.assists.map(j=>nameOf(e.side,j)).join(', '):'';
   const first=M.events.filter(x=>x.type==='kill'&&x.t<=e.t).length===1;
   const zone=ZONE_NAME[e.zone]||e.zone;
   say(e.t,first?`PRIMEIRO SANGUE! ${killer} (${champ}) abate ${victim} no ${zone}${help}.`:pick([`${killer} encontra ${victim} no ${zone} e não perdoa${help}.`,`${champ} de ${killer} derruba ${victim}${help}!`,`Abate para o ${sideName(e.side)}: ${killer} elimina ${victim} no ${zone}.`],e.t+e.victim),first?'big':'');
   const A=playerState(e.side,e.killer,e.t),V=playerState(1-e.side,e.victim,e.t-0.01);
   fx.push({type:'kill',t:e.t,ax:A.x,ay:A.y,x:V.x,y:V.y,side:e.side});
   for(const j of e.assists){const S=playerState(e.side,j,e.t);fx.push({type:'assist',t:e.t,ax:S.x,ay:S.y,x:V.x,y:V.y,side:e.side})}
   // Multi-kills and team fights from the real kill sequence.
   M.lastKill=M.lastKill.filter(k=>e.t-k.t<=12);M.lastKill.push(e);
   const same=M.lastKill.filter(k=>k.side===e.side&&k.killer===e.killer).length;
   if(same>=2)banner(e.t,['','','ABATE DUPLO','ABATE TRIPLO','ABATE QUÁDRUPLO','PENTAKILL'][Math.min(5,same)]+' · '+killer,e.side);
   const recent=M.lastKill.length;
   if(recent===3){banner(e.t,'TEAMFIGHT',null);say(e.t,`TEAMFIGHT no ${zone}! As duas equipes se jogam na luta.`,'big');M.focus={x:V.x,y:V.y,until:e.t+14}}
   const deadAll=[0,1,2,3,4].every(j=>deadAt(1-e.side,j,e.t+0.01));
   if(deadAll){banner(e.t,'ACE · '+sideName(e.side).toUpperCase(),e.side);say(e.t,`ACE! O ${sideName(e.side)} limpou o time adversário.`,'big')}
   blip(e.side?330:440,.07);
  }else if(e.type==='text'){
   const tx=e.text,side=/Vermelho/.test(tx)?1:/Azul/.test(tx)?0:null;
   if(/^Alma do dragão/.test(tx)){banner(e.t,'ALMA DO DRAGÃO',side);say(e.t,`O ${sideName(side)} garante a ALMA DO DRAGÃO! Poder permanente para o resto da partida.`,'big');pit('riverBot',e.t,'#ffb347')}
   else if(/^Dragão Ancião/.test(tx)){banner(e.t,'DRAGÃO ANCIÃO',side);say(e.t,`DRAGÃO ANCIÃO para o ${sideName(side)}! Três minutos de execução garantida.`,'big');pit('riverBot',e.t,'#c9a7ff')}
   else if(/^Dragão/.test(tx)){say(e.t,`Dragão para o ${sideName(side)}.`);pit('riverBot',e.t,'#ff9a4a')}
   else if(/^Barão/.test(tx)){banner(e.t,'BARÃO NASHOR',side);say(e.t,`BARÃO NASHOR com o ${sideName(side)}! Hora de empurrar as rotas.`,'big');pit('riverTop',e.t,'#a06bff')}
   else if(/^Arauto/.test(tx)){say(e.t,`Arauto do Vale garantido pelo ${sideName(side)}.`);pit('riverTop',e.t,'#7ad7ff')}
   else if(/^Gank (\w+)/.test(tx)){const lane=tx.match(/^Gank (\w+)/)[1];say(e.t,`${nameOf(side??0,1)} aparece para o gank no ${ZONE_NAME[lane]||lane}!`)}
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
  blip(180,.12);
 }
 function pit(z,t,color){const p=ANCHOR[z];fx.push({type:'pit',t,x:p[0],y:p[1],color})}
 function banner(t,text,side){banners.push({t,text,side})}

 /* ---------- Optional sound (synthesized, off by default) ---------- */
 let ac=null;
 function blip(freq,len){if(!sound)return;try{ac=ac||new AudioContext();const o=ac.createOscillator(),g=ac.createGain();o.type='triangle';o.frequency.value=freq;g.gain.setValueAtTime(.08,ac.currentTime);g.gain.exponentialRampToValueAtTime(.0001,ac.currentTime+len*3);o.connect(g).connect(ac.destination);o.start();o.stop(ac.currentTime+len*3)}catch{}}

 /* ---------- Rendering ---------- */
 const COL=['#4aa3ff','#ff5d6c'];
 function seeded(n){return ()=>{n=(Math.imul(n,1664525)+1013904223)>>>0;return n/4294967296}}
 let terrain=null;
 function drawTerrain(S){
  const c=document.createElement('canvas');c.width=c.height=S;const g=c.getContext('2d');
  const bg=g.createRadialGradient(S/2,S/2,S*.1,S/2,S/2,S*.75);bg.addColorStop(0,'#123526');bg.addColorStop(1,'#06140d');g.fillStyle=bg;g.fillRect(0,0,S,S);
  // jungle foliage: deterministic tree clusters (static terrain art)
  const r=seeded(20261202);
  for(let k=0;k<420;k++){const x=r()*S,y=r()*S,inLane=Object.values(LANES).some(p=>{for(let i=1;i<p.length;i++){const ax=p[i-1][0]*S,ay=p[i-1][1]*S,bx=p[i][0]*S,by=p[i][1]*S,l=((x-ax)*(bx-ax)+(y-ay)*(by-ay))/((bx-ax)**2+(by-ay)**2),q=Math.max(0,Math.min(1,l));if(Math.hypot(x-(ax+(bx-ax)*q),y-(ay+(by-ay)*q))<S*.045)return true}return false});
   if(inLane||Math.hypot(x-S*.085,y-S*.915)<S*.13||Math.hypot(x-S*.915,y-S*.085)<S*.13)continue;
   g.fillStyle=`rgba(${20+r()*25|0},${70+r()*50|0},${45+r()*25|0},${.35+r()*.35})`;g.beginPath();g.arc(x,y,S*(.006+r()*.012),0,7);g.fill()}
  // river
  g.strokeStyle='rgba(60,170,190,.35)';g.lineWidth=S*.07;g.lineCap='round';g.beginPath();g.moveTo(S*.06,S*.06);g.quadraticCurveTo(S*.48,S*.52,S*.94,S*.94);g.stroke();
  g.strokeStyle='rgba(120,220,230,.18)';g.lineWidth=S*.025;g.stroke();
  // lanes
  for(const p of Object.values(LANES)){g.beginPath();g.moveTo(p[0][0]*S,p[0][1]*S);for(const q of p.slice(1))g.lineTo(q[0]*S,q[1]*S);g.strokeStyle='rgba(190,170,120,.20)';g.lineWidth=S*.055;g.lineJoin='round';g.stroke();g.strokeStyle='rgba(230,215,170,.10)';g.lineWidth=S*.02;g.stroke()}
  // pits and bases
  for(const [z,col] of [['riverTop','rgba(160,107,255,.35)'],['riverBot','rgba(255,154,74,.35)']]){const p=ANCHOR[z];g.fillStyle=col;g.beginPath();g.arc(p[0]*S,p[1]*S,S*.035,0,7);g.fill()}
  for(const [i,p] of [[0,ANCHOR.blueBase],[1,ANCHOR.redBase]]){const gr=g.createRadialGradient(p[0]*S,p[1]*S,0,p[0]*S,p[1]*S,S*.13);gr.addColorStop(0,i?'rgba(255,93,108,.35)':'rgba(74,163,255,.35)');gr.addColorStop(1,'rgba(0,0,0,0)');g.fillStyle=gr;g.beginPath();g.arc(p[0]*S,p[1]*S,S*.13,0,7);g.fill()}
  return c;
 }
 function token(g,S,x,y,i,j,st,t){
  const R=S*.024,px=x*S,py=y*S,champ=M.names[i][j].champion;
  g.save();if(st.dead)g.globalAlpha=.45;
  g.shadowColor=COL[i];g.shadowBlur=st.dead?0:12;
  g.beginPath();g.arc(px,py,R+3,0,7);g.fillStyle=COL[i];g.fill();g.shadowBlur=0;
  g.save();g.beginPath();g.arc(px,py,R,0,7);g.clip();
  const im=champImg(champ);
  if(im){if(st.dead)g.filter='grayscale(1)';g.drawImage(im,px-R,py-R,R*2,R*2);g.filter='none'}
  else{g.fillStyle='#0d1b16';g.fillRect(px-R,py-R,R*2,R*2);g.fillStyle='#e9eef9';g.font=`700 ${R*.8}px system-ui`;g.textAlign='center';g.textBaseline='middle';g.fillText(champName(champ).slice(0,2),px,py+1)}
  g.restore();
  // HP bar and level
  const w=R*2.4;g.fillStyle='#000a';g.fillRect(px-w/2,py-R-11,w,5);g.fillStyle=st.hp>.5?'#53e1c3':st.hp>.25?'#f5c542':'#ff5d6c';g.fillRect(px-w/2,py-R-11,w*st.hp,5);
  g.fillStyle='#08130f';g.beginPath();g.arc(px+R*.85,py+R*.85,R*.42,0,7);g.fill();g.fillStyle='#e9eef9';g.font=`700 ${R*.45}px system-ui`;g.textAlign='center';g.textBaseline='middle';g.fillText(st.level,px+R*.85,py+R*.87);
  if(st.dead&&st.respawnIn>0){g.fillStyle='#fff';g.font=`800 ${R*.7}px system-ui`;g.fillText(st.respawnIn,px,py)}
  g.restore();
  g.fillStyle='rgba(233,238,249,.85)';g.font=`600 ${Math.max(9,S*.014)}px system-ui`;g.textAlign='center';g.fillText(M.names[i][j].name,px,py+R+12);
 }
 function structures(g,S,snapB){
  for(let i=0;i<2;i++){const st=snapB?.structures?.[i];
   for(const z of ['top','mid','bot']){
    TOWER_U.forEach((u,n)=>{const p=lanePoint(z,i?1-u:u),hp=st?st.lanes[z].towers[n]:1;const alive=hp>0;
     g.save();g.translate(p[0]*S,p[1]*S);g.fillStyle=alive?COL[i]:'#3a3f46';g.shadowColor=COL[i];g.shadowBlur=alive?10:0;
     g.beginPath();g.moveTo(0,-S*.016);g.lineTo(S*.011,S*.008);g.lineTo(-S*.011,S*.008);g.closePath();g.fill();g.restore()});
    const p=lanePoint(z,i?1-INHIB_U:INHIB_U),alive=!st||st.lanes[z].inhibitor>0;g.strokeStyle=alive?COL[i]:'#3a3f46';g.lineWidth=3;g.beginPath();g.arc(p[0]*S,p[1]*S,S*.011,0,7);g.stroke();
   }
   const b=ANCHOR[i?'redBase':'blueBase'],nx=st?st.nexus:2200,dead=M&&clock>=M.duration-1&&i===1-M.winner;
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
    if(e.type==='kill'){g.setLineDash([]);g.strokeStyle='#fff';g.beginPath();g.arc(e.x*S,e.y*S,S*.02+age*S*.03,0,7);g.stroke();g.fillStyle='#ffd166';g.font=`800 ${S*.022}px system-ui`;g.textAlign='center';g.fillText('+300',e.x*S,e.y*S-S*.04-age*12)}}
   else if(e.type==='boom'){for(let r=0;r<3;r++){g.strokeStyle=r?'#ffb347':'#fff';g.lineWidth=3-r;g.beginPath();g.arc(e.x*S,e.y*S,S*(.01+age*.03+r*.01),0,7);g.stroke()}}
   else if(e.type==='pit'){g.strokeStyle=e.color;g.lineWidth=4;g.shadowColor=e.color;g.shadowBlur=20;g.beginPath();g.arc(e.x*S,e.y*S,S*(.03+age*.015),0,7);g.stroke()}
   g.restore()}
 }
 function bannersDraw(g,S){
  for(let k=banners.length-1;k>=0;k--){const b=banners[k],age=clock-b.t;if(age<0)continue;if(age>3.2){banners.splice(k,1);continue}
   const a=age<.3?age/.3:age>2.6?Math.max(0,(3.2-age)/.6):1;g.save();g.globalAlpha=a;g.fillStyle='rgba(4,12,9,.72)';g.fillRect(0,S*.42,S,S*.12);
   g.fillStyle=b.side===null?'#53e1c3':COL[b.side];g.font=`900 ${S*.055}px system-ui`;g.textAlign='center';g.textBaseline='middle';g.shadowColor=g.fillStyle;g.shadowBlur=18;g.fillText(b.text,S/2,S*.48);g.restore();break}
 }
 let cam={x:.5,y:.5,z:1};
 function frame(now){
  const cv=document.getElementById('domArenaCanvas');
  if(!cv||!M){loopOn=false;return}
  const dt=Math.min(.1,(now-(lastFrame||now))/1000);lastFrame=now;
  if(playing&&clock<M.duration){clock=Math.min(M.duration,clock+dt*speed*20);if(clock>=M.duration){playing=false;finish()}}
  advanceEvents();
  const S=cv.width,g=cv.getContext('2d');
  if(!terrain||terrain.width!==S)terrain=drawTerrain(S);
  const want=highlight&&M.focus&&clock<M.focus.until?{x:M.focus.x,y:M.focus.y,z:1.55}:{x:.5,y:.5,z:1};
  const k=Math.min(1,dt*2.5);cam={x:cam.x+(want.x-cam.x)*k,y:cam.y+(want.y-cam.y)*k,z:cam.z+(want.z-cam.z)*k};
  g.setTransform(1,0,0,1,0,0);g.clearRect(0,0,S,S);g.save();
  const cx=Math.max(.5/cam.z,Math.min(1-.5/cam.z,cam.x)),cy=Math.max(.5/cam.z,Math.min(1-.5/cam.z,cam.y));
  g.translate(S/2,S/2);g.scale(cam.z,cam.z);g.translate(-cx*S,-cy*S);
  g.drawImage(terrain,0,0);
  const [,snapB]=snapAt(clock);
  structures(g,S,snapB);waves(g,S,snapB);
  for(let i=0;i<2;i++)for(let j=0;j<5;j++){const st=playerState(i,j,clock);token(g,S,st.x,st.y,i,j,st,clock)}
  effects(g,S);g.restore();bannersDraw(g,S);
  if(clock>=M.duration){g.fillStyle='rgba(4,12,9,.78)';g.fillRect(0,S*.38,S,S*.2);g.fillStyle=M.winner===0?'#53e1c3':'#ff5d6c';g.font=`900 ${S*.07}px system-ui`;g.textAlign='center';g.textBaseline='middle';g.fillText(M.r.win?'VITÓRIA':'DERROTA',S/2,S*.46);g.fillStyle='#e9eef9';g.font=`600 ${S*.025}px system-ui`;g.fillText(`Nexus ${M.winner?'azul':'vermelho'} destruído · ${M.r.kills} × ${M.r.enemy} · MVP ${M.rep.mvp||''}`,S/2,S*.53)}
  if(now-(frame.hud||0)>200){frame.hud=now;hud()}
  window.__domArena={t:clock,duration:M.duration,playing,speed,shownKills:shown,totalKills:M.events.filter(e=>e.type==='kill').length,narration:narration.length,done:clock>=M.duration};
  requestAnimationFrame(frame);
 }
 function advanceEvents(){
  while(M.ev<M.events.length&&M.events[M.ev].t<=clock){const e=M.events[M.ev++];if(e.type==='kill')shown++;onEvent(e)}
  while(M.fallIdx<M.falls.length&&M.falls[M.fallIdx].t<=clock)onFall(M.falls[M.fallIdx++]);
 }
 function finish(){if(!M.finished){M.finished=true;say(M.duration,`FIM DE JOGO! ${M.r.win?team(s.team)+' vence':'Vitória do adversário'} em ${M.r.minutes} minutos. MVP: ${M.rep.mvp||'—'}.`,'big');blip(520,.2)}}
 function seek(t){
  // Replay: rebuild derived state up to t without skipping any real event.
  clock=Math.max(0,Math.min(M.duration,t));M.ev=0;M.fallIdx=0;M.lastKill=[];M.focus=null;M.finished=false;shown=0;fx.length=0;banners.length=0;narration.length=0;
  for(const d of M.deaths.flat())delete d.deathPos;
  const keep=sound;sound=false;advanceEvents();sound=keep;
  fx.length=0;banners.length=0;if(clock>=M.duration)finish();
 }

 /* ---------- HUD ---------- */
 const money=n=>n>=1000?(n/1000).toFixed(1)+'k':String(n);
 function hud(){
  if(!document.getElementById('domArenaScore')||!M)return;
  const [,b]=snapAt(clock),mm=String(Math.floor(clock/60)).padStart(2,'0'),ss=String(Math.floor(clock%60)).padStart(2,'0');
  const k=[0,1].map(i=>M.events.filter(e=>e.type==='kill'&&e.side===i&&e.t<=clock).length);
  const gold=[0,1].map(i=>[0,1,2,3,4].reduce((n,j)=>n+(b?.positions?.[i]?.[j]?.gold||0),0));
  const towers=[0,1].map(i=>['top','mid','bot'].reduce((n,z)=>n+(b?.structures?.[1-i]?.lanes?.[z]?.towers?.filter(h=>h<=0).length||0),0));
  const drag=[0,1].map(i=>b?.buffs?.[i]?.dragonStacks||0),soul=[0,1].map(i=>b?.buffs?.[i]?.soul);
  const teamName=i=>h(T[M.teams[i]]?.name||(i?'Adversário':team(s.team)));
  const logoOf=i=>T[M.teams[i]]?.logo?`<img src="${h(T[M.teams[i]].logo)}" alt="">`:`<span class="da-crest">${h((T[M.teams[i]]?.name||'?').slice(0,2))}</span>`;
  document.getElementById('domArenaScore').innerHTML=`<div class="da-team blue">${logoOf(0)}<b>${teamName(0)}</b></div>
   <div class="da-mid"><div class="da-kills"><span class="blue">${k[0]}</span><em>${mm}:${ss}</em><span class="red">${k[1]}</span></div>
   <div class="da-sub"><span>${money(gold[0])} ouro · ${towers[0]} torres · ${'●'.repeat(drag[0])}${soul[0]?' ALMA':''}</span><span>${soul[1]?'ALMA ':''}${'●'.repeat(drag[1])} · ${towers[1]} torres · ${money(gold[1])} ouro</span></div></div>
   <div class="da-team red"><b>${teamName(1)}</b>${logoOf(1)}</div>`;
  for(let i=0;i<2;i++){
   document.getElementById('domArenaSide'+i).innerHTML=[0,1,2,3,4].map(j=>{const st=playerState(i,j,clock),n=M.names[i][j],ic=window.NexusChampionIcon(n.champion),ph=M.photos[i][j];
    return `<div class="da-row ${st.dead?'dead':''}"><div class="da-por">${ic?`<img src="${h(ic)}" alt="" onerror="this.remove()">`:''}<span>${h(champName(n.champion).slice(0,2))}</span><i>${st.level}</i></div>
     <div class="da-info"><div class="da-name">${ph?`<img class="da-ph" src="${h(ph)}" alt="" onerror="this.remove()">`:''}<b>${h(n.name)}</b><small>${h(champName(n.champion))}</small></div>
     <div class="da-hp"><div style="width:${Math.round(st.hp*100)}%"></div></div>
     <div class="da-stats"><span>${st.k}/${st.d}/${st.a}</span><span>${money(st.gold)}</span>${st.dead?`<span class="da-resp">${st.respawnIn}s</span>`:''}</div>
     <div class="da-items">${[0,1,2,3,4,5].map(x=>st.items[x]?`<span title="${h(st.items[x])}">${h(String(st.items[x]).slice(0,2))}</span>`:'<span class="e"></span>').join('')}</div></div></div>`}).join('');
  }
  document.getElementById('domArenaFeed').innerHTML=narration.slice(0,7).map(n=>`<p class="${n.cls}"><em>${String(Math.floor(n.t/60)).padStart(2,'0')}:${String(Math.floor(n.t%60)).padStart(2,'0')}</em>${h(n.text)}</p>`).join('')||'<p class="muted">A partida vai começar…</p>';
  const sl=document.getElementById('domArenaSeek');if(sl&&document.activeElement!==sl){sl.max=M.duration;sl.value=Math.floor(clock)}
  document.querySelectorAll('[data-a="daplay"]').forEach(b=>b.textContent=playing?'⏸ Pausar':clock>=M.duration?'↺ Rever':'▶ Assistir');
  document.querySelectorAll('[data-a="daspeed"]').forEach(b=>b.classList.toggle('on',Number(b.dataset.id)===speed));
  const hl=document.querySelector('[data-a="dahl"]');if(hl)hl.classList.toggle('on',highlight);const sn=document.querySelector('[data-a="dasound"]');if(sn)sn.classList.toggle('on',sound);
 }

 /* ---------- View ---------- */
 function latest(){return s.history.find(x=>!x.card&&x.report?.feed&&x.report?.snapshots?.length)}
 function ensure(){
  const r=latest();if(!r){M=null;return null}
  if(!M||M.r!==r&&(M.key!==r.day+':'+r.opponent+':'+r.kills+':'+r.enemy)){M=build(r);M.key=r.day+':'+r.opponent+':'+r.kills+':'+r.enemy;clock=0;shown=0;fx.length=0;banners.length=0;narration.length=0;playing=true;cam={x:.5,y:.5,z:1}}
  return M;
 }
 views.arena=function(){
  askVersion();
  const m=ensure();
  const head=`<div class="da-head"><div><div class="da-word">DOM <span>ARENA</span></div><div class="da-ded">✦ Dedicada ao DOM</div></div><span class="spacer"></span><small class="muted">Visualização 2D dos eventos reais do motor · notas e efeitos simulados</small></div>`;
  if(!m)return `<section class="da-shell">${head}<div class="da-empty"><h2>Nenhuma partida para assistir ainda</h2><p>Faça o draft e jogue: a partida aparece aqui com os 10 campeões em campo.</p>${btn('Ir para o draft alternado','go','pickban','primary')}</div></section>`;
  setTimeout(()=>{const cv=document.getElementById('domArenaCanvas');if(!cv)return;const w=Math.max(320,Math.min(cv.parentElement.clientWidth,820,window.innerHeight-250)),dpr=Math.min(2,window.devicePixelRatio||1);cv.width=cv.height=Math.round(w*dpr);cv.style.width=cv.style.height=w+'px';terrain=null;if(!loopOn){loopOn=true;lastFrame=0;requestAnimationFrame(frame)}hud()},0);
  return `<section class="da-shell">${head}
   <div class="da-score" id="domArenaScore"></div>
   <div class="da-stage"><div class="da-side blue" id="domArenaSide0"></div><div class="da-map"><canvas id="domArenaCanvas" aria-label="Mapa 2D da partida"></canvas></div><div class="da-side red" id="domArenaSide1"></div></div>
   <div class="da-controls">${btn('▶ Assistir','daplay','','primary')} ${[.5,1,2,4,8].map(v=>btn(v+'x','daspeed',String(v))).join('')} <input type="range" id="domArenaSeek" min="0" max="${m.duration}" value="0" aria-label="Linha do tempo"> ${btn('Câmera de destaque','dahl')} ${btn('Som','dasound')} ${btn('Novo draft','go','pickban')}</div>
   <div class="da-feed" id="domArenaFeed"></div>
   <small class="da-legal">Retratos de campeões: Riot Games Data Dragon, conforme a política de conteúdo de fãs de League of Legends. NEXUS Manager não é endossado pela Riot Games. Fotos de jogadores: acervo autorizado do projeto.</small></section>`;
 };
 document.addEventListener('click',e=>{
  const b=e.target.closest('[data-a]');if(!b||!b.dataset.a.startsWith('da'))return;
  e.stopImmediatePropagation();if(!M)return;const a=b.dataset.a;
  if(a==='daplay'){if(clock>=M.duration){seek(0);playing=true}else playing=!playing}
  else if(a==='daspeed')speed=Number(b.dataset.id)||1;
  else if(a==='dahl')highlight=!highlight;
  else if(a==='dasound'){sound=!sound;if(sound)blip(660,.05)}
  hud();
 },true);
 document.addEventListener('input',e=>{if(e.target.id==='domArenaSeek'&&M){seek(Number(e.target.value));hud()}});
 window.NexusArena={seek:t=>{if(M){seek(t);hud()}},state:()=>window.__domArena};
})();
