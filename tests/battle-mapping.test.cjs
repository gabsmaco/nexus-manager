const test=require("node:test");
const assert=require("node:assert/strict");
const C=require("../battle-contract.js"),M=require("../battle-mapping.js");
const roster=n=>["blue","red"].flatMap(side=>C.ROLES.map(role=>({side,role,playerId:side+role,championId:"c"+n+side+role,overall:80})));
test("13 distinct kits in the pools",()=>assert.equal(new Set(Object.values(M.POOLS).flat()).size,13));
test("500 drafts: always 10 distinct kits from the seat's pool, independent of input order",()=>{
  for(let n=0;n<500;n++){const r=roster(n),a=M.plan(r),b=M.plan([...r].reverse());
    assert.equal(new Set(a.declared.map(d=>d.kit)).size,10);
    for(const d of a.declared)assert.ok(M.POOLS[d.role].includes(d.kit));
    assert.deepEqual(a.declared,b.declared)}});
test("the contract accepts the mapping (no AMBIGUOUS_MAPPING)",async()=>{
  const r=roster(7),p=M.plan(r),provider={version:"fixture",supports:()=>true,async run(q){return {winner:"red",ticks:10,contentVersion:"x",replay:{},players:q.roster.map(s=>({slot:s.slot,kills:0,deaths:0,assists:0}))}}};
  const out=await C.adapter(provider,p.mapping)({matchId:"m1",mode:"career",seed:1,roster:r,blueTactic:"balanced",redTactic:"balanced"});
  assert.equal(out.winner,"red")});
test("invalid rosters refused",()=>{assert.throws(()=>M.plan(roster(1).slice(1)),/INVALID_ROSTER/);assert.throws(()=>M.plan(roster(1).map(p=>({...p,championId:"same"}))),/INVALID_ROSTER/)});
test("rating modifier is neutral at 75, monotonic and bounded",()=>{
  assert.equal(M.modifier(75),1);assert.equal(M.modifier(0),0.9);assert.equal(M.modifier(100),1.1);
  for(let r=1;r<=100;r++)assert.ok(M.modifier(r)>=M.modifier(r-1))});
