// Run: node --test tests/battle-contract.test.cjs
const test=require("node:test");
const assert=require("node:assert/strict");
const C=require("../battle-contract.js");
const roster=["blue","red"].flatMap(side=>C.ROLES.map((role,i)=>({side,role,playerId:side+i,championId:side+i,overall:75+i})));
const req={matchId:"test-1",mode:"career",seed:42,roster,blueTactic:"balanced",redTactic:"balanced"};
const provider={version:"fixture-1",supports:()=>true,async run(r){return {winner:"blue",ticks:100,contentVersion:"fixture-map",players:r.roster.map(p=>({slot:p.slot,kills:1,deaths:1,assists:0})),replay:{seed:r.seed}}}};
const map=id=>id;
test("canonical roster and no save mutation",async()=>{const before=JSON.stringify(req);const run=C.adapter(provider,map);const a=await run(req);assert.equal(a.players.length,10);assert.deepEqual(a,await run({...req,roster:[...roster].reverse()}));assert.equal(JSON.stringify(req),before);});
test("reject duplicate pick",()=>assert.throws(()=>C.prepare({...req,roster:roster.map((p,i)=>i===1?{...p,championId:roster[0].championId}:p)}),/INVALID_PICK/));
test("reject incomplete draft",()=>assert.throws(()=>C.prepare({...req,roster:roster.slice(1)}),/INVALID_ROSTER/));
test("reject bad seed",()=>assert.throws(()=>C.prepare({...req,seed:NaN}),/INVALID_MATCH/));
test("reject unsupported champion before engine call",async()=>{let called=0;const run=C.adapter({...provider,supports:()=>false,run(){called++;}},map);await assert.rejects(run(req),/UNSUPPORTED_CHAMPION/);assert.equal(called,0);});
test("reject mapping collision",async()=>assert.rejects(C.adapter(provider,()=>"same")(req),/AMBIGUOUS_MAPPING/));
test("online requires server execution",async()=>{await assert.rejects(C.adapter(provider,map)({...req,mode:"ut-online"}),/SERVER_REQUIRED/);assert.equal((await C.adapter(provider,map,"server")({...req,mode:"ut-online"})).winner,"blue");});
test("cap is explicit and never silently rerolled",async()=>{let calls=0;await assert.rejects(C.adapter({...provider,async run(r){calls++;return {...await provider.run(r),winner:null};}},map)(req),/MATCH_CAP_UNRESOLVED/);assert.equal(calls,1);});
test("invalid stats refused",async()=>assert.rejects(C.adapter({...provider,async run(r){const a=await provider.run(r);a.players[0].kills=-1;return a;}},map)(req),/INVALID_STATS/));
