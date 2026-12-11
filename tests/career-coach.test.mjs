// Coach instruction in a CAREER match (2026-12-10): replaying from the saved state with an instruction at minute 10 keeps everything before it
// identical, and the career still counts exactly one match.
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
const c=vm.createContext({window:{},console:{log(){},warn(){}},structuredClone});const run=f=>vm.runInContext(readFileSync(f,'utf8'),c,{filename:f});
run('data.js');run('real-base.js');for(let i=0;i<7;i++)run('real-players-'+i+'.js');c.window.NEXUS_DATA=c.window.NEXUS_REAL;
for(const f of ['leaguepedia-data.js','leaguepedia-adapter.js','ratings.js','draft-planner.js','league-base.js','engine.js','career-growth.js','draft-phase.js','match-report.js'])run(f);
const E=c.window.NexusEngine,json=x=>JSON.stringify(x);
const s=E.initial('paiN Gaming');E.autoLine(s);E.phaseStart(s,'blue');E.phaseAuto(s);
const before=json(s),load=()=>vm.runInContext('(t)=>JSON.parse(t)',c)(before);
const play=dec=>{const x=load();if(dec)x.coachDecisions=dec;const r=E.simulate(x);assert.ok(!r?.error,String(r?.error));return {x,h:x.history[0]}};
const plain=play(),again=play(),told=play([{t:10,side:0,tactic:'scaling'}]);
assert.equal(json(plain.h.report.feed),json(again.h.report.feed),'same state, same match');
assert.ok(plain.h.minutes>=13,'long enough for a pause');
const upTo=h=>json(h.report.feed.filter(e=>e.m<10));assert.ok(plain.h.report.feed.every(e=>Number.isFinite(e.m)));
assert.equal(upTo(told.h),upTo(plain.h),'identical until the pause minute');
assert.equal(told.x.history.length,plain.x.history.length,'one match in the calendar');
assert.equal(told.x.wins+told.x.losses,plain.x.wins+plain.x.losses);
assert.ok(told.h.report.coach?.length,'the instruction is recorded in the report');
console.log('career-coach ok');
