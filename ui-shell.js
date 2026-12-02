/* DOM Esports Manager — global shell: brand, grouped navigation, match context bar and keyboard shortcuts.
   Wraps render() from app.js/premium.js; it never touches game state. Internal names (NexusEngine,
   localStorage keys, page ids) stay unchanged so saves keep working. */
(function(){
 'use strict';
 const BRAND='DOM Esports Manager',SLOGAN='Toda lenda começa com um sonho.',DEDICATION='Dedicado ao meu filho, DOM.';
 document.title=BRAND;
 const GROUPS=[
  ['Carreira',['home','complex','inbox','roster','market','sponsors']],
  ['Competição',['staff','draft','pickban','arena','league']],
  ['Ultimate Team',['cards']],
  ['Sistema',['settings']]];
 const LABEL={home:'Central',staff:'Simulação',complex:'Complexo',inbox:'Mensagens',roster:'Elenco',market:'Mercado',sponsors:'Patrocínios',draft:'Partida',pickban:'Draft alternado',arena:'DOM Arena',league:'Temporada',cards:'Ultimate Team',settings:'Configurações'};
 const HINT={home:'Visão geral do clube',staff:'Delegar à comissão e simular semanas, meses ou anos',complex:'Mapa do clube com atalhos',inbox:'Diretoria, comissão, comercial e mercado',roster:'Jogadores, contratos e escalação',market:'Contratações e propostas',sponsors:'Patrocínios, reputação e evolução',draft:'Escalação, táticas e partida',pickban:'Picks e bans alternados',arena:'Partida visual em 2D',league:'Tabela, calendário e playoffs',cards:'Coleção e desafios',settings:'Saves e preferências'};
 // Original mark: geometric crown over a "D" monogram inside a faceted shield.
 const MARK=`<svg class="dm-mark" viewBox="0 0 64 64" aria-hidden="true"><defs><linearGradient id="dmG" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f3d98b"/><stop offset="1" stop-color="#b8892f"/></linearGradient><linearGradient id="dmS" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#14382a"/><stop offset="1" stop-color="#071710"/></linearGradient></defs><path d="M32 6 54 14v18c0 13-9 22-22 27C19 54 10 45 10 32V14Z" fill="url(#dmS)" stroke="url(#dmG)" stroke-width="2.4"/><path d="m20 15 5 5 7-8 7 8 5-5-2 9H22Z" fill="url(#dmG)"/><path d="M24 28h8.5c6.4 0 10.5 4.2 10.5 10s-4.1 10-10.5 10H24Zm5.4 4.6v10.8h3c3.3 0 5.3-2 5.3-5.4s-2-5.4-5.3-5.4Z" fill="#d2fb76"/></svg>`;

 const order=()=>{const ids=nav.map(x=>x[0]),seen=new Set(),out=[];
  for(const [g,list] of GROUPS){const items=list.filter(id=>ids.includes(id));items.forEach(id=>seen.add(id));out.push([g,items])}
  const rest=ids.filter(id=>!seen.has(id));if(rest.length)out[0][1].push(...rest);
  return out.filter(([,items])=>items.length)};
 const flat=()=>order().flatMap(([,items])=>items);
 const glyph=id=>(nav.find(x=>x[0]===id)?.[1]||'').split(/\s{2,}/)[0]||'•';
 const label=id=>LABEL[id]||(nav.find(x=>x[0]===id)?.[1]||id).split(/\s{2,}/).pop();

 function sidebar(){
  let n=0;
  return order().map(([g,items])=>`<div class="dm-group"><div class="dm-group-title">${h(g)}</div>${items.map(id=>{n++;const on=page===id;
   return `<button class="nav dm-nav ${on?'active':''}" data-a="go" data-id="${h(id)}" title="${h(label(id))} — ${h(HINT[id]||'')} (tecla ${n<10?n:'—'})" aria-label="${h(label(id))}" ${on?'aria-current="page"':''}><i aria-hidden="true">${h(glyph(id))}</i><span>${h(label(id))}</span>${id==='inbox'&&E.inboxUnread&&E.inboxUnread(s)?`<b class="dm-badge">${E.inboxUnread(s)}</b>`:''}${n<10?`<kbd>${n}</kbd>`:''}</button>`}).join('')}</div>`).join('');
 }

 function context(){
  try{
   const info=E.seasonInfo(s),op=info.finished?null:E.next(s),date=E.gameDate?E.gameDate(s):null;
   const when=date?date.toLocaleDateString('pt-BR',{day:'2-digit',month:'short'}).replace('.',''):'Dia '+s.day;
   const phase=info.finished?'Temporada encerrada':info.phase==='playoffs'?'Playoffs':`Rodada ${info.round}/${info.total}`;
   const match=op?`<div class="dm-next"><span class="dm-k">Próxima partida</span><div class="dm-vs">${logo(s.team)}<b>${team(s.team)}</b><em>vs</em><b>${team(op.id)}</b>${logo(op.id)}</div></div>`
    :`<div class="dm-next"><span class="dm-k">Calendário</span><div class="dm-vs"><b>${info.finished?'Inicie a próxima temporada':'Sem partida marcada'}</b></div></div>`;
   const go=info.finished?btn('Nova temporada','go','league','primary dm-cta'):btn('Avançar para a partida','go','draft','primary dm-cta');
   return `<div class="dm-date"><span class="dm-k">${h(phase)}</span><b>${h(when)}</b></div>${match}${go}`;
  }catch(e){return ''}
 }

 function shell(){
  const top=document.querySelector('.topbar');if(!top)return;
  if(!top.dataset.dm){top.dataset.dm='1';
   top.innerHTML=`<div class="dm-brand">${MARK}<div><b>DOM</b><span>Esports Manager</span></div></div><div id="dmContext" class="dm-context"></div><div class="dm-tools"><button class="dm-help" data-a="dmhelp" title="Atalhos de teclado (?)" aria-label="Atalhos de teclado">?</button></div><div id="topnav" hidden></div>`;
   const side=document.querySelector('aside');
   if(side){side.querySelector('.brand')?.remove();const foot=side.querySelector('.sidefoot');
    if(foot)foot.outerHTML=`<div class="dm-foot"><p class="dm-slogan">${h(SLOGAN)}</p><p class="dm-dedication">${h(DEDICATION)}</p><small>Projeto independente · avaliações simuladas</small></div>`;}
  }
  $('nav').innerHTML=sidebar();
  const c=$('dmContext');if(c)c.innerHTML=context();
  const t=$('pageTitle');if(t)t.textContent=label(page);
  const eb=document.querySelector('header .eyebrow');if(eb)eb.textContent=(order().find(([,items])=>items.includes(page))?.[0]||'Carreira')+' · temporada simulada';
 }

 const previous=render;
 render=function(){previous();shell()};

 function help(){
  const m=$('modal');if(!m)return;const ids=flat();
  m.innerHTML=`<div class="dm-shortcuts"><h3>Atalhos de teclado</h3><ul>${ids.slice(0,9).map((id,i)=>`<li><kbd>${i+1}</kbd>${h(label(id))}</li>`).join('')}<li><kbd>?</kbd>Mostrar atalhos</li><li><kbd>Esc</kbd>Fechar janela</li></ul><button class="primary" data-a="dmclose">Fechar</button></div>`;
  if(!m.open)m.showModal();
 }
 document.addEventListener('click',e=>{const b=e.target.closest('[data-a]');if(!b)return;const a=b.dataset.a;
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
 window.DomShell={BRAND,SLOGAN,DEDICATION,order,label};
})();
