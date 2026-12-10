// M5 (audit P1-6): with no rng supplied the match is seeded from the career state; the seed is stored in the save before the match and cleared after it; same state = same result; the draft is not part of the seed.
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
const roles=['top','jungle','mid','adc','sup'];
function seed(n){return ()=>{n=(Math.imul(n,1664525)+1013904223)>>>0;return n/4294967296}}
function load(real){
 const ctx=vm.createContext({window:{},console});
 const run=f=>vm.runInContext(readFileSync(f,'utf8'),ctx,{filename:f});
 run('data.js');
 if(real){run('real-base.js');for(let i=0;i<7;i++)run('real-players-'+i+'.js');ctx.window.NEXUS_DATA=ctx.window.NEXUS_REAL;}
 for(const f of ['leaguepedia-data.js','leaguepedia-adapter.js','ratings.js','draft-planner.js','engine.js','career-growth.js','draft-phase.js'])run(f);
 globalThis.__ctx=ctx;return ctx.window.NexusEngine;
}
const clone=o=>JSON.parse(JSON.stringify(o));
const E=load(true);
function career(){const s=E.initial('paiN Gaming');if(E.lineup(s).length<5)E.autoLine(s);assert.equal(E.lineup(s).length,5);return s}

// Official order: 6 bans, 6 picks, 4 bans, 4 picks; 5 bans and 5 picks per side; first pick goes to blue.
const J=x=>JSON.stringify(x);
const play=s=>{E.phaseStart(s,'blue');E.phaseAuto(s);return E.simulate(s)};// NO rng argument
const a=career(),b=clone(a);
const ra=play(a),rb=play(b);assert.ok(!ra.error,String(ra.error));
assert.equal(J([ra.win,ra.kills,ra.enemy,ra.minutes]),J([rb.win,rb.kills,rb.enemy,rb.minutes]),'same state, same match, same result');
assert.equal(a.matchSeed,null,'seed cleared after the match');
// the seed exists in the save while the match is pending, and replaying from that save gives the same result
const c=career();E.phaseStart(c,'blue');E.phaseAuto(c);const k=E.simulate(clone(c));
const d=clone(c);const rd=E.simulate(d);assert.equal(J([k.win,k.kills,k.enemy]),J([rd.win,rd.kills,rd.enemy]));
// an explicit rng is still honoured (tests, replays)
const e1=career(),e2=career();E.phaseStart(e1,'blue');E.phaseAuto(e1);E.phaseStart(e2,'blue');E.phaseAuto(e2);
const r1=E.simulate(e1,false,seed(1)),r2=E.simulate(e2,false,seed(1));assert.equal(J([r1.win,r1.kills,r1.enemy]),J([r2.win,r2.kills,r2.enemy]));
// no Math.random in the default path: counted inside the engine's own realm; the control proves the counter sees calls when the old default (an explicit Math.random) is used
{const M=vm.runInContext('Math',globalThis.__ctx),orig=M.random;let calls=0;M.random=()=>{calls++;return orig.call(M)};
 try{const f=career();E.phaseStart(f,'blue');E.phaseAuto(f);E.simulate(f);assert.equal(calls,0,'default match path does not touch Math.random');
  const g=career();E.phaseStart(g,'blue');E.phaseAuto(g);E.simulate(g,false,()=>M.random());assert.ok(calls>0,'negative control: an explicit Math.random IS counted')}finally{M.random=orig}}
console.log('match-seed: ok');
