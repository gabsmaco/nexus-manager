// "Por que perdi?": built only from report numbers; never invents a cause; real engine matches always yield 1-4 lines and no NaN/undefined.
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
const c=vm.createContext({window:{},console:{log(){},warn(){}}});const run=f=>vm.runInContext(readFileSync(f,'utf8'),c,{filename:f});
run('data.js');run('real-base.js');for(let i=0;i<7;i++)run('real-players-'+i+'.js');c.window.NEXUS_DATA=c.window.NEXUS_REAL;
for(const f of ['leaguepedia-data.js','leaguepedia-adapter.js','ratings.js','draft-planner.js','engine.js','career-growth.js','draft-phase.js','match-report.js','match-why.js'])run(f);
const E=c.window.NexusEngine,W=c.window.NexusWhy;assert.ok(W);
// synthetic: clear deficits are named, sorted by weight, with the matching tip
{const rep={teams:['A','B'],blue:{gold:40000,towers:2,dragons:0,barons:0,vision:60},red:{gold:52000,towers:9,dragons:4,barons:2,vision:90},
  snapshots:[{minute:15,blue:20000,red:22500}],players:[[{name:'Zed',deaths:9},{name:'Y',deaths:2},{name:'X',deaths:2},{name:'W',deaths:1},{name:'V',deaths:1}],[]]};
 const o=W.explain({win:false,kills:10,enemy:25,report:rep,prob:60},'A');assert.equal(o.title,'Por que perdi?');assert.ok(o.lines.length>=2&&o.lines.length<=4);
// M5: the forecast is not calibrated (held-out error 11 points, range 41-69% vs real 5-95%), so a loss is never called "below expectation" unless the gap is clear
 {const base={win:false,kills:10,enemy:25,report:rep};const txt=p=>W.explain({...base,prob:p},'A').lines.join(' ');
 assert.ok(!/abaixo do esperado/.test(txt(60))&&!/era favorito/.test(txt(60)),'60% does not claim anything');assert.ok(/abaixo do esperado/.test(txt(75)));assert.ok(/era favorito/.test(txt(25)));
 assert.ok(/cerca de 50%/.test(txt(50)),'always worded as approximate');assert.ok(!/grosseira|calibrad|motor/.test(txt(50)+txt(80)+txt(20)),'no developer wording on screen')}
 assert.match(o.lines.join(' '),/Barão/);assert.ok(!/morreu/.test(o.lines.join(' ')),'only the 3 largest gaps are shown');assert.match(o.lines.join(' '),/60%/);assert.ok(o.tip.length>10);
 // only gold separates the teams: it is named, with the early-game tip
 {const g1={teams:['A','B'],blue:{gold:50000,towers:5,dragons:2,barons:1,vision:70},red:{gold:52000,towers:5,dragons:2,barons:1,vision:70},snapshots:[{minute:15,blue:19000,red:21500}],players:[[],[]]};
  const og=W.explain({win:false,kills:15,enemy:20,report:g1},'A');assert.match(og.lines[0],/2\.500 de ouro atrás/);assert.match(og.tip,/começo/)}
 // perspective: same report seen from B is a win with B's positives
 const w=W.explain({win:true,kills:25,enemy:10,report:rep,prob:40},'B');assert.equal(w.title,'O que decidiu a partida');assert.match(w.lines.join(' '),/Barão|dragões|ouro à frente/);
 // even game: no invented cause
 const eq={teams:['A','B'],blue:{gold:50000,towers:5,dragons:2,barons:1,vision:70},red:{gold:50500,towers:6,dragons:2,barons:1,vision:72},snapshots:[{minute:15,blue:20000,red:20200}],players:[[],[]]};
 const e=W.explain({win:false,kills:20,enemy:21,report:eq},'A');assert.match(e.lines[0],/parelho/);assert.ok(!/morreu|Barão|ouro/.test(e.lines.join(' ')));
 // missing data / corrupted: null, never a throw
 assert.equal(W.explain(null,'A'),null);assert.equal(W.explain({report:{}},'A'),null);assert.doesNotThrow(()=>W.explain({win:false,report:{teams:['A','B'],blue:{},red:{},snapshots:'x',players:5}},'A'))}
// real engine matches
let seed=7;const rng=()=>(seed=(seed*1664525+1013904223)>>>0)/4294967296;let losses=0;
const base=E.initial('paiN Gaming');E.autoLine(base);E.draft(base);
for(let g=0;g<40;g++){const s=JSON.parse(JSON.stringify(base)),r=E.simulate(s,false,rng);assert.ok(!r.error,r.error);const o=W.explain(r,'paiN Gaming');assert.ok(o,'explains');
 assert.ok(o.lines.length>=1&&o.lines.length<=4,o.lines.length+'');for(const l of o.lines)assert.ok(!/NaN|undefined|null|Infinity/.test(l),l);if(!r.win)losses++}
assert.ok(losses>0,'sample has losses');
console.log('match-why: ok ('+losses+' derrotas em 40)');
