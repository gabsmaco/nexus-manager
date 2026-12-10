// pausa-coach F1 (MSG-134): the engine accepts coach decisions {t (minute), side, tactic}. Without decisions nothing changes (engine-golden-hash also guards that);
// a decision only acts from its minute on; the same decisions give the same match; invalid decisions are ignored; the applied ones are reported.
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
const c=vm.createContext({window:{},console:{log(){},warn(){}}});const run=f=>vm.runInContext(readFileSync(f,'utf8'),c,{filename:f});
run('data.js');run('real-base.js');for(let i=0;i<7;i++)run('real-players-'+i+'.js');c.window.NEXUS_DATA=c.window.NEXUS_REAL;
for(const f of ['leaguepedia-data.js','leaguepedia-adapter.js','ratings.js','draft-planner.js','engine.js','career-growth.js','draft-phase.js','match-report.js'])run(f);
const E=c.window.NexusEngine,R=['top','jungle','mid','adc','sup'];
const rngOf=seed=>{let a=seed>>>0;return()=>{a=(a+0x6D2B79F5)>>>0;let t=a;t=Math.imul(t^(t>>>15),t|1);t^=t+Math.imul(t^(t>>>7),t|61);return((t^(t>>>14))>>>0)/4294967296}};
const sq=(i,off)=>Object.fromEntries(R.map((r,k)=>{const p=E.utPool([r])[(i*7+k*3+off)%200];return[r,{...p,role:r,overall:76}]}));
const play=(i,extra={})=>E.squadMatch({blue:sq(i,0),red:sq(i,60),blueTactic:'balanced',redTactic:'balanced',...extra},rngOf(i*53+9));
const J=x=>JSON.stringify(x);
const sig=g=>J([g.win,g.kills,g.enemy,g.minutes,g.report.feed]);
let changed=0,earlyEqual=0,n=0;
for(let i=0;i<24;i++){
 const base=play(i),none=play(i,{coachDecisions:[]}),junk=play(i,{coachDecisions:[{t:0,side:0,tactic:'split'},{t:99,side:0,tactic:'split'},{t:10,side:2,tactic:'split'},{t:10,side:0,tactic:'inexistente'},null,{t:'10',side:0,tactic:'split'}]});
 assert.equal(sig(none),sig(base),'lista vazia = sem decisões');assert.equal(sig(junk),sig(base),'decisões inválidas são ignoradas');assert.equal(base.report.coach,undefined,'sem decisão, sem campo coach');
 const same=play(i,{coachDecisions:[{t:12,side:0,tactic:'balanced'}]});assert.equal(sig(same),sig(base),'trocar para a tática que já está = idêntico');
 const dec=[{t:12,side:0,tactic:'split'}],a=play(i,{coachDecisions:dec}),b=play(i,{coachDecisions:dec});
 assert.equal(sig(a),sig(b),'mesmas decisões = mesmo resultado (determinismo)');assert.deepEqual(J(a.report.coach),J([{t:12,side:0,tactic:'split'}]));
 n++;if(sig(a)!==sig(base))changed++;
 // before minute 12 nothing may differ: feed events with at < 12*60
 const pre=g=>J(g.report.feed.filter(e=>e.at<12*60));if(pre(a)===pre(base))earlyEqual++}
assert.equal(earlyEqual,n,'antes do minuto da decisão a partida é idêntica ('+earlyEqual+'/'+n+')');
assert.ok(changed>=n*0.6,'a decisão precisa mudar o rumo da maioria das partidas: '+changed+'/'+n);
console.log('engine-coach-decisions: ok ('+changed+'/'+n+' partidas mudam; antes da decisão idênticas '+earlyEqual+'/'+n+')');
