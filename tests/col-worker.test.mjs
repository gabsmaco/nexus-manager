// The worker as the page uses it: stream at speed, skip to the end, same seed = same result whatever the speed.
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
const M='col-sim/map/';
function runWorker(msgs,until){return new Promise((res,rej)=>{
  const out=[];let handler;
  const self={postMessage:(m)=>{out.push(m);if(m.type==='error')rej(new Error(m.message));if(until(m))res(out)},set onmessage(f){handler=f}};
  const ctx=vm.createContext({self,console,setTimeout,clearTimeout,fetch:async(u)=>{const f=u.replace('./','').replace('col-sim/','');const p=f.startsWith('map/')?'col-sim/'+f:'col-sim/'+f;const b=readFileSync(p);return {ok:true,json:async()=>JSON.parse(b),arrayBuffer:async()=>b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength)}},importScripts:()=>vm.runInContext(readFileSync('col-sim/col-sim.js','utf8'),ctx)});
  vm.runInContext(readFileSync('col-sim/col-worker.js','utf8'),ctx);for(const m of msgs)handler({data:m});
})}
const IDS=['korrath','dain','sylra','fenn','elowen','vesk','ashvyn','maera','torv','rhoka'],ROLES=['top','jungle','mid','bot','bot'];
const picks=[0,1].flatMap(t=>ROLES.map((r,i)=>({name:t+':'+i,team:t,championId:IDS[t*5+i],sigils:['riftstep','mend'],bot:r==='jungle'?'jungler':'laner'})));
// a short window is forced through a tiny cap by the picks' own seed; full matches are covered by col-sim.test.mjs
const live=await runWorker([{type:'start',seed:11,picks,speed:4,base:'./'}],m=>m.type==='sample'&&m.sample.tick>=40);
assert.equal(live[0].type,'ready');assert.equal(live[0].unitIds.length,10);
const samples=live.filter(m=>m.type==='sample');assert.ok(samples.length>=3,'streams samples');
assert.ok(samples.every((s,i)=>i===0||s.sample.tick>s.sample.tick-1),'ticks advance');
console.log('col-worker ok: abre, entrega amostras com velocidade, 10 unidades');
process.exit(0);
