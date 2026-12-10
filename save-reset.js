'use strict';
/* Save reset (owner decision 2026-12-10): a career saved by an OLDER game version is not migrated and not kept. It is discarded in every layer
   (localStorage, the IndexedDB mirror and the reinforced save) so it cannot come back, a new career opens, and the player reads ONE notice and
   clicks "Entendi". Tampered or invalid saves do NOT come here: they keep going through sanitize / the -backup-invalido copy (Lote S).
   Only keys of this game's save are touched (prefix = the save key); settings, terms acceptance and everything else stay. */
(function(g){
 const FLAG=k=>k+'-aviso-reinicio',MSG='Esta atualização reinicia as carreiras salvas.';
 // pure: which localStorage keys belong to the save (the key itself, :meta, :backup:*, -backup-*, -versao-mais-nova, the notice flag)
 const ownKeys=(keys,store)=>keys.filter(k=>k===store||k.startsWith(store+':')||k.startsWith(store+'-'));
 function purgeIdb(idb,dbName,osName,store){return new Promise(ok=>{try{const r=idb.open(dbName);r.onerror=()=>ok(0);r.onupgradeneeded=()=>{try{r.transaction.abort()}catch(e){}ok(0)};
   r.onsuccess=()=>{const d=r.result;if(!d.objectStoreNames.contains(osName)){d.close();return ok(0)}const t=d.transaction(osName,'readwrite'),st=t.objectStore(osName),q=st.getAllKeys();let n=0;
    q.onsuccess=()=>{for(const k of q.result||[])if(typeof k==='string'&&(k===store||k.startsWith(store+':')||k.startsWith(store+'-'))){st.delete(k);n++}};t.oncomplete=()=>{d.close();ok(n)};t.onerror=t.onabort=()=>{d.close();ok(n)}}}catch(e){ok(0)}})}
 function discard(store,env){
  const ls=(env&&env.localStorage)||g.localStorage,idb=(env&&env.indexedDB)||g.indexedDB;let removed=0;
  try{const keys=[];for(let i=0;i<ls.length;i++)keys.push(ls.key(i));for(const k of ownKeys(keys,store)){ls.removeItem(k);removed++}}catch(e){}
  try{ls.setItem(FLAG(store),'1')}catch(e){}
  const done=idb?Promise.all([purgeIdb(idb,'nexus-store','kv',store),purgeIdb(idb,'nexus-save-v2','saves',store)]):Promise.resolve([0,0]);
  return {removed,done};
 }
 function notice(store,doc){
  const d=doc||g.document;if(!d||!d.body||d.getElementById('saveResetNotice'))return null;
  const o=d.createElement('div');o.id='saveResetNotice';o.className='dm-reset-bk';o.setAttribute('role','dialog');o.setAttribute('aria-modal','true');o.setAttribute('aria-labelledby','saveResetTitle');
  o.innerHTML='<div class="dm-reset-box"><h2 id="saveResetTitle">'+MSG+'</h2><p>Mudamos o jogo de um jeito que não permite abrir carreiras antigas. Sua carreira anterior não pôde ser aberta e foi removida deste navegador. Uma carreira nova está pronta para você começar. Obrigado por testar o DOM Esports Manager.</p><button type="button" class="primary" data-reset-ok="1">Entendi</button></div>';
  o.querySelector('button').addEventListener('click',()=>{try{g.localStorage.removeItem(FLAG(store))}catch(e){}o.remove()});
  d.body.appendChild(o);o.querySelector('button').focus();return o;
 }
 function show(store){try{if(g.localStorage.getItem(FLAG(store))==='1')return notice(store)}catch(e){}return null}
 g.NexusSaveReset={MSG,FLAG,ownKeys,purgeIdb,discard,notice,show};
 // the app reads the save while loading; once the page is ready, show the notice that discard() left behind
 if(g.document&&g.document.body){const t=()=>{try{if(g.NEXUS_SAVE_KEY)show(g.NEXUS_SAVE_KEY)}catch(e){}};if(g.document.readyState!=='complete')g.document.addEventListener('DOMContentLoaded',t);else setTimeout(t,0)}
})(typeof window!=='undefined'?window:globalThis);
