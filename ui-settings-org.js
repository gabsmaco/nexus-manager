'use strict';
/* Configurações organizadas: cada painel vira uma seção que abre e fecha ao clicar no título.
   Abertas por padrão: Conta e Nova carreira. O estado vive só na página (volta ao padrão ao recarregar). */
(function(){
  const open=new Map(),DEF=/^(conta|nova carreira)$/i;
  function title(s){const h=s.querySelector(':scope > h3, :scope > h2');return h?h.textContent.trim():''}
  function apply(s,k){const o=open.has(k)?open.get(k):DEF.test(k);s.classList.toggle('org-closed',!o);const h=s.querySelector(':scope > h3, :scope > h2');if(h)h.setAttribute('aria-expanded',String(o))}
  function ensure(){
    const v=document.getElementById('view');
    if(!v||!v.querySelector('#newteam')||!v.querySelector('#sandbox'))return;
    v.querySelectorAll(':scope > section.panel').forEach(s=>{
      const h=s.querySelector(':scope > h3, :scope > h2');if(!h)return;
      const k=title(s);
      if(!s.classList.contains('org')){
        s.classList.add('org');h.classList.add('org-h');h.tabIndex=0;h.setAttribute('role','button');
        const tg=()=>{const o=s.classList.contains('org-closed');open.set(k,o);apply(s,k)};
        h.addEventListener('click',tg);
        h.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();tg()}});
      }
      apply(s,k);
    });
  }
  function start(){
    ensure();
    const v=document.getElementById('view');
    if(v)new MutationObserver(ensure).observe(v,{childList:true});
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start);else start();
})();
