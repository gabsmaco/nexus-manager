import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
const make=(role,wr=.5,games=100)=>({role,stats:{games,wr,kda:3,kp:.6,csm:role==='sup'?1:8,dpm:role==='sup'?200:600,gpm:350,vspm:role==='sup'?2:1},career:{games:200},pool:[]});
const players=['top','jungle','mid','adc','sup'].flatMap(r=>Array.from({length:20},()=>make(r)));
const s={window:{NEXUS_DATA:{players}}};vm.runInNewContext(readFileSync('ratings.js','utf8'),s);
const m=s.window.NexusRatings.model;
assert.equal(m.evaluate(make('sup')).rating,m.evaluate(make('adc')).rating);
assert.ok(m.evaluate(make('mid',.8)).rating>m.evaluate(make('mid',.2)).rating);
assert.ok(m.evaluate(make('mid',.8,2)).confidence<m.evaluate(make('mid',.8,100)).confidence);
assert.equal(m.evaluate({...make('mid'),country:'Brazil'}).rating,m.evaluate({...make('mid'),country:'Korea'}).rating);
for(const p of [{},{role:'sup',stats:{games:0,wr:NaN}},{role:'mid',stats:{games:100,wr:999,kda:1e20}}]){
 const a=m.evaluate(p);assert.ok(Number.isFinite(a.rating)&&a.rating>=45&&a.rating<=94);assert.equal(a.attributes.length,6);assert.ok(a.attributes.every(x=>Number.isFinite(x[1])&&x[1]>=1&&x[1]<=99));
}
console.log('NEXUS: role calibration, small samples, neutrality and missing data OK');
