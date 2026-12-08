// Job offers: only after the season, deterministic; accepting keeps the world and the card mode, resets the old club,
// and the new career plays on. Also from a save with none of the new fields.
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
const ctx=vm.createContext({window:{},console});
const run=f=>vm.runInContext(readFileSync(new URL('../'+f,import.meta.url),'utf8'),ctx,{filename:f});
run('data.js');run('real-base.js');for(let i=0;i<7;i++)run('real-players-'+i+'.js');ctx.window.NEXUS_DATA=ctx.window.NEXUS_REAL;
for(const f of ['leaguepedia-data.js','leaguepedia-adapter.js','ratings.js','draft-planner.js','engine.js','career-growth.js','draft-phase.js','league-base.js','match-report.js','inbox.js','staff.js','transfer-talks.js','sim-long.js','career-jobs.js'])run(f);
const E=ctx.window.NexusEngine,clone=x=>JSON.parse(JSON.stringify(x));

const s=E.initial('paiN Gaming');E.autoLine(s);
assert.equal(E.jobOffers(s).length,0,'no offers during the season');
assert.match(E.acceptJob(s,'LOUD'),/não está disponível/);
// end the season without playing it
E.seasonInfo(s);s.season.phase='finished';s.season.finished=true;
s.coins=4321;s.cards=[{uid:'c1',id:'x',rating:80}];s.squad={top:'c1'};s.utCup={marker:1};
const offers=E.jobOffers(s);
assert.ok(offers.length>=1&&offers.length<=3);assert.ok(offers.every(o=>o.id!==s.team));
assert.equal(JSON.stringify(E.jobOffers(clone(s))),JSON.stringify(offers),'same save, same offers');

const before=clone(s),to=offers[0].id,old=[...s.roster];
assert.equal(E.acceptJob(s,to),'');
assert.equal(s.team,to);assert.equal(s.season.number,before.season.number+1);assert.ok(s.season.teams.includes(to));
assert.equal(s.season.archives.length,(before.season.archives||[]).length+1);
assert.equal(s.coins,4321);assert.equal(JSON.stringify(s.cards),JSON.stringify(before.cards));assert.equal(JSON.stringify(s.squad),'{"top":"c1"}');assert.equal(JSON.stringify(s.utCup),'{"marker":1}');
assert.equal(s.manager.past.at(-1).team,'paiN Gaming');assert.equal(s.career.debt,0);
assert.ok(s.roster.length>=5);assert.equal(E.lineup(s).length,5);
for(const id of s.roster){assert.equal(E.clubOf(s,id),to);assert.ok(s.career.contracts[id],'contract for '+id)}
for(const id of old)assert.ok(!s.roster.includes(id),'old squad stays at the old club');
assert.equal(E.jobOffers(s).length,0);
// the new career plays on, and survives a reload
const again=clone(s);assert.ok(E.draft(again));let n=3;const r=E.simulate(again,false,()=>{n=(Math.imul(n,1664525)+1013904223)>>>0;return n/4294967296});
assert.ok(!r.error,r.error);
console.log('career-jobs: ok');
