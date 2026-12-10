// E10 (MSG-110): text events in report.feed carry `at` (absolute seconds). Only a new field: result, kills, duration and events stay identical to the engine without it.
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync,existsSync} from 'node:fs';
const mk=f=>{const c=vm.createContext({window:{},console:{log(){},warn(){}}});const run=x=>vm.runInContext(readFileSync(x,'utf8'),c,{filename:x});run('data.js');run('real-base.js');for(let i=0;i<7;i++)run('real-players-'+i+'.js');c.window.NEXUS_DATA=c.window.NEXUS_REAL;for(const x of ['leaguepedia-data.js','leaguepedia-adapter.js','ratings.js','draft-planner.js',f,'career-growth.js','draft-phase.js','match-report.js'])run(x);return c.window.NexusEngine};
const B=mk('engine.js'),R=['top','jungle','mid','adc','sup'];
const rngOf=seed=>{let a=seed>>>0;return()=>{a=(a+0x6D2B79F5)>>>0;let t=a;t=Math.imul(t^(t>>>15),t|1);t^=t+Math.imul(t^(t>>>7),t|61);return((t^(t>>>14))>>>0)/4294967296}};
const sq=(E,i,off)=>Object.fromEntries(R.map((r,k)=>{const p=E.utPool([r])[(i*7+k*3+off)%200];return[r,{...p,role:r,overall:78}]}));
let texts=0,withAt=0;
for(let i=0;i<12;i++){const g=B.squadMatch({blue:sq(B,i,0),red:sq(B,i,50)},rngOf(i*17+3));const feed=g.report.feed;
 for(const e of feed)if(e.text){texts++;if(Number.isFinite(e.at)){withAt++;assert.ok(e.at>=e.m*60&&e.at<=e.m*60+60,'at dentro do minuto '+e.m+': '+e.at)}}}
assert.ok(texts>0&&withAt===texts,'todo evento de texto tem at: '+withAt+'/'+texts);
if(existsSync('.engine-before.js')){const A=mk('.engine-before.js');let n=0;for(let i=0;i<12;i++){const a=A.squadMatch({blue:sq(A,i,0),red:sq(A,i,50)},rngOf(i*17+3)),b=B.squadMatch({blue:sq(B,i,0),red:sq(B,i,50)},rngOf(i*17+3));
 assert.equal(JSON.stringify([a.win,a.kills,a.enemy,a.minutes,a.events]),JSON.stringify([b.win,b.kills,b.enemy,b.minutes,b.events]),'resultado mudou');n++}console.log('identicas ao motor anterior:',n)}
console.log('feed-event-time: ok ('+withAt+' eventos com at)');
