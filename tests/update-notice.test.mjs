// "Nova versão disponível" (02-MSG-066, confirmed by owner order 02-MSG-075 item 5): it NEVER reloads by itself. The page reloads only
// when the player taps Recarregar, and the game saves first. Builds without the version stamp read nothing and show nothing.
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
const src=readFileSync(new URL('../ui-update.js',import.meta.url),'utf8');
function boot({stamp='aaa',served='bbb',visible='visible'}={}){
 const log={reload:0,saves:0,fetches:0,intervals:[],listeners:{},body:[]};
 const mk=()=>({children:[],setAttribute(){},remove(){log.body=log.body.filter(x=>x!==this)},innerHTML:''});
 const ctx={console,Promise,JSON,
  document:{querySelector:()=>stamp?{content:stamp}:null,createElement:()=>mk(),body:{append(e){log.body.push(e)}},getElementById:()=>log.body[0]||null,
   addEventListener:(t,f)=>{(log.listeners[t]=log.listeners[t]||[]).push(f)},visibilityState:visible},
  fetch:async()=>{log.fetches++;return {ok:true,json:async()=>({v:served})}},
  setInterval:(f,ms)=>{log.intervals.push([f,ms]);return 1},setTimeout:()=>0,
  location:{reload(){log.reload++}},save(){log.saves++}};
 ctx.window=ctx;vm.createContext(ctx);vm.runInContext(src,ctx);return {ctx,log};
}
const tick=()=>new Promise(r=>setImmediate(r));
// 1. a newer version on the server shows the notice and does NOT reload, however many checks run
{const {log}=boot();for(const [f] of log.intervals)f();for(const f of log.listeners.visibilitychange||[])f();await tick();await tick();
 assert.equal(log.body.length,1,'avisa uma vez');assert.equal(log.reload,0,'não recarrega sozinho');assert.equal(log.saves,0)}
// 2. the interval is 10 minutes, not shorter
{const {log}=boot();assert.equal(log.intervals.length,1);assert.equal(log.intervals[0][1],10*60*1000)}
// 3. "Depois" closes the notice and does not reload; "Recarregar" saves first, then reloads exactly once
{const {ctx,log}=boot();for(const f of log.listeners.visibilitychange)f();await tick();await tick();
 const click=data=>{for(const f of log.listeners.click)f({target:{closest:()=>({dataset:{up:data}})}})};
 click('later');assert.equal(log.reload,0);assert.equal(log.body.length,0,'Depois fecha o aviso');
 click('reload');assert.equal(log.saves,1,'salva antes de recarregar');assert.equal(log.reload,1)}
// 4. same version, or a build without the stamp: nothing is shown and nothing is even requested
{const {log}=boot({served:'aaa'});for(const f of log.listeners.visibilitychange)f();await tick();await tick();assert.equal(log.body.length,0);assert.equal(log.reload,0)}
{const {log}=boot({stamp:''});assert.equal(log.fetches,0);assert.equal(log.intervals.length,0);assert.equal(log.body.length,0)}
// 5. hidden tab: no check
{const {log}=boot({visible:'hidden'});for(const [f] of log.intervals)f();await tick();assert.equal(log.fetches,0)}
// 6. structure: a single reload call, inside the click handler, after the "later" branch
assert.equal(src.split('location.reload').length-1,1);
assert.ok(src.indexOf('location.reload')>src.indexOf("document.addEventListener('click'"),'reload só no tratador de clique');
console.log('update-notice: ok');
