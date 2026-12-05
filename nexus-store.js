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
     torn pair (text and meta from different writes). Mirror writes never replace a newer revision (setIfNewer).
   Adapters: primary {get(k),set(k,v),remove(k)} sync; mirror {get(k),set(k,v),del(k),keys(prefix)} returning promises.
   Future adapters (SQLite on Desktop, server for official modes) implement the same shape. */
(function(g){
 'use strict';
 const MAX_BACKUPS=5;
 const parse=t=>{try{const x=JSON.parse(t);return x&&typeof x==='object'?x:null}catch(e){return null}};
 // Legacy saves have no checksum; modern records must agree with their metadata.
 const matches=(text,m)=>typeof text==='string'&&(!m?.hash||(m.size===text.length&&m.hash===hash(text)));
 function createStore({primary,mirror=null,now=()=>Date.now(),valid=x=>!!x,writer=null}){
  // unique per instance (two tabs opened in the same millisecond must differ); not game logic, determinism untouched
  writer=writer||(g.crypto&&g.crypto.randomUUID?g.crypto.randomUUID():String(now())+'.'+(++instances));
  const metaKey=k=>k+':meta',bkKey=(k,id)=>k+':backup:'+id;
  const readMeta=k=>{const m=parse(primary.get(metaKey(k))||'');return m&&Number.isFinite(m.seq)?m:{seq:0}};
  // key -> revision {seq, writer} this instance last read or wrote. Same seq from another writer is another revision:
  // two tabs can both write seq N+1 when one saves between the other's read and write (no cross-tab lock).
  const base=new Map(),rev=m=>({seq:m&&Number.isFinite(m.seq)?m.seq:0,writer:m&&m.writer||null});
  const repair=new Set(),blockedRecovery=new Set();
  let last={ok:true,where:'primary',error:null},top=0,gen=0,backupErr=null,queue=Promise.resolve();// top = highest seq written or seen (monotonic even when the primary meta write fails)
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
   // Synchronous save: returns true when the primary slot holds this exact state.
   save(k,state){
    if(blockedRecovery.has(k)){last={ok:false,where:'recovery',error:'recuperação bloqueada; reabra o save'};return false}
    const text=JSON.stringify(state),cur=readMeta(k);
    // refused: another tab saved since this one read, or a blind write over an existing save (never read/adopted)
    const b=base.get(k),stale=b?(cur.seq>b.seq&&cur.writer!==writer)||(cur.seq===b.seq&&(cur.writer||null)!==b.writer):cur.seq>0&&primary.get(k)!==null;
    if(stale)return refuse(k,text,cur,b?'outra aba salvou este save':'save existente não foi lido por esta aba');
    // identical to what is stored (e.g. a tab saving right after adopting the other tab's save): nothing to write.
    // Writing it again under a new seq made two clean tabs adopt each other's identical saves forever (ping-pong).
    if(cur.seq>0&&primary.get(k)===text&&matches(text,cur)&&!repair.has(k)){base.set(k,rev(cur));last={ok:true,where:'primary',error:null,unchanged:true};return true}
    backupErr=null;
    const meta={seq:(top=Math.max(top,cur.seq)+1),at:now(),size:text.length,hash:hash(text),writer},my=++gen;base.set(k,rev(meta));
    let ok=true,error=null;
    try{primary.set(k,text);primary.set(metaKey(k),JSON.stringify(meta))}catch(e){ok=false;error=e&&e.name==='QuotaExceededError'?'quota':String(e&&e.message||e)}
    // two tabs can interleave between these calls (no cross-tab lock on localStorage): read back; if what stayed is
    // not exactly this write, this tab lost the race and keeps its progress through the conflict path
    if(ok){const m2=readMeta(k);if(m2.writer!==writer||m2.seq!==meta.seq||primary.get(k)!==text){base.set(k,{seq:m2.seq,writer:'(corrida perdida)'});return refuse(k,text,m2,'outra aba gravou ao mesmo tempo')}/* the meta may still name this tab (torn pair): mark the race as lost so later saves are refused until adoption */}
    if(ok)repair.delete(k);
    // where:'mirror-pending' until the mirror confirms; callbacks of an older save never overwrite a newer status
    last={ok,where:ok?'primary':mirror?'mirror-pending':'none',error};
    // setIfNewer resolves false when the mirror already holds a newer or equal revision: never announced as kept
    if(mirror)store.pending=(mirror.setIfNewer?mirror.setIfNewer(k,{meta,text}):mirror.set(k,{meta,text}).then(()=>true)).then(applied=>{if(my===gen&&!ok)last=applied===false?{ok:false,where:'none',error,mirrorStale:true}:{ok:false,where:'mirror',error}},e=>{if(my===gen)last={ok,where:ok?'primary':'none',error,mirrorError:String(e&&e.message||e)}});
    return ok;
   },
   // Best state available: primary unless the mirror is newer or the primary is unreadable/invalid.
   async recover(k){
    const raw=primary.get(k),cur=raw&&parse(raw),pm=readMeta(k);
    let m=null,mirrorError=null;
    if(mirror)try{m=await mirror.get(k)}catch(e){mirrorError=String(e&&e.message||e)}
    const mx=m&&parse(m.text),primaryOk=!!(cur&&valid(cur)),mirrorOk=!!(mx&&valid(mx)&&matches(m.text,m.meta)&&Number.isSafeInteger(m.meta?.seq)&&m.meta.seq>=0);
    top=Math.max(top,pm.seq,mirrorOk?m.meta.seq:0);
    const torn=!!(raw&&!matches(raw,pm));
    const conflict=!!(primaryOk&&mirrorOk&&pm.seq===m.meta.seq&&raw!==m.text);
    const useMirror=mirrorOk&&(!primaryOk||m.meta.seq>pm.seq);
    // Preserve both candidates of a torn/equal-revision conflict before any automatic repair.
    // The primary may contain the newest unconfirmed progress (power loss between text and meta).
    // Never silently discard it or overwrite a different writer's equal revision.
    if((torn||conflict)&&primaryOk){
     try{const id=await store.backup(k,'Recuperação: save principal não confirmado',raw);
      if(mirrorOk&&m.text!==raw)await store.backup(k,'Recuperação: cópia alternativa',m.text,{keep:id?[id]:[]})}
     catch(e){blockedRecovery.add(k);last={ok:false,where:'recovery',error:'cópias de recuperação não confirmadas: '+String(e&&e.message||e)};
      return {state:cur,from:'blocked',torn,conflict,reason:last.error}}
    }
    // An asynchronous recovery may have raced another tab. Reopen rather than adopting a stale snapshot.
    const latest=readMeta(k);
    if(primary.get(k)!==raw||latest.seq!==pm.seq||latest.writer!==pm.writer||latest.hash!==pm.hash){
     blockedRecovery.add(k);last={ok:false,where:'recovery',error:'save alterado durante recuperação'};
     return {state:null,from:'blocked',torn,conflict,reason:last.error}}
    if((raw||mirrorError)&&!primaryOk&&!mirrorOk){blockedRecovery.add(k);last={ok:false,where:'recovery',error:'nenhuma cópia válida confirmada'};return {state:null,from:'blocked',torn,mirrorError,reason:last.error}}
    blockedRecovery.delete(k);if(torn||conflict)repair.add(k);
    base.set(k,rev(pm)); // observed primary revision, not the mirror revision; top retains the highest verified seq
    if(useMirror)return {state:mx,from:'mirror',reason:primaryOk?'primary behind mirror':raw?'primary corrupt':'primary missing',torn,conflict,mirrorError};
    if(primaryOk)return {state:cur,from:'primary',torn,conflict,mirrorError,reason:torn||conflict?'primary unconfirmed':undefined};
    return {state:null,from:'none',torn,mirrorError};
   },
   // Named backups live in the mirror when there is one (they are large), otherwise in the primary.
   // backups of one instance run one at a time, so pruning never works from a stale list
   backup(k,label,text,opts){const run=()=>doBackup(k,label,text,opts||{});const p=queue.then(run,run);queue=p.catch(()=>{});return p},
  };
  function refuse(k,text,cur,why){
    last={ok:false,where:'conflict',error:why,other:{seq:cur.seq,at:cur.at||null}};
    // one slot, replaced on every refused save: a stale tab left open must not evict the player's other backups
    store.pending=store.backup(k,'Conflito entre abas: progresso desta aba',text,{replace:true}).then(()=>{backupErr=null},e=>{backupErr=String(e&&e.message||e)});
    return false;
  }
  async function doBackup(k,label,text,{keep=[],replace=false}){
    if(typeof text!=='string'||!text)return null;
    const list=await store.backups(k);
    if(list[0]&&list[0].size===text.length&&list[0].hash===hash(text)){const old=await get(bkKey(k,list[0].id));if(old?.text===text)return list[0].id} // verify exact bytes before deduplication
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
  const setIfNewer=(k,v)=>{let applied=false;return tx('readwrite',st=>{const q=st.get(k);q.onsuccess=()=>{const c=q.result;if(!(c&&c.meta&&v&&v.meta&&Number.isSafeInteger(c.meta.seq)&&c.meta.seq>=v.meta.seq&&matches(c.text,c.meta))){st.put(v,k);applied=true}};return null}).then(()=>applied)};
  return {get:k=>tx('readonly',st=>st.get(k)).then(v=>v??null),set:(k,v)=>tx('readwrite',st=>st.put(v,k)),setIfNewer,del:k=>tx('readwrite',st=>st.delete(k)),
   keys:p=>tx('readonly',st=>st.getAllKeys()).then(a=>(a||[]).filter(x=>typeof x==='string'&&x.startsWith(p)))};
 }
 g.NexusStoreLib={createStore,localAdapter,idbAdapter,hash,MAX_BACKUPS};
})(typeof window!=='undefined'?window:globalThis);
