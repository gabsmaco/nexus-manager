// Save size stays bounded across many matches, and the visual-match data is consistent with the result.
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
function seed(n){return ()=>{n=(Math.imul(n,1664525)+1013904223)>>>0;return n/4294967296}}
const ctx=vm.createContext({window:{},console});
const run=f=>vm.runInContext(readFileSync(f,'utf8'),ctx,{filename:f});
run('data.js');run('real-base.js');for(let i=0;i<7;i++)run('real-players-'+i+'.js');ctx.window.NEXUS_DATA=ctx.window.NEXUS_REAL;
for(const f of ['leaguepedia-data.js','leaguepedia-adapter.js','ratings.js','draft-planner.js','engine.js','career-growth.js','draft-phase.js','match-report.js'])run(f);
const E=ctx.window.NexusEngine;
let s=E.initial('paiN Gaming');E.autoLine(s);
let played=0,maxKB=0;
for(let i=0;i<40;i++){
 if(E.seasonInfo(s).finished)assert.equal(E.newSeason(s),'');
 assert.ok(E.draft(s));const r=E.simulate(s,false,seed(300+i));assert.ok(!r.error,r.error);played++;
 // Visual data: every kill is in the feed with valid indices, snapshots carry per-player stats.
 const kills=r.report.feed.filter(e=>e.type==='kill');
 assert.equal(kills.length,r.kills+r.enemy,'one feed entry per kill');
 for(const k of kills){assert.ok([0,1].includes(k.side));assert.ok(k.killer>=0&&k.killer<5&&k.victim>=0&&k.victim<5);assert.ok(k.t>=k.m*60&&k.t<(k.m+1)*60+60,'kill time inside its minute');assert.ok(!k.assists.includes(k.killer))}
 for(let a=1;a<kills.length;a++)assert.ok(kills[a].t>=kills[a-1].t,'feed in time order');
 const last=r.report.snapshots.at(-1);
 for(const side of [0,1])for(let j=0;j<5;j++){const p=last.positions[side][j],q=r.report.players[side][j];
  assert.ok(p.level>=1&&p.level<=18&&p.maxHp>=1000&&Array.isArray(p.items));
  assert.ok(p.k<=q.kills&&p.d<=q.deaths,'snapshot stats never exceed the final line');}
 s=JSON.parse(JSON.stringify(s)); // save round trip every match
 maxKB=Math.max(maxKB,JSON.stringify(s).length/1024);
}
const full=s.history.filter(r=>r.report&&!r.report.compact),slim=s.history.filter(r=>r.report?.compact);
assert.equal(full.length,3,'full reports kept for the last 3 matches');
assert.ok(full.every(r=>r.report.snapshots&&r.report.feed),'latest matches keep replay data');
assert.equal(s.history[0].report.compact,undefined,'most recent match is full');
assert.ok(slim.length>=played-3&&slim.every(r=>r.report.grades&&r.report.mvp),'old matches keep a summary with grades and MVP');
const kb=JSON.stringify(s).length/1024;
assert.ok(kb<700,`save must stay small after ${played} matches: ${kb.toFixed(0)} KB`);
console.log(`NEXUS: ${played} partidas, save ${kb.toFixed(0)} KB (pico ${maxKB.toFixed(0)} KB), feed de abates e snapshots coerentes, histórico compactado`);
