// Fight first, save later: the real simulator's output (short window) goes through the DOM contract.
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
const S=createRequire(import.meta.url)('../battle-session.js');
const ctx=vm.createContext({console});vm.runInContext(readFileSync('col-sim/col-sim.js','utf8'),ctx,{filename:'col-sim.js'});
const {createDomSim}=vm.runInContext('ColSim',ctx);
const M='col-sim/map/',manifest=JSON.parse(readFileSync(M+'manifest.json','utf8')),layout=JSON.parse(readFileSync(M+'gameplay.json','utf8'));
const b=readFileSync(M+manifest.navigation),records={layout,manifest,navigation:b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength)};
const ROLES=['top','jungle','mid','adc','sup'];
const roster=['blue','red'].flatMap(side=>ROLES.map((role,i)=>({side,role,playerId:side+i,championId:side+'-'+role,overall:side==='blue'?85:70})));
const input={matchId:'m1',mode:'career',seed:7,roster,blueTactic:'balanced',redTactic:'balanced'};
// structured clone, as postMessage from the Worker would deliver it
const play=session=>{const s=createDomSim(records,session.seed,session.picks,session.mods,600);while(!s.done())s.step(200);return JSON.parse(JSON.stringify(s.finish()))};
for(const rating of [false,true]){
  const session=S.setup(input,{rating});
  assert.equal(session.mods===undefined,!rating,'rating is opt-in');
  assert.equal(new Set(session.picks.map(p=>p.championId)).size,10);
  const raw=play(session);
  const capped=await S.settle(session,raw);
  assert.equal(capped.ok,false);assert.equal(capped.reason,'MATCH_CAP_UNRESOLVED','an undecided fight is never saved');
  const won=await S.settle(session,{...raw,winner:1});
  assert.equal(won.ok,true,won.reason);assert.equal(won.outcome.winner,'red');assert.equal(won.outcome.players.length,10);
  assert.equal(won.outcome.seed,7);assert.equal(won.outcome.matchId,'m1');
}
const session=S.setup(input),raw={...play(session),winner:0};
assert.equal((await S.settle(S.setup({...input,seed:8}),raw)).ok,false,'a replay of another seed is refused');
assert.equal((await S.settle(S.setup(input,{rating:true}),raw)).reason,'SESSION_MODS_MISMATCH');
assert.equal((await S.settle(session,null)).ok,false,'a broken Worker answer falls back, never throws');
assert.equal((await S.settle(S.setup({...input,mode:'ut-online'}),raw)).reason,'SERVER_REQUIRED','online results never come from the browser');
console.log('battle-session ok: só luta decidida e conferida pode ser gravada');
