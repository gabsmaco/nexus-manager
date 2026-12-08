/* DOM Esports Manager — global shell: brand, grouped navigation, match context bar and keyboard shortcuts.
   Wraps render() from app.js/premium.js; it never touches game state. Internal names (NexusEngine,
   localStorage keys, page ids) stay unchanged so saves keep working. */
(function(){
 'use strict';
 const BRAND='DOM Esports Manager',SLOGAN='Toda lenda começa com um sonho.',DEDICATION='Dedicado ao meu filho, DOM.';
 document.title=BRAND;
 const GROUPS=[
  ['Carreira',['home','complex','inbox','roster','market','crew','sponsors']],
  ['Competição',['staff','pickban','arena','league']],
  ['Ultimate Nexus',['cards','rooms']],
  ['Desafios',['challenges']],
  ['Sistema',['settings']]];
 const LABEL={challenges:'Desafio semanal',home:'Central',staff:'Delegar e avançar',complex:'Complexo',inbox:'Mensagens',roster:'Elenco',market:'Mercado',crew:'Comissão técnica',sponsors:'Patrocínios',draft:'Partida',pickban:'Partida',arena:'DOM Arena',league:'Temporada',cards:'Ultimate Nexus',rooms:'Salas',settings:'Configurações'};
 const HINT={challenges:'Um cenário por semana, reproduzível por código; sem ranking',home:'Visão geral do clube',staff:'Delegar à comissão e simular semanas, meses ou anos',complex:'Mapa do clube com atalhos',inbox:'Diretoria, comissão, comercial e mercado',roster:'Jogadores, contratos e escalação',market:'Contratações e propostas',crew:'Treinadores e analistas: base real e contratações',sponsors:'Patrocínios, reputação e evolução',draft:'Escalação, táticas e partida',pickban:'Pré-jogo, draft, partida ao vivo e pós-jogo',arena:'Replays das partidas já disputadas',league:'Tabela, calendário e playoffs',cards:'Coleção e desafios',rooms:'Lobby, salas e amistosos entre amigos',settings:'Saves e preferências'};
 // Original mark: geometric crown over a "D" monogram inside a faceted shield.
 const MARK=`<svg class="dm-mark" viewBox="0 0 64 64" aria-hidden="true"><defs><linearGradient id="dmG" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#eb939f"/><stop offset="1" stop-color="#ae3949"/></linearGradient><linearGradient id="dmS" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2a2223"/><stop offset="1" stop-color="#100d0e"/></linearGradient></defs><path d="M32 6 54 14v18c0 13-9 22-22 27C19 54 10 45 10 32V14Z" fill="url(#dmS)" stroke="url(#dmG)" stroke-width="2.4"/><path d="m20 15 5 5 7-8 7 8 5-5-2 9H22Z" fill="url(#dmG)"/><path d="M24 28h8.5c6.4 0 10.5 4.2 10.5 10s-4.1 10-10.5 10H24Zm5.4 4.6v10.8h3c3.3 0 5.3-2 5.3-5.4s-2-5.4-5.3-5.4Z" fill="#d2fb76"/></svg>`;

 const order=()=>{const ids=nav.map(x=>x[0]),seen=new Set(),out=[];
  for(const [g,list] of GROUPS){const items=list.filter(id=>ids.includes(id));items.forEach(id=>seen.add(id));out.push([g,items])}
  const rest=ids.filter(id=>!seen.has(id));if(rest.length)out[0][1].push(...rest);
  return out.filter(([,items])=>items.length)};
 const flat=()=>order().flatMap(([,items])=>items);
 const P_={home:'M4 11l8-7 8 7M6 10v10h4v-6h4v6h4V10',complex:'M3 20h18M5 20V9l5-3v14M10 20V4l9 4v12M13 10h3M13 14h3',inbox:'M4 6h16v12H4zM4 7l8 6 8-6',
  roster:'M9 11a3.5 3.5 0 100-7 3.5 3.5 0 000 7zM2.5 20c.6-3.6 3.3-6 6.5-6s5.9 2.4 6.5 6M16 4.5a3.3 3.3 0 010 6.3M18.5 14.5c1.6.9 2.7 2.9 3 5.5',
  market:'M4 8h13l-3-3M20 16H7l3 3',sponsors:'M12 3l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.4 6.8 19.1l1-5.8L3.5 9.2l5.9-.9z',
  staff:'M5 5l7 7-7 7zM13 5l7 7-7 7z',crew:'M12 10a3.5 3.5 0 100-7 3.5 3.5 0 000 7zM5 21c.7-4 3.5-6.5 7-6.5s6.3 2.5 7 6.5M9 17l3 2 3-2',draft:'M5 21V4M5 4h11l-2 4 2 4H5',pickban:'M4 20L15 9M15 9l2-5 3 3-5 2M20 20L9 9M9 9L7 4 4 7l5 2M6 15l3 3M18 15l-3 3',
  arena:'M12 21a9 9 0 100-18 9 9 0 000 18zM12 16a4 4 0 100-8 4 4 0 000 8zM12 3v5M12 16v5',league:'M8 4h8v5a4 4 0 01-8 0zM8 6H5a3 3 0 003 4M16 6h3a3 3 0 01-3 4M12 13v4M8 20h8',
  cards:'M8 4h11v15H8zM5 7v13h11',rooms:'M3 20V9l9-5 9 5v11M9 20v-6h6v6',challenges:'M12 3l2.6 5.6 6.1.7-4.5 4.2 1.2 6L12 16.6 6.6 19.5l1.2-6L3.3 9.3l6.1-.7z',settings:'M12 15a3 3 0 100-6 3 3 0 000 6zM12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M5.3 18.7l2.1-2.1M16.6 7.4l2.1-2.1'};
 P_.pickban=P_.draft;
 const glyph=id=>`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">${P_[id]?`<path d="${P_[id]}"/>`:'<circle cx="12" cy="12" r="3"/>'}</svg>`;
 // Collapsed rail (icons only) keeps the content wide; the choice is a local display preference, not game state.
 let collapsed=(()=>{try{return localStorage.getItem('dom-nav-collapsed')==='1'}catch(e){return false}})();
 const applyCollapse=()=>document.body.classList.toggle('dm-collapsed',collapsed);
 const label=id=>LABEL[id]||(nav.find(x=>x[0]===id)?.[1]||id).split(/\s{2,}/).pop();

 function sidebar(){
  let n=0;
  return order().map(([g,items])=>`<div class="dm-group"><div class="dm-group-title">${h(g)}</div>${items.map(id=>{n++;const on=page===id;
   return `<button class="nav dm-nav ${on?'active':''}" data-a="go" data-id="${h(id)}" title="${h(label(id))} — ${h(HINT[id]||'')} (tecla ${n<10?n:'—'})" aria-label="${h(label(id))}" ${on?'aria-current="page"':''}><i aria-hidden="true">${glyph(id)}</i><span>${h(label(id))}</span>${id==='inbox'&&E.inboxUnread&&E.inboxUnread(s)?`<b class="dm-badge">${E.inboxUnread(s)}</b>`:''}${n<10?`<kbd>${n}</kbd>`:''}</button>`}).join('')}</div>`).join('');
 }

 // Top bar v3: the club leads (crest + name), then season stats in condensed caps, cash, and one gold PLAY action
 // that opens the unified match flow.
 function context(){
  try{
   const info=E.seasonInfo(s),op=info.finished?null:E.next(s),date=E.gameDate?E.gameDate(s):null;
   const when=date?date.toLocaleDateString('pt-BR',{day:'2-digit',month:'short'}).replace('.',''):'Dia '+s.day;
   const st=info.standings||[],pos=st.findIndex(x=>x.id===s.team)+1;
   const ini=String(team(s.team)).replace(/[^\p{L}\p{N} ]/gu,'').trim().split(/\s+/).map(w=>w[0]).join('').slice(0,2).toUpperCase();
   const crest=logo(s.team)||`<span class="dm-crest">${h(ini)}</span>`;
   const m=Number(s.money)||0,cash=s.sandbox?'∞':Math.abs(m)>=1e6?'R$ '+(m/1e6).toFixed(2).replace('.',',')+' mi':'R$ '+Math.round(m/1e3)+' mil';
   const phase=info.finished?'Encerrada':info.phase==='playoffs'?'Playoffs':`${info.round}/${info.total}`;
   const full=['top','jungle','mid','adc','sup'].every(r=>s.lineup&&s.lineup[r]);
   // an incomplete lineup never shows an active "Jogar": the call to action leads to the squad instead (GEMINI-REVIEW DOM-VISUAL-02)
   const go=info.finished?btn('Nova temporada','go','league','dm-cta'):full?btn('▷  Jogar','go','pickban','dm-cta'):btn('Completar escalação','go','roster','dm-cta dm-cta-fix');
   return `<div class="dm-club">${crest}<div><button class="club-link" data-a="clubsheet" data-id="${h(s.team)}" title="Ficha do clube"><b>${team(s.team)}</b></button><small>${h(info.region||'')}${pos?' · '+pos+'º':''} · ${h(when)}</small></div></div>
    <div class="dm-stats"><span><em>Temporada</em><b>${info.number}</b></span><span><em>Rodada</em><b>${h(phase)}</b></span>${op?`<span class="dm-op"><em>Próximo</em><b>${team(op.id)}</b></span>`:''}</div>
    <div class="dm-cash"><em>Caixa</em><b>${cash}</b></div>${go}`;
  }catch(e){return ''}
 }
 function shell(){
  const top=document.querySelector('.topbar');if(!top)return;
  if(!top.dataset.dm){top.dataset.dm='1';
   top.innerHTML=`<div class="dm-brand">${MARK}<div><b>DOM</b><span>Esports Manager</span></div></div><div id="dmContext" class="dm-context"></div><div class="dm-tools"><button class="dm-help" data-a="dmhelp" title="Atalhos de teclado (?)" aria-label="Atalhos de teclado">?</button></div><div id="topnav" hidden></div>`;
   const side=document.querySelector('aside');
   if(side){side.querySelector('.brand')?.remove();const foot=side.querySelector('.sidefoot');
    // V4: horizontal navigation; the dedication moves to the page footer (discreet, always visible).
    document.body.classList.add('dm-h');
    const pf=document.querySelector('main>footer');if(pf&&!pf.querySelector('.dm-dedication'))pf.insertAdjacentHTML('afterbegin',`<span class="dm-dedication" title="${h(SLOGAN)}"><b class="dm-heart" aria-hidden="true">D</b>${h(DEDICATION)}</span> · `);
    if(foot)foot.remove();}
  }
  $('nav').innerHTML=`<button class="dm-collapse" data-a="dmcollapse" aria-label="${collapsed?'Mostrar nomes do menu':'Compactar menu'}" title="${collapsed?'Mostrar nomes do menu':'Compactar menu (só ícones)'}" aria-expanded="${!collapsed}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="${collapsed?'M9 6l6 6-6 6':'M15 6l-6 6 6 6'}"/></svg><span>Compactar</span></button>`+sidebar();applyCollapse();
  navEdges();
  const c=$('dmContext');if(c)c.innerHTML=context();
  const t=$('pageTitle');if(t)t.textContent=label(page);
  const eb=document.querySelector('header .eyebrow');if(eb)eb.textContent=(order().find(([,items])=>items.includes(page))?.[0]||'Carreira')+' · temporada simulada';
  // One title per screen (Gemini redesign-03, accepted): when the view renders its own H1, the shell's eyebrow + H2
  // repeating the menu label are hidden, so 'Complexo' is not read three times; the menu keeps the active item.
  const hd=document.querySelector('main>header');if(hd)hd.classList.toggle('dm-own-h1',!!document.querySelector('#view h1'));
  // One balance on screen (redesign-03 audit, confirmed in Live Demo shot 0009): the top bar already shows Caixa, so the
  // header wallet keeps the money as text (read by tests/browser/smoke.mjs) but shows only the DOM coins.
  const w=$('wallet');if(w&&c&&c.querySelector('.dm-cash')&&!w.querySelector('.dm-w-money')){const t=w.textContent,i=t.lastIndexOf('◈');if(i>0)w.innerHTML='<span class="dm-w-money">'+t.slice(0,i).replace(/[&<>]/g,'')+'</span><span class="dm-w-coins" title="Moedas DOM (simuladas)">'+t.slice(i).replace(/[&<>]/g,'')+'</span>'}
 }

 // Horizontal nav strip (responsiveness, 7368164796): the active item is brought into view, and edge fades show that the
 // strip continues to the left/right. Pure presentation; no state is changed.
 function navEdges(){const side=document.querySelector('aside');if(!side)return;
  const upd=()=>{const max=side.scrollWidth-side.clientWidth;side.classList.toggle('dm-more-l',max>2&&side.scrollLeft>2);side.classList.toggle('dm-more-r',max>2&&side.scrollLeft<max-2)};
  // the strip sticks right under the topbar when the topbar itself stays on screen (DOM-REDESIGN-01, 7397934619: both
  // stuck at top:0 and the strip covered the topbar while scrolling)
  const top=()=>{const tb=document.querySelector('#topbar,.topbar'),p=tb&&getComputedStyle(tb).position;document.documentElement.style.setProperty('--dm-top',(p==='sticky'||p==='fixed')?tb.offsetHeight+'px':'0px')};top();
  if(!side.dataset.dmEdges){side.dataset.dmEdges='1';side.addEventListener('scroll',upd,{passive:true});addEventListener('resize',()=>{top();upd()},{passive:true})}
  const act=side.querySelector('.nav.dm-nav.active');if(act&&side.scrollWidth>side.clientWidth){const l=act.offsetLeft,r=l+act.offsetWidth;if(l<side.scrollLeft||r>side.scrollLeft+side.clientWidth)side.scrollLeft=Math.max(0,l-(side.clientWidth-act.offsetWidth)/2)}
  upd()}
 const previous=render;
 render=function(){previous();shell()};

 function help(){
  const m=$('modal');if(!m)return;const ids=flat();
  m.innerHTML=`<div class="dm-shortcuts"><h3>Atalhos de teclado</h3><ul>${ids.slice(0,9).map((id,i)=>`<li><kbd>${i+1}</kbd>${h(label(id))}</li>`).join('')}<li><kbd>?</kbd>Mostrar atalhos</li><li><kbd>Esc</kbd>Fechar janela</li></ul><button class="primary" data-a="dmclose">Fechar</button></div>`;
  if(!m.open)m.showModal();
 }
 document.addEventListener('click',e=>{const b=e.target.closest('[data-a]');if(!b)return;const a=b.dataset.a;
  if(a==='dmcollapse'){e.stopImmediatePropagation();collapsed=!collapsed;try{localStorage.setItem('dom-nav-collapsed',collapsed?'1':'0')}catch(err){}shell();return}
  if(a!=='dmhelp'&&a!=='dmclose')return;e.stopImmediatePropagation();
  if(a==='dmhelp')help();else $('modal')?.close();},true);
 document.addEventListener('keydown',e=>{
  if(e.ctrlKey||e.metaKey||e.altKey)return;
  const el=document.activeElement,typing=el&&(/^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName)||el.isContentEditable);if(typing)return;
  if($('modal')?.open){if(e.key==='Escape')return;return}
  if(e.key==='?'){e.preventDefault();help();return}
  if(/^[1-9]$/.test(e.key)){const id=flat()[+e.key-1];if(id&&id!==page){e.preventDefault();go(id)}}
 });
 try{shell()}catch(e){}
 window.DomShell={BRAND,SLOGAN,DEDICATION,order,label,collapsed:()=>collapsed};
})();
