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
 const r=await st.recover('k');assert.equal(r.from,'mirror');assert.equal(r.state.day,40);assert.equal(r.reason,'primary behind mirror','intent names the exact previous text; mirror is newer');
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

// DBA audit 7388390662 — reproductions with fixtures (no real save touched).
// A3: restoring the OLDEST of MAX_BACKUPS used to evict the target itself (pre-restore backup pruned it first).
{const mi=memMirror(),st=createStore({primary:memPrimary(),mirror:mi,now,valid});
 const ids=[];for(let i=1;i<=MAX_BACKUPS;i++)ids.push(await st.backup('k','b'+i,JSON.stringify(game(i))));
 const target=ids[0];assert.ok(await st.readBackup('k',target),'oldest backup readable');
 await st.backup('k','Antes de restaurar',JSON.stringify(game(99)),{keep:[target]});
 assert.ok(await st.readBackup('k',target),'restore target kept while taking the pre-restore backup');
 assert.equal((await st.backups('k')).length,MAX_BACKUPS,'cap still respected');
 const st2=createStore({primary:memPrimary(),mirror:memMirror(),now,valid});const old=[];for(let i=1;i<=MAX_BACKUPS;i++)old.push(await st2.backup('k','b'+i,JSON.stringify(game(i))));
 await st2.backup('k','sem proteção',JSON.stringify(game(98)));assert.equal(await st2.readBackup('k',old[0]),null,'without keep the oldest is pruned (documents the old failure)')}
// C: a backup that is still valid JSON but no longer matches its checksum/size is refused
{const mi=memMirror(),st=createStore({primary:memPrimary(),mirror:mi,now,valid});const id=await st.backup('k','x',JSON.stringify(game(5)));
 const key='k:backup:'+id,e=mi.m.get(key);mi.m.set(key,{...e,text:JSON.stringify(game(6))});assert.equal(await st.readBackup('k',id),null,'tampered/corrupted text refused');
 mi.m.set(key,{...e,text:e.text.slice(0,-1)+' '});assert.equal(await st.readBackup('k',id),null,'same length, different content refused')}
// C: a backup write that is not confirmed throws and prunes nothing
{const mi=memMirror(),st=createStore({primary:memPrimary(),mirror:mi,now,valid});const ids=[];for(let i=1;i<=MAX_BACKUPS;i++)ids.push(await st.backup('k','b'+i,JSON.stringify(game(i))));
 mi.fail=true;await assert.rejects(()=>st.backup('k','falha',JSON.stringify(game(50))));mi.fail=false;
 for(const id of ids)assert.ok(await st.readBackup('k',id),'no older backup lost on a failed new one')}
// B: seq stays monotonic through repeated quota failures and after recovery from the mirror
{const p=memPrimary(),mi=memMirror(),st=createStore({primary:p,mirror:mi,now,valid});
 st.save('k',game(1));await st.pending;p.limit=10;
 st.save('k',game(2));await st.pending;st.save('k',game(3));await st.pending;
 const s2=(await mi.get('k')).meta.seq;assert.equal(s2,3,'each failed primary write still gets a new, higher seq in the mirror');
 const r=await st.recover('k');assert.equal(r.from,'mirror');assert.equal(r.state.day,3);
 p.limit=Infinity;st.save('k',r.state);await st.pending;assert.ok(JSON.parse(p.get('k:meta')).seq>s2,'after recovery the next seq is above the mirror, never reused')}
// B: status is "mirror-pending" until the mirror confirms; an older save's callback never overwrites a newer status
{const p=memPrimary(10),mi=memMirror(),st=createStore({primary:p,mirror:mi,now,valid});let release;
 const slow={...mi,set:(k,v)=>new Promise(r=>{release=()=>{mi.m.set(k,structuredClone(v));r()}})};const st3=createStore({primary:p,mirror:slow,now,valid});
 st3.save('k',game(4));assert.equal(st3.status().where,'mirror-pending','not reported as kept before the mirror confirms');release();await st3.pending;assert.equal(st3.status().where,'mirror');
 let r1;const seqMirror={...mi,set:(k,v)=>v.meta.seq===1?new Promise((_,rej)=>{r1=()=>rej(new Error('late'))}):mi.set(k,v)};const st4=createStore({primary:memPrimary(),mirror:seqMirror,now,valid});
 st4.save('k',game(1));const p1=st4.pending;st4.save('k',game(2));await st4.pending;r1();await p1;assert.equal(st4.status().mirrorError,undefined,'stale failure of save 1 does not overwrite save 2 status')}
console.log('store DBA audit ok');

// store-abas (7388390662 B): two tabs on one save, a crash between the text and meta writes, and an old save.
{
 const p=memPrimary(),mi=memMirror();
 // a mirror with the same setIfNewer contract as the IndexedDB adapter
 mi.setIfNewer=async(k,v)=>{const c=mi.m.get(k);if(!(c&&c.meta&&c.meta.seq>=v.meta.seq))mi.m.set(k,structuredClone(v))};
 const A=createStore({primary:p,mirror:mi,now,valid,writer:'A'}),B=createStore({primary:p,mirror:mi,now,valid,writer:'B'});
 assert.equal(A.save('k',game(1)),true);await A.pending;
 await A.recover('k');await B.recover('k');            // both tabs opened the same revision
 assert.equal(A.save('k',game(2)),true);await A.pending;// tab A advances
 const before=p.get('k');
 assert.equal(B.save('k',game(9)),false,'the stale tab does not overwrite');await B.pending;
 assert.equal(p.get('k'),before,'tab A progress intact');assert.equal(B.status().where,'conflict');
 const bk=await B.backups('k');assert.equal(bk[0].label,'Conflito entre abas: progresso desta aba');assert.equal((await B.readBackup('k',bk[0].id)).day,9,'tab B progress kept as a backup');
 assert.equal(A.save('k',game(3)),true,'the tab that wrote last keeps saving');await A.pending;
 B.adopt('k');assert.equal(B.save('k',game(4)),true,'after choosing to continue from the other save, B saves again');await B.pending;
 assert.equal(JSON.parse(p.get('k')).day,4);assert.equal(JSON.parse(p.get('k:meta')).writer,'B');
 // mirror never goes back: an older revision arriving late is ignored
 await mi.setIfNewer('k',{meta:{seq:1},text:JSON.stringify(game(1))});assert.equal(JSON.parse(mi.m.get('k').text).day,4);
}
{
 // crash between the text and the meta write: the pair is flagged as torn and the newest valid state is used
 const p=memPrimary(),mi=memMirror(),st=createStore({primary:p,mirror:mi,now,valid,writer:'A'});
 st.save('k',game(1));await st.pending;
 p.set('k',JSON.stringify(game(2)));                   // text written, meta not (power loss)
 const r=await st.recover('k');assert.equal(r.torn,true);assert.equal(r.from,'mirror');assert.equal(r.state.day,1,'content x meta hash mismatch is never approved');
 // old saves (meta without hash/writer) are not torn and a new instance saves over them normally
 const p2=memPrimary();p2.set('k',JSON.stringify(game(5)));p2.set('k:meta',JSON.stringify({seq:7,at:1}));
 const st2=createStore({primary:p2,now,valid});const r2=await st2.recover('k');assert.equal(r2.torn,false);assert.equal(r2.state.day,5);
 assert.equal(st2.save('k',game(6)),true);assert.equal(JSON.parse(p2.get('k:meta')).seq,8);
 // a blind write over an existing save is refused (7396389683); after adopting the revision it read, it saves
 const st3=createStore({primary:p2,now,valid});assert.equal(st3.save('k',game(7)),false);assert.equal(st3.status().where,'conflict');
 st3.adopt('k');assert.equal(st3.save('k',game(7)),true);
 // a brand-new key (first career on this browser) needs no adoption
 assert.equal(createStore({primary:memPrimary(),now,valid}).save('novo',game(1)),true);
 // the game state stays byte-for-byte the plain JSON (no envelope fields added)
 assert.equal(p2.get('k'),JSON.stringify(game(7)));
}
console.log('store abas ok');

// A stale tab left open keeps autosaving: one conflict slot, replaced, and the player's other backups survive.
// Backups of one instance run one at a time (no pruning from a stale list); a backup failure stays visible.
{
 const p=memPrimary(),mi=memMirror(),A=createStore({primary:p,mirror:mi,now,valid,writer:'A'}),B=createStore({primary:p,mirror:mi,now,valid,writer:'B'});
 A.save('k',game(1));await A.pending;await A.recover('k');await B.recover('k');
 await A.backup('k','Antes de importar',JSON.stringify(game(1)));await A.backup('k','Cópia manual',JSON.stringify(game(50)));
 A.save('k',game(2));await A.pending;
 for(let i=0;i<12;i++){assert.equal(B.save('k',game(100+i)),false);}await B.pending;
 const labels=(await B.backups('k')).map(b=>b.label);
 assert.equal(labels.filter(l=>/Conflito/.test(l)).length,1,'a single conflict slot');
 assert.ok(labels.includes('Antes de importar')&&labels.includes('Cópia manual'),'other backups were not evicted: '+labels);
 const c=(await B.backups('k')).find(b=>/Conflito/.test(b.label));assert.equal((await B.readBackup('k',c.id)).day,111,'the slot holds the latest refused state');
 // concurrent backups in one instance keep the cap exactly
 await Promise.all(Array.from({length:9},(_,i)=>A.backup('k','lote '+i,JSON.stringify(game(200+i)))));
 assert.equal((await A.backups('k')).length,MAX_BACKUPS);
 // failure stays in the status until the next successful save
 mi.fail=true;const C=createStore({primary:p,mirror:mi,now,valid,writer:'C'});await C.recover('k').catch(()=>{});
 A.save('k',game(3));await A.pending.catch(()=>{});assert.equal(C.save('k',game(4)),false);await C.pending;
 C.save('k',game(5));assert.ok(C.status().backupError,'backup failure visible on the next refused save too');
 mi.fail=false;C.adopt('k');assert.equal(C.save('k',game(6)),true);assert.equal(C.status().backupError,undefined);
}
console.log('store conflito sem inundação ok');

// Interleaving between tabs (7396389683), at three points of tab A's save. Each case: one write wins, the other tab
// is refused as a conflict (now or on its next save) and its progress is kept as a backup; nothing is lost silently.
for(const point of ['between text and meta','after meta','inside A read']){
 const p=memPrimary(),mi=memMirror();mi.setIfNewer=async(k,v)=>{const c=mi.m.get(k);if(c&&c.meta&&c.meta.seq>=v.meta.seq)return false;mi.m.set(k,structuredClone(v));return true};
 const A=createStore({primary:p,mirror:mi,now,valid,writer:'A'}),B=createStore({primary:p,mirror:mi,now,valid,writer:'B'});
 A.save('k',game(1));await A.pending;await A.recover('k');await B.recover('k');
 let fired=false,bOk=null,seenA=false;const rawSet=p.set.bind(p),rawGet=p.get;
 const fire=()=>{fired=true;bOk=B.save('k',game(3))};
 if(point==='inside A read'){let armed=true;p.get=k=>{const v=rawGet(k);if(armed&&k==='k:meta'){armed=false;fire()}return v}}
 else p.set=function(k,v){rawSet(k,v);if(k==='k'&&v.includes('"day":2'))seenA=true;const hit=point==='between text and meta'?k==='k':k==='k:meta';if(hit&&seenA&&!fired)fire()};
 const aOk=A.save('k',game(2));p.set=rawSet;p.get=rawGet;await A.pending;await B.pending;
 assert.equal(fired,true,point);
 // who won now
 const winner=JSON.parse(p.get('k')).day===3?'B':'A',loser=winner==='A'?B:A,loserDay=winner==='A'?3:2;
 // intent-meta lands before the text, so B already sees A's newer revision here and is refused (A wins)
 if(point==='between text and meta'){assert.equal([aOk,bOk,winner].join(),'true,false,A')}
 if(point==='after meta'){assert.equal([aOk,bOk,winner].join(),'true,false,A')}
 if(point==='inside A read'){assert.equal([aOk,bOk,winner].join(),'true,true,A','B verified before A overwrote it');
  // B finds out on its next save (same seq, other writer): refused, progress kept
  assert.equal(B.save('k',game(3)),false);await B.pending;assert.equal(B.status().where,'conflict')}
 assert.equal(loser.status().where,'conflict',point+': loser in conflict');
 const bk=(await loser.backups('k')).find(x=>/Conflito/.test(x.label));assert.ok(bk,point+': loser backup exists');
 assert.equal((await loser.readBackup('k',bk.id)).day,loserDay,point+': loser progress kept');
 // and the loser keeps being refused until it adopts the newer save
 assert.equal(loser.save('k',game(99)),false,point+': refused until adoption');await loser.pending;
 loser.adopt('k');assert.equal(loser.save('k',game(5)),true,point+': saves after adoption');
}
// setIfNewer reports a refused (stale) mirror write: never announced as kept in the mirror
{
 const p=memPrimary(400),mi=memMirror();mi.setIfNewer=async()=>false;const st=createStore({primary:p,mirror:mi,now,valid});
 st.save('k',game(2));await st.pending;assert.equal(st.save('k',game(40)),false);await st.pending;
 assert.notEqual(st.status().where,'mirror','a refused mirror write is not reported as kept');
}
console.log('store intercalação ok');
// Conflict + backup failure (7396389683, 7396830091): status reports the backup error, so the UI says NOT kept
{
 const p=memPrimary(),mi=memMirror();const A=createStore({primary:p,mirror:mi,now,valid,writer:'A'}),B=createStore({primary:p,mirror:mi,now,valid,writer:'B'});
 A.save('k',game(1));await A.pending;await A.recover('k');await B.recover('k');
 assert.equal(B.save('k',game(2)),true);await B.pending;
 mi.fail=true;assert.equal(A.save('k',game(9)),false);await A.pending;
 const st=A.status();assert.equal(st.where,'conflict');assert.ok(st.backupError,'backup failure is reported');
 assert.equal(JSON.parse(p.get('k')).day,2,'the other tab save is untouched');
 // once the backup works again the error clears on the next refused save
 mi.fail=false;assert.equal(A.save('k',game(9)),false);await A.pending;assert.equal(A.status().backupError,undefined);
 console.log('store conflito com falha de cópia ok');
}
// Residual race (7396892134): B reads the old revision inside its save, A writes and confirms, B writes the same seq.
// A's confirmation was wrong; lostRace detects it and keepLost preserves A's progress before any adoption.
{
 const p=memPrimary(),mi=memMirror();const A=createStore({primary:p,mirror:mi,now,valid,writer:'A'}),B=createStore({primary:p,mirror:mi,now,valid,writer:'B'});
 A.save('k',game(1));await A.pending;await A.recover('k');await B.recover('k');
 const rawGet=p.get;let armed=true;
 // B's save: right after B reads the meta, A saves completely (and confirms)
 p.get=k=>{const v=rawGet(k);if(armed&&k==='k:meta'){armed=false;assert.equal(A.save('k',game(2)),true,'A confirms')}return v};
 assert.equal(B.save('k',game(3)),true,'B confirms too');p.get=rawGet;await A.pending;await B.pending;
 assert.equal(JSON.parse(p.get('k')).day,3);assert.equal(A.lostRace('k'),true,'A detects its write was replaced');assert.equal(B.lostRace('k'),false);
 assert.equal(A.keepLost('k',game(2)),false);await A.pending;
 const bk=(await A.backups('k')).find(x=>/Conflito/.test(x.label));assert.equal((await A.readBackup('k',bk.id)).day,2,'A progress kept');
 assert.equal(A.save('k',game(4)),false,'refused until adoption');await A.pending;A.adopt('k');assert.equal(A.lostRace('k'),false);
 // a legitimately newer save from B (after reading A) is not a lost race
 const p2=memPrimary(),X=createStore({primary:p2,now,valid,writer:'X'}),Y=createStore({primary:p2,now,valid,writer:'Y'});
 X.save('k',game(1));await X.recover('k');await Y.recover('k');X.save('k',game(2));Y.adopt('k');Y.save('k',game(3));assert.equal(X.lostRace('k'),false);
 console.log('store corrida residual ok');
}
// Ping-pong (Live Demo 2026-12-04): a clean tab that adopts and saves the same state writes nothing, so the other
// tab gets no storage event and the two never keep re-saving each other's identical save.
{
 const p=memPrimary();const A=createStore({primary:p,now,valid,writer:'A'}),B=createStore({primary:p,now,valid,writer:'B'});
 A.save('k',game(1));await B.recover('k');const seq=JSON.parse(p.get('k:meta')).seq;let writes=0;const raw=p.set.bind(p);p.set=(k,v)=>{writes++;raw(k,v)};
 assert.equal(B.save('k',game(1)),true);assert.equal(B.status().unchanged,true);assert.equal(writes,0,'nothing written');
 assert.equal(JSON.parse(p.get('k:meta')).seq,seq);p.set=raw;
 assert.equal(B.save('k',game(2)),true,'a real change still saves');assert.equal(JSON.parse(p.get('k:meta')).writer,'B');
 assert.equal(A.save('k',game(5)),false,'A is behind B now');
 console.log('store sem pingue-pongue ok');
}
// DBA audit 7444065409 P1.2 (ui-store): the primary is replaced only after its backup succeeds, the save is read back
// before announcing a recovery, and a failed backup leaves the current save untouched with a truthful message
{const ui=(await import('node:fs')).readFileSync(new URL('../ui-store.js',import.meta.url),'utf8');
 assert.match(ui,/st\.backup\(store,'Principal substituído na recuperação',raw\):Promise\.resolve\(\)\)\.then\(async\(\)=>\{\s*s=r\.state/,'replace only after the backup');
 assert.match(ui,/back&&back\.team===s\.team\?'Save recuperado[^']*\(conferido\)':'Recuperação não confirmada/,'message from the read-back');
 assert.match(ui,/\(\)=>toast\('Recuperação adiada/,'backup failure: nothing replaced');
 assert.doesNotMatch(ui,/Principal substituído na recuperação',raw\)\.catch\(\(\)=>\{\}\);s=r\.state/,'old fire-and-forget path gone');
 console.log('ui-store recuperação conferida ok')}

// RCA persistência P0: intent-meta -> text -> final meta; save()=false nunca ressuscita estado com rollback.
{
 // final meta fails after text landed: primary holds the state (pending meta hash matches) -> save true, recover new
 const p=memPrimary(),mi=memMirror(),st=createStore({primary:p,mirror:mi,now,valid,writer:'A'});
 st.save('k',game(1));await st.pending;
 const rawSet=p.set.bind(p);let metaWrites=0;
 p.set=(k,v)=>{if(k==='k:meta'&&++metaWrites===2){const e=new Error('full');e.name='QuotaExceededError';throw e}rawSet(k,v)};
 assert.equal(st.save('k',game(2)),true,'text + pending-meta hash match is persisted, not a false failure');
 assert.equal(st.status().metaPending,true);p.set=rawSet;await st.pending;
 const r=await createStore({primary:p,mirror:mi,valid,writer:'B'}).recover('k');
 assert.equal(r.state.day,2);assert.equal(r.torn,false);
}
{
 // text quota after intent meta, mirror lands: recover takes the mirror revision (seq above committed prevSeq)
 const p=memPrimary(),mi=memMirror();mi.setIfNewer=async(k,v)=>{const c=mi.m.get(k);if(c&&c.meta.seq>=v.meta.seq)return false;mi.m.set(k,structuredClone(v));return true};
 const st=createStore({primary:p,mirror:mi,now,valid,writer:'A'});
 st.save('k',game(1));await st.pending;
 const rawSet=p.set.bind(p);p.set=(k,v)=>{if(k==='k'){const e=new Error('full');e.name='QuotaExceededError';throw e}rawSet(k,v)};
 assert.equal(st.save('k',game(2)),false);assert.equal(st.status().where,'mirror-pending');await st.pending;
 assert.equal(st.status().where,'mirror','settled status distinguishes persisted-in-mirror from not persisted');
 const r=await createStore({primary:p,mirror:mi,valid,writer:'B'}).recover('k');
 assert.equal(r.from,'mirror');assert.equal(r.state.day,2);
}
{
 // text quota after intent meta, mirror also fails: recover returns the OLD committed state, seq never reused
 const p=memPrimary(),mi=memMirror();mi.fail=true;
 const st=createStore({primary:p,mirror:mi,now,valid,writer:'A'});
 st.save('k',game(1));await st.pending;
 const rawSet=p.set.bind(p);p.set=(k,v)=>{if(k==='k'){const e=new Error('full');e.name='QuotaExceededError';throw e}rawSet(k,v)};
 assert.equal(st.save('k',game(2)),false);await st.pending;assert.equal(st.status().where,'none');
 const B=createStore({primary:p,mirror:mi,valid,writer:'B'});const r=await B.recover('k');
 assert.equal(r.from,'primary');assert.equal(r.state.day,1,'uncommitted intent does not resurrect the rolled-back state');
 assert.equal(r.torn,true);
 p.set=rawSet;assert.equal(B.save('k',game(3)),true);assert.ok(JSON.parse(p.get('k:meta')).seq>2,'pending seq is not reused');
}
console.log('store intent-meta RCA ok');

// Web Locks cycle: per-save lock covering re-read/validate, persist/confirm, primary/mirror reconciliation.
function fakeLocks(){const chains=new Map(),names=[];return {names,request(name,cb){names.push(name);
 const prev=chains.get(name)||Promise.resolve();const p=prev.then(()=>cb(),()=>cb());chains.set(name,p.catch(()=>{}));return p}}}
const rewardState=()=>({v:1,team:'LOUD',day:1,roster:['a'],coins:120,cards:['c1','c2'],paid:[]});
const claimReward=d=>{if(d.paid.includes('rec-day-1'))return {already:true};d.paid.push('rec-day-1');d.coins+=350;return {reward:350}};
{
 // reward disputed by two tabs: one revision pays, the other re-reads under the lock and sees it paid
 const p=memPrimary(),mi=memMirror();mi.setIfNewer=async(k,v)=>{const c=mi.m.get(k);if(c&&c.meta.seq>=v.meta.seq)return false;mi.m.set(k,structuredClone(v));return true};
 const locks=fakeLocks();
 const A=createStore({primary:p,mirror:mi,now,valid,writer:'A',locks}),B=createStore({primary:p,mirror:mi,now,valid,writer:'B',locks});
 assert.equal(A.lockMode,'web');
 assert.ok((await A.saveLocked('k',rewardState())).ok);
 const [ra,rb]=await Promise.all([A.transact('k',claimReward),B.transact('k',claimReward)]);
 assert.equal([ra,rb].filter(r=>r.result.reward===350).length,1,'exactly one tab is paid');
 assert.equal([ra,rb].filter(r=>r.result.already).length,1,'the other sees the reward already claimed');
 const final=JSON.parse(p.get('k'));
 assert.equal(final.coins,470,'coins credited once, none lost');assert.deepEqual([...final.cards],['c1','c2'],'cards preserved');
 assert.equal(JSON.parse(p.get('k:meta')).seq,2,'one single new revision for the reward');
 assert.ok(locks.names.every(n=>n==='nexus-save:k'),'lock is per save key');
 // confirmation bound to operation/revision
 const w1=await A.saveLocked('k',{...final,day:2}),w2=await A.saveLocked('k',{...final,day:3});
 assert.notEqual(w1.op,w2.op);assert.equal(A.status().op,w2.op);assert.equal(A.status().seq,w2.seq);
 assert.equal(w1.hash,hash(JSON.stringify({...final,day:2})));assert.equal(w2.seq,w1.seq+1);
 console.log('store web-locks disputa de recompensa ok');
}
{
 // content/meta failures: intent, text and final meta; mirror confirms or not; no resurrection, no loss
 for(const point of ['intent','text','final']){
  for(const mirrorOk of [true,false]){
   const p=memPrimary(),mi=memMirror();mi.setIfNewer=async(k,v)=>{if(!mirrorOk)throw new Error('disk');const c=mi.m.get(k);if(c&&c.meta.seq>=v.meta.seq)return false;mi.m.set(k,structuredClone(v));return true};
   const st=createStore({primary:p,mirror:mi,now,valid,writer:'A',locks:fakeLocks()});
   assert.ok((await st.saveLocked('k',rewardState())).ok);
   const raw=p.set.bind(p);let metaWrites=0;
   p.set=(k,v)=>{const hit=point==='text'?k==='k':k==='k:meta'&&++metaWrites===(point==='intent'?1:2);
    if(hit){const e=new Error('full');e.name='QuotaExceededError';throw e}raw(k,v)};
   const next={...rewardState(),coins:470,paid:['rec-day-1']};
   const res=await st.saveLocked('k',next);p.set=raw;
   assert.equal(res.seq,2);assert.equal(st.status().op,res.op,'status bound to this operation');
   if(point==='final'){assert.equal(res.ok,true,'text+pending hash is confirmed');assert.equal(res.where,'primary')}
   else if(mirrorOk){assert.equal(res.ok,true,point);assert.equal(res.where,'mirror')}
   else{assert.equal(res.ok,false,point);assert.equal(res.where,'none')}
   const r=await createStore({primary:p,mirror:mi,valid,writer:'B',locks:fakeLocks()}).recover('k');
   assert.equal(r.state.coins,res.ok?470:120,point+' mirrorOk='+mirrorOk+': recover matches confirmation');
   assert.deepEqual([...r.state.cards],['c1','c2']);
  }
 }
 console.log('store web-locks falha conteúdo/meta ok');
}
{
 // mirror-pending followed by another action: the second transaction waits for the lock, then re-reads
 const p=memPrimary(),mi=memMirror();let release;
 mi.setIfNewer=(k,v)=>new Promise(res=>{release=()=>{mi.m.set(k,structuredClone(v));res(true)}});
 const locks=fakeLocks();
 const A=createStore({primary:p,mirror:mi,now,valid,writer:'A',locks}),B=createStore({primary:p,mirror:mi,now,valid,writer:'B',locks});
 const first=A.saveLocked('k',rewardState());let secondDone=false;
 const second=B.transact('k',claimReward).then(r=>{secondDone=true;return r});
 await new Promise(r=>setTimeout(r,10));
 assert.equal(secondDone,false,'second action waits while mirror confirmation is pending');
 release();mi.setIfNewer=async(k,v)=>{const c=mi.m.get(k);if(c&&c.meta.seq>=v.meta.seq)return false;mi.m.set(k,structuredClone(v));return true};
 assert.ok((await first).ok);const rb=await second;
 assert.equal(rb.result.reward,350);assert.equal(JSON.parse(p.get('k')).coins,470,'both actions applied in order');
 console.log('store web-locks mirror-pending + outra ação ok');
}
{
 // reload during persistence: final meta never landed, mirror never confirmed -> pending hash commits the text
 const p=memPrimary(),mi=memMirror();mi.setIfNewer=()=>new Promise(()=>{});// tab dies before mirror confirms
 const st=createStore({primary:p,mirror:mi,now,valid,writer:'A',locks:fakeLocks()});
 mi.setIfNewer=async(k,v)=>{mi.m.set(k,structuredClone(v));return true};
 assert.ok((await st.saveLocked('k',rewardState())).ok);
 mi.setIfNewer=()=>new Promise(()=>{});
 const raw=p.set.bind(p);let metaWrites=0;
 p.set=(k,v)=>{if(k==='k:meta'&&++metaWrites===2)throw new Error('power loss');raw(k,v)};
 const dying=st.saveLocked('k',{...rewardState(),coins:470,paid:['rec-day-1']});dying.catch(()=>{});
 await new Promise(r=>setTimeout(r,10));p.set=raw;// reload: new instance, lock released by the browser
 const B=createStore({primary:p,mirror:mi,valid,writer:'B',locks:fakeLocks()});
 const r=await B.recover('k');
 assert.equal(r.state.coins,470,'committed text survives reload during persistence');
 assert.deepEqual([...r.state.cards],['c1','c2']);
 mi.setIfNewer=async(k,v)=>{const c=mi.m.get(k);if(c&&c.meta.seq>=v.meta.seq)return false;mi.m.set(k,structuredClone(v));return true};
 const again=await B.transact('k',claimReward);
 assert.equal(again.result.already,true,'reward not paid twice after reload');
 assert.equal(JSON.parse(p.get('k')).coins,470);
 console.log('store web-locks reload durante persistência ok');
}
{
 // no Web Locks: treated fallback serializes this tab; cross-tab stale writes still conflict, nothing overwritten
 const p=memPrimary(),mi=memMirror();mi.setIfNewer=async(k,v)=>{const c=mi.m.get(k);if(c&&c.meta.seq>=v.meta.seq)return false;mi.m.set(k,structuredClone(v));return true};
 const A=createStore({primary:p,mirror:mi,now,valid,writer:'A',locks:null}),B=createStore({primary:p,mirror:mi,now,valid,writer:'B',locks:null});
 assert.equal(A.lockMode,'fallback');
 assert.ok((await A.saveLocked('k',rewardState())).ok);
 const [r1,r2]=await Promise.all([A.transact('k',claimReward),A.transact('k',claimReward)]);
 assert.equal([r1,r2].filter(r=>r.result.reward===350).length,1,'fallback queue serializes concurrent mutations');
 assert.equal(JSON.parse(p.get('k')).coins,470);
 await B.recover('k');assert.ok((await A.saveLocked('k',{...JSON.parse(p.get('k')),day:9})).ok);
 const stale=await B.saveLocked('k',{...rewardState(),coins:9999});
 assert.equal(stale.ok,false);assert.equal(stale.where,'conflict','stale tab refused without Web Locks');
 assert.equal(JSON.parse(p.get('k')).coins,470,'no coins invented or lost');
 const bk=(await B.backups('k')).find(x=>/Conflito/.test(x.label));
 assert.equal((await B.readBackup('k',bk.id)).coins,9999,'refused progress kept as backup');
 // lock request failing before the callback starts falls back instead of writing unlocked or throwing
 const denied=createStore({primary:p,mirror:mi,now,valid,writer:'C',locks:{request:async()=>{throw new Error('denied')}}});
 await denied.recover('k');assert.ok((await denied.saveLocked('k',{...JSON.parse(p.get('k')),day:10})).ok);
 console.log('store sem web-locks fallback ok');
}
{
 // hash validated on recovery and before adopting a storage event
 const p=memPrimary(),mi=memMirror();mi.setIfNewer=async(k,v)=>{mi.m.set(k,structuredClone(v));return true};
 const A=createStore({primary:p,mirror:mi,now,valid,writer:'A',locks:fakeLocks()});
 assert.ok((await A.saveLocked('k',rewardState())).ok);
 const meta=JSON.parse(p.get('k:meta'));
 assert.ok(await A.verifyCommitted('k',meta),'matching meta+hash verifies');
 assert.equal(await A.verifyCommitted('k',{...meta,hash:'deadbeef'}),null,'event meta with wrong hash is not adopted');
 assert.equal(await A.verifyCommitted('k',{...meta,seq:meta.seq+1}),null,'event meta ahead of committed text is not adopted');
 // tampered mirror (same length) never wins recovery
 const entry=mi.m.get('k');mi.m.set('k',{meta:{...entry.meta,seq:99},text:entry.text.replace('120','999')});
 const r=await createStore({primary:p,mirror:mi,valid,writer:'B',locks:fakeLocks()}).recover('k');
 assert.equal(r.from,'primary');assert.equal(r.state.coins,120,'hash-invalid mirror refused');
 console.log('store hash recuperação/storage ok');
}
{const ui=(await import('node:fs')).readFileSync(new URL('../ui-store.js',import.meta.url),'utf8');
 assert.match(ui,/st\.saveLocked\(store,snap[,)]/,'autosave re-snapshots inside the lock');
 assert.match(ui,/st\.verifyCommitted\(store,m\)/,'storage event hash-validated before adoption');
 const ut=(await import('node:fs')).readFileSync(new URL('../ui-ut.js',import.meta.url),'utf8');
 assert.match(ut,/st\.transact\(store,draft=>/,'UT mutations run in the store transaction');
 assert.match(ut,/window\.DomUT\.transact\(d=>DomUtCup\.recycle/,'recycle beyond utBusy is transactional');
 assert.match(ui,/saveBtn\.onclick=async/,'manual save button awaits res.ok');
 console.log('ui web-locks wiring ok')}

{
 // autosave queued behind a transaction re-snapshots inside the lock; stale expected revision is refused
 const p=memPrimary(),mi=memMirror();mi.setIfNewer=async(k,v)=>{const c=mi.m.get(k);if(c&&c.meta.seq>=v.meta.seq)return false;mi.m.set(k,structuredClone(v));return true};
 const A=createStore({primary:p,mirror:mi,now,valid,writer:'A',locks:fakeLocks()});
 assert.ok((await A.saveLocked('k',rewardState())).ok);
 let live=rewardState();
 const tx=A.transact('k',d=>{claimReward(d);live=structuredClone(d)});
 const auto=A.saveLocked('k',()=>JSON.stringify(live)); // queued: snapshot taken only after tx commits
 assert.ok((await tx).ok);assert.ok((await auto).ok);
 assert.equal(JSON.parse(p.get('k')).coins,470,'autosave did not overwrite the transaction with a stale snapshot');
 const stale=await A.saveLocked('k',{...rewardState(),coins:9999},{expectedSeq:1});
 assert.equal(stale.ok,false);assert.equal(stale.where,'conflict','stale expected revision refused');
 assert.equal(JSON.parse(p.get('k')).coins,470);
 // incompatible primary with no mirror: nothing approved
 const p2=memPrimary();const B=createStore({primary:p2,now,valid,writer:'B',locks:fakeLocks()});
 assert.ok((await B.saveLocked('k',rewardState())).ok);
 p2.set('k',JSON.stringify({...rewardState(),coins:999}));
 const r=await createStore({primary:p2,valid,writer:'C',locks:fakeLocks()}).recover('k');
 assert.equal(r.state,null,'hash-incompatible primary without mirror is not approved');assert.equal(r.torn,true);
 console.log('store autosave/reconcile hash final ok');
}

{
 // final validation: a hash-incompatible primary refused by recover() is never re-saved under a fresh meta
 const p=memPrimary(),mi=memMirror();mi.setIfNewer=async(k,v)=>{mi.m.set(k,structuredClone(v));return true};
 const A=createStore({primary:p,mirror:mi,now,valid,writer:'A',locks:fakeLocks()});
 assert.ok((await A.saveLocked('k',rewardState())).ok);
 const tampered=JSON.stringify({...rewardState(),coins:9999});p.set('k',tampered);
 const e=mi.m.get('k');mi.m.set('k',{meta:e.meta,text:JSON.stringify({...rewardState(),coins:8888})});
 const B=createStore({primary:p,mirror:mi,now,valid,writer:'B',locks:fakeLocks()});
 assert.equal((await B.recover('k')).state,null,'refused state stays refused');
 const metaBefore=p.get('k:meta');
 const res=await B.saveLocked('k',JSON.parse(tampered));
 assert.equal(res.ok,false);assert.equal(res.where,'refused','boot autosave cannot launder the refused state');
 assert.equal(p.get('k'),tampered,'refused text untouched');assert.equal(p.get('k:meta'),metaBefore,'meta untouched');
 const replaced=await B.saveLocked('k',rewardState(),{replaceRefused:true});
 assert.ok(replaced.ok,'explicit replacement (import/new career) may overwrite');
 assert.equal(JSON.parse(p.get('k')).coins,120);
 console.log('store arranque estado recusado ok');
}
{
 // final validation: economic transaction without proven Web Lock exclusion is refused before mutating
 const p=memPrimary(),mi=memMirror();mi.setIfNewer=async(k,v)=>{mi.m.set(k,structuredClone(v));return true};
 const A=createStore({primary:p,mirror:mi,now,valid,writer:'A',locks:null});
 assert.ok((await A.saveLocked('k',rewardState())).ok);
 let called=false;
 const tx=await A.transact('k',d=>{called=true;return claimReward(d)},{requireLock:true});
 assert.equal(tx.ok,false);assert.equal(tx.where,'no-lock');assert.equal(called,false,'mutator never runs without the lock');
 assert.equal(JSON.parse(p.get('k')).coins,120,'no reward without proven exclusion');
 const denied=createStore({primary:p,mirror:mi,now,valid,writer:'B',locks:{request:async()=>{throw new Error('denied')}}});
 const tx2=await denied.transact('k',d=>{called=true;return claimReward(d)},{requireLock:true});
 assert.equal(tx2.where,'no-lock','denied lock request does not fall back for economic ops');
 assert.equal(called,false);assert.equal(JSON.parse(p.get('k')).coins,120);
 const ui=(await import('node:fs')).readFileSync(new URL('../ui-store.js',import.meta.url),'utf8');
 assert.match(ui,/replaceRefused/,'startup wiring only replaces a refused state explicitly');
 const ut=(await import('node:fs')).readFileSync(new URL('../ui-ut.js',import.meta.url),'utf8');
 assert.match(ut,/requireLock:true/,'UT economy requires the Web Lock');
 assert.match(ut,/utTransact\(d=>E\.pack\(d\)\)/,'pack is an economic transaction');
 assert.match(ut,/DomUT\.transact\(d=>E\.simulate\(d,true\)\)/,'cardplay is an economic transaction');
 console.log('store economia sem web-locks bloqueada ok');
}
