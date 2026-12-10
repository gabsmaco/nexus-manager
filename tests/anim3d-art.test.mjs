// DOM Arena 3D: the scenery says what the match says (structures, nexus, monsters, lane front) and nothing before it happens.
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
const ctx=vm.createContext({});vm.runInContext('var window=globalThis',ctx);
vm.runInContext(readFileSync(new URL('../anim3d-art.js',import.meta.url),'utf8'),ctx);
const {stateAt}=ctx.NexusArt3D;
const match={duration:1800,nexusDown:1,falls:[{t:600,side:1,z:'mid',n:0,kind:'tower'},{t:1500,side:1,z:'mid',kind:'inhib'}],
 events:[{t:400,type:'text',text:'Dragão para o azul'},{t:1300,type:'text',text:'Barão para o azul'}]};
const keys=t=>[...stateAt(match,t).down].join();
assert.equal(keys(599),'');assert.equal(keys(600),'1:mid:0');assert.equal(keys(1500),'1:mid:0,1:mid:inhib');
assert.equal(stateAt(match,599).front.mid,.5);assert.ok(stateAt(match,600).front.mid>.5,'a fallen red tower pushes the fight to red');
assert.equal(stateAt(match,600).front.top,.5);
assert.equal(stateAt(match,299).dragon,false);assert.equal(stateAt(match,399).dragon,true);assert.equal(stateAt(match,400).dragon,false);assert.equal(stateAt(match,700).dragon,true);
assert.equal(stateAt(match,1199).baron,false);assert.equal(stateAt(match,1200).baron,true);assert.equal(stateAt(match,1300).baron,false);assert.equal(stateAt(match,1660).baron,true);
assert.equal(stateAt(match,1798).nexus,null);assert.equal(stateAt(match,1799).nexus,1);
assert.equal(stateAt({...match,nexusDown:null},1800).nexus,null);
assert.equal(stateAt(null,100).down.size,0);
console.log('anim3d-art: ok');
