// M6 (audit P2-5): the AI flex roles are hidden from phaseInfo and phaseAIStep until the draft ends; the user own picks keep their role; at the end both are visible.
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
for(const side of ['blue','red']){
 const s=career();E.phaseStart(s,side);const enemy=side==='blue'?'red':'blue';let sawEnemyPick=0,sawOwnPick=0,steps=0;
 // the user plays every turn with the commission's suggestion; the AI answers inside phaseAct. At each user turn the enemy picks have NO role in the API
 while(!E.phaseInfo(s).done&&steps++<60){const i=E.phaseInfo(s);
  for(const p of i.picks[enemy]){sawEnemyPick++;assert.equal(p.role,null,'enemy role hidden mid-draft ('+side+')')}
  for(const p of i.picks[side]){sawOwnPick++;assert.ok(p.role,'own picks keep their role')}
  assert.ok(i.yourTurn,'it is the user turn');const sg=E.phaseSuggest(s);assert.ok(sg&&sg.key);const err=E.phaseAct(s,sg.key,sg.role);assert.equal(err,'',String(err));
 }
 const fin=E.phaseInfo(s);assert.ok(fin.done,'draft finished');
 for(const t of ['blue','red'])assert.equal(new Set(fin.picks[t].map(p=>p.role)).size,5,'at the end every role is visible: '+t);
 assert.ok(sawEnemyPick>0&&sawOwnPick>0,'there were picks of both sides to check');
}
// the AI step used by the paced screen does not reveal the role either, except when it ends the draft
{const s=career();E.phasePaced=true;E.phaseStart(s,'blue');let n=0,leaked=0;
 while(!E.phaseInfo(s).done&&n++<80){const i=E.phaseInfo(s);if(i.yourTurn){const sg=E.phaseSuggest(s);E.phaseAct(s,sg.key,sg.role)}else{const x=E.phaseAIStep(s);if(x&&x.type==='pick'&&!E.phaseInfo(s).done&&x.role)leaked++}}
 E.phasePaced=false;assert.equal(leaked,0,'AI step leaked a role mid-draft')}
console.log('draft-flex-hidden: ok');

// advice panels: the same answer whatever the hidden AI positions are (M6, 2026-12-10)
for(const side of ['blue','red']){
 const s=career();E.phaseStart(s,side);const enemy=side==='blue'?'red':'blue';let checked=0,steps=0;
 while(!E.phaseInfo(s).done&&steps++<60){
  const q=s.phase;
  if(q.picks[enemy].length>=2){
   const keys=q.picks[side].map(p=>p.key).concat(q.picks[enemy].map(p=>p.key)),probe=E.D.champions.map(c=>c.key).find(k=>!keys.includes(k));
   const before=JSON.stringify([E.phaseRecommend(s,8),E.phaseAnalyze(s,probe)]);
   const original=q.picks[enemy].map(p=>p.role),turned=original.slice(1).concat(original[0]);
   q.picks[enemy].forEach((p,i)=>p.role=turned[i]);
   assert.equal(JSON.stringify([E.phaseRecommend(s,8),E.phaseAnalyze(s,probe)]),before,'advice must not depend on hidden positions ('+side+')');
   q.picks[enemy].forEach((p,i)=>p.role=original[i]);
   assert.ok(E.phaseAnalyze(s,probe).vs.every(v=>v.role===null),'no enemy position in the analysis mid-draft');checked++;
  }
  const sg=E.phaseSuggest(s);assert.ok(sg&&sg.key);assert.equal(E.phaseAct(s,sg.key,sg.role),'');
 }
 assert.ok(checked>0,'advice was checked with enemy picks on the board ('+side+')');
}
console.log('draft-flex-hidden advice ok');
