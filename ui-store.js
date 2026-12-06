/* Browser wiring for NEXUS Store: localStorage primary + IndexedDB mirror, startup recovery, backups before
   migration/import/reset/restore, visible save failures, and a backups panel in Configurações.
   Every write path (autosave included) goes through the per-save Web Lock via saveLocked()/transact();
   save() returns a promise for the confirmation bound to that operation/revision. */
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
 let warned=false,list=[],lastText=null;
 // Startup integrity: if the stored text does not match its meta hash (and is not the exact previous text
 // named by a pending intent), recover() refuses it. That refused state must never be re-saved under a
 // fresh meta by the boot render/autosave; the store refuses too. Only replacing the state object
 // (import, new career, restore, adoption from another tab) may overwrite it, via replaceRefused.
 const refusedRef=(()=>{try{const raw0=localStorage.getItem(store),m=JSON.parse(localStorage.getItem(store+':meta')||'null');
  if(raw0&&m&&m.hash&&!(m.size===raw0.length&&m.hash===L.hash(raw0))&&!(m.prevHash&&m.prevSize===raw0.length&&m.prevHash===L.hash(raw0)))return s}catch(e){}return null})();

 // Saves go through the store lock. A failure is shown once per streak instead of being swallowed.
 // The snapshot text is taken at call time; confirmation (op/seq/hash) refers to exactly that snapshot.
 save=function(){
  // re-snapshot inside the lock: an autosave queued behind a transaction must not overwrite it with a stale copy
  let text=null;const snap=()=>text=JSON.stringify(s);
  const settled=st.saveLocked?st.saveLocked(store,snap,refusedRef&&s!==refusedRef?{replaceRefused:true}:undefined)
   :Promise.resolve(st.save(store,JSON.parse(snap()))?{ok:true,where:'primary'}:{ok:false,...st.status()});
  return settled.then(res=>{
   if(res.ok&&res.where==='primary'){warned=false;lastText=text}
   else if(res.ok&&res.where==='mirror'){lastText=text;
    if(!warned){warned=true;toast('Armazenamento principal cheio: progresso guardado na cópia do navegador. Exporte o save em Configurações.')}}
   else if(res.where==='conflict'){if(!warned){warned=true;
    toast(res.backupError||st.status().backupError?'Este save foi alterado em outra aba e NÃO foi possível guardar o progresso desta aba ('+(res.backupError||st.status().backupError)+'). Não recarregue: exporte o save em Configurações para não perdê-lo.':'Este save foi alterado em outra aba. O progresso desta aba foi guardado nas cópias de segurança (Configurações). Recarregue a página para continuar do save mais recente.')}}
   else if(res.where==='refused'){if(!warned){warned=true;toast('Save recusado por integridade (hash incompatível): nada foi gravado. Restaure uma cópia em Configurações ou importe um save.')}}
   else if(!warned){warned=true;toast('Não foi possível salvar: armazenamento cheio. Exporte o save em Configurações.')}
   return res;
  },err=>{if(!warned){warned=true;toast('Não foi possível salvar ('+(err&&err.message||err)+'). Exporte o save em Configurações.')}return {ok:false,where:'none',error:String(err&&err.message||err)}});
 };
 const saveBtn=document.getElementById('save');if(saveBtn)saveBtn.onclick=async()=>{const res=await save();toast(res&&res.ok?'Carreira salva localmente':'Falha ao salvar')}; // app.js treated the promise as boolean
 const refresh=()=>st.backups(store).then(b=>{list=b;if(page==='settings')render()}).catch(()=>{});
 const backup=label=>st.backup(store,label,JSON.stringify(s)).catch(()=>{});// manual snapshot only
 // Before import/reset: the original action runs only after the backup is confirmed; on failure it does not run.
 const guarded=async(label,el,go)=>{try{await st.backup(store,label,JSON.stringify(s));el.dataset.stbOk='1';try{go()}finally{delete el.dataset.stbOk}}
  catch(err){toast('Não foi possível guardar a cópia de segurança; nada foi alterado ('+(err&&err.message||err)+')')}};

 // Startup: back up the stored save exactly as it was, before this session's migrations are written over it,
 // then take the mirror if it is newer than the primary or the primary is unreadable.
 const raw=localStorage.getItem(store);
 (raw?st.backup(store,'Ao abrir o jogo (antes de migrações)',raw):Promise.resolve()).catch(()=>{})
  .then(()=>st.recover(store)).then(r=>{
   if(refusedRef&&r&&!r.state){warned=true;toast('Save recusado por integridade (hash incompatível) e sem cópia válida: nada será gravado sobre ele. Restaure uma cópia em Configurações ou importe um save.');return}
   if(!(r&&r.from==='mirror'))return;
   // DBA audit 7444065409 P1.2: the primary is replaced only after its backup is confirmed, and the message reports
   // what really happened (the save is read back and compared), never "recovered" on an unverified write
   return (raw?st.backup(store,'Principal substituído na recuperação',raw):Promise.resolve()).then(async()=>{
    s=r.state;s.auto=false;const res=await save();let back=null;try{back=JSON.parse(localStorage.getItem(store)||'null')}catch(e){}
    render();toast(res.ok&&back&&back.team===s.team?'Save recuperado da cópia mais recente do navegador (conferido)':'Recuperação não confirmada: o save anterior foi preservado no backup; exporte o save em Configurações')},
    ()=>toast('Recuperação adiada: não foi possível guardar o backup do save atual, que continua como está'))
  }).catch(()=>{}).then(()=>{if(lastText===null)try{lastText=JSON.stringify(s)}catch(e){}}).then(refresh);// nothing played yet: the opened state is the reference

 // Another tab of the same save wrote: warn right away (the next save here would be refused as a conflict).
 // If this tab has no unsaved progress, nothing can be lost: it follows the newer save at once (the usual case of a
 // second tab opened by mistake and closed). With unsaved progress it keeps the refuse + backup + warning path.
 window.addEventListener('storage',async e=>{if(e.key!==st.metaKey(store))return;let m=null;try{m=JSON.parse(e.newValue||'')}catch(x){}
  if(!(m&&m.writer&&m.writer!==st.writer))return;
  // never adopt on the event alone: the committed text must match the event meta hash/size under the lock
  // (an intent meta whose text has not landed yet is refused here; the final meta event follows)
  const verified=st.verifyCommitted?await st.verifyCommitted(store,m).catch(()=>null):null;
  if(!verified)return;
  let clean=false;try{clean=lastText!==null&&JSON.stringify(s)===lastText}catch(x){}
  const next=valid(verified.state)?verified.state:null;
  try{window.NexusStoreUI.lastEvent={clean,valid:!!next,ref:lastText!==null,dirty:clean?[]:window.NexusStoreUI.dirtyKeys(),seq:verified.seq,hash:verified.hash}}catch(x){}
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
   const current=JSON.stringify(s);let x=null;st.readBackup(store,id).then(t=>{x=t;if(!valid(x))throw new Error('cópia inválida ou corrompida');return st.backup(store,'Antes de restaurar',current,{keep:[id]})}).then(async()=>{stop();const prev=s;s=x;s.auto=false;const res=await save();if(res.ok){toast('Cópia restaurada');refresh();render()}else{s=prev;toast('Restauração não gravada ('+(res.error||res.where)+'); a carreira atual continua aberta. Exporte o save em Configurações.')}}).catch(err=>toast('Restauração cancelada: '+(err&&err.message||err)+'; a carreira atual não foi alterada'))}
  else if(a==='stbdl')st.readBackup(store,id).then(x=>{if(!x)return;const u=URL.createObjectURL(new Blob([JSON.stringify(x)],{type:'application/json'})),l=document.createElement('a');l.href=u;l.download='DOM_SAVE_'+id.split('-')[0]+'.json';l.click();setTimeout(()=>URL.revokeObjectURL(u),1000)});
 },true);

 function panel(){
  const stt=st.status(),meta=(()=>{try{return JSON.parse(localStorage.getItem(store+':meta')||'{}')}catch(e){return {}}})();
  const state=stt.ok?`<span class="stb-ok">● Salvo</span>`:`<span class="stb-bad">● ${stt.where==='mirror'?'Só na cópia do navegador':stt.where==='mirror-pending'?'Guardando na cópia do navegador…':'Não salvo'} (${h(stt.error||'erro')})</span>`;
  return `<section class="panel" id="storePanel"><div class="eyebrow">Armazenamento</div><h3>Saves e cópias de segurança</h3>
   <p>${state} ${meta.at?`· último save ${when(meta.at)} · ${fmtKB(meta.size||0)}`:''} · ${mirror?'cópia espelhada no navegador (IndexedDB)':'sem IndexedDB: só armazenamento principal'}</p>
   <p class="muted">Cópias automáticas ao abrir o jogo, antes de importar, reiniciar ou restaurar. Guardamos as ${L.MAX_BACKUPS} mais recentes, só neste navegador.</p>
   <ul class="stb-list">${list.length?list.map(b=>`<li><b>${h(b.label)}</b><span>${when(b.at)} · ${fmtKB(b.size)}</span>${btn('Restaurar','stbrestore',b.id,'')}${btn('Baixar','stbdl',b.id,'ghost')}</li>`).join(''):'<li class="muted">Nenhuma cópia ainda.</li>'}</ul>
   ${btn('Fazer cópia agora','stbsnap','','')}</section>`;
 }
 const previous=render;
 render=function(){previous();if(page!=='settings')return;const v=document.getElementById('view');if(v&&!document.getElementById('storePanel'))v.insertAdjacentHTML('beforeend',panel())};
})();
