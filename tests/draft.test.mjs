import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
const s={window:{}};vm.runInNewContext(readFileSync('draft-planner.js','utf8'),s);
const {choose,comfort}=s.window.NexusDraft;
const roles=['top','jungle','mid','adc','sup'];
const champions=roles.flatMap((r,i)=>[0,1,2].map(j=>({key:r+j,name:r+j,roles:[r],dmg:j===0?'AP':'AD',traits:{engage:2+j,frontline:2+j,dps:3}})));
const players=Object.fromEntries(roles.map(r=>[r,{pool:[[r+'1',40,25]]}]));
const options={roles,champions,players,excluded:new Set(['top1','mid0'])};
const a=choose(options),b=choose(options);
assert.deepEqual(a,b);assert.equal(Object.keys(a).length,5);assert.equal(new Set(Object.values(a)).size,5);
for(const r of roles){assert.ok(champions.find(c=>c.key===a[r]).roles.includes(r));assert.ok(!options.excluded.has(a[r]));}
assert.ok(Object.values(a).some(k=>champions.find(c=>c.key===k).dmg==='AP'));
assert.ok(comfort({pool:[['mid1',50,35]]},champions.find(c=>c.key==='mid1'))>comfort({pool:[['mid1',50,15]]},champions.find(c=>c.key==='mid1')));
assert.equal(choose({...options,excluded:new Set(champions.filter(c=>c.roles.includes('top')).map(c=>c.key))}),null);
console.log('NEXUS: draft determinístico, elegibilidade, bans e conforto aprovados');
