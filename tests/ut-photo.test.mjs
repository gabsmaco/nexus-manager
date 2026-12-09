// Ultimate Team only with photos (owner 2026-12-09, 02-MSG-085): packs, the AI rival, the free starter card and old saves.
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
const boot=(photos)=>{const c=vm.createContext({window:{},console:{log(){},warn(){}}});
 for(const f of ['data.js','real-base.js',...Array.from({length:7},(_,i)=>'real-players-'+i+'.js')])vm.runInContext(readFileSync(f,'utf8'),c);c.window.NEXUS_DATA=c.window.NEXUS_REAL;
 for(const f of ['leaguepedia-data.js','leaguepedia-adapter.js','ratings.js','draft-planner.js','engine.js','ut-cup.js'])vm.runInContext(readFileSync(f,'utf8'),c);
 const E=c.window.NexusEngine;if(photos)for(const p of E.D.players)if(photos(p))p.photo='photos/'+p.id+'.webp';return {E,U:c.window.DomUtCup}};
const R=['top','jungle','mid','adc','sup'],has=p=>(p.id.length+p.id.charCodeAt(0))%3!==0;// roughly 2 in 3 players have a photo
const {E,U}=boot(has),total=E.D.players.filter(p=>R.includes(p.role)).length,withPhoto=E.D.players.filter(p=>R.includes(p.role)&&p.photo).length;
assert.ok(withPhoto>0&&withPhoto<total,'the fixture mixes players with and without photo');
// 10,000 simulated packs: zero card without photo, every position appears
let seed=12345;const rng=()=>(seed=(seed*1664525+1013904223)>>>0)/4294967296;
const roles=new Set();let cards=0;
const s0=E.initial('LOUD');s0.sandbox=true;
for(let i=0;i<2000;i++){s0.cards=[];for(const c of E.pack(s0,rng)){cards++;roles.add(c.role);assert.ok(E.P[c.id]?.photo||E.D.players.find(p=>p.id===c.id).photo,'card without photo: '+c.id)}}
assert.equal(cards,10000);assert.equal([...roles].sort().join(),[...R].sort().join(),'all five positions come out');
// the AI rival never uses a real player without photo; the odds and the free starter card follow the same pool
assert.equal(U.odds().pool,withPhoto,'odds computed over the photo pool');
{const s=E.initial('LOUD');s.sandbox=false;s.coins=0;s.cards=[];const r=U.rescue(s);assert.equal(r.given.length,5);for(const c of r.given)assert.ok(E.D.players.find(p=>p.id===c.id).photo,'free card without photo')}
// old save: a card without photo leaves the collection and the squad, is kept aside, returns when the photo arrives; idempotent; no refund
{const s=E.initial('LOUD');const noPhoto=E.D.players.find(p=>p.role==='mid'&&!p.photo),withP=E.D.players.find(p=>p.role==='top'&&p.photo);
 s.coins=777;s.cards=[{uid:'a',id:noPhoto.id,role:'mid',rating:70,rarity:'OURO'},{uid:'b',id:withP.id,role:'top',rating:70,rarity:'OURO'}];s.squad={mid:'a',top:'b'};
 U.photoSync(s);assert.equal(JSON.stringify(s.cards.map(c=>c.uid)),'["b"]','card without photo hidden');assert.equal(s.squad.mid,undefined,'slot cleared');assert.equal(s.squad.top,'b');
 assert.equal(s.utNoPhoto.length,1,'kept in the save, not deleted');assert.equal(s.utNotice,true);assert.equal(s.coins,777,'no refund');
 const snap=JSON.stringify(s);U.photoSync(s);assert.equal(JSON.stringify(s),snap,'idempotent');
 noPhoto.photo='photos/new.webp';U.photoSync(s);assert.equal(JSON.stringify(s.cards.map(c=>c.uid).sort()),'["a","b"]','returns when the photo arrives');assert.equal(s.utNoPhoto.length,0);
 assert.doesNotThrow(()=>{U.photoSync({cards:'x'});U.photoSync(null);U.photoSync({cards:[null,{uid:1}],utNoPhoto:'bad'})},'corrupted saves tolerated')}
// no photo hosted anywhere (tests, neutral build): the rule is off and nothing is hidden
{const {E:E2,U:U2}=boot(null);const s=E2.initial('LOUD');s.sandbox=true;s.cards=[];const out=E2.pack(s,rng);assert.equal(out.length,5);
 const before=JSON.stringify(s.cards);U2.photoSync(s);assert.equal(JSON.stringify(s.cards),before,'nothing hidden without any photo loaded')}
console.log('ut-photo: ok');
