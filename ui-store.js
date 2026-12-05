/* Browser wiring for NEXUS Store: localStorage primary + IndexedDB mirror, startup recovery, backups before
   migration/import/reset/restore, visible save failures, and a backups panel in Configurações. */
(function(){
 'use strict';
 if(!window.NexusStoreLib||typeof store==='undefined'||typeof s==='undefined')return;
 const L=window.NexusStoreLib,valid=x=>!!x&&x.v===1&&!!T[x.team]&&Array.isArray(x.roster);
 let mirror=null;try{if(window.indexedDB)mirror=L.idbAdapter(window.indexedDB)}catch(e){mirror=null}
 const st=L.createStore({primary:L.localAdapter(localStorage),mirror,valid});
 window.NexusStore=st;
 // the game state was just read from this slot by app.js: this tab starts from that revision (no blind writes)
 try{st.adopt(store)}catch(e){}
 // diagnostics: top-level keys where the live state differs from the last confirmed save (no values exposed)
 window.NexusStoreUI={dirtyKeys(){try{const a=lastText===null?null:JSON.parse(lastText);if(!a)return null;return Object.keys({...a,...s}).filter(k=>JSON.stringify(a[k])!==JSON.stringify(s[k]))}catch(e){return null}}};
 // Any backup, from here or from the public API, refreshes the panel list.
 {const raw=st.backup;st.backup=(...a)=>raw(...a).then(v=>{refresh();return v})}
 const fmtKB=n=>(n/1024).toFixed(0)+' KB',when=t=>new Date(t).toLocaleString('pt-BR',{dateStyle:'short',timeStyle:'short'});
 let warned=false,list=[],lastText=null,recovering=true,blocked=false,recoveryIssue='';

 // Saves go through the store. A failure is shown once per streak instead of being swallowed.
 save=function(){
  if(recovering||blocked){toast(recovering?'Verificando o save antes de gravar.':'Gravação bloqueada: '+recoveryIssue+' Exporte o save em Configurações e reabra.');return false}
  const ok=st.save(store,s);
  if(ok){warned=false;recoveryIssue='';try{lastText=JSON.stringify(s)}catch(e){lastText=null}}else if(st.status().where==='conflict'){if(!warned){warned=true;
   // store-abas: the other tab's save is kept; this tab's progress becomes a backup (Configurações > cópias)
   // the backup is announced only when it is confirmed (7396389683): on failure the player is told it was NOT kept
   Promise.resolve(st.pending).then(()=>toast(st.status().backupError?'Este save foi alterado em outra aba e NÃO foi possível guardar o progresso desta aba ('+st.status().backupError+'). Não recarregue: exporte o save em Configurações para não perdê-lo.':'Este save foi alterado em outra aba. O progresso desta aba foi guardado nas cópias de segurança (Configurações). Recarregue a página para continuar do save mais recente.'))}}
  else if(!warned){warned=true;const full='Não foi possível salvar: armazenamento cheio. Exporte o save em Configurações.';
   // the mirror copy is announced only after it is confirmed
   if(mirror)Promise.resolve(st.pending).then(()=>toast(st.status().where==='mirror'?'Armazenamento principal cheio: progresso guardado na cópia do navegador. Exporte o save em Configurações.':full));else toast(full)}
  return ok;
 };
 const refresh=()=>st.backups(store).then(b=>{list=b;if(page==='settings')render()}).catch(()=>{});
 const backup=label=>st.backup(store,label,JSON.stringify(s)).catch(e=>toast('Cópia não confirmada: '+String(e?.message||e)));// manual snapshot only
 // Before import/reset: the original action runs only after the backup is confirmed; on failure it does not run.
 const guarded=async(label,el,go)=>{if(recovering||blocked){toast('Ação bloqueada durante a recuperação do save.');return}try{await st.backup(store,label,JSON.stringify(s));el.dataset.stbOk='1';try{go()}finally{delete el.dataset.stbOk}}
  catch(err){toast('Não foi possível guardar a cópia de segurança; nada foi alterado ('+(err&&err.message||err)+')')}};

 // Startup: back up the stored save exactly as it was, before this session's migrations are written over it,
 // then take the mirror if it is newer than the primary or the primary is unreadable.
 const raw=localStorage.getItem(store);
 // Block interactive actions until asynchronous startup recovery has settled. No overwrite if backup failed.
 const startupGuard=e=>{if(recovering){e.preventDefault();e.stopImmediatePropagation();toast('Verificando o save. Aguarde a recuperação.')}};
 for(const name of ['click','change','keydown','submit'])window.addEventListener(name,startupGuard,true);
 window.NexusStoreUI.ready=(async()=>{
  try{
   if(raw)await st.backup(store,'Ao abrir o jogo (antes de migrações)',raw);
   const r=await st.recover(store);
   if(r.from==='blocked'||(r.from==='none'&&raw))throw new Error(r.reason||'nenhuma cópia válida encontrada; arquivo original preservado');
   if(r.from==='mirror'){
    if(localStorage.getItem(store)!==raw)throw new Error('save alterado durante recuperação');
    s=r.state;s.auto=false;recovering=false;
    const ok=save();render();
    if(ok)toast('Save recuperado e gravado no armazenamento principal');
    else{recoveryIssue='Cópia recuperada, mas gravação principal não confirmada. Exporte o save em Configurações.';toast(recoveryIssue)}
   }else if(r.from==='primary'){
    // Adopt the exact recovered state (another tab may have saved since app.js read localStorage).
    s=r.state;s.auto=false;render();
    if(r.torn||r.conflict){recoveryIssue='Foram encontradas revisões divergentes; cópias preservadas. Confira o progresso antes de salvar.';toast(recoveryIssue)}
    else if(r.mirrorError){recoveryIssue='Espelho indisponível: '+r.mirrorError;toast(recoveryIssue)}
   }
  }catch(e){blocked=true;recoveryIssue=String(e?.message||e);toast('Recuperação bloqueada: '+recoveryIssue+'. Exporte o save em Configurações.')}
  finally{recovering=false;for(const name of ['click','change','keydown','submit'])window.removeEventListener(name,startupGuard,true);if(lastText===null)try{lastText=JSON.stringify(s)}catch(e){}await refresh()}
 })();// nothing played yet: the opened state is the reference

 // Another tab of the same save wrote: warn right away (the next save here would be refused as a conflict).
 // If this tab has no unsaved progress, nothing can be lost: it follows the newer save at once (the usual case of a
 // second tab opened by mistake and closed). With unsaved progress it keeps the refuse + backup + warning path.
 window.addEventListener('storage',e=>{if(recovering||blocked||e.key!==st.metaKey(store))return;let m=null;try{m=JSON.parse(e.newValue||'')}catch(x){}
  if(!(m&&m.writer&&m.writer!==st.writer))return;
  let clean=false;try{clean=lastText!==null&&JSON.stringify(s)===lastText}catch(x){}
  const next=(()=>{try{const raw=localStorage.getItem(store)||'',x=JSON.parse(raw);return valid(x)&&(!m.hash||(m.size===raw.length&&m.hash===L.hash(raw)))?x:null}catch(x){return null}})();
  try{window.NexusStoreUI.lastEvent={clean,valid:!!next,ref:lastText!==null,dirty:clean?[]:window.NexusStoreUI.dirtyKeys()}}catch(x){}
  // concurrent write replaced this tab's last confirmed save: keep this tab's progress first; adopt only once kept
  if(st.lostRace(store)){st.keepLost(store,s);Promise.resolve(st.pending).then(()=>{const err=st.status().backupError;
    if(err){toast('Duas abas gravaram este save ao mesmo tempo e NÃO foi possível guardar o progresso desta aba ('+err+'). Não recarregue: exporte o save em Configurações.');return}
    if(next){try{if(typeof stop==='function')stop()}catch(x){}s=next;st.adopt(store);warned=false;render();try{lastText=JSON.stringify(s)}catch(x){lastText=null}}
    toast('Duas abas gravaram este save ao mesmo tempo. O progresso desta aba foi guardado nas cópias de segurança (Configurações) e esta aba passou a seguir o save mais recente.')});return}
  if(clean&&next){try{if(typeof stop==='function')stop()}catch(x){}
   s=next;st.adopt(store);warned=false;render();try{lastText=JSON.stringify(s)}catch(x){lastText=null}// after render-time migrations
   toast('Save atualizado com o progresso feito em outra aba.');return}
  toast('Este save acabou de ser alterado em outra aba. Recarregue para continuar dele; o progresso desta aba será guardado como cópia.')});

 // Before destructive actions: import (file input change) and reset run their own handlers after this capture.
 document.addEventListener('change',e=>{const t=e.target;if(!t||t.id!=='import'||t.dataset.stbOk)return;e.stopImmediatePropagation();guarded('Antes de importar',t,()=>t.dispatchEvent(new Event('change',{bubbles:true})))},true);
 document.addEventListener('click',e=>{const b=e.target.closest('[data-a]');if(!b)return;const a=b.dataset.a;
  if(a==='reset'){if(b.dataset.stbOk)return;e.stopImmediatePropagation();e.preventDefault();guarded('Antes de reiniciar a carreira',b,()=>b.click());return}
  if(!/^stb/.test(a))return;e.stopImmediatePropagation();
  const id=b.dataset.id;
  if(a==='stbsnap')backup('Cópia manual');
  else if(a==='stbrestore'){if(!confirm('Restaurar esta cópia? A carreira atual será guardada antes como cópia.'))return;
   const current=JSON.stringify(s);let x=null;st.readBackup(store,id).then(t=>{x=t;if(!valid(x))throw new Error('cópia inválida ou corrompida');return st.backup(store,'Antes de restaurar',current,{keep:[id]})}).then(()=>{stop();const prev=s;s=x;s.auto=false;if(save()){toast('Cópia restaurada');refresh();render()}else{s=prev;toast('Restauração não gravada ('+(st.status().error||st.status().where)+'); a carreira atual continua aberta. Exporte o save em Configurações.')}}).catch(err=>toast('Restauração cancelada: '+(err&&err.message||err)+'; a carreira atual não foi alterada'))}
  else if(a==='stbdl')st.readBackup(store,id).then(x=>{if(!x)return;const u=URL.createObjectURL(new Blob([JSON.stringify(x)],{type:'application/json'})),l=document.createElement('a');l.href=u;l.download='DOM_SAVE_'+id.split('-')[0]+'.json';l.click();setTimeout(()=>URL.revokeObjectURL(u),1000)});
 },true);

 function panel(){
  const stt=st.status(),meta=(()=>{try{return JSON.parse(localStorage.getItem(store+':meta')||'{}')}catch(e){return {}}})();
  const state=recovering?'<span class="stb-bad">Verificando save…</span>':blocked?'<span class="stb-bad">Gravação bloqueada</span>':stt.ok?`<span class="stb-ok">● Salvo</span>`:`<span class="stb-bad">● ${stt.where==='mirror'?'Só na cópia do navegador':stt.where==='mirror-pending'?'Guardando na cópia do navegador…':'Não salvo'} (${h(stt.error||'erro')})</span>`;
  return `<section class="panel" id="storePanel"><div class="eyebrow">Armazenamento</div><h3>Saves e cópias de segurança</h3>
   <p>${state} ${meta.at?`· último save ${when(meta.at)} · ${fmtKB(meta.size||0)}`:''} · ${mirror?'cópia espelhada no navegador (IndexedDB)':'sem IndexedDB: só armazenamento principal'}</p>
   ${recoveryIssue?`<p class="muted" role="alert">${h(recoveryIssue)}</p>`:''}
   <p class="muted">Cópias automáticas ao abrir o jogo, antes de importar, reiniciar ou restaurar. Guardamos as ${L.MAX_BACKUPS} mais recentes, só neste navegador.</p>
   <ul class="stb-list">${list.length?list.map(b=>`<li><b>${h(b.label)}</b><span>${when(b.at)} · ${fmtKB(b.size)}</span>${btn('Restaurar','stbrestore',b.id,'')}${btn('Baixar','stbdl',b.id,'ghost')}</li>`).join(''):'<li class="muted">Nenhuma cópia ainda.</li>'}</ul>
   ${btn('Fazer cópia agora','stbsnap','','')}</section>`;
 }
 const previous=render;
 render=function(){previous();if(page!=='settings')return;const v=document.getElementById('view');if(v&&!document.getElementById('storePanel'))v.insertAdjacentHTML('beforeend',panel())};
})();
