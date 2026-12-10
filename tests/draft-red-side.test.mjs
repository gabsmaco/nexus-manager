// M3 minimal (lobby note): choosing the RED side only changes who acts first (the AI bans and picks first); in the match and in the report the user team is still the blue one.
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
 for(const f of ['leaguepedia-data.js','leaguepedia-adapter.js','ratings.js','draft-planner.js','engine.js','career-growth.js','draft-phase.js','match-report.js'])run(f);
 return ctx.window.NexusEngine;
}
const clone=o=>JSON.parse(JSON.stringify(o));
const E=load(true);
function career(){const s=E.initial('paiN Gaming');if(E.lineup(s).length<5)E.autoLine(s);assert.equal(E.lineup(s).length,5);return s}

// Official order: 6 bans, 6 picks, 4 bans, 4 picks; 5 bans and 5 picks per side; first pick goes to blue.
function career2(){const s=E.initial('paiN Gaming');if(E.lineup(s).length<5)E.autoLine(s);return s}
// 1) red side: the AI (blue) takes the very first action; the user is the red side
{const s=career2();assert.equal(E.phaseStart(s,'red'),'');
 const q=E.phaseInfo(s);assert.equal(q.side,'red');assert.equal(q.enemy,'blue');
 assert.ok(q.log.length>=1,'the AI already acted when the draft opens');assert.equal(q.log[0].side,'blue','first action is the AI (blue)');assert.equal(q.log[0].type,'ban');
 assert.ok(q.yourTurn,'then it is the user turn')}
// 2) blue side: the user acts first
{const s=career2();E.phaseStart(s,'blue');const q=E.phaseInfo(s);assert.equal(q.side,'blue');assert.equal(q.log.length,0,'nothing happened before the user');assert.ok(q.yourTurn)}
// 3) after a full red-side draft and a match, the user team is teams[0] / blue in the report (what the lobby note says)
{const s=career2();E.phaseStart(s,'red');E.phaseAuto(s);assert.ok(E.phaseInfo(s).done);
 const r=E.simulate(s,false,seed(5));assert.ok(!r.error,String(r.error));
 const rep=r.report;assert.ok(rep&&Array.isArray(rep.teams),'report with teams');assert.equal(rep.teams[0],s.team,'the user team is listed first (blue) even after choosing red')}
console.log('draft-red-side: ok');
