// Desafios semanais offline: versioned deterministic scenario per ISO week, same code -> same match, separate save
// with a tolerant migration, no clock or Math.random in the logic, no server/ranking/prize.
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
const load=()=>{const c=vm.createContext({window:{},console:{log(){},warn(){}}});
 for(const f of ['data.js','real-base.js',...Array.from({length:7},(_,i)=>'real-players-'+i+'.js')])vm.runInContext(readFileSync(f,'utf8'),c);c.window.NEXUS_DATA=c.window.NEXUS_REAL;
 for(const f of ['leaguepedia-data.js','leaguepedia-adapter.js','ratings.js','draft-planner.js','engine.js','challenges.js'])vm.runInContext(readFileSync(f,'utf8'),c);return c.window};
const A=load().NexusChallenges,B=load().NexusChallenges;
// ISO weeks
assert.equal(A.weekId(new Date('2026-12-05T12:00:00Z')),'2026-W49');assert.equal(A.weekId(new Date('2021-01-03T12:00:00Z')),'2020-W53');assert.equal(A.weekId(new Date('2026-01-01T00:00:00Z')),'2026-W01');
// scenario: deterministic across independent loads, underdog vs stronger real team, real top fives
const s1=A.scenario('2026-W49'),s2=B.scenario('2026-W49');assert.ok(!s1.error,s1.error);assert.deepEqual(JSON.parse(JSON.stringify(s1)),JSON.parse(JSON.stringify(s2)),'same week -> same scenario');
assert.notEqual(s1.own,s1.opp);assert.ok(s1.oppStr>s1.ownStr,'the player is the underdog');assert.equal(Object.keys(s1.lineup).length,5);
assert.notDeepEqual([A.scenario('2026-W50').own,A.scenario('2026-W50').opp],[s1.own,s1.opp],'another week, another scenario');
assert.equal(A.scenario('2026-W99').error,'semana inválida');assert.equal(A.scenario('2026-W49',2).error,'versão de desafio não suportada');
// play: same decision -> identical match on another load; another tactic is another match; invalid tactic refused
const r1=A.play(s1,{tactic:'aggressive'}),r2=B.play(s2,{tactic:'aggressive'});assert.ok(!r1.error,r1.error);
assert.deepEqual([r1.win,r1.kills,r1.enemy,r1.minutes],[r2.win,r2.kills,r2.enemy,r2.minutes],'reproduction is identical');
assert.deepEqual(JSON.stringify(r1.report.feed),JSON.stringify(r2.report.feed),'same event feed');
assert.equal(A.play(s1,{tactic:'cheat'}).error,'tática inválida');
const outs=new Set(A.TACTICS.map(t=>{const r=A.play(s1,{tactic:t});return [r.kills,r.enemy,r.minutes].join(':')}));assert.ok(outs.size>1,'the decision matters');
// code round trip
const c=A.code(s1,'aggressive');assert.equal(c,'1.2026-W49.aggressive');const p=A.parse(c);assert.equal(JSON.stringify(p),'{"version":1,"week":"2026-W49","tactic":"aggressive"}');
for(const bad of ['', 'x', '2.2026-W49.aggressive','1.2026-W60.aggressive','1.2026-W49.cheat'])assert.ok(A.parse(bad).error,'refused: '+bad);
// separate save, tolerant migration
assert.equal(JSON.stringify(A.migrate(null)),'{"v":1,"attempts":{}}');
const m=A.migrate({attempts:{'2026-W49':{tactic:'split',win:true,kills:12,enemy:4},'lixo':{tactic:'split',win:true,kills:1,enemy:1},'2026-W48':{tactic:'x',win:1}}});
assert.deepEqual(Object.keys(m.attempts),['2026-W49']);assert.equal(A.KEY,'nexus-desafios-v1');
// no clock, no Math.random, no network in the logic
const src=readFileSync('challenges.js','utf8').replace(/\/\*[\s\S]*?\*\//g,'').replace(/\/\/[^\n]*/g,'');assert.doesNotMatch(src,/Math\.random|Date\.now|new Date\(\)|fetch\(|XMLHttpRequest/);
console.log('challenges ok: '+s1.week+' '+s1.own+' ('+s1.ownStr+') × '+s1.opp+' ('+s1.oppStr+'); reprodução idêntica pelo código; save separado');
