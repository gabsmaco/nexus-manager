// roster-snapshot.js: dated rosters from documented stints; gaps stay null; nothing inferred or filled in.
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
const ctx=vm.createContext({window:{}});vm.runInContext(readFileSync('roster-snapshot.js','utf8'),ctx);
const S=ctx.window.NexusRosterSnapshot;
const P=(id,role,...h)=>({id,role,history:h.map(([team,from,to])=>({team,from,to}))});
const players=[
 P('a','top',['A','2025-01-01',null]),P('b','jungle',['A','2025-01-01','2026-06-01'],['B','2026-06-01',null]),
 P('c','mid',['A','2026-01-01',null]),P('d','adc',['A','2026-01-01',null]),P('e','sup',['A','2026-01-01',null]),
 P('f','sup',['A','2026-02-01',null]),{id:'g',role:'top',history:'corrompido'},{id:'h',role:'mid',inactive:true,history:[{team:'B',from:'2020-01-01',to:null}]}];
const before=JSON.stringify(players);
// on 2026-03-01 A is complete (b still there); f is an extra support, kept, not used to fill anything
let s=S.at(players,['A','B'],'2026-03-01');
assert.deepEqual({...s.teams.A.lineup},{top:'a',jungle:'b',mid:'c',adc:'d',sup:'e'});assert.deepEqual([...s.teams.A.extra],['f']);
assert.equal(s.complete,1);assert.deepEqual([...s.teams.B.gaps],['top','jungle','mid','adc','sup']);
// boundary: on the day b moves (to is exclusive) he is at B, A's jungle becomes a gap, never filled by f or anyone
s=S.at(players,['A','B'],'2026-06-01');
assert.equal(s.teams.A.lineup.jungle,null);assert.deepEqual([...s.teams.A.gaps],['jungle']);assert.equal(s.teams.B.lineup.jungle,'b');
assert.equal(s.teams.B.lineup.mid,null,'inactive player not used');
assert.match(s.label,/01\/06\/2026 \(snapshot histórico/);
// before any stint: everything is a gap; invalid date refused; corrupted history ignored; input untouched
assert.equal(S.at(players,['A'],'2024-01-01').teams.A.gaps.length,5);
assert.ok(S.at(players,['A'],'2026/03/01').error);assert.equal(S.teamAt(players[6],'2026-03-01'),null);
assert.equal(JSON.stringify(players),before);
console.log('roster-snapshot ok');
