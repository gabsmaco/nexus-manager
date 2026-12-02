/* Club campus, v2: original pixel-art map drawn in code (8 px tiles, no image files) with the DOM Arena at the
   centre, a ring road and eleven buildings. Pan (drag), zoom (buttons or wheel), centre and focus. Selecting a
   building opens a side panel without leaving the map: real data from the save, the existing action, and a light
   pixel interior (shop and museum animated). Anything not simulated by the engine is marked as unavailable.
   Pedestrians and cars are decorative only (labelled as such): CSS animation, never touching RNG or the save,
   capped in number, paused off screen or in a hidden tab, still with reduced motion or the light mode.
   Lighting follows the device clock (cosmetic). A plain list of shortcuts sits under the map. */
(function(){
 'use strict';
 const views=window.NEXUS_VIEWS=window.NEXUS_VIEWS||{};
 nav.splice(Math.max(0,nav.findIndex(x=>x[0]==='home'))+1,0,['complex','⌂  Complexo do clube']);
 const T=8,W=112,H=70,MW=W*T,MH=H*T;
 const has=id=>nav.some(n=>n[0]===id);
 let sel=null,view={z:1,cx:MW/2,cy:MH/2},light=(()=>{try{return localStorage.getItem('dom-campus-light')==='1'}catch(e){return false}})();

 function data(){
  const d={};let info=null;
  try{info=E.seasonInfo(s);const op=info.finished?null:E.next(s);d.arena=op?'vs '+team(op.id):info.finished?'Temporada encerrada':'—';
   d.archives=info.archives||[];d.trophies=d.archives.filter(a=>a.champion===s.team).length;d.seasons=d.archives.length+1;
   d.round=info.finished?'Encerrada':info.phase==='playoffs'?'Playoffs':`Rodada ${info.round}/${info.total}`;
   const st=info.standings||[];d.pos=st.findIndex(x=>x.id===s.team)+1;}catch(e){d.archives=[];d.trophies=0;d.seasons=1}
  d.unread=E.inboxUnread?E.inboxUnread(s):0;
  d.offers=Array.isArray(s.sponsors?.offers)?s.sponsors.offers.length:0; // raw read: viewing the map never changes the save
  d.active=Array.isArray(s.sponsors?.active)?s.sponsors.active.length:0;
  d.lineup=E.lineup(s).length;d.roster=(s.roster||[]).length;d.cards=(s.cards||[]).length||0;
  const xs=(s.roster||[]).map(id=>Number(s.edits?.[id]?.fatigue)||0);d.fatigue=xs.length?Math.round(xs.reduce((a,b)=>a+b,0)/xs.length):0;d.tired=xs.filter(x=>x>=55).length;
  d.staff=Object.values(s.staff?.hired||{}).length;d.talks=(s.talks?.list||[]).filter(t=>['club','player','ready'].includes(t.stage)).length;
  d.money=s.money;
  return d;
 }
 const C={green:['#3f9a62','#2b6e45','#d9d2bd','#a9a290','#d2fb76'],gold:['#d6a93f','#9c7426','#e8dfc6','#b5ab90','#ffe08a'],teal:['#3aa59a','#267067','#d6dccf','#a3ab9d','#8ff0e3'],
  slate:['#5f7d8c','#425866','#dcd6c8','#aaa495','#cfe3ee'],red:['#c4505f','#8c3341','#e2d8c8','#b0a693','#ffb3bd'],violet:['#8a6fd1','#5f4a9a','#ddd6e6','#aaa2b6','#d9ccff'],
  white:['#c9d6dc','#93a3ab','#eef0ea','#bfc2ba','#ffffff'],brown:['#a0704a','#6e4a2f','#e6dccb','#b3a993','#ffd7a8']};
 const fmt=n=>'R$ '+Math.round(n||0).toLocaleString('pt-BR');
 // key: building; go: existing screen; scene: interior kind; info: honest lines from the save.
 const B=[
  {key:'house',go:'roster',name:'Gaming House',x:4,y:4,w:18,h:12,c:C.green,scene:'desks',sub:d=>`${d.lineup}/5 titulares · ${d.roster} no elenco`,info:d=>[['Titulares',`${d.lineup}/5`],['Elenco',d.roster]],act:'Abrir elenco'},
  {key:'coach',go:'staff',name:'Casa do treinador',x:25,y:6,w:10,h:9,c:C.brown,scene:'desks',sub:d=>d.staff?`${d.staff} na comissão`:'Comissão e simulação',info:d=>[['Comissão contratada',d.staff],['Treino',s.delegation?.areas?.training==='staff'?'Delegado':'Você decide']],act:'Comissão e simulação'},
  {key:'analysis',go:'pickban',name:'Centro de análise',x:38,y:4,w:14,h:11,c:C.violet,scene:'screens',sub:()=>'Draft alternado e counters',info:()=>[['Ferramenta','Draft alternado com análise de counters']],act:'Abrir draft'},
  {key:'scrims',go:'pickban',name:'Sala de scrims',x:60,y:4,w:14,h:11,c:C.teal,scene:'screens',sub:()=>'Escalação, táticas e partida',info:d=>[['Próxima partida',d.arena]],act:'Preparar partida'},
  {key:'board',go:'sponsors',name:'Sede e diretoria',x:80,y:3,w:15,h:13,c:C.slate,scene:'desks',sub:d=>d.offers?`${d.offers} proposta(s) de patrocínio`:'Patrocínios e reputação',badge:d=>d.offers,info:d=>[['Propostas abertas',d.offers],['Contratos ativos',d.active],['Saldo',s.sandbox?'∞':fmt(d.money)]],act:'Patrocínios'},
  {key:'press',go:'inbox',name:'Imprensa',x:98,y:5,w:11,h:10,c:C.white,scene:'desks',sub:d=>d.unread?`${d.unread} mensagem(ns) nova(s)`:'Entrevistas pela caixa de mensagens',badge:d=>d.unread,info:d=>[['Mensagens novas',d.unread],['Feed de imprensa','Indisponível: ainda não simulado (NEXUS Social)']],act:'Abrir mensagens'},
  {key:'office',go:'inbox',name:'Escritório do técnico',x:4,y:22,w:12,h:9,c:C.slate,scene:'desks',sub:d=>d.unread?`${d.unread} nova(s)`:'Caixa de entrada em dia',info:d=>[['Mensagens novas',d.unread]],act:'Caixa de entrada'},
  {key:'clinic',go:'roster',name:'Clínica',x:19,y:22,w:11,h:9,c:C.white,scene:'clinic',sub:d=>`Cansaço médio ${d.fatigue}`,info:d=>[['Cansaço médio do elenco',d.fatigue],['Jogadores cansados (≥ 55)',d.tired],['Lesões','Indisponível: não simuladas pelo motor']],act:'Ver elenco'},
  {key:'market',go:'market',name:'Departamento de mercado',x:84,y:22,w:13,h:10,c:C.red,scene:'desks',sub:d=>d.talks?`${d.talks} negociação(ões) aberta(s)`:'Contratações e propostas',badge:d=>d.talks,info:d=>[['Negociações abertas',d.talks],['Olheiros','Indisponível: ainda não simulados']],act:'Abrir mercado'},
  {key:'shop',go:'cards',name:'Loja oficial',x:4,y:46,w:15,h:11,c:C.violet,scene:'shop',sub:d=>`${d.cards} cartas na coleção`,info:d=>[['Cartas na coleção',d.cards],['Moedas virtuais',s.sandbox?'∞':(s.coins||0).toLocaleString('pt-BR')],['Receita, estoque e vendas','Indisponível: a loja ainda não é simulada'],['Compras reais','Não existem']],act:'Ultimate Team'},
  {key:'museum',go:'league',name:'Museu do clube',x:33,y:56,w:17,h:11,c:C.gold,scene:'museum',sub:d=>`${d.trophies} título(s) · ${d.seasons} temporada(s)`,info:d=>[['Títulos conquistados',d.trophies],['Temporadas disputadas',d.seasons],['Campanha atual',`${s.wins}V ${s.losses}D${d.pos?' · '+d.pos+'º':''}`],['Expansão do museu','Indisponível: ainda não simulada']],act:'Ver temporada'},
  {key:'arena',go:'arena',name:'DOM Arena',x:42,y:24,w:28,h:18,c:C.gold,arena:true,scene:null,sub:d=>d.arena,info:d=>[['Próxima partida',d.arena],['Fase',d.round]],act:'Abrir DOM Arena'}
 ].filter(b=>has(b.go));

 const R=(x,y,w,h,f,extra='')=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${f}"${extra}/>`;
 function rng(n){return ()=>(n=(Math.imul(n,1664525)+1013904223)>>>0)/4294967296}
 // Ring road around the arena block plus four spokes to the edges.
 const RING={x:36,y:19,w:40,h:29};
 const road=(tx,ty)=>{const r=RING,inRing=tx>=r.x&&tx<r.x+r.w&&ty>=r.y&&ty<r.y+r.h,inner=tx>=r.x+4&&tx<r.x+r.w-4&&ty>=r.y+4&&ty<r.y+r.h-4;
  return (inRing&&!inner)||((ty>=32&&ty<36)&&(tx<r.x||tx>=r.x+r.w))||((tx>=54&&tx<58)&&(ty<r.y||ty>=r.y+r.h))};
 const busy=(tx,ty,pad=1)=>B.some(b=>tx>=b.x-pad&&tx<b.x+b.w+pad&&ty>=b.y-pad&&ty<b.y+b.h+pad+2);
 function ground(night){
  const g=night?['#123a27','#0f3121','#174630']:['#3f8f4f','#367f45','#4a9c58'];let o=R(0,0,MW,MH,g[0]);
  const r=rng(77);for(let i=0;i<900;i++){const x=Math.floor(r()*W*4),y=Math.floor(r()*H*4);o+=R(x*2,y*2,2,2,r()<.5?g[1]:g[2])}
  const side=night?'#4a5550':'#b9b6a6',asph=night?'#1d2422':'#3b4340',dash=night?'#8a8a6a':'#e8e2b0',q=RING;
  // sidewalks then asphalt: ring, horizontal spokes, vertical spokes
  o+=R((q.x-1)*T,(q.y-1)*T,(q.w+2)*T,(q.h+2)*T,side)+R(q.x*T,q.y*T,q.w*T,q.h*T,asph)+R((q.x+4)*T,(q.y+4)*T,(q.w-8)*T,(q.h-8)*T,side)+R((q.x+5)*T,(q.y+5)*T,(q.w-10)*T,(q.h-10)*T,night?'#14412b':'#3d8a4d');
  o+=R(0,31*T,q.x*T,6*T,side)+R((q.x+q.w)*T,31*T,MW,6*T,side)+R(53*T,0,6*T,q.y*T,side)+R(53*T,(q.y+q.h)*T,6*T,MH,side);
  o+=R(0,32*T,q.x*T,4*T,asph)+R((q.x+q.w)*T,32*T,MW,4*T,asph)+R(54*T,0,4*T,(q.y+1)*T,asph)+R(54*T,(q.y+q.h-1)*T,4*T,MH,asph);
  for(let x=0;x<MW;x+=24){if(x<(q.x-1)*T||x>(q.x+q.w+1)*T)o+=R(x,34*T-1,12,2,dash)}
  for(let y=0;y<MH;y+=24){if(y<(q.y-1)*T||y>(q.y+q.h+1)*T)o+=R(56*T-1,y,2,12,dash)}
  for(let x=q.x*T+8;x<(q.x+q.w)*T-8;x+=24){o+=R(x,(q.y+2)*T-1,12,2,dash)+R(x,(q.y+q.h-2)*T-1,12,2,dash)}
  for(let y=q.y*T+8;y<(q.y+q.h)*T-8;y+=24){o+=R((q.x+2)*T-1,y,2,12,dash)+R((q.x+q.w-2)*T-1,y,2,12,dash)}
  for(let i=0;i<4;i++){o+=R((q.x-4)*T,32*T+i*T+2,3*T,4,'#e8e8e0',' opacity=".75"')+R((q.x+q.w+1)*T,32*T+i*T+2,3*T,4,'#e8e8e0',' opacity=".75"')+R(54*T+i*T+2,(q.y-4)*T,4,3*T,'#e8e8e0',' opacity=".75"')+R(54*T+i*T+2,(q.y+q.h+1)*T,4,3*T,'#e8e8e0',' opacity=".75"')}
  return o;
 }
 function crest(cx,cy,night,k=3){const px=(x,y,c)=>R(cx+x*k,cy+y*k,k,k,c);let o='';
  const shape=['..XXXXX..','.XGGGGGX.','XGGGDGGGX','XGGDDDGGX','XGGDGDGGX','.XGDDDGX.','..XGGGX..','...XXX...'];
  shape.forEach((row,y)=>[...row].forEach((ch,x)=>{if(ch!=='.')o+=px(x,y,ch==='X'?'#e7c46d':ch==='D'?(night?'#bfe86a':'#d2fb76'):'#0b1a13')}));return o}
 function tree(x,y,night,big){const k=big?1.3:1,d=night?['#0d2a1b','#123826','#1a4a32']:['#1f5a35','#2b7a47','#43a55e'];
  return R(x+5*k,y+12*k,3*k,5*k,night?'#3a2a1c':'#6a4a2c')+R(x+1*k,y+15*k,11*k,3*k,'#0004')+R(x+2*k,y+3*k,10*k,10*k,d[0])+R(x+1*k,y+5*k,12*k,6*k,d[0])+R(x+3*k,y+2*k,7*k,8*k,d[1])+R(x+4*k,y+3*k,3*k,3*k,d[2])}
 function lamp(x,y,night,lights){let o=R(x,y,2,16,'#2b3330')+R(x-2,y-2,6,3,'#2b3330');if(night)lights.push(`<circle cx="${x+1}" cy="${y+2}" r="18" fill="url(#cxLamp)"/>`+R(x-1,y,4,2,'#ffe7a0'));else o+=R(x-1,y,4,2,'#e8e2b0');return o}
 const SKIN=['#f0c9a0','#c98e62','#8a5a3a','#e3b48c'];
 function person(x,y,c,i=0){return R(x,y,3,3,SKIN[i%4])+R(x-1,y+3,5,5,c)+R(x,y+8,1,3,'#2a2a3a')+R(x+2,y+8,1,3,'#2a2a3a')}
 function car(x,y,c,flip){const g=R(x,y+2,18,7,c)+R(x+(flip?2:3),y,12,4,c)+R(x+5,y+1,8,3,'#9fd3e8')+R(x+2,y+8,4,3,'#111')+R(x+12,y+8,4,3,'#111');return g}
 function building(b,night,lights){
  const x=b.x*T,y=b.y*T,w=b.w*T,h=b.h*T,c=b.c,roofH=Math.round(h*.52),wallY=y+roofH,wallH=h-roofH;let o=R(x+4,y+h,w,6,'#0005');
  o+=R(x,y,w,roofH,c[0])+R(x,y,w,3,'#ffffff40')+R(x,y+roofH-4,w,4,c[1]);
  for(let i=8;i<w-8;i+=16)o+=R(x+i,y+6,8,roofH-14,c[1],' opacity=".35"');
  o+=R(x,wallY,w,wallH,c[2])+R(x+w-6,wallY,6,wallH,c[3]);
  const doorX=x+Math.floor(w/2)-6;o+=R(doorX,y+h-14,12,14,'#3a2e24')+R(doorX+2,y+h-12,8,10,'#5a4636');
  if(night)lights.push(R(doorX+2,y+h-12,8,10,'#ffd77a'));
  for(let wy=wallY+5;wy+8<y+h-16;wy+=12)for(let wx=x+6;wx+8<x+w-6;wx+=14){if(Math.abs(wx+4-(doorX+6))<10&&wy>y+h-28)continue;
   o+=R(wx,wy,8,7,'#22404d')+R(wx,wy,8,2,'#7fb8cc');if(night&&((wx+wy+b.x)%3!==0))lights.push(R(wx,wy,8,7,'#ffe08a',' opacity=".92"'))}
  if(b.key==='clinic')o+=R(x+w-20,y+6,12,4,'#e04a4a')+R(x+w-16,y+2,4,12,'#e04a4a');
  if(b.key==='museum')for(let i=0;i<4;i++)o+=R(x+10+i*(w-28)/3,wallY,6,wallH-2,'#f3ead2')+R(x+9+i*(w-28)/3,wallY,8,3,'#cbbf9f');
  o+=R(doorX-8,y+h-22,28,6,c[4])+R(doorX-8,y+h-22,28,1,'#ffffff80');
  return o;
 }
 function arena(b,night,lights){
  const x=b.x*T,y=b.y*T,w=b.w*T,h=b.h*T,cx=x+w/2,cy=y+h/2,rx=w/2,ry=h/2;let o=R(x+6,y+h-4,w,10,'#0005');
  for(let yy=0;yy<h;yy+=2){const t=(yy+1-ry)/ry,half=Math.round(rx*Math.sqrt(Math.max(0,1-t*t)));if(!half)continue;
   o+=R(cx-half,y+yy,half*2,2,yy<h*.5?'#c99a35':'#a77b25')+R(cx-half+3,y+yy,half*2-6,2,yy%6<3?'#e3dccb':'#cfc6b2');
   if(Math.abs(t)<.62){const ih=Math.round(half*.62*Math.sqrt(Math.max(0,1-(t/.62)**2)));if(ih)o+=R(cx-ih,y+yy,ih*2,2,night?'#1e4d33':'#3fa060')}}
  o+=R(cx-26,cy-6,52,12,'#0b1a13')+R(cx-24,cy-4,48,8,night?'#d2fb76':'#bfe86a');
  if(night){lights.push(R(cx-24,cy-4,48,8,'#d2fb76'));for(const k of [-1,1])lights.push(`<circle cx="${cx+k*rx*.8}" cy="${y+6}" r="26" fill="url(#cxLamp)"/>`)}
  for(const k of [-1,1])o+=R(cx+k*rx*.8-2,y-4,4,14,'#2b3330')+R(cx+k*rx*.8-5,y-6,10,4,'#e8e2b0');
  return o+crest(cx-13,y+h-30,night);
 }
 // Decorative traffic: a few pedestrians on sidewalks and cars on the avenues (CSS animation, capped).
 function traffic(){
  const q=RING,walk=[[2*T,31*T-6,(q.x-4)*T,0,14],[(q.x+q.w+2)*T,37*T+1,(W-q.x-q.w-6)*T,0,16],[53*T-6,2*T,0,(q.y-5)*T,12],[59*T+1,(q.y+q.h+2)*T,0,(H-q.y-q.h-6)*T,13],[(q.x+1)*T,(q.y-1)*T-6,(q.w-4)*T,0,18],[(q.x+2)*T,(q.y+q.h+1)*T+1,(q.w-6)*T,0,17],[(q.x-1)*T-6,(q.y+1)*T,0,(q.h-4)*T,15],[(q.x+q.w+1)*T+1,(q.y+2)*T,0,(q.h-6)*T,14]];
  const cols=['#d2fb76','#3f6fd1','#e86a8a','#e7c46d','#8ff0e3','#ffffff','#c4505f','#9b7be0'];
  const ped=walk.map(([x,y,dx,dy,d],i)=>`<g class="cx-mv cx-walk" style="--dx:${dx}px;--dy:${dy}px;--d:${d}s;--o:${-i*1.7}s">${person(x,y,cols[i],i)}</g>`).join('');
  const cars=[[32*T+3,'#c4505f',22,0],[34*T+2,'#3f6fd1',27,1],[32*T+3,'#e8e2c8',31,0]].map(([y,c,d,back],i)=>`<g class="cx-mv cx-car ${back?'back':''}" style="--d:${d}s;--o:${-i*6}s;--dx:${MW+40}px">${car(-30,y,c)}</g>`).join('');
  return `<g class="cx-traffic" aria-hidden="true">${ped}${cars}</g>`;
 }
 function map(d,night,dusk){
  const lights=[];let deco='';const r=rng(20261202),q=RING;
  for(let k=0;k<140;k++){const tx=Math.floor(r()*W),ty=Math.floor(r()*H);if(busy(tx,ty,1)||road(tx,ty)||(ty>=30&&ty<38)||(tx>=52&&tx<60)||(tx>=q.x-2&&tx<q.x+q.w+2&&ty>=q.y-2&&ty<q.y+q.h+2))continue;deco+=tree(tx*T,ty*T,night,r()<.3)}
  for(let k=0;k<80;k++){const tx=Math.floor(r()*W),ty=Math.floor(r()*H);if(busy(tx,ty,0)||road(tx,ty)||(ty>=30&&ty<38)||(tx>=52&&tx<60))continue;deco+=R(tx*T+2,ty*T+3,3,3,['#e86a8a','#f2d45c','#ffffff','#9b7be0'][k%4])}
  let lot=R(62*T,56*T,22*T,10*T,night?'#2a302d':'#55605a');for(let i=0;i<5;i++)for(let j=0;j<2;j++)lot+=R(63*T+i*34,57*T+j*40,1,28,'#e8e2c8')+(((i+j)%2)?car(65*T+i*34-14,58*T+j*40,['#c4505f','#3f6fd1','#e8e2c8','#2b2b2b','#d6a93f'][i]):'');
  let lamps='';for(let x=3;x<W;x+=11)if(x<q.x-2||x>q.x+q.w+1)lamps+=lamp(x*T,31*T-12,night,lights)+lamp(x*T+4,37*T,night,lights);
  const people=B.filter(b=>!b.arena).map((b,i)=>person(b.x*T+Math.floor(b.w*T/2)+10,(b.y+b.h)*T+4,['#d2fb76','#3f6fd1','#e86a8a','#e7c46d','#8ff0e3','#ffffff','#c4505f','#9b7be0','#f2d45c'][i%9],i)).join('');
  const blds=[...B].sort((a,b)=>a.y+a.h-(b.y+b.h)).map(b=>`<g class="cx-b ${sel===b.key?'on':''}" data-a="cxsel" data-id="${b.key}" tabindex="0" role="button" aria-label="${h(b.name)}: ${h(b.sub(d))}">${b.arena?arena(b,night,lights):building(b,night,lights)}<rect class="cx-hit" x="${b.x*T-2}" y="${b.y*T-2}" width="${b.w*T+4}" height="${b.h*T+8}"/></g>`).join('');
  const labels=B.map(b=>{const badge=b.badge?b.badge(d):0,lx=(b.x+b.w/2)*T,ly=b.arena?(b.y+b.h)*T-50:b.y*T+Math.round(b.h*T*.26),lw=Math.min(132,Math.max(76,b.w*T+8)),sub=b.sub(d).slice(0,32);
   const fit=(txt,px)=>txt.length*px>lw-8?` textLength="${lw-8}" lengthAdjust="spacingAndGlyphs"`:'';
   return `<g class="cx-b cx-lab ${sel===b.key?'on':''}" data-a="cxsel" data-id="${b.key}" aria-hidden="true"><g class="cx-label" transform="translate(${lx} ${ly})"><rect x="${-lw/2}" y="-9" width="${lw}" height="23" rx="2"/><text x="${-(lw-8)/2}" y="1" class="t"${fit(b.name,5.3)}>${h(b.name)}</text><text x="${-(lw-8)/2}" y="10" class="s"${fit(sub,4)}>${h(sub)}</text></g>${badge?`<g transform="translate(${lx+lw/2} ${ly-9})"><rect x="-7" y="-7" width="14" height="14" fill="#e7c46d"/><text y="4" text-anchor="middle" font-size="10" font-weight="800" fill="#1a1405">${badge}</text></g>`:''}</g>`}).join('');
  // Lighting overlays are visual only: they must never take clicks meant for the buildings underneath.
  const shade=night?R(0,0,MW,MH,'#020c14',' opacity=".55" class="cx-shade"'):dusk?R(0,0,MW,MH,'#3a1f0a',' opacity=".18" class="cx-shade"'):'';
  return `<svg id="cxMap" class="cx-map pixel ${night?'night':''}" viewBox="${vb().join(' ')}" shape-rendering="crispEdges" role="img" aria-label="Mapa do campus do clube em pixel art">
   <defs><radialGradient id="cxLamp"><stop offset="0" stop-color="#ffe7a0" stop-opacity=".55"/><stop offset="1" stop-color="#ffe7a0" stop-opacity="0"/></radialGradient></defs>
   ${ground(night)}${lot}${deco}${lamps}${blds}${people}${traffic()}${shade}<g class="cx-lights">${lights.join('')}</g>${labels}</svg>`;
 }
 // ---------- Interiors (pixel, isometric-ish). Animated people are decorative. ----------
 function scene(b,d){
  const S=(x,y,w,h,f,e='')=>R(x,y,w,h,f,e),floor=(c1,c2)=>{let o=S(0,0,240,150,'#1a1410');for(let y=40;y<150;y+=10)for(let x=0;x<240;x+=20)o+=S(x+((y/10)%2)*10,y,20,10,((x/20+y/10)%2)?c1:c2);return o+S(0,0,240,40,'#2b2420')+S(0,38,240,3,'#00000055')};
  const npc=(x,y,c,i,dx,dy,dur)=>`<g class="cx-mv cx-walk" style="--dx:${dx}px;--dy:${dy}px;--d:${dur}s;--o:${-i*1.3}s">${S(x,y,4,4,SKIN[i%4])+S(x-1,y+4,6,6,c)+S(x,y+10,2,3,'#222')+S(x+3,y+10,2,3,'#222')}</g>`;
  let o='';
  if(b.scene==='shop'){
   o=floor('#3a3046','#332a3e');const packs=['#d6a93f','#c9d6dc','#a0704a','#8a6fd1','#d2fb76'];
   for(let i=0;i<4;i++){o+=S(12+i*44,10,36,26,'#4a3a2a')+S(12+i*44,10,36,2,'#6a5440');for(let r=0;r<3;r++)for(let k=0;k<5;k++)o+=S(15+i*44+k*6,13+r*8,4,6,packs[(i+r+k)%5])}
   o+=S(150,70,70,22,'#5a4636')+S(150,70,70,4,'#7a6450')+S(160,62,14,10,'#2b3330')+S(162,64,10,5,'#8ff0e3')+S(196,62,16,10,'#d2fb76')+S(198,64,12,5,'#0b1a13');
   o+=npc(176,78,'#3f6fd1',0,0,0,4)+npc(40,60,'#e86a8a',1,90,20,7)+npc(100,110,'#e7c46d',2,60,-30,6)+npc(20,120,'#8ff0e3',3,120,0,9);
   o+=S(0,140,240,10,'#00000066');
  }else if(b.scene==='museum'){
   o=floor('#4a4232','#423a2c');const n=Math.min(6,d.trophies);
   for(let i=0;i<6;i++){const x=18+i*36;o+=S(x,92,24,30,'#cfc6b2')+S(x,92,24,3,'#ece4cf')+S(x+2,70,20,22,'#9fd3e855')+S(x+2,70,20,1,'#ffffff88');
    if(i<n)o+=S(x+8,76,8,10,'#e7c46d')+S(x+6,74,12,3,'#ffe08a')+S(x+10,86,4,4,'#b58a2a');else o+=S(x+9,82,6,1,'#7d7766')}
   o+=S(12,8,216,26,'#3a2e24')+S(14,10,212,22,'#0b1a13');for(let i=0;i<8;i++)o+=S(20+i*26,14,20,14,i<d.seasons?'#2b6e45':'#1a2a22');
   o+=npc(30,120,'#3f6fd1',0,150,0,10)+npc(200,128,'#e86a8a',1,-120,0,9)+npc(110,116,'#ffffff',2,40,0,5);
  }else if(b.scene==='clinic'){
   o=floor('#cfd8d8','#c2cccc');for(let i=0;i<3;i++)o+=S(20+i*70,60,50,22,'#ffffff')+S(20+i*70,60,12,22,'#9fd3e8')+S(20+i*70,82,50,4,'#8a9a9a');o+=S(180,10,40,24,'#ffffff')+S(196,14,8,16,'#e04a4a')+S(192,18,16,8,'#e04a4a');
  }else if(b.scene==='screens'){
   o=floor('#1d2b33','#18242b');o+=S(20,8,200,30,'#0b1a13');for(let i=0;i<5;i++)o+=S(26+i*39,12,33,22,i===2?'#d2fb76':'#2b6e45');
   for(let i=0;i<5;i++)o+=S(18+i*44,90,36,14,'#3a3f44')+S(24+i*44,80,24,12,'#22404d')+S(26+i*44,82,20,8,'#7fb8cc');
  }else{
   o=floor('#3a2e24','#33281f');for(let i=0;i<4;i++)o+=S(16+i*56,84,44,16,'#6a5440')+S(22+i*56,72,20,12,'#22404d')+S(24+i*56,74,16,8,'#7fb8cc')+S(30+i*56,104,10,8,'#2b2b2b');
   o+=S(16,10,60,24,'#2b6e45')+S(170,12,50,20,'#d6a93f');
  }
  return `<svg class="cx-int" viewBox="0 0 240 150" shape-rendering="crispEdges" aria-hidden="true">${o}</svg>`;
 }
 function panel(d){
  const b=B.find(x=>x.key===sel);
  if(!b)return `<div class="cx-side"><div class="eyebrow">Campus</div><h3>Toque em um prédio</h3><p class="muted">Arraste para mover o mapa, use + e − ou a roda do mouse para aproximar. O painel mostra os dados do prédio sem sair do mapa.</p>
   <ul class="cx-legend"><li><i class="real"></i>Dados reais do seu save</li><li><i class="na"></i>Indisponível: ainda não simulado</li><li><i class="deco"></i>Pedestres e carros: apenas decoração</li></ul></div>`;
  const rows=b.info(d).map(([k,v])=>{const na=/^Indisponível|^Não existem/.test(String(v));return `<li class="${na?'na':''}"><span>${h(k)}</span><b>${h(String(v))}</b></li>`}).join('');
  return `<div class="cx-side"><div class="eyebrow">${h(b.arena?'Arena':'Prédio')}</div><h3>${h(b.name)}</h3>${b.scene?scene(b,d):''}<ul class="cx-info">${rows}</ul>
   <div class="cx-acts">${btn(b.act,'go',b.go,'primary')}${btn('Focar no mapa','cxfocus',b.key,'')}${btn('Fechar','cxsel','','ghost')}</div></div>`;
 }
 // ---------- Pan / zoom ----------
 function vb(){const vw=MW/view.z,vh=MH/view.z;view.cx=Math.max(vw/2,Math.min(MW-vw/2,view.cx));view.cy=Math.max(vh/2,Math.min(MH-vh/2,view.cy));return [view.cx-vw/2,view.cy-vh/2,vw,vh].map(n=>Math.round(n))}
 function apply(){const m=document.getElementById('cxMap');if(m)m.setAttribute('viewBox',vb().join(' '));const z=document.getElementById('cxZoom');if(z)z.textContent=Math.round(view.z*100)+'%'}
 const zoom=(f,cx,cy)=>{view.z=Math.max(1,Math.min(3,view.z*f));if(cx!=null){view.cx=cx;view.cy=cy}apply()};
 const focus=key=>{const b=B.find(x=>x.key===key);if(!b)return;view.z=Math.max(view.z,2);view.cx=(b.x+b.w/2)*T;view.cy=(b.y+b.h/2)*T;apply()};

 views.complex=function(){
  const d=data(),hr=Number.isInteger(window.__domHour)?window.__domHour:new Date().getHours(),// __domHour: test hook for lighting only
  night=hr<6||hr>=19,dusk=!night&&(hr>=17||hr<8);
  const clock=new Date().toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit'});
  const list=B.map(b=>`<button class="cx-card" data-a="go" data-id="${b.go}"><span class="cx-sw" style="background:${b.c[0]}"></span><b>${h(b.name)}</b><small>${h(b.sub(d))}</small></button>`).join('');
  return `<section class="panel cx-panel cx-v4"><div class="cx-head"><div><div class="eyebrow">Campus · ${h(team(s.team))}</div><h1 class="cx-h1">Complexo</h1></div>
    <div class="cx-tools"><span class="cx-clock" title="Hora do aparelho; a iluminação é só visual">${night?'☾':dusk?'◐':'☀'} ${clock}</span>
    <button data-a="cxzoom" data-id="out" aria-label="Afastar">−</button><span id="cxZoom">${Math.round(view.z*100)}%</span><button data-a="cxzoom" data-id="in" aria-label="Aproximar">+</button>
    <button data-a="cxzoom" data-id="reset" aria-label="Centralizar">⌖</button><button data-a="cxlight" class="${light?'on':''}" title="Modo leve: sem animações decorativas">Modo leve</button></div></div>
    <div class="cx-wrap ${light?'still':''}"><div class="cx-stage">${map(d,night,dusk)}</div>${panel(d)}</div></section>
   <section class="cx-list">${list}</section>`;
 };
 // Clicks: select (not navigate), zoom, focus, light mode. Drag-to-pan suppresses the click that ends it.
 let drag=null,dragged=false;
 document.addEventListener('click',e=>{const b=e.target.closest('[data-a]');if(!b)return;const a=b.dataset.a,id=b.dataset.id;
  if(!/^cx/.test(a))return;e.stopImmediatePropagation();
  if(a==='cxsel'){if(dragged){dragged=false;return}sel=id&&sel!==id?id:id?sel===id?null:id:null;render();return}
  if(a==='cxzoom'){if(id==='in')zoom(1.4);else if(id==='out')zoom(1/1.4);else{view={z:1,cx:MW/2,cy:MH/2};apply()}return}
  if(a==='cxfocus'){focus(id);return}
  if(a==='cxlight'){light=!light;try{localStorage.setItem('dom-campus-light',light?'1':'0')}catch(err){}render()}
 },true);
 document.addEventListener('pointerdown',e=>{const m=e.target.closest&&e.target.closest('#cxMap');if(!m||e.button!==0)return;const r=m.getBoundingClientRect();drag={x:e.clientX,y:e.clientY,cx:view.cx,cy:view.cy,k:(MW/view.z)/r.width};dragged=false});
 document.addEventListener('pointermove',e=>{if(!drag)return;const dx=e.clientX-drag.x,dy=e.clientY-drag.y;if(Math.abs(dx)+Math.abs(dy)>5)dragged=true;if(!dragged||view.z<=1)return;view.cx=drag.cx-dx*drag.k;view.cy=drag.cy-dy*drag.k;apply()});
 document.addEventListener('pointerup',()=>{drag=null;setTimeout(()=>{dragged=false},0)});
 document.addEventListener('wheel',e=>{const m=e.target.closest&&e.target.closest('#cxMap');if(!m)return;e.preventDefault();const r=m.getBoundingClientRect(),[x0,y0,vw,vh]=vb();zoom(e.deltaY<0?1.2:1/1.2,x0+(e.clientX-r.left)/r.width*vw,y0+(e.clientY-r.top)/r.height*vh)},{passive:false});
 document.addEventListener('keydown',e=>{const g=e.target.closest&&e.target.closest('.cx-b');if(!g||(e.key!=='Enter'&&e.key!==' '))return;e.preventDefault();sel=g.dataset.id;render()});
 // Pause decorative animation off screen or in a hidden tab.
 const pause=()=>{const w=document.querySelector('.cx-wrap');if(!w)return;const r=w.getBoundingClientRect(),off=document.hidden||r.bottom<0||r.top>innerHeight;w.classList.toggle('paused',off)};
 document.addEventListener('visibilitychange',pause);addEventListener('scroll',pause,{passive:true});
 const prev=render;render=function(){prev();if(page==='complex'){apply();pause()}};
 window.DomComplex={selected:()=>sel,zoom:()=>view.z,buildings:()=>B.map(b=>b.key)};
})();
