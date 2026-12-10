// Delegation and long simulation: same result as manual play with the same decisions and rng, stop
// conditions, multi-season integrity (contracts, money, rosters), bounded save growth, old saves.
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
function seed(n){return ()=>{n=(Math.imul(n,1664525)+1013904223)>>>0;return n/4294967296}}
function load(extra=[]){
 const ctx=vm.createContext({window:{},console});
 const run=f=>vm.runInContext(readFileSync(f,'utf8'),ctx,{filename:f});
 run('data.js');run('real-base.js');for(let i=0;i<7;i++)run('real-players-'+i+'.js');ctx.window.NEXUS_DATA=ctx.window.NEXUS_REAL;
 for(const f of ['leaguepedia-data.js','leaguepedia-adapter.js','ratings.js','draft-planner.js','engine.js','career-growth.js','draft-phase.js','match-report.js',...extra,'sim-long.js'])run(f);
 return ctx.window.NexusEngine;
}
const E=load();
const clone=o=>JSON.parse(JSON.stringify(o));
const strip=s=>{const c=clone(s);delete c.delegation;return JSON.stringify(c)};

// 1. Old save: delegation block created, everything manual and all stops on.
let s=E.initial('paiN Gaming');delete s.delegation;E.autoLine(s);
const q=E.migrateDelegation(s);assert.deepEqual(clone(q.areas),{training:'manual',lineup:'manual'});
assert.ok(Object.values(q.stopOn).every(Boolean));
assert.equal(E.delegate(s,'hack','staff'),false);assert.equal(E.delegate(s,'training','boss'),false);
const bad=clone(s);bad.delegation={version:1,areas:{training:'x',evil:'staff'},stopOn:'?'};E.migrateDelegation(bad);
assert.equal(bad.delegation.areas.training,'manual');assert.ok(!('evil' in bad.delegation.areas));

// 2. Equivalence: E.advance with staff training == doing the same steps by hand.
{
 const a=clone(s),b=clone(s);E.delegate(a,'training','staff');E.delegate(b,'training','staff');
 for(const k of ['choices','sponsor','playoffs','seasonEnd'])E.setStop(a,k,false);
 const ra=seed(777),rb=seed(777);
 const out=E.advance(a,{mode:'week'},ra);
 assert.equal(out.stopped,'done');assert.ok(out.played>=3,'several matches in a week: '+out.played);
 for(let i=0;i<out.played;i++){const f=E.staffFocus(b);b.training=f.focus;E.train(b);E.autoLine(b);assert.ok(E.draft(b));const r=E.simulate(b,false,rb);assert.ok(!r.error)}
 assert.equal(strip(a),strip(b),'fast run equals manual run');
 assert.ok(a.day>=s.day+7,'a week of calendar days passed');
}

// 3. Determinism: two runs with the same seed give the same save.
{
 const a=clone(s),b=clone(s);E.delegate(a,'training','staff');E.delegate(b,'training','staff');
 E.advance(a,{mode:'month'},seed(5));E.advance(b,{mode:'month'},seed(5));assert.equal(JSON.stringify(a),JSON.stringify(b));
}

// 4. Single match mode plays exactly one match; manual training means no training days.
{
 const a=clone(s),d0=a.day;const out=E.advance(a,{mode:'match'},seed(9));
 assert.equal(out.played,1);assert.equal(out.stopped,'done');
 const m=clone(s);E.draft(m);E.simulate(m,false,seed(9));assert.equal(a.day,m.day,'no hidden training day when training is manual');void d0;
}

// 5. Season mode stops at the end of the season (or playoffs when that stop is on).
{
 const a=clone(s);const out=E.advance(a,{mode:'season'},seed(21));
 assert.equal(out.stopped,'playoffs','stops when playoffs start');
 E.setStop(a,'playoffs',false);const out2=E.advance(a,{mode:'season'},seed(22));
 assert.equal(out2.stopped,'seasonEnd');assert.ok(E.seasonInfo(a).finished);
 assert.equal(E.advance(a,{mode:'season'},seed(23)).played,0,'nothing to play after the season ends');
}

// 6. Multi-year run with the inbox loaded: stop on choices, then 3 seasons with stops off.
{
 const E2=load(['inbox.js']);let a=E2.initial('LOUD');E2.autoLine(a);E2.delegate(a,'training','staff');E2.delegate(a,'lineup','staff');
 const out=E2.advance(a,{mode:'month'},seed(31));
 assert.ok(['choices','sponsor','done','playoffs'].includes(out.stopped),out.stopped);
 for(const k of ['choices','sponsor','playoffs','seasonEnd'])E2.setStop(a,k,false);
 const n0=E2.seasonInfo(a).number,t=Date.now();
 const yr=E2.advance(a,{mode:'years',years:3},seed(32));
 assert.equal(yr.stopped,'done',yr.detail);assert.equal(yr.seasons,3);assert.equal(E2.seasonInfo(a).number,n0+3);
 // Integrity after three seasons.
 assert.ok(Number.isFinite(a.money));assert.ok(new Set(a.roster).size===a.roster.length,'no duplicate players');
 for(const id of a.roster){const c=a.career.contracts[id];assert.ok(c&&Number.isFinite(c.until)&&c.weekly>=0,'contract for '+id)}
 assert.equal(E2.lineup(a).length,5);
 const kb=JSON.stringify(a).length/1024;assert.ok(kb<900,'save stays bounded: '+kb.toFixed(0)+' KB');
 assert.ok(a.inbox.items.length<=150);
 console.log(`  3 temporadas: ${yr.played} partidas em ${((Date.now()-t)/1000).toFixed(1)} s, save ${kb.toFixed(0)} KB`);
}

console.log('sim-long: equivalência manual × rápido, determinismo, paradas, 3 temporadas íntegras ok');
