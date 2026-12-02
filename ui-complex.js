/* Club complex: original pixel-art campus drawn in code (8 px tiles, no image files). Each building opens an
   existing screen and shows live data from the save; a plain list of shortcuts sits under the map, so the map is
   never required. Lighting follows the device clock (cosmetic only, never game state). Scenery is static: no
   decorative motion. */
(function(){
 'use strict';
 const views=window.NEXUS_VIEWS=window.NEXUS_VIEWS||{};
 nav.splice(Math.max(0,nav.findIndex(x=>x[0]==='home'))+1,0,['complex','⌂  Complexo do clube']);
 const T=8,W=96,H=54; // tile size, map size in tiles (768 x 432 px)

 function data(){
  const d={};
  try{const info=E.seasonInfo(s),op=info.finished?null:E.next(s);
   d.arena=op?'vs '+team(op.id):info.finished?'Temporada encerrada':'—';
   d.trophies=(info.archives||[]).filter(a=>a.champion===s.team).length;
   d.round=info.finished?'Encerrada':info.phase==='playoffs'?'Playoffs':`Rodada ${info.round}/${info.total}`;}catch(e){}
  d.unread=E.inboxUnread?E.inboxUnread(s):0;
  d.offers=Array.isArray(s.sponsors?.offers)?s.sponsors.offers.length:0; // raw read: viewing the map never changes the save
  d.lineup=E.lineup(s).length;d.roster=(s.roster||[]).length;d.cards=(s.cards||[]).length||0;
  return d;
 }
 // Palettes: roof, roof shade, wall, wall shade, accent.
 const C={green:['#3f9a62','#2b6e45','#d9d2bd','#a9a290','#d2fb76'],gold:['#d6a93f','#9c7426','#e8dfc6','#b5ab90','#ffe08a'],teal:['#3aa59a','#267067','#d6dccf','#a3ab9d','#8ff0e3'],
  slate:['#5f7d8c','#425866','#dcd6c8','#aaa495','#cfe3ee'],red:['#c4505f','#8c3341','#e2d8c8','#b0a693','#ffb3bd'],violet:['#8a6fd1','#5f4a9a','#ddd6e6','#aaa2b6','#d9ccff']};
 // Building footprints in tiles.
 const B=[
  {id:'roster',name:'Gaming House',sub:d=>`${d.lineup}/5 titulares · ${d.roster} no elenco`,x:4,y:4,w:17,h:13,c:C.green},
  {id:'inbox',name:'Escritório do técnico',sub:d=>d.unread?`${d.unread} mensagem(ns) nova(s)`:'Caixa de entrada em dia',x:24,y:7,w:11,h:10,c:C.slate,badge:d=>d.unread},
  {id:'cards',name:'Loja e coleção',sub:()=>'Ultimate Team',x:37,y:9,w:8,h:8,c:C.violet},
  {id:'arena',name:'DOM Arena',sub:d=>d.arena,x:55,y:2,w:34,h:21,c:C.gold,arena:true},
  {id:'draft',name:'Sala de scrims',sub:()=>'Escalação, táticas e partida',x:4,y:34,w:14,h:11,c:C.teal},
  {id:'market',name:'Departamento de mercado',sub:()=>'Contratações e propostas',x:21,y:35,w:13,h:10,c:C.red},
  {id:'pickban',name:'Centro de análise',sub:()=>'Draft alternado e counters',x:53,y:34,w:12,h:11,c:C.violet},
  {id:'sponsors',name:'Diretoria',sub:d=>d.offers?`${d.offers} proposta(s) de patrocínio`:'Patrocínios e reputação',x:68,y:33,w:13,h:12,c:C.slate,badge:d=>d.offers},
  {id:'league',name:'Sala de troféus',sub:d=>`${d.round} · ${d.trophies} título(s)`,x:84,y:35,w:9,h:9,c:C.gold}
 ].filter(b=>nav.some(n=>n[0]===b.id));

 const R=(x,y,w,h,f,extra='')=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${f}"${extra}/>`;
 function rng(n){return ()=>(n=(Math.imul(n,1664525)+1013904223)>>>0)/4294967296}
 const inB=(tx,ty,pad=1)=>B.some(b=>tx>=b.x-pad&&tx<b.x+b.w+pad&&ty>=b.y-pad&&ty<b.y+b.h+pad+2);
 const road=(tx,ty)=>(ty>=27&&ty<31)||(tx>=46&&tx<50);

 function ground(night){
  const g=night?['#123a27','#0f3121','#174630']:['#3f8f4f','#367f45','#4a9c58'];let o=R(0,0,W*T,H*T,g[0]);
  const r=rng(77);for(let i=0;i<700;i++){const x=Math.floor(r()*W*4),y=Math.floor(r()*H*4);o+=R(x*2,y*2,2,2,r()<.5?g[1]:g[2])}
  // Roads with sidewalks, centre dashes and crosswalks.
  const side=night?'#4a5550':'#b9b6a6',asph=night?'#1d2422':'#3b4340',dash=night?'#8a8a6a':'#e8e2b0';
  o+=R(0,26*T,W*T,6*T,side)+R(45*T,0,6*T,H*T,side)+R(0,27*T,W*T,4*T,asph)+R(46*T,0,4*T,H*T,asph);
  for(let x=0;x<W*T;x+=24)if(x<44*T||x>51*T)o+=R(x,29*T-1,12,2,dash);
  for(let y=0;y<H*T;y+=24)if(y<25*T||y>32*T)o+=R(48*T-1,y,2,12,dash);
  for(let i=0;i<4;i++){o+=R(42*T,27*T+i*T+2,3*T,4,'#e8e8e0',' opacity=".75"')+R(51*T,27*T+i*T+2,3*T,4,'#e8e8e0',' opacity=".75"')}
  // Central plaza with the DOM crest mosaic.
  o+=R(41*T,21*T,14*T,4*T,side)+R(41*T,32*T,14*T,4*T,side);
  return o;
 }
 function crest(cx,cy,night){const px=(x,y,c)=>R(cx+x*3,cy+y*3,3,3,c);let o='';
  const shape=['..XXXXX..','.XGGGGGX.','XGGGDGGGX','XGGDDDGGX','XGGDGDGGX','.XGDDDGX.','..XGGGX..','...XXX...'];
  shape.forEach((row,y)=>[...row].forEach((ch,x)=>{if(ch!=='.')o+=px(x,y,ch==='X'?'#e7c46d':ch==='D'?(night?'#bfe86a':'#d2fb76'):'#0b1a13')}));return o}
 function tree(x,y,night,big){const k=big?1.3:1,d=night?['#0d2a1b','#123826','#1a4a32']:['#1f5a35','#2b7a47','#43a55e'];
  return R(x+5*k,y+12*k,3*k,5*k,night?'#3a2a1c':'#6a4a2c')+R(x+1*k,y+15*k,11*k,3*k,'#0004')+R(x+2*k,y+3*k,10*k,10*k,d[0])+R(x+1*k,y+5*k,12*k,6*k,d[0])+R(x+3*k,y+2*k,7*k,8*k,d[1])+R(x+4*k,y+3*k,3*k,3*k,d[2])}
 function lamp(x,y,night,lights){let o=R(x,y,2,16,'#2b3330')+R(x-2,y-2,6,3,'#2b3330');if(night)lights.push(`<circle cx="${x+1}" cy="${y+2}" r="18" fill="url(#cxLamp)"/>`+R(x-1,y,4,2,'#ffe7a0'));else o+=R(x-1,y,4,2,'#e8e2b0');return o}
 function person(x,y,c){return R(x,y,3,3,'#f0c9a0')+R(x-1,y+3,5,5,c)+R(x,y+8,1,3,'#2a2a3a')+R(x+2,y+8,1,3,'#2a2a3a')}
 function car(x,y,c){return R(x,y+2,18,7,c)+R(x+3,y,12,4,c)+R(x+5,y+1,8,3,'#9fd3e8')+R(x+2,y+8,4,3,'#111')+R(x+12,y+8,4,3,'#111')}
 function building(b,night,lights,d){
  const x=b.x*T,y=b.y*T,w=b.w*T,h=b.h*T,c=b.c,roofH=Math.round(h*.52),wallY=y+roofH,wallH=h-roofH;let o=R(x+4,y+h,w,6,'#0005');
  o+=R(x,y,w,roofH,c[0])+R(x,y,w,3,'#ffffff40')+R(x,y+roofH-4,w,4,c[1]);
  for(let i=8;i<w-8;i+=16)o+=R(x+i,y+6,8,roofH-14,c[1],' opacity=".35"'); // roof ribs
  o+=R(x,wallY,w,wallH,c[2])+R(x+w-6,wallY,6,wallH,c[3]);
  const doorX=x+Math.floor(w/2)-6;o+=R(doorX,y+h-14,12,14,'#3a2e24')+R(doorX+2,y+h-12,8,10,night?'#ffd77a':'#5a4636');
  if(night)lights.push(R(doorX+2,y+h-12,8,10,'#ffd77a'));
  for(let wy=wallY+5;wy+8<y+h-16;wy+=12)for(let wx=x+6;wx+8<x+w-6;wx+=14){if(Math.abs(wx+4-(doorX+6))<10&&wy>y+h-28)continue;
   o+=R(wx,wy,8,7,'#22404d')+R(wx,wy,8,2,'#7fb8cc');if(night&&((wx+wy+b.x)%3!==0))lights.push(R(wx,wy,8,7,'#ffe08a',' opacity=".92"'))}
  o+=R(doorX-8,y+h-22,28,6,c[4])+R(doorX-8,y+h-22,28,1,'#ffffff80'); // sign plate in the building colour
  return o;
 }
 function arena(b,night,lights){
  const x=b.x*T,y=b.y*T,w=b.w*T,h=b.h*T,cx=x+w/2,cy=y+h/2,rx=w/2,ry=h/2;let o=R(x+6,y+h-4,w,10,'#0005');
  for(let yy=0;yy<h;yy+=2){const t=(yy+1-ry)/ry,half=Math.round(rx*Math.sqrt(Math.max(0,1-t*t)));if(!half)continue;
   const iw=Math.round(half*.62),inner=Math.abs(t)<.62;
   o+=R(cx-half,y+yy,half*2,2,yy<h*.5?'#c99a35':'#a77b25');
   o+=R(cx-half+3,y+yy,half*2-6,2,yy%6<3?'#e3dccb':'#cfc6b2');
   if(inner){const ih=Math.round(iw*Math.sqrt(Math.max(0,1-(t/.62)**2)));if(ih)o+=R(cx-ih,y+yy,ih*2,2,night?'#1e4d33':'#3fa060')}}
  o+=R(cx-26,cy-6,52,12,'#0b1a13')+R(cx-24,cy-4,48,8,night?'#d2fb76':'#bfe86a'); // centre stage / LED wall
  if(night){lights.push(R(cx-24,cy-4,48,8,'#d2fb76'));for(const k of [-1,1])lights.push(`<circle cx="${cx+k*rx*.8}" cy="${y+6}" r="26" fill="url(#cxLamp)"/>`)}
  for(const k of [-1,1])o+=R(cx+k*rx*.8-2,y-4,4,14,'#2b3330')+R(cx+k*rx*.8-5,y-6,10,4,'#e8e2b0');
  o+=crest(cx-13,y+h-30,night);
  return o;
 }
 views.complex=function(){
  const d=data(),hr=new Date().getHours(),night=hr<6||hr>=19,dusk=!night&&(hr>=17||hr<8),lights=[];
  let deco='';const r=rng(20261202);
  for(let k=0;k<90;k++){const tx=Math.floor(r()*W),ty=Math.floor(r()*H);if(inB(tx,ty,1)||road(tx,ty)||(tx>=40&&tx<56&&ty>=20&&ty<37)||(ty>=25&&ty<33)||(tx>=44&&tx<52))continue;deco+=tree(tx*T,ty*T,night,r()<.3)}
  for(let k=0;k<60;k++){const tx=Math.floor(r()*W),ty=Math.floor(r()*H);if(inB(tx,ty,0)||road(tx,ty)||(ty>=25&&ty<33)||(tx>=44&&tx<52))continue;deco+=R(tx*T+2,ty*T+3,3,3,['#e86a8a','#f2d45c','#ffffff','#9b7be0'][k%4])}
  // Parking lot by the arena and lamps along the avenue.
  let lot=R(56*T,24*T-6,30*T,2*T+4,night?'#2a302d':'#55605a');for(let i=0;i<6;i++)lot+=car(57*T+i*40,24*T-4,['#c4505f','#3f6fd1','#e8e2c8','#2b2b2b','#d6a93f','#3aa59a'][i]);
  let lamps='';for(let x=4;x<W;x+=12)if(x<44||x>51)lamps+=lamp(x*T,25*T-10,night,lights)+lamp(x*T+4,32*T,night,lights);
  const people=B.map((b,i)=>person(b.x*T+Math.floor(b.w*T/2)+10,(b.y+b.h)*T+4,['#d2fb76','#3f6fd1','#e86a8a','#e7c46d','#8ff0e3','#ffffff','#c4505f','#9b7be0','#f2d45c'][i%9])).join('');
  const blds=[...B].sort((a,b)=>a.y+a.h-(b.y+b.h)).map(b=>`<g class="cx-b" data-a="go" data-id="${b.id}" tabindex="0" role="button" aria-label="${h(b.name)}: ${h(b.sub(d))}">${b.arena?arena(b,night,lights):building(b,night,lights,d)}<rect class="cx-hit" x="${b.x*T-2}" y="${b.y*T-2}" width="${b.w*T+4}" height="${b.h*T+8}"/></g>`).join('');
  // Labels sit on each roof (buildings never overlap, so labels never do); long text is compressed to fit.
  const labels=B.map(b=>{const badge=b.badge?b.badge(d):0,lx=(b.x+b.w/2)*T,ly=b.arena?(b.y+b.h)*T-50:b.y*T+Math.round(b.h*T*.26),lw=Math.min(132,Math.max(76,b.w*T+8)),sub=b.sub(d).slice(0,32);
   const fit=(txt,px)=>txt.length*px>lw-8?` textLength="${lw-8}" lengthAdjust="spacingAndGlyphs"`:'';
   return `<g class="cx-b cx-lab" data-a="go" data-id="${b.id}" aria-hidden="true"><g class="cx-label" transform="translate(${lx} ${ly})"><rect x="${-lw/2}" y="-9" width="${lw}" height="23" rx="2"/><text x="${-(lw-8)/2}" y="1" class="t"${fit(b.name,5.3)}>${h(b.name)}</text><text x="${-(lw-8)/2}" y="10" class="s"${fit(sub,4)}>${h(sub)}</text></g>${badge?`<g transform="translate(${lx+lw/2} ${ly-9})"><rect x="-7" y="-7" width="14" height="14" fill="#e7c46d"/><text y="4" text-anchor="middle" font-size="10" font-weight="800" fill="#1a1405">${badge}</text></g>`:''}</g>`}).join('');
  const shade=night?R(0,0,W*T,H*T,'#020c14',' opacity=".55"'):dusk?R(0,0,W*T,H*T,'#3a1f0a',' opacity=".18"'):'';
  const map=`<svg class="cx-map pixel ${night?'night':''}" viewBox="0 0 ${W*T} ${H*T}" shape-rendering="crispEdges" role="img" aria-label="Mapa do complexo do clube em pixel art">
   <defs><radialGradient id="cxLamp"><stop offset="0" stop-color="#ffe7a0" stop-opacity=".55"/><stop offset="1" stop-color="#ffe7a0" stop-opacity="0"/></radialGradient></defs>
   ${ground(night)}${crest(44*T+3,21*T+4,night)}${lot}${deco}${lamps}${blds}${people}${shade}<g class="cx-lights">${lights.join('')}</g>${labels}</svg>`;
  const list=B.map(b=>`<button class="cx-card" data-a="go" data-id="${b.id}"><span class="cx-sw" style="background:${b.c[0]}"></span><b>${h(b.name)}</b><small>${h(b.sub(d))}</small></button>`).join('');
  return `<section class="panel cx-panel"><div class="cx-head"><div><div class="eyebrow">Complexo ${h(team(s.team))}</div><h3>Seu clube</h3></div><span class="muted">${night?'Noite':dusk?'Entardecer':'Dia'} · pixel art original · clique em um prédio ou use os atalhos</span></div>${map}</section>
   <section class="cx-list">${list}</section>`;
 };
 document.addEventListener('keydown',e=>{const g=e.target.closest&&e.target.closest('.cx-b');if(!g||(e.key!=='Enter'&&e.key!==' '))return;e.preventDefault();go(g.dataset.id)});
 window.DomComplex={night:h=>h<6||h>=19};
})();
