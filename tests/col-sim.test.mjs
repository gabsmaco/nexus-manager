// The embedded battle simulator (col-sim/col-sim.js, the COL's tick sim, MIT) as the game loads it: same seed and picks =
// same match; the rating multipliers change the match and a neutral one changes nothing; the result has the COL runner's
// shape (what battle-col-provider validates). Short window (3 min 20 s of game time); a full match is the same loop.
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
const ctx=vm.createContext({console});vm.runInContext(readFileSync('col-sim/col-sim.js','utf8'),ctx,{filename:'col-sim.js'});
const {createDomSim,DOM_MAX_TICKS}=vm.runInContext('ColSim',ctx);
const M='col-sim/map/',manifest=JSON.parse(readFileSync(M+'manifest.json','utf8')),layout=JSON.parse(readFileSync(M+'gameplay.json','utf8'));
const b=readFileSync(M+manifest.navigation),navigation=b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength);
const records={layout,manifest,navigation};
const IDS=['korrath','dain','sylra','fenn','elowen','vesk','ashvyn','maera','torv','rhoka'],ROLES=['top','jungle','mid','bot','bot'];
const picks=[0,1].flatMap(team=>ROLES.map((r,i)=>({name:team+':'+i,team,championId:IDS[team*5+i],sigils:['riftstep','mend'],bot:r==='jungle'?'jungler':'laner',lanes:[r]})));
const WINDOW=4000;
function run(seed,mods,ticks=WINDOW){const s=createDomSim(records,seed,picks,mods,ticks);while(!s.done())s.step(200);return {s,r:s.finish()}}
assert.equal(DOM_MAX_TICKS,48000,'same cap as the COL runner');
const a=run(11),a2=run(11);
assert.deepEqual(a.r.record.checks,a2.r.record.checks,'same seed, same checks');assert.equal(a.s.checksum(),a2.s.checksum());
assert.deepEqual(a.r.score,a2.r.score);assert.equal(a.r.record.checks.length,Math.floor(a.r.ticks/200),'one check per 200 ticks');
assert.equal(a.r.unitIds.length,10);assert.equal(a.r.score.length,10);assert.equal(a.r.record.version,10);assert.equal(a.r.record.seed,11);
for(const k of ['unitId','team','championId','kills','deaths','assists'])assert.ok(k in a.r.score[0],'score row has '+k);
assert.notEqual(run(12).s.checksum(),a.s.checksum(),'another seed, another match');
const neutral=run(11,Array.from({length:10},()=>({hpMul:1,dmgMul:1})));assert.equal(neutral.s.checksum(),a.s.checksum(),'neutral rating changes nothing');
const mods=Array.from({length:10},(_,i)=>i===0?{hpMul:1.1,dmgMul:1.1}:{hpMul:1,dmgMul:1}),boost=run(11,mods);
assert.notEqual(boost.s.checksum(),a.s.checksum(),'a real rating changes the match');assert.equal(run(11,mods).s.checksum(),boost.s.checksum(),'and it is repeatable');
assert.deepEqual(JSON.parse(JSON.stringify(boost.r.record.domSeatMods)),mods,'the record carries the seat mods a re-simulation needs');
const hp=(m)=>createDomSim(records,11,picks,m).sample().units.find(u=>u.kind==='champion').maxHp;
assert.ok(Math.abs(hp(mods)-hp()*1.1)<1e-3,'+10% rating = +10% life');
const cap=run(11,undefined,600).r;assert.equal(cap.ticks,600);assert.equal(cap.winner,null,'the cap is a draw');
console.log('col-sim ok: mesma semente = mesmo resultado, nota muda a partida, formato do resultado do COL');
