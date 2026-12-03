/* NEXUS Store: one persistence layer for saves, with swappable adapters.
   Measured (tests/bench/persist.mjs, 2 seeds x 20 seasons): JSON stringify <= 6 ms, parse <= 5 ms, save <= 1.25 MB,
   engine ~6 s CPU per season. Storage is not the bottleneck; integrity is. So this layer adds:
   - a primary synchronous slot (localStorage today) plus an asynchronous mirror (IndexedDB in the browser);
   - a monotonic write sequence kept outside the game state, so the save itself (and determinism) is untouched;
   - recovery: if the primary is missing, corrupt or behind the mirror (e.g. quota error), the mirror wins;
   - named backups (before migration on startup, before import, before reset), capped, restorable;
   - failures are reported, never swallowed.
   Adapters: primary {get(k),set(k,v),remove(k)} sync; mirror {get(k),set(k,v),del(k),keys(prefix)} returning promises.
   Future adapters (SQLite on Desktop, server for official modes) implement the same shape. */
(function(g){
 'use strict';
 const MAX_BACKUPS=5;
 const parse=t=>{try{const x=JSON.parse(t);return x&&typeof x==='object'?x:null}catch(e){return null}};
 function createStore({primary,mirror=null,now=()=>Date.now(),valid=x=>!!x}){
  const metaKey=k=>k+':meta',bkKey=(k,id)=>k+':backup:'+id;
  const readMeta=k=>{const m=parse(primary.get(metaKey(k))||'');return m&&Number.isFinite(m.seq)?m:{seq:0}};
  let last={ok:true,where:'primary',error:null},top=0,gen=0;// top = highest seq written or seen (monotonic even when the primary meta write fails)
  const store={
   status:()=>({...last}),
   // Synchronous save: returns true when the primary slot holds this exact state.
   save(k,state){
    const text=JSON.stringify(state),meta={seq:(top=Math.max(top,readMeta(k).seq)+1),at:now(),size:text.length},my=++gen;
    let ok=true,error=null;
    try{primary.set(k,text);primary.set(metaKey(k),JSON.stringify(meta))}catch(e){ok=false;error=e&&e.name==='QuotaExceededError'?'quota':String(e&&e.message||e)}
    // where:'mirror-pending' until the mirror confirms; callbacks of an older save never overwrite a newer status
    last={ok,where:ok?'primary':mirror?'mirror-pending':'none',error};
    if(mirror)store.pending=mirror.set(k,{meta,text}).then(()=>{if(my===gen&&!ok)last={ok:false,where:'mirror',error}},e=>{if(my===gen)last={ok,where:ok?'primary':'none',error,mirrorError:String(e&&e.message||e)}});
    return ok;
   },
   // Best state available: primary unless the mirror is newer or the primary is unreadable/invalid.
   async recover(k){
    const raw=primary.get(k),cur=raw&&parse(raw),pm=readMeta(k);
    const m=mirror?await mirror.get(k).catch(()=>null):null,mx=m&&parse(m.text);
    const primaryOk=cur&&valid(cur),mirrorOk=mx&&valid(mx);
    top=Math.max(top,pm.seq,m?.meta?.seq||0);
    if(mirrorOk&&(!primaryOk||(m.meta?.seq||0)>pm.seq))return {state:mx,from:'mirror',reason:primaryOk?'primary behind mirror':raw?'primary corrupt':'primary missing'};
    return primaryOk?{state:cur,from:'primary'}:{state:null,from:'none'};
   },
   // Named backups live in the mirror when there is one (they are large), otherwise in the primary.
   async backup(k,label,text,{keep=[]}={}){
    if(typeof text!=='string'||!text)return null;
    const list=await store.backups(k);
    if(list[0]&&list[0].size===text.length&&list[0].hash===hash(text))return list[0].id; // unchanged since the last one
    const id=String(now())+'-'+hash(text),entry={id,label,at:now(),size:text.length,hash:hash(text),text};
    await put(bkKey(k,id),entry);
    const back=await get(bkKey(k,id));if(!back||back.text!==text)throw new Error('cópia não confirmada');// verify before pruning older ones
    for(const old of [entry,...list].filter(x=>!keep.includes(x.id)).slice(MAX_BACKUPS-keep.length))await del(bkKey(k,old.id));
    return id;
   },
   async backups(k){
    const ids=mirror?await mirror.keys(k+':backup:'):Object.keys(primary.dump?primary.dump():{}).filter(x=>x.startsWith(k+':backup:'));
    const out=[];for(const key of ids){const e=await get(key);if(e)out.push({id:e.id,label:e.label,at:e.at,size:e.size,hash:e.hash})}
    return out.sort((a,b)=>b.at-a.at||(b.id>a.id?1:-1));
   },
   // checksum of accidental corruption (FNV-1a, not authenticity): a backup whose text no longer matches is refused
   async readBackup(k,id){const e=await get(bkKey(k,id));if(!e||typeof e.text!=='string'||e.text.length!==e.size||hash(e.text)!==e.hash)return null;return parse(e.text)},
  };
  const get=key=>mirror?mirror.get(key):Promise.resolve(parse(primary.get(key)||''));
  const put=(key,v)=>mirror?mirror.set(key,v):Promise.resolve(primary.set(key,JSON.stringify(v)));
  const del=key=>mirror?mirror.del(key):Promise.resolve(primary.remove(key));
  return store;
 }
 // FNV-1a, enough to tell two backups apart; not a security hash.
 function hash(t){let h=2166136261;for(let i=0;i<t.length;i++){h^=t.charCodeAt(i);h=Math.imul(h,16777619)}return (h>>>0).toString(16)}
 // Browser adapters.
 function localAdapter(ls){return {get:k=>ls.getItem(k),set:(k,v)=>ls.setItem(k,v),remove:k=>ls.removeItem(k),dump:()=>{const o={};for(let i=0;i<ls.length;i++){const k=ls.key(i);o[k]=1}return o}}}
 function idbAdapter(idb,name='nexus-store'){
  let dbp=null;const db=()=>dbp||(dbp=new Promise((res,rej)=>{const r=idb.open(name,1);r.onupgradeneeded=()=>r.result.createObjectStore('kv');r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error)}));
  const tx=(mode,fn)=>db().then(d=>new Promise((res,rej)=>{const t=d.transaction('kv',mode),st=t.objectStore('kv');let out;const q=fn(st);if(q)q.onsuccess=()=>{out=q.result};t.oncomplete=()=>res(out);t.onerror=t.onabort=()=>rej(t.error)}));
  return {get:k=>tx('readonly',st=>st.get(k)).then(v=>v??null),set:(k,v)=>tx('readwrite',st=>st.put(v,k)),del:k=>tx('readwrite',st=>st.delete(k)),
   keys:p=>tx('readonly',st=>st.getAllKeys()).then(a=>(a||[]).filter(x=>typeof x==='string'&&x.startsWith(p)))};
 }
 g.NexusStoreLib={createStore,localAdapter,idbAdapter,hash,MAX_BACKUPS};
})(typeof window!=='undefined'?window:globalThis);
