/* Club complex: original isometric esports campus. Each building opens an existing screen and shows live
   data from the save. A plain list of shortcuts sits under the map, so the map is never required.
   Lighting follows the device clock (cosmetic only, never game state). */
(function(){
 'use strict';
 const views=window.NEXUS_VIEWS=window.NEXUS_VIEWS||{};
 nav.splice(Math.max(0,nav.findIndex(x=>x[0]==='home'))+1,0,['complex','⌂  Complexo do clube']);

 // Isometric box: x,y = ground anchor (front corner), w along +x, d along -y, hgt up.
 function box(x,y,w,d,hgt,c){
  const ix=(a,b)=>[x+(a-b)*0.87,y+(a+b)*0.5];
  const p=(a,b,z)=>{const [u,v]=ix(a,b);return `${u.toFixed(1)},${(v-z).toFixed(1)}`};
  return `<polygon points="${p(0,0,0)} ${p(0,0,hgt)} ${p(0,-d,hgt)} ${p(0,-d,0)}" fill="${c[1]}"/>`+
   `<polygon points="${p(0,0,0)} ${p(0,0,hgt)} ${p(-w,0,hgt)} ${p(-w,0,0)}" fill="${c[2]}"/>`+
   `<polygon points="${p(0,0,hgt)} ${p(-w,0,hgt)} ${p(-w,-d,hgt)} ${p(0,-d,hgt)}" fill="${c[0]}"/>`;
 }
 // Windows on the left (long) face, drawn with the same isometric projection as the box.
 function windows(x,y,w,hgt,lit){
  const p=(a,z)=>`${(x-a*0.87).toFixed(1)},${(y-a*0.5-z).toFixed(1)}`;let o='';
  for(let z=10;z+12<hgt;z+=20)for(let a=10;a+10<w;a+=18)o+=`<polygon points="${p(a,z)} ${p(a+8,z)} ${p(a+8,z+10)} ${p(a,z+10)}" fill="${lit?'#ffe9a8':'#0b2018'}" opacity="${lit?.85:.55}"/>`;
  return o}

 function data(){
  const d={};
  try{const info=E.seasonInfo(s),op=info.finished?null:E.next(s);
   d.arena=op?'vs '+team(op.id):info.finished?'Temporada encerrada':'—';
   d.trophies=(info.archives||[]).filter(a=>a.champion===s.team).length;
   d.round=info.finished?'Encerrada':info.phase==='playoffs'?'Playoffs':`Rodada ${info.round}/${info.total}`;}catch(e){}
  d.unread=E.inboxUnread?E.inboxUnread(s):0;
  try{d.offers=E.sponsorInfo?E.sponsorInfo(s).offers.length:0}catch(e){d.offers=0}
  d.lineup=E.lineup(s).length;d.roster=(s.roster||[]).length;
  d.cards=(s.cards||[]).length||0;
  return d;
 }

 const C={green:['#3e8f63','#245a3e','#1a4530'],gold:['#d9b45a','#9a7a30','#7a5f22'],teal:['#4fb6a6','#2b7469','#1f5a51'],slate:['#5d7f74','#36524a','#2a413b'],red:['#c9566a','#8a3242','#6c2633'],violet:['#8f7ad6','#5a4a9a','#463a7a']};
 const B=[
  {id:'roster',name:'Gaming House',sub:d=>`${d.lineup}/5 titulares · ${d.roster} no elenco`,x:310,y:265,w:110,dd:70,h:70,c:C.green},
  {id:'draft',name:'Sala de scrims',sub:()=>'Escalação, táticas e partida',x:470,y:330,w:90,dd:60,h:44,c:C.teal},
  {id:'arena',name:'DOM Arena',sub:d=>d.arena,x:700,y:240,w:150,dd:100,h:84,c:C.gold,crest:true},
  {id:'pickban',name:'Centro de análise',sub:()=>'Draft alternado e counters',x:470,y:180,w:80,dd:56,h:52,c:C.violet},
  {id:'inbox',name:'Escritório do técnico',sub:d=>d.unread?`${d.unread} mensagem(ns) nova(s)`:'Caixa de entrada em dia',x:230,y:420,w:80,dd:56,h:40,c:C.slate,badge:d=>d.unread},
  {id:'sponsors',name:'Diretoria',sub:d=>d.offers?`${d.offers} proposta(s) de patrocínio`:'Patrocínios e reputação',x:880,y:380,w:96,dd:60,h:60,c:C.slate,badge:d=>d.offers},
  {id:'league',name:'Sala de troféus',sub:d=>`${d.round} · ${d.trophies} título(s)`,x:640,y:450,w:70,dd:50,h:36,c:C.gold},
  {id:'market',name:'Departamento de mercado',sub:()=>'Contratações e propostas',x:430,y:480,w:76,dd:52,h:34,c:C.red},
  {id:'cards',name:'Loja e coleção',sub:()=>'Ultimate Team',x:960,y:250,w:66,dd:46,h:32,c:C.violet}
 ].filter(b=>nav.some(n=>n[0]===b.id));

 views.complex=function(){
  const d=data(),hr=new Date().getHours(),night=hr<6||hr>=19,dusk=!night&&(hr>=17||hr<8);
  const sky=night?['#05110c','#0a1f17']:dusk?['#2b2a1a','#173426']:['#14402c','#1d5a3d'];
  let trees='';{let n=20261202;const r=()=>(n=(Math.imul(n,1664525)+1013904223)>>>0)/4294967296;
   for(let k=0;k<70;k++){const x=40+r()*1120,y=90+r()*470;if(B.some(b=>Math.abs(b.x-x)<b.w&&Math.abs(b.y-y)<b.dd+30))continue;trees+=`<g transform="translate(${x.toFixed(0)} ${y.toFixed(0)})"><ellipse cx="0" cy="6" rx="9" ry="3" fill="#0006"/><circle r="${(6+r()*6).toFixed(1)}" cy="-4" fill="${night?'#123526':'#2f7a4f'}"/></g>`}}
  const map=`<svg class="cx-map ${night?'night':''}" viewBox="0 0 1200 600" role="img" aria-label="Mapa do complexo do clube">
   <defs><linearGradient id="cxSky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${sky[0]}"/><stop offset="1" stop-color="${sky[1]}"/></linearGradient>
   <radialGradient id="cxGlow"><stop offset="0" stop-color="#e7c46d" stop-opacity=".55"/><stop offset="1" stop-color="#e7c46d" stop-opacity="0"/></radialGradient></defs>
   <rect width="1200" height="600" fill="url(#cxSky)"/>
   <path d="M120 300 L600 60 L1100 310 L600 580 Z" fill="${night?'#0c2a1d':'#2a6b45'}" stroke="#ffffff14"/>
   <path d="M300 250 L470 330 L700 240 M470 330 L640 450 M200 400 L470 330 L880 380 M400 470 L470 330 M560 170 L700 240 L960 250" stroke="${night?'#2c4a3d':'#cfc3a0'}" stroke-width="10" stroke-linecap="round" opacity=".55" fill="none"/>
   <circle cx="560" cy="330" r="34" fill="url(#cxGlow)"/>
   ${trees}
   ${[...B].sort((a,b)=>a.y-b.y).map(b=>{const cx=b.x+(b.dd-b.w)*0.435,cy=b.y-(b.w+b.dd)*0.25;return `<g class="cx-b" data-a="go" data-id="${b.id}" tabindex="0" role="button" aria-label="${h(b.name)}: ${h(b.sub(d))}">
    <ellipse cx="${cx}" cy="${cy+6}" rx="${(b.w+b.dd)*0.55}" ry="${(b.w+b.dd)*0.24}" fill="#0004"/>
    ${box(b.x,b.y,b.w,b.dd,b.h,b.c)}${windows(b.x,b.y,b.w,b.h,night||dusk)}
    ${b.crest?`<g transform="translate(${cx} ${cy-b.h-20})"><circle r="16" fill="#0b1a13" stroke="#e7c46d" stroke-width="2"/><text y="6" text-anchor="middle" font-weight="900" font-size="16" fill="#d2fb76">D</text></g>`:''}</g>`}).join('')}
   ${B.map(b=>{const badge=b.badge?b.badge(d):0,lx=b.x+(b.dd-b.w)*0.435,ly=b.y+24;return `<g class="cx-b cx-lab" data-a="go" data-id="${b.id}" aria-hidden="true">
    <g class="cx-label" transform="translate(${lx} ${ly})"><rect x="-86" y="-14" width="172" height="34" rx="8"/><text y="0" text-anchor="middle" class="t">${h(b.name)}</text><text y="13" text-anchor="middle" class="s">${h(b.sub(d)).slice(0,34)}</text></g>
    ${badge?`<g transform="translate(${lx+82} ${ly-14})"><circle r="11" fill="#e7c46d"/><text y="4" text-anchor="middle" font-size="12" font-weight="800" fill="#1a1405">${badge}</text></g>`:''}</g>`}).join('')}
  </svg>`;
  const list=B.map(b=>`<button class="cx-card" data-a="go" data-id="${b.id}"><span class="cx-sw" style="background:${b.c[0]}"></span><b>${h(b.name)}</b><small>${h(b.sub(d))}</small></button>`).join('');
  return `<section class="panel cx-panel"><div class="cx-head"><div><div class="eyebrow">Complexo ${h(team(s.team))}</div><h3>Seu clube</h3></div><span class="muted">${night?'Noite':dusk?'Entardecer':'Dia'} · ilustração original · clique em um prédio ou use os atalhos</span></div>${map}</section>
   <section class="cx-list">${list}</section>`;
 };
 document.addEventListener('keydown',e=>{const g=e.target.closest&&e.target.closest('.cx-b');if(!g||(e.key!=='Enter'&&e.key!==' '))return;e.preventDefault();go(g.dataset.id)});
})();
