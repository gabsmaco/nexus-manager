'use strict';
/* Botão "Apagar todos os saves" nas Configurações.
   Apaga só os dados deste navegador (localStorage, sessionStorage, IndexedDB, caches) e recarrega.
   Não toca em nada online. Confirmação dupla; a segunda exige digitar APAGAR. */
(function(){
  const ID='wipe-panel';
  async function wipe(){
    try{localStorage.clear()}catch(e){}
    try{sessionStorage.clear()}catch(e){}
    try{
      if(indexedDB&&indexedDB.databases){
        const dbs=await indexedDB.databases();
        await Promise.all(dbs.map(d=>new Promise(r=>{
          if(!d.name)return r();
          const q=indexedDB.deleteDatabase(d.name);
          q.onsuccess=q.onerror=q.onblocked=()=>r();
        })));
      }
    }catch(e){}
    try{if(window.caches){const ks=await caches.keys();await Promise.all(ks.map(k=>caches.delete(k)))}}catch(e){}
    try{if(navigator.serviceWorker){const rs=await navigator.serviceWorker.getRegistrations();await Promise.all(rs.map(r=>r.unregister()))}}catch(e){}
  }
  function panel(){
    const s=document.createElement('section');
    s.className='panel';s.id=ID;
    s.innerHTML='<h3>Apagar todos os saves</h3>'
      +'<p class="muted">Apaga carreiras, Ultimate Nexus, cartas e configurações guardadas neste navegador. Não tem volta. Exporte o save antes, se quiser guardar uma cópia.</p>'
      +'<button type="button" class="danger" data-wipe="1">Apagar todos os saves</button>';
    s.querySelector('button').addEventListener('click',async()=>{
      if(!confirm('Apagar TODOS os saves deste navegador? Isso não pode ser desfeito.'))return;
      const t=prompt('Para confirmar, digite APAGAR:');
      if(!t||t.trim().toUpperCase()!=='APAGAR'){alert('Cancelado. Nada foi apagado.');return}
      await wipe();
      location.replace(location.pathname);
    });
    return s;
  }
  function ensure(){
    const v=document.getElementById('view');
    if(!v||document.getElementById(ID))return;
    if(!v.querySelector('#newteam')||!v.querySelector('#sandbox'))return;
    const last=[...v.querySelectorAll(':scope > section.panel')].pop()||v.lastElementChild;
    if(last)last.after(panel());else v.appendChild(panel());
  }
  window.nexusWipeAll=wipe;
  function start(){
    ensure();
    const v=document.getElementById('view');
    if(v)new MutationObserver(ensure).observe(v,{childList:true});
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start);else start();
})();
