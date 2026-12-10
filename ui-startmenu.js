/* DOM start menu (queue beta-menu-lobby; 7397457042, 7396740069, Gemini 7397934619, Muse 7398544931):
   one screen with the three modes (Carreira / Modo de Cartas / Salas). Shown once per session on start-up for a
   profile that already has a save (a profile without a save goes straight to the club selector, as before), never
   when the URL carries ?start=… (direct links), and on demand from the DOM brand. ?menu=1 forces it (tests).
   The cards mode name is configurable (window.NEXUS_MODE_NAMES.cards), neutral until the owner decides. */
(function(){"use strict";
 const SEEN='dom-menu-seen',q=new URLSearchParams(location.search);
 const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const cardsName=()=>(window.NEXUS_MODE_NAMES&&window.NEXUS_MODE_NAMES.cards)||'Modo de Cartas';
 const state=()=>{try{return typeof s!=='undefined'&&s&&s.team?s:null}catch(e){return null}};
 const go=v=>{const b=document.querySelector(`#nav button[data-id="${v}"]`);if(b)b.click()};
 function html(){
  const g=state(),club=g?(typeof team==='function'?team(g.team):g.team):'';
  const crest=g&&typeof logo==='function'?logo(g.team):'';
  const info=g&&window.NexusEngine&&NexusEngine.seasonInfo?(()=>{try{const i=NexusEngine.seasonInfo(g);return i.finished?'temporada encerrada':i.phase==='playoffs'?'playoffs':`rodada ${i.round}/${i.total}`}catch(e){return ''}})():'';
  return `<div class="dsm-veil" role="dialog" aria-modal="true" aria-labelledby="smTitle"><div class="dsm-box">
   <header><b id="smTitle">DOM <span>Esports Manager</span></b><small>Escolha como jogar</small></header>
   <div class="dsm-modes">
    <button class="dsm-mode career" data-a="dsmcareer"><i>${crest||'<span class="dsm-ic">◆</span>'}</i><b>Carreira</b><span>${g?`Continuar com ${esc(club)}${info?' · '+esc(info):''}`:'Começar uma carreira'}</span></button>
    <button class="dsm-mode cards" data-a="dsmcards"><i><span class="dsm-ic">▣</span></i><b>${esc(cardsName())}</b><span>cartas originais · protótipo, sem loot box paga</span></button>
    <button class="dsm-mode rooms" data-a="dsmrooms"><i><span class="dsm-ic">${window.NexusIcons?.svg('swap')||''}</span></i><b>Salas</b><span>amistosos entre jogadores · laboratório</span></button>
   </div>
   <footer><button class="dsm-link" data-a="dsmnew">Nova carreira…</button><button class="dsm-link" data-a="dsmclose">Fechar</button></footer>
  </div></div>`;
 }
 function open(){if(document.querySelector('.dsm-veil'))return;const w=document.createElement('div');w.id='domStartMenu';w.innerHTML=html();document.body.append(w);w.querySelector('[data-a="dsmcareer"]')?.focus()}
 function close(){document.getElementById('domStartMenu')?.remove()}
 const isOpen=()=>!!document.querySelector('.dsm-veil');
 document.addEventListener('click',e=>{
  const brand=e.target.closest&&e.target.closest('.dm-brand');
  if(brand&&!isOpen()){e.preventDefault();e.stopImmediatePropagation();open();return}
  const b=e.target.closest&&e.target.closest('[data-a^="dsm"]');if(!b||!b.closest('#domStartMenu'))return;
  e.preventDefault();e.stopImmediatePropagation();const a=b.dataset.a;close();
  if(a==='dsmcareer')go('home');else if(a==='dsmcards')go('cards');else if(a==='dsmrooms')go('rooms');
  else if(a==='dsmnew'){go('settings');setTimeout(()=>document.querySelector('[data-a="reset"]')?.click(),60)}
 },true);
 document.addEventListener('keydown',e=>{if(e.key==='Escape'&&isOpen())close()});
 function boot(){
  let has=false;try{has=typeof store!=='undefined'&&!!localStorage.getItem(store)}catch(e){}
  const forced=q.get('menu')==='1';let seen=false;try{seen=!!sessionStorage.getItem(SEEN)}catch(e){}
  if(forced||(has&&!seen&&!q.has('start')&&state()))open();
  try{sessionStorage.setItem(SEEN,'1')}catch(e){}
 }
 window.DomStartMenu={open,close,isOpen};
 if(document.readyState==='complete')setTimeout(boot,0);else window.addEventListener('load',()=>setTimeout(boot,0));
})();
