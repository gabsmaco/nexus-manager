// M4 (audit P1-4): looking at the draft (E.draftTools.enemyPlayers, E.enemyDraft, E.phaseInfo) never writes the save; the vacancy hire is committed by E.simulate and shows the same player.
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
 return ctx.window.NexusEngine;
}
const clone=o=>JSON.parse(JSON.stringify(o));
const E=load(true);
function career(){const s=E.initial('paiN Gaming');if(E.lineup(s).length<5)E.autoLine(s);assert.equal(E.lineup(s).length,5);return s}

// Official order: 6 bans, 6 picks, 4 bans, 4 picks; 5 bans and 5 picks per side; first pick goes to blue.
const J=x=>JSON.stringify(x);
const s=career();const op=E.next(s);assert.ok(op&&op.id);E.migrateCareer(s);
// empty the opponent's mid: its player becomes a free agent (ownership null)
const mid=E.D.players.filter(p=>p.team===op.id&&p.role==='mid'&&!p.inactiveSince);assert.ok(mid.length,'opponent has a mid');
for(const p of mid)s.career.ownership[p.id]=null;
const before=J(s);
const peek=E.draftTools.enemyPlayers(s);E.enemyDraft(s);E.draftTools.enemyPlayers(s);E.opponentGaps(s);
assert.equal(J(s),before,'peeking must not write the save (no ownership change, no log, no market history)');
assert.ok(peek.mid,'the peek shows the replacement the opponent will field');
const moves=E.vacancyMoves(s,op.id);assert.ok(moves.some(m=>m.role==='mid'&&m.id===peek.mid.id),'the peek is exactly the planned hire');
// the real match commits it, and the opponent then fields that same player
if(E.lineup(s).length<5)E.autoLine(s);
E.phaseStart(s,'blue');E.phaseAuto(s);
const own=s.career.ownership;
const r=E.simulate(s,false,seed(7));assert.ok(!r.error,String(r.error));
assert.equal(s.career.ownership[peek.mid.id],op.id,'committed by the match');
console.log('draft-peek-pure: ok');
