/* NEXUS Store: one persistence layer for saves, with swappable adapters.
   Measured (tests/bench/persist.mjs, 2 seeds x 20 seasons): JSON stringify <= 6 ms, parse <= 5 ms, save <= 1.25 MB,
   engine ~6 s CPU per season. Storage is not the bottleneck; integrity is. So this layer adds:
   - a primary synchronous slot (localStorage today) plus an asynchronous mirror (IndexedDB in the browser);
   - a monotonic write sequence kept outside the game state, so the save itself (and determinism) is untouched;
   - recovery: if the primary is missing, corrupt or behind the mirror (e.g. quota error), the mirror wins;
   - named backups (before migration on startup, before import, before reset), capped, restorable;
   - failures are reported, never swallowed;
   - several tabs on one save (store-abas, 7388390662 B): each instance remembers the revision it read or wrote; if
     another writer saved after that, a save does not overwrite it (status 'conflict') and this tab's state is kept
     as a backup instead. The meta records size, hash and writer of the text it describes, so a recovery can tell a
     torn pair (text and meta from different writes). Writes go intent-meta (pending+prevSeq+hash) -> text ->
     final meta, so committed vs uncommitted is decidable by hash; save()=false with where:'mirror-pending'
     means outcome unknown until store.pending settles, never "not persisted". Mirror writes never replace a
     newer revision (setIfNewer).
   - Web Locks (navigator.locks, one lock per save key) serialize the whole async transaction across tabs:
     re-read + hash-validate + reconcile primary/mirror, mutate (transact), persist and confirm (mirror included)
     before releasing. Confirmation is bound to its operation id + revision (seq/hash/writer) in the result and
     in status(). Without Web Locks the fallback serializes this tab (per-key queue) and keeps the revision
     conflict detection above for other tabs; it never pretends to be a cross-tab lock. The synchronous save()
     remains for legacy callers; every UI write path goes through saveLocked()/transact().
   Adapters: primary {get(k),set(k,v),remove(k)} sync; mirror {get(k),set(k,v),del(k),keys(prefix)} returning promises.
   Future adapters (SQLite on Desktop, server for official modes) implement the same shape. */
(function(g){
 'use strict';
 const MAX_BACKUPS=5;
 const parse=t=>{try{const x=JSON.parse(t);return x&&typeof x==='object'?x:null}catch(e){return null}};
 function createStore({primary,mirror=null,now=()=>Date.now(),valid=x=>!!x,writer=null,locks=undefined}){
  if(locks===undefined)locks=(g.navigator&&g.navigator.locks&&typeof g.navigator.locks.request==='function')?g.navigator.locks:null;
  // unique per instance (two tabs opened in the same millisecond must differ); not game logic, determinism untouched
  writer=writer||(g.crypto&&g.crypto.randomUUID?g.crypto.randomUUID():String(now())+'.'+(++instances));
  const metaKey=k=>k+':meta',bkKey=(k,id)=>k+':backup:'+id;
  const readMeta=k=>{const m=parse(primary.get(metaKey(k))||'');return m&&Number.isFinite(m.seq)?m:{seq:0}};
  // key -> revision {seq, writer} this instance last read or wrote. Same seq from another writer is another revision:
  // two tabs can both write seq N+1 when one saves between the other's read and write (no cross-tab lock).
  const base=new Map(),rev=m=>({seq:m&&Number.isFinite(m.seq)?m.seq:0,writer:m&&m.writer||null});
  let last={ok:true,where:'primary',error:null},top=0,gen=0,backupErr=null,queue=Promise.resolve(),opSeq=0;// top = highest seq written or seen (monotonic even when the primary meta write fails)
  const chains=new Map(),lockName=k=>'nexus-save:'+k;
  // Fallback serialization (no Web Locks, or the lock request failed before the callback started): one
  // transaction at a time per key in this tab. Cross-tab safety then rests on revision conflict detection.
  function queued(k,fn){const prev=chains.get(k)||Promise.resolve();const run=()=>fn();const p=prev.then(run,run);chains.set(k,p.catch(()=>{}));return p}
  async function withLock(k,fn,opts={}){
   const noLock=()=>{const e=new Error('Web Locks indisponível: exclusão entre abas não comprovada');e.code='no-lock';return e};
   if(!locks){if(opts.requireLock)throw noLock();return queued(k,fn)}
   let started=false;
   try{return await locks.request(lockName(k),async()=>{started=true;return fn()})}
   catch(e){if(started)throw e;if(opts.requireLock)throw noLock();return queued(k,fn)}// lock unavailable/denied before running: treated fallback, never a silent unlocked write; requireLock callers (UT economy) refuse instead
  }
  const hashOk=(meta,text)=>typeof text==='string'&&(!meta||!meta.hash||(meta.size===text.length&&meta.hash===hash(text)));
  // Re-read and reconcile primary x mirror (caller holds the lock). Hash is validated on both sides: a mirror
  // whose text does not match its meta never wins; a pending intent meta only commits when its hash matches.
  async function reconcile(k){
   const raw=primary.get(k),cur=raw&&parse(raw),pm=readMeta(k);
   const m=mirror?await mirror.get(k).catch(()=>null):null,mx=m&&parse(m.text);
   const mirrorOk=!!(mx&&valid(mx)&&hashOk(m.meta,m.text));
   const torn=!!(raw&&pm.hash&&(pm.size!==raw.length||pm.hash!==hash(raw)));
   const prevOk=!!(pm.pending&&pm.prevHash&&raw&&pm.prevSize===raw.length&&pm.prevHash===hash(raw));
   const primaryOk=!!(cur&&valid(cur)&&(hashOk(pm,raw)||prevOk)); // mismatch approved only as the exact previous committed text named by the intent
   const committedSeq=pm.pending&&torn?(Number.isFinite(pm.prevSeq)?pm.prevSeq:Math.max(0,pm.seq-1)):pm.seq;
   top=Math.max(top,pm.seq,m?.meta?.seq||0);
   if(mirrorOk&&(!primaryOk||(m.meta?.seq||0)>committedSeq))
    return {state:mx,text:m.text,from:'mirror',reason:primaryOk?'primary behind mirror':raw?'primary corrupt':'primary missing',torn,meta:m.meta||{seq:0},seq:m.meta?.seq||0,hash:hash(m.text),hashValid:true,primaryMeta:pm,mirrorMeta:m.meta||null,committedSeq};
   return {state:primaryOk?cur:null,text:primaryOk?raw:null,from:primaryOk?'primary':'none',torn,meta:pm,seq:pm.seq,hash:primaryOk?hash(raw):null,
    hashValid:primaryOk,primaryMeta:pm,mirrorMeta:m?.meta||null,committedSeq,...(pm.pending&&!torn?{metaPending:true}:{})};
  }
  const store={
   status:()=>backupErr?{...last,backupError:backupErr}:{...last},
   writer,metaKey,
   // after the player chose to continue from the other tab's save (reload), this instance follows that revision
   adopt(k){base.set(k,rev(readMeta(k)))},
   // 7396892134: another tab read the old revision before this tab's write and wrote the same seq after this tab had
   // already confirmed. This tab's last confirmed write was replaced: true here means it must not adopt silently.
   lostRace(k){const b=base.get(k),cur=readMeta(k);return !!(b&&b.writer===writer&&cur.writer&&cur.writer!==writer&&cur.seq<=b.seq)},
   // keeps this tab's progress in the conflict slot (same path as a refused save); later saves stay refused until adopt
   keepLost(k,state){const cur=readMeta(k);base.set(k,{seq:cur.seq,writer:'(corrida perdida)'});return refuse(k,JSON.stringify(state),cur,'outra aba gravou ao mesmo tempo')},
   lockMode:locks?'web':'fallback',withLock,lockName,
   // Hash-validated committed revision, without adopting it: storage-event adoption must pass through here.
   // An expected meta (from the event) must match seq/writer/hash of what is actually committed.
   async verifyCommitted(k,expected=null){return withLock(k,async()=>{const r=await reconcile(k);
    if(!r.state||!r.hashValid)return null;
    if(expected&&(r.seq!==expected.seq||(r.meta.writer||null)!==(expected.writer||null)||(expected.hash&&r.hash!==expected.hash)))return null;
    return {state:r.state,text:r.text,from:r.from,seq:r.seq,hash:r.hash,writer:r.meta.writer||null,torn:r.torn}})},
   // Async locked save of a state object or its exact JSON text. Resolves with the confirmation bound to this
   // operation: {ok,where,op,seq,hash,writer}; ok means confirmed in primary and/or mirror, never assumed.
   saveLocked(k,state,opts={}){return withLock(k,()=>writeLocked(k,typeof state==='function'?state():typeof state==='string'?state:JSON.stringify(state),opts))}, // function state is re-snapshotted inside the lock, after any queued transaction commits
   // Locked read-modify-write: fn receives a draft of the committed state (re-read under the lock, so a second
   // tab disputing the same reward sees it already paid) and mutates it. On non-persistence the result carries
   // the committed state, so the caller restores it and no coins/cards are lost or duplicated.
   transact(k,fn,opts={}){return withLock(k,async()=>{
    const r=await reconcile(k);
    if(!r.state)return {ok:false,where:'none',error:'save não encontrado ou inválido',state:null,result:null,seq:r.seq};
    base.set(k,rev(r.meta));
    const draft=parse(r.text);let result;
    try{result=await fn(draft)}catch(e){return {ok:false,where:'none',error:String(e&&e.message||e),state:parse(r.text),result:null,seq:r.seq,hash:r.hash}}
    const text=JSON.stringify(draft);
    if(text===r.text){await reconcileSlots(k,r);return {ok:true,where:r.from,unchanged:true,state:draft,result,seq:r.seq,hash:r.hash,writer:r.meta.writer||null}}
    const w=await writeLocked(k,text);
    return w.ok?{...w,state:draft,result}:{...w,state:parse(r.text),result};
   },opts).catch(e=>{if(e&&e.code==='no-lock')return {ok:false,where:'no-lock',error:e.message,state:null,result:null};throw e})},
   // Synchronous save: returns true when the primary slot holds this exact state.
   save(k,state){
    const text=JSON.stringify(state),cur=readMeta(k);
    // refused: another tab saved since this one read, or a blind write over an existing save (never read/adopted)
    const b=base.get(k),stale=b?(cur.seq>b.seq&&cur.writer!==writer)||(cur.seq===b.seq&&(cur.writer||null)!==b.writer):cur.seq>0&&primary.get(k)!==null;
    if(stale)return refuse(k,text,cur,b?'outra aba salvou este save':'save existente não foi lido por esta aba');
    // identical to what is stored (e.g. a tab saving right after adopting the other tab's save): nothing to write.
    // Writing it again under a new seq made two clean tabs adopt each other's identical saves forever (ping-pong).
    if(cur.seq>0&&primary.get(k)===text){base.set(k,rev(cur));last={ok:true,where:'primary',error:null,unchanged:true};return true}
    backupErr=null;
    const meta={seq:(top=Math.max(top,cur.seq)+1),at:now(),size:text.length,hash:hash(text),writer},my=++gen,op=writer+':'+(++opSeq);base.set(k,rev(meta));
    let ok=true,error=null,metaPending=false;
    // Intent meta first (pending+prevSeq+hash): a failure before the text leaves the old pair readable as the
    // committed revision; a failure after the text is distinguishable by hash match (committed, meta pending)
    // from a text that never landed (hash mismatch, uncommitted). Without this, save()=false could still be
    // resurrected by recover() from a torn pair, breaking caller rollback (UT recovery).
    try{const prevText=primary.get(k);primary.set(metaKey(k),JSON.stringify({...meta,pending:true,prevSeq:cur.seq,...(prevText&&hashOk(cur,prevText)?{prevHash:hash(prevText),prevSize:prevText.length}:{})}))}catch(e){ok=false;error=e&&e.name==='QuotaExceededError'?'quota':String(e&&e.message||e)}
    if(ok)try{primary.set(k,text)}catch(e){ok=false;error=e&&e.name==='QuotaExceededError'?'quota':String(e&&e.message||e)}
    if(ok)try{primary.set(metaKey(k),JSON.stringify(meta))}catch(e){
     // text landed and the pending meta describes it exactly: the primary does hold this state
     const m2=readMeta(k);
     if(primary.get(k)===text&&m2.seq===meta.seq&&m2.hash===meta.hash&&m2.size===meta.size)metaPending=true;
     else{ok=false;error=e&&e.name==='QuotaExceededError'?'quota':String(e&&e.message||e)}}
    // two tabs can interleave between these calls (no cross-tab lock on localStorage): read back; if what stayed is
    // not exactly this write, this tab lost the race and keeps its progress through the conflict path
    if(ok){const m2=readMeta(k);if(m2.writer!==writer||m2.seq!==meta.seq||primary.get(k)!==text){base.set(k,{seq:m2.seq,writer:'(corrida perdida)'});return refuse(k,text,m2,'outra aba gravou ao mesmo tempo')}/* the meta may still name this tab (torn pair): mark the race as lost so later saves are refused until adoption */}
    // where:'mirror-pending' until the mirror confirms; callbacks of an older save never overwrite a newer status
    last={ok,where:ok?'primary':mirror?'mirror-pending':'none',error,seq:meta.seq,hash:meta.hash,writer,op,...(metaPending?{metaPending:true}:{})};
    // setIfNewer resolves false when the mirror already holds a newer or equal revision: never announced as kept.
    // ok=false + where:'mirror-pending' is NOT "not persisted": callers that roll back must await store.pending
    // and only roll back when the settled status is not where:'mirror'.
    if(mirror)store.pending=(mirror.setIfNewer?mirror.setIfNewer(k,{meta,text}):mirror.set(k,{meta,text}).then(()=>true)).then(applied=>{if(my===gen&&!ok)last=applied===false?{ok:false,where:'none',error,seq:meta.seq,hash:meta.hash,writer,op,mirrorStale:true}:{ok:false,where:'mirror',error,seq:meta.seq,hash:meta.hash,writer,op}},e=>{if(my===gen)last={ok,where:ok?'primary':'none',error,seq:meta.seq,hash:meta.hash,writer,op,mirrorError:String(e&&e.message||e)}});
    return ok;
   },
   // Best state available: primary unless the mirror is newer or the primary is unreadable/invalid.
   // Runs under the save lock so recovery never races a writer in another tab.
   async recover(k){return withLock(k,async()=>{const r=await reconcile(k);
    base.set(k,rev(r.meta));
    return {state:r.state,from:r.from,...(r.reason?{reason:r.reason}:{}),torn:r.torn,seq:r.seq,hash:r.hash,...(r.metaPending?{metaPending:true}:{})}})},
   // Named backups live in the mirror when there is one (they are large), otherwise in the primary.
   // backups of one instance run one at a time, so pruning never works from a stale list
   backup(k,label,text,opts){return withLock(k,()=>{const run=()=>doBackup(k,label,text,opts||{});const p=queue.then(run,run);queue=p.catch(()=>{});return p})},
  };
  // Repair the lagging slot from the committed revision (mirror -> primary or primary -> mirror), same seq/meta:
  // reconciliation never invents a new revision for identical content.
  async function reconcileSlots(k,r){
   try{
    if(r.from==='mirror'&&(r.primaryMeta.seq!==r.seq||primary.get(k)!==r.text)){primary.set(k,r.text);primary.set(metaKey(k),JSON.stringify(r.meta))}
    else if(r.from==='primary'&&mirror&&r.mirrorMeta?.seq!==r.seq){const applied=mirror.setIfNewer?await mirror.setIfNewer(k,{meta:r.meta,text:r.text}):(await mirror.set(k,{meta:r.meta,text:r.text}),true);return applied!==false}
   }catch(e){return false}
   return true;
  }
  async function refuseLocked(k,text,cur,why,op,where='conflict'){
   last={ok:false,where,error:why,op,seq:cur.seq,hash:hash(text),writer,other:{seq:cur.seq,at:cur.at||null}};
   try{await doBackup(k,where==='refused'?'Save recusado por integridade: estado desta aba':'Conflito entre abas: progresso desta aba',text,{replace:true});backupErr=null}
   catch(e){backupErr=String(e&&e.message||e)}
   return {ok:false,where,error:why,op,seq:cur.seq,hash:hash(text),writer,...(backupErr?{backupError:backupErr}:{})};
  }
  // Locked write core: reconcile -> stale check -> intent/text/final meta -> mirror -> read-back confirmation.
  async function writeLocked(k,text,opts={}){
   const op=writer+':'+(++opSeq),my=++gen,r=await reconcile(k),eff={seq:r.seq,writer:r.meta.writer||null,at:r.meta.at||null};
   // A hash-incompatible primary that recover() refused is never re-saved under a fresh meta (that would
   // launder the refused state into a valid revision). Only an explicit replacement (import/new career/
   // restore, after the startup backup) may overwrite it.
   if(!r.state&&r.torn&&!opts.replaceRefused)return refuseLocked(k,text,eff,'save recusado por integridade (hash incompatível): nada foi gravado',op,'refused');
   const b=base.get(k),stale=b?(eff.seq>b.seq&&eff.writer!==writer)||(eff.seq===b.seq&&(eff.writer||null)!==b.writer):eff.seq>0&&!!r.state;
   if(opts.expectedSeq!=null&&(r.seq!==opts.expectedSeq||(opts.expectedHash&&r.hash!==opts.expectedHash))&&text!==r.text)return refuseLocked(k,text,eff,'revisão esperada obsoleta',op);
   if(stale&&text!==r.text)return refuseLocked(k,text,eff,b?'outra aba salvou este save':'save existente não foi lido por esta aba',op);
   if(r.state&&text===r.text){base.set(k,rev(r.meta));await reconcileSlots(k,r);
    last={ok:true,where:r.from,error:null,unchanged:true,op,seq:r.seq,hash:r.hash,writer:r.meta.writer||null};
    return {ok:true,where:r.from,unchanged:true,op,seq:r.seq,hash:r.hash,writer:r.meta.writer||null}}
   backupErr=null;
   const meta={seq:(top=Math.max(top,eff.seq)+1),at:now(),size:text.length,hash:hash(text),writer};base.set(k,rev(meta));
   let primaryOk=true,error=null,metaPending=false;
   const fail=e=>{primaryOk=false;error=e&&e.name==='QuotaExceededError'?'quota':String(e&&e.message||e)};
   try{primary.set(metaKey(k),JSON.stringify({...meta,pending:true,prevSeq:eff.seq,...(r.text&&r.hashValid?{prevHash:r.hash,prevSize:r.text.length}:{})}))}catch(e){fail(e)}
   if(primaryOk)try{primary.set(k,text)}catch(e){fail(e)}
   if(primaryOk)try{primary.set(metaKey(k),JSON.stringify(meta))}catch(e){
    const m2=readMeta(k);
    if(primary.get(k)===text&&m2.seq===meta.seq&&m2.hash===meta.hash&&m2.size===meta.size)metaPending=true;else fail(e)}
   // mirror confirmation happens inside the lock: the next tab/action only proceeds after this settles
   let mirrorOk=false,mirrorError=null,mirrorStale=false;
   if(mirror){try{const applied=mirror.setIfNewer?await mirror.setIfNewer(k,{meta,text}):(await mirror.set(k,{meta,text}),true);
     if(applied===false){mirrorStale=true;const m=await mirror.get(k).catch(()=>null);
      mirrorOk=!!(m&&m.meta&&m.meta.seq===meta.seq&&m.text===text&&hashOk(m.meta,m.text))}
     else mirrorOk=true}catch(e){mirrorError=String(e&&e.message||e)}}
   // read-back confirmation bound to this operation/revision
   const pm=readMeta(k),primaryConfirmed=primary.get(k)===text&&pm.seq===meta.seq&&pm.hash===meta.hash&&pm.size===meta.size;
   if(primaryConfirmed)primaryOk=true;else if(primaryOk&&!mirrorOk){primaryOk=false;error=error||'confirmação de gravação falhou'}
   const ok=primaryConfirmed||mirrorOk,where=primaryConfirmed?'primary':mirrorOk?'mirror':'none';
   if(my===gen)last={ok,where,error:ok&&where==='primary'?null:error,op,seq:meta.seq,hash:meta.hash,writer,
    ...(metaPending?{metaPending:true}:{}),...(mirrorError?{mirrorError}:{}),...(mirrorStale&&!mirrorOk?{mirrorStale:true}:{})};
   store.pending=Promise.resolve(last);
   return {ok,where,error:last.error,op,seq:meta.seq,hash:meta.hash,writer,...(metaPending?{metaPending:true}:{}),...(mirrorError?{mirrorError}:{})};
  }
  function refuse(k,text,cur,why){
    last={ok:false,where:'conflict',error:why,other:{seq:cur.seq,at:cur.at||null}};
    // one slot, replaced on every refused save: a stale tab left open must not evict the player's other backups
    store.pending=store.backup(k,'Conflito entre abas: progresso desta aba',text,{replace:true}).then(()=>{backupErr=null},e=>{backupErr=String(e&&e.message||e)});
    return false;
  }
  async function doBackup(k,label,text,{keep=[],replace=false}){
    if(typeof text!=='string'||!text)return null;
    const list=await store.backups(k);
    if(list[0]&&list[0].size===text.length&&list[0].hash===hash(text))return list[0].id; // unchanged since the last one
    const id=String(now())+'-'+hash(text),entry={id,label,at:now(),size:text.length,hash:hash(text),text};
    await put(bkKey(k,id),entry);
    const back=await get(bkKey(k,id));if(!back||back.text!==text)throw new Error('cópia não confirmada');// verify before pruning older ones
    // replace: older entries with the same label go first (after the new one is confirmed)
    const same=replace?list.filter(x=>x.label===label&&!keep.includes(x.id)):[];for(const old of same)await del(bkKey(k,old.id));
    for(const old of [entry,...list.filter(x=>!same.includes(x))].filter(x=>!keep.includes(x.id)).slice(MAX_BACKUPS-keep.length))await del(bkKey(k,old.id));
    return id;
  }
  Object.assign(store,{
   async backups(k){
    const ids=mirror?await mirror.keys(k+':backup:'):Object.keys(primary.dump?primary.dump():{}).filter(x=>x.startsWith(k+':backup:'));
    const out=[];for(const key of ids){const e=await get(key);if(e)out.push({id:e.id,label:e.label,at:e.at,size:e.size,hash:e.hash})}
    return out.sort((a,b)=>b.at-a.at||(b.id>a.id?1:-1));
   },
   // checksum of accidental corruption (FNV-1a, not authenticity): a backup whose text no longer matches is refused
   async readBackup(k,id){const e=await get(bkKey(k,id));if(!e||typeof e.text!=='string'||e.text.length!==e.size||hash(e.text)!==e.hash)return null;return parse(e.text)},
  });
  const get=key=>mirror?mirror.get(key):Promise.resolve(parse(primary.get(key)||''));
  const put=(key,v)=>mirror?mirror.set(key,v):Promise.resolve(primary.set(key,JSON.stringify(v)));
  const del=key=>mirror?mirror.del(key):Promise.resolve(primary.remove(key));
  return store;
 }
 let instances=0;
 // FNV-1a, enough to tell two backups apart; not a security hash.
 function hash(t){let h=2166136261;for(let i=0;i<t.length;i++){h^=t.charCodeAt(i);h=Math.imul(h,16777619)}return (h>>>0).toString(16)}
 // Browser adapters.
 function localAdapter(ls){return {get:k=>ls.getItem(k),set:(k,v)=>ls.setItem(k,v),remove:k=>ls.removeItem(k),dump:()=>{const o={};for(let i=0;i<ls.length;i++){const k=ls.key(i);o[k]=1}return o}}}
 function idbAdapter(idb,name='nexus-store'){
  let dbp=null;const db=()=>dbp||(dbp=new Promise((res,rej)=>{const r=idb.open(name,1);r.onupgradeneeded=()=>r.result.createObjectStore('kv');r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error)}));
  const tx=(mode,fn)=>db().then(d=>new Promise((res,rej)=>{const t=d.transaction('kv',mode),st=t.objectStore('kv');let out;const q=fn(st);if(q)q.onsuccess=()=>{out=q.result};t.oncomplete=()=>res(out);t.onerror=t.onabort=()=>rej(t.error)}));
  // one readwrite transaction: an older revision arriving late (another tab, slow disk) never replaces a newer one
  const setIfNewer=(k,v)=>{let applied=false;return tx('readwrite',st=>{const q=st.get(k);q.onsuccess=()=>{const c=q.result;if(!(c&&c.meta&&v&&v.meta&&c.meta.seq>=v.meta.seq)){st.put(v,k);applied=true}};return null}).then(()=>applied)};
  return {get:k=>tx('readonly',st=>st.get(k)).then(v=>v??null),set:(k,v)=>tx('readwrite',st=>st.put(v,k)),setIfNewer,del:k=>tx('readwrite',st=>st.delete(k)),
   keys:p=>tx('readonly',st=>st.getAllKeys()).then(a=>(a||[]).filter(x=>typeof x==='string'&&x.startsWith(p)))};
 }
 g.NexusStoreLib={createStore,localAdapter,idbAdapter,hash,MAX_BACKUPS,hashOk:(meta,text)=>typeof text==='string'&&(!meta||!meta.hash||(meta.size===text.length&&meta.hash===hash(text)))};
})(typeof window!=='undefined'?window:globalThis);
