/* STORE-V2, stage 1 (queue task store-v2): IndexedDB as the primary save, one transaction per write with compare-and-set
   by revision. NOT wired into the game yet: nexus-store.js keeps saving until stage 2, so no existing save is at risk.
   One record per save holds the current text AND the previous one, so a single atomic put keeps both: closing the page
   during a write, a full disk or a refused transaction leaves the old record whole. The legacy localStorage save is only
   read for import, never removed.
   Adapter: update(key,fn) runs fn(current) inside ONE read-write transaction and stores what fn returns (undefined =
   store nothing); get(key). Both return promises. */
(function(g){
 'use strict';
 function hash(t){let h=2166136261;for(let i=0;i<t.length;i++){h^=t.charCodeAt(i);h=Math.imul(h,16777619)}return (h>>>0).toString(16)}
 const parse=t=>{try{const x=JSON.parse(t);return x&&typeof x==='object'?x:null}catch(e){return null}};
 function createStoreV2({db,valid=x=>!!x,now=()=>Date.now()}){
  // an entry is intact when its text still matches the checksum written with it and is a valid save
  const read=e=>{if(!e||typeof e.text!=='string'||hash(e.text)!==e.hash)return null;const x=parse(e.text);return x&&valid(x)?x:null};
  const revOf=r=>r&&Number.isInteger(r.rev)&&r.rev>0?r.rev:0;
  const entry=(rev,text)=>({rev,text,hash:hash(text),at:now()});
  const next=(cur,text)=>{const keep=read(cur)?{rev:cur.rev,text:cur.text,hash:cur.hash,at:cur.at}:cur&&cur.prev||null;return {...entry(revOf(cur)+1,text),prev:keep}};
  const failure=e=>({ok:false,reason:e&&e.name==='QuotaExceededError'?'quota':'erro',error:String(e&&e.message||e)});
  return {
   // rev is what the caller must hand back to save(); 'previous' means the latest entry was damaged
   async load(k){const r=await db.get(k),cur=read(r);if(cur)return {state:cur,rev:r.rev,from:'current'};
    const prev=read(r&&r.prev);if(prev)return {state:prev,rev:revOf(r),from:'previous'};return {state:null,rev:revOf(r),from:'none'}},
   // written only if nobody wrote since the caller's revision; the caller keeps its state on any refusal
   async save(k,state,baseRev){const text=JSON.stringify(state);let out;
    try{await db.update(k,cur=>{if(revOf(cur)!==baseRev){out={ok:false,reason:'conflito',rev:revOf(cur)};return undefined}
      if(cur&&cur.text===text&&cur.hash===hash(text)){out={ok:true,rev:cur.rev,unchanged:true};return undefined}
      const r=next(cur,text);out={ok:true,rev:r.rev};return r})}
    catch(e){return failure(e)}
    return out},
   // first run: copies the old save once; running it again, or in two tabs, changes nothing
   async importLegacy(k,legacyText){if(typeof legacyText!=='string'||!read({text:legacyText,hash:hash(legacyText)}))return {ok:false,reason:'save antigo ilegível'};let out;
    try{await db.update(k,cur=>{if(cur){out={ok:true,imported:false,rev:revOf(cur)};return undefined}out={ok:true,imported:true,rev:1};return {...entry(1,legacyText),prev:null}})}
    catch(e){return failure(e)}
    return out},
  };
 }
 // one database of our own (new namespace): nothing of nexus-store or of other sites is touched
 function idbDb(idb,name='nexus-save-v2'){
  let opening=null;const open=()=>opening||(opening=new Promise((res,rej)=>{const r=idb.open(name,1);r.onupgradeneeded=()=>r.result.createObjectStore('saves');r.onsuccess=()=>res(r.result);r.onerror=()=>{opening=null;rej(r.error)}}));
  const run=(mode,fn)=>open().then(d=>new Promise((res,rej)=>{const t=d.transaction('saves',mode);let out,thrown=null;const q=fn(t.objectStore('saves'),t,e=>{thrown=e;t.abort()});
   if(q)q.onsuccess=()=>{out=q.result};t.oncomplete=()=>res(out);t.onerror=t.onabort=()=>rej(thrown||t.error)}));
  return {get:k=>run('readonly',s=>s.get(k)).then(v=>v??null),
   update:(k,fn)=>run('readwrite',(s,t,abort)=>{const q=s.get(k);q.onsuccess=()=>{try{const v=fn(q.result??null);if(v!==undefined)s.put(v,k)}catch(e){abort(e)}};return null})};
 }
 g.NexusStoreV2={createStoreV2,idbDb};
})(typeof window!=='undefined'?window:globalThis);
