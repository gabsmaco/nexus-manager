// NEXUS Store: save, quota failure, mirror recovery, corrupt primary, backups (cap, dedupe, restore), mirror failure,
// and the game state is stored byte-for-byte (no fields added, determinism untouched).
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
const ctx=vm.createContext({console});vm.runInContext(readFileSync('nexus-store.js','utf8'),ctx,{filename:'nexus-store.js'});
const {createStore,hash,MAX_BACKUPS}=ctx.NexusStoreLib;
function memPrimary(limit=Infinity){const m=new Map();return {m,limit,get:k=>m.has(k)?m.get(k):null,
 set(k,v){const used=[...m].reduce((n,[x,y])=>n+(x===k?0:y.length),0);if(used+v.length>this.limit){const e=new Error('full');e.name='QuotaExceededError';throw e}m.set(k,v)},
 remove:k=>m.delete(k),dump:()=>Object.fromEntries([...m.keys()].map(k=>[k,1]))}}
function memMirror(){const m=new Map();return {m,fail:false,get:async k=>m.has(k)?structuredClone(m.get(k)):null,
 async set(k,v){if(this.fail)throw new Error('disk full');m.set(k,structuredClone(v))},del:async k=>{m.delete(k)},keys:async p=>[...m.keys()].filter(k=>k.startsWith(p))}}
let clock=1000;const now=()=>++clock;const valid=x=>x.v===1&&typeof x.team==='string';
const game=(n)=>({v:1,team:'LOUD',day:n,roster:['a','b'],history:Array.from({length:n},(_,i)=>({i}))});

// 1. Normal save: primary holds exactly JSON.stringify(state); meta is separate and monotonic; mirror follows.
{
 const p=memPrimary(),mi=memMirror(),st=createStore({primary:p,mirror:mi,now,valid});
 const s=game(3);assert.equal(st.save('k',s),true);await st.pending;
 assert.equal(p.get('k'),JSON.stringify(s),'save is the plain game state');
 assert.equal(JSON.parse(p.get('k:meta')).seq,1);st.save('k',game(4));await st.pending;
 assert.equal(JSON.parse(p.get('k:meta')).seq,2);assert.equal((await mi.get('k')).meta.seq,2);
 const r=await st.recover('k');assert.equal(r.from,'primary');assert.equal(r.state.day,4);
}
// 2. Quota: primary fails, the call reports it, the mirror keeps the newer state and recovery picks it.
{
 const p=memPrimary(400),mi=memMirror(),st=createStore({primary:p,mirror:mi,now,valid});
 assert.equal(st.save('k',game(2)),true);await st.pending;
 assert.equal(st.save('k',game(40)),false,'quota error is reported, not swallowed');await st.pending;
 const stt=st.status();assert.equal(stt.ok,false);assert.equal(stt.error,'quota');assert.equal(stt.where,'mirror');
 const r=await st.recover('k');assert.equal(r.from,'mirror');assert.equal(r.state.day,40);assert.equal(r.reason,'primary behind mirror');
}
// 3. Corrupt or missing primary -> mirror; invalid mirror never wins over a valid primary.
{
 const p=memPrimary(),mi=memMirror(),st=createStore({primary:p,mirror:mi,now,valid});
 st.save('k',game(5));await st.pending;p.set('k','{broken');
 let r=await st.recover('k');assert.equal(r.from,'mirror');assert.equal(r.reason,'primary corrupt');
 p.remove('k');r=await st.recover('k');assert.equal(r.reason,'primary missing');
 st.save('k',game(6));await st.pending;mi.m.set('k',{meta:{seq:99},text:'{"v":2}'});
 r=await st.recover('k');assert.equal(r.from,'primary','an invalid mirror never replaces a valid primary');
 const empty=createStore({primary:memPrimary(),mirror:memMirror(),now,valid});assert.equal((await empty.recover('x')).from,'none');
}
// 4. Backups: dedupe identical text, newest first, capped, restorable; works without a mirror too.
for(const withMirror of [true,false]){
 const p=memPrimary(),st=createStore({primary:p,mirror:withMirror?memMirror():null,now,valid});
 const id1=await st.backup('k','antes de importar',JSON.stringify(game(1)));
 assert.equal(await st.backup('k','de novo',JSON.stringify(game(1))),id1,'identical backup is not duplicated');
 for(let i=2;i<=8;i++)await st.backup('k','b'+i,JSON.stringify(game(i)));
 const list=await st.backups('k');assert.equal(list.length,MAX_BACKUPS);assert.equal(list[0].label,'b8');
 assert.ok(list.every(b=>!('text' in b)),'listing does not carry the save text');
 assert.equal((await st.readBackup('k',list[2].id)).day,6);
 assert.equal(await st.backup('k','vazio',''),null);
}
// 5. Mirror failure: primary still saves, status explains it, nothing throws.
{
 const mi=memMirror();mi.fail=true;const st=createStore({primary:memPrimary(),mirror:mi,now,valid});
 assert.equal(st.save('k',game(2)),true);await st.pending;assert.equal(st.status().ok,true);assert.equal(st.status().mirrorError,'disk full');
 const p2=memPrimary(10),st2=createStore({primary:p2,mirror:mi,now,valid});assert.equal(st2.save('k',game(9)),false);await st2.pending;
 assert.equal(st2.status().where,'none','both failed: reported as unsaved');
}
assert.notEqual(hash('a'),hash('b'));
console.log('store: save puro, cota com espelho, recuperação, backups com limite e sem duplicata, falha do espelho ok');
