// Pack rarity follows the real rating spread (patch 48): every rarity is reachable on the real catalogue, the odds screen and the draw agree, and the cut-offs are deterministic.
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
const c=vm.createContext({window:{},console:{log(){},warn(){}}});
for(const f of ['data.js','real-base.js',...Array.from({length:7},(_,i)=>'real-players-'+i+'.js')])vm.runInContext(readFileSync(f,'utf8'),c);c.window.NEXUS_DATA=c.window.NEXUS_REAL;
for(const f of ['leaguepedia-data.js','leaguepedia-adapter.js','ratings.js','draft-planner.js','engine.js','ut-cup.js'])vm.runInContext(readFileSync(f,'utf8'),c);
const {NexusEngine:E,DomUtCup:U}=c.window,R=['top','jungle','mid','adc','sup'],plain=x=>JSON.parse(JSON.stringify(x));
const o=U.odds().perCard,sum=Object.values(o).reduce((a,b)=>a+b,0);
assert.ok(Math.abs(sum-100)<1e-6,'odds sum to 100%');
for(const k of ['FLASH','ELITE','OURO','PRATA','BRONZE'])assert.ok(o[k]>=1,k+' is reachable ('+o[k].toFixed(2)+'%)');
assert.ok(o.ELITE<o.OURO&&o.OURO<o.PRATA&&o.PRATA<o.BRONZE+15,'rarer means fewer');
const b=E.rarityBands();assert.ok(b.elite>b.ouro&&b.ouro>b.prata,'cut-offs descend');
assert.deepEqual(plain(E.rarityBands()),plain(b),'same catalogue gives the same cut-offs');
assert.equal(E.rarityOf(b.elite),'ELITE');assert.equal(E.rarityOf(b.elite-1),'OURO');assert.equal(E.rarityOf(b.prata-1),'BRONZE');
// the real draw agrees with the odds screen (seeded, no Math.random)
let seed=12345;const rng=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296};
const s=E.initial('LOUD');s.sandbox=true;const cnt={FLASH:0,ELITE:0,OURO:0,PRATA:0,BRONZE:0};let n=0;
for(let i=0;i<800;i++)for(const c of E.pack(s,rng)){cnt[c.rarity]++;n++}
for(const k of Object.keys(cnt))assert.ok(Math.abs(cnt[k]/n*100-o[k])<3,k+' draw '+(cnt[k]/n*100).toFixed(1)+' vs odds '+o[k].toFixed(1));
console.log('ut-rarity: ok');
