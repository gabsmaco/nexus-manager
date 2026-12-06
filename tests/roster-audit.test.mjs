// tools/roster-audit.mjs: reports vacant positions of documented participants and absent teams; never fills anything.
import assert from 'node:assert/strict';
const {audit}=await import('../tools/roster-audit.mjs');
const R=['top','jungle','mid','adc','sup'];
const D={teams:[{id:'A',region:'X'},{id:'B',region:'X'},{id:'C',region:'Y'}],
 players:[...R.map(r=>({id:'a'+r,team:'A',role:r})),{id:'b1',team:'B',role:'mid'}]};
const before=JSON.stringify(D);
const out=audit(D,{tier1:reg=>reg==='X'?{league:'L',year:'2026',teams:['A','B','Z']}:null});
const x=out.find(r=>r.region==='X'),y=out.find(r=>r.region==='Y');
assert.equal(x.full,1);assert.equal(x.teams,2);assert.equal(x.incomplete,2);
assert.deepEqual(x.participants.find(p=>p.id==='B').vacant,['top','jungle','adc','sup']);
assert.deepEqual(x.participants.find(p=>p.id==='Z'),{id:'Z',absent:true,vacant:R});
assert.equal(y.tier1,null);assert.equal(y.participants.length,0);
assert.equal(JSON.stringify(D),before,'read-only');
console.log('roster-audit ok');
