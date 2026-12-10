// STORE-V2 core: compare-and-set between two writers, quota failure, damaged entry, idempotent import.
// The adapter here serialises updates as an IndexedDB read-write transaction does; the real browser is covered in stage 2.
import assert from 'node:assert/strict';
import '../nexus-store-v2.js';
const {createStoreV2}=globalThis.NexusStoreV2;

function memory(){const m=new Map();let queue=Promise.resolve(),failWith=null;
 return {m,fail:e=>{failWith=e},get:async k=>m.has(k)?structuredClone(m.get(k)):null,
  update(k,fn){const run=()=>{const v=fn(m.has(k)?structuredClone(m.get(k)):null);if(v===undefined)return;if(failWith){const e=failWith;throw e}m.set(k,v)};const p=queue.then(run);queue=p.catch(()=>{});return p}}}
const valid=x=>x.v===1;
const db=memory(),a=createStoreV2({db,valid}),b=createStoreV2({db,valid});

assert.deepEqual(await a.load('s'),{state:null,rev:0,from:'none'});
assert.deepEqual(await a.save('s',{v:1,n:1},0),{ok:true,rev:1});
// two pages that read the same revision: only the first write lands, the second is told and keeps its state
const [x,y]=await Promise.all([a.save('s',{v:1,n:'a'},1),b.save('s',{v:1,n:'b'},1)]);
assert.equal([x,y].filter(r=>r.ok).length,1);assert.equal([x,y].find(r=>!r.ok).reason,'conflito');
assert.equal((await a.load('s')).state.n,'a');
assert.equal((await a.save('s',{v:1,n:'a'},2)).unchanged,true,'same text writes nothing');

// full disk: refused, old record whole
const quota=new Error('cheio');quota.name='QuotaExceededError';db.fail(quota);
assert.equal((await a.save('s',{v:1,n:'grande'},2)).reason,'quota');db.fail(null);
assert.equal((await a.load('s')).state.n,'a');

// damaged current entry: the previous one is returned, and the next save does not keep the damaged text
db.m.get('s').text='{"v":1,"n":"cortado';
const r=await a.load('s');assert.equal(r.from,'previous');assert.equal(r.state.n,1);assert.equal(r.rev,2);
assert.equal((await a.save('s',{v:1,n:2},r.rev)).rev,3);assert.equal(JSON.parse(db.m.get('s').prev.text).n,1);

// import of the old save: once, also with two pages at the same time; unreadable text is refused
const fresh=memory(),c=createStoreV2({db:fresh,valid}),old=JSON.stringify({v:1,n:'antigo'});
const both=await Promise.all([c.importLegacy('s',old),c.importLegacy('s',old)]);
assert.deepEqual(both.map(o=>o.imported),[true,false]);assert.equal((await c.load('s')).state.n,'antigo');
assert.equal((await c.importLegacy('s','{quebrado')).ok,false);assert.equal((await c.importLegacy('s','{"v":9}')).ok,false);
console.log('store-v2: ok');
