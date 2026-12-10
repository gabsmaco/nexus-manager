// "Folga na rodada N" (plan 095-H): the engine reports the bye rounds, the note words them, and it never shows without a bye.
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
const c=vm.createContext({window:{},console:{log(){},warn(){}}});const run=f=>vm.runInContext(readFileSync(f,'utf8'),c,{filename:f});
run('data.js');run('real-base.js');for(let i=0;i<7;i++)run('real-players-'+i+'.js');c.window.NEXUS_DATA=c.window.NEXUS_REAL;
for(const f of ['leaguepedia-data.js','leaguepedia-adapter.js','ratings.js','draft-planner.js','engine.js','career-growth.js','draft-phase.js','match-report.js','round-note.js'])run(f);
const E=c.window.NexusEngine,N=c.window.NexusRoundNote;
assert.equal(N.text(null),'');assert.equal(N.text({byes:[]}),'');assert.equal(N.text({byes:[2],finished:true}),'');assert.equal(N.text({byes:[2],phase:'playoffs'}),'');
assert.match(N.text({byes:[2]}),/^Folga na rodada 2: a liga tem número ímpar de times/);assert.match(N.text({byes:[1,3]}),/^Folgas nas rodadas 1 e 3:/);assert.match(N.text({byes:[1,3,5]}),/1, 3 e 5/);
let seed=3;const rng=()=>(seed=(seed*1664525+1013904223)>>>0)/4294967296;
// LOUD's league has a bye: round 1 is a bye at the start, its first game is in round 2, and the engine says so; paiN Gaming (even league) has none
{const s=E.initial('LOUD');E.autoLine(s);E.draft(s);s.sandbox=true;let i=E.seasonInfo(s);assert.equal(JSON.stringify(i.byes),'[1]','bye at the start');assert.match(N.text(i),/Folga na rodada 1/);
 E.simulate(s,false,rng);i=E.seasonInfo(s);const mine=i.results.filter(x=>x.a===s.team||x.b===s.team).map(x=>x.round);assert.equal(JSON.stringify(mine),'[2]');assert.equal(i.round,3);assert.equal(JSON.stringify(i.byes),'[1]','the counter jumped because round 1 was a bye');assert.ok(i.byes.every(n=>n<i.round))}
{const s=E.initial('paiN Gaming');E.autoLine(s);E.draft(s);s.sandbox=true;E.simulate(s,false,rng);const i=E.seasonInfo(s);assert.equal(JSON.stringify(i.byes),'[]');assert.equal(N.text(i),'')}
// every club in the data: byes are only rounds before or at the next one, never negative/duplicated
let withBye=0;for(const id of Object.keys(E.T).slice(0,40)){try{const s=E.initial(id);const i=E.seasonInfo(s);assert.ok(Array.isArray(i.byes));assert.equal(new Set(i.byes).size,i.byes.length);assert.ok(i.byes.every(n=>n>=1&&n<=i.round));if(i.byes.length)withBye++}catch(e){if(e.code==='ERR_ASSERTION')throw e}}
console.log('round-note: ok ('+withBye+' clubes com folga entre os 40 primeiros)');
