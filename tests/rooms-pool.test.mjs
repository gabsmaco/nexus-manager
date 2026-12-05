// beta-servidor-poc: room matches in a worker-thread pool. Same result as inline (determinism across threads), one
// computation per room even when both players press play together, forged/invalid results refused, idempotent.
import assert from 'node:assert/strict';
import {loadEngine} from '../server/rooms-server.mjs';
import {createPool} from '../server/match-pool.mjs';
import {measure} from '../tools/rooms-capacity.mjs';
const {E,K}=loadEngine();
// 1. K.play == K.matchResult + K.finish (pure split, same seed -> same result)
const deck=(p,s)=>K.ROLES.map((r,i)=>{const pool=E.D.players.filter(x=>x.role===r&&E.P[x.id]);const pl=pool[(i*7+s)%pool.length];return {uid:p+i,id:pl.id,role:r,rating:72+i,rarity:'OURO'}});
const snap=(p,s)=>{const c=deck(p,s);return K.snapshot(Object.fromEntries(c.map(x=>[x.role,x.uid])),c,'balanced')};
let room={id:'r0000000000000001',host:'ana',guest:'bia',state:'ready',rev:3,seed:12345,expiresAt:Date.now()+3600e3,snapshots:{host:snap('a',1),guest:snap('b',2)}};
assert.ok(!room.snapshots.host.error&&!room.snapshots.guest.error,'valid snapshots');
const now=Date.now(),inline=K.play(JSON.parse(JSON.stringify(room)),{E,P:E.P,now,seedOf:()=>777});
const res=K.matchResult(room,{E,P:E.P,seed:777}),fin=K.finish(JSON.parse(JSON.stringify(room)),res,now);
assert.equal(JSON.stringify(fin.room.result),JSON.stringify(inline.room.result),'split == play');
assert.equal(K.finish(fin.room,res,now).repeated,true,'finish is idempotent');
assert.equal(K.finish({...room,state:'open'},res,now).error,'sala não está pronta');
assert.equal(K.finish(JSON.parse(JSON.stringify(room)),{...res,v:-1},now).error,'resultado inválido','forged result version refused');
// 2. a worker computes exactly what the main thread computes
const pool=createPool({size:2});
const fromWorker=await pool.run({room:{host:room.host,guest:room.guest,snapshots:room.snapshots},seed:777});
assert.equal(JSON.stringify(fromWorker),JSON.stringify(res),'worker == main (determinism across threads)');
// 2b. final tactic chosen in the window (ChatGPT 7444065409 P1.1): the worker must use it, exactly like inline play
{const ch={...room,choice:{until:now-1,host:{tactic:'aggressive',at:now-5},guest:{tactic:'scaling',at:now-4}}};
 const want=K.matchResult(ch,{E,P:E.P,seed:777}),got=await pool.run({room:{host:ch.host,guest:ch.guest,snapshots:ch.snapshots,choice:ch.choice},seed:777});
 assert.equal(JSON.stringify(got),JSON.stringify(want),'worker uses the final tactics');
 assert.notEqual(JSON.stringify(want.draft)+JSON.stringify(want.kills)+want.minutes,JSON.stringify(res.draft)+JSON.stringify(res.kills)+res.minutes,'the final tactic changes this match (the test would catch the old payload)');
 assert.equal(K.windowOpen({...room,choice:{until:now+60e3}},now),true,'open window detected (the server answers inline, never starts the worker)')}
// 3. full HTTP flow with the pool: every room once, both players get the same result, one computation per room
const before=pool.stats().done,pairs=6,m=await measure(pairs,{E,K},{pool});
assert.equal(m.ok,pairs,JSON.stringify(m.errors));assert.equal(pool.stats().done-before,pairs,'one worker computation per room (both players share it)');
await pool.close();
console.log('rooms-pool ok · '+JSON.stringify({pairs:m.pairs,ok:m.ok,matchesPerMin:m.matchesPerMin,rssMB:m.rssMB}));
