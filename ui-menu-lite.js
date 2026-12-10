/* Staged menu for newcomers (plan 095-C): while the career is young (fewer than 3 played matches) the menu shows only Central, Elenco, Mercado, Partida,
   Temporada, Ultimate, Mensagens and Configurações; the rest sits behind "Mais". It is only a view of the same menu: every page stays reachable by go(),
   keyboard and the tutorial (which shows everything while it is open). "Mostrar o menu completo" in Configurações turns the staging off for good. */
(function(){
 'use strict';
 if(typeof render!=='function'||typeof s==='undefined')return;
 const CORE=new Set(['home','roster','market','pickban','league','cards','inbox','settings']);
 const KEY='dom-menu-all',SES='dom-menu-more';
 const ls=(k,v)=>{try{if(v===undefined)return localStorage.getItem(k);v===null?localStorage.removeItem(k):localStorage.setItem(k,v)}catch(e){return null}};
 const ss=(k,v)=>{try{if(v===undefined)return sessionStorage.getItem(k);sessionStorage.setItem(k,v)}catch(e){return null}};
 const played=()=>Array.isArray(s.history)?s.history.filter(x=>x&&!x.card).length:0;
 const young=()=>ls(KEY)!=='1'&&ss(SES)!=='1'&&played()<3&&!(window.NexusNewCareer&&window.NexusNewCareer.active());
 function apply(){
  const nav=document.getElementById('nav');if(!nav)return;const lite=young();
  document.body.classList.toggle('menu-lite',lite);
  nav.querySelectorAll('.nav[data-id]').forEach(b=>{if(b.classList.contains('dm-more'))return;if(!CORE.has(b.dataset.id))b.setAttribute('data-more','1');else b.removeAttribute('data-more')});
  nav.querySelectorAll('.dm-group').forEach(g=>g.classList.toggle('dm-empty',lite&&![...g.querySelectorAll('.nav[data-id]')].some(b=>!b.hasAttribute('data-more'))));
  let m=nav.querySelector('.dm-more');
  if(lite&&!m){m=document.createElement('button');m.type='button';m.className='nav dm-nav dm-more';m.dataset.a='menumore';m.setAttribute('aria-label','Mais telas do jogo');m.innerHTML='<span>Mais ▾</span>';const gs=[...nav.querySelectorAll('.dm-group:not(.dm-empty)')];(gs[gs.length-1]||nav).appendChild(m)}
  else if(!lite&&m)m.remove();
 }
 const baseRender=render;
 render=function(){const r=baseRender.apply(this,arguments);try{apply()}catch(e){}return r};
 document.addEventListener('click',e=>{const b=e.target.closest&&e.target.closest('[data-a="menumore"]');if(!b)return;e.stopImmediatePropagation();e.preventDefault();ss(SES,'1');apply()},true);
 // Settings: "show the whole menu" (a display preference, not game state)
 const baseSettings=typeof settings==='function'?settings:null;
 if(baseSettings)settings=function(){return baseSettings.apply(this,arguments)+`<section class="panel"><h3>Menu</h3><label><input type="checkbox" id="menuall" ${ls(KEY)==='1'?'checked':''}> Mostrar o menu completo</label><p class="muted">No começo da carreira o menu mostra só o essencial; o resto fica em "Mais". Marque para ver tudo sempre.</p></section>`};
 document.addEventListener('change',e=>{if(e.target&&e.target.id==='menuall'){ls(KEY,e.target.checked?'1':null);apply()}});
 apply();
})();
