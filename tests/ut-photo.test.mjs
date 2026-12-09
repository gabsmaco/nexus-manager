// Ultimate Team pool (owner 2026-12-09, 02-MSG-085/091/092): a player enters with a photo; OR without photo but with a current team that has a
// logo (shirt avatar); OR a free agent (no team) with a recorded history. Out: no photo and no team logo/history. Packs, the AI rival, the odds,
// the free starter card and old saves follow the same rule.
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
const boot=(photos)=>{const c=vm.createContext({window:{},console:{log(){},warn(){}}});
 for(const f of ['data.js','real-base.js',...Array.from({length:7},(_,i)=>'real-players-'+i+'.js')])vm.runInContext(readFileSync(f,'utf8'),c);c.window.NEXUS_DATA=c.window.NEXUS_REAL;
 for(const f of ['leaguepedia-data.js','leaguepedia-adapter.js','ratings.js','draft-planner.js','engine.js','ut-cup.js'])vm.runInContext(readFileSync(f,'utf8'),c);
 const E=c.window.NexusEngine;
 if(photos){E.D.players.forEach(p=>{if(photos(p))p.photo='photos/'+p.id+'.webp'});E.D.teams.forEach((t,i)=>{if(i%2===0)t.logo='logos/'+t.id+'.png'})}
 return {E,U:c.window.DomUtCup}};
const R=['top','jungle','mid','adc','sup'],has=p=>(p.id.length+p.id.charCodeAt(0))%3!==0;// roughly 2 in 3 players have a photo
const {E,U}=boot(has);
const T=E.T,elig=p=>!!(p.photo||(p.team&&T[p.team]?(T[p.team].logo):((p.history||[]).length||(p.traj||[]).length||(p.titles&&Object.keys(p.titles).length))));
const inRole=E.D.players.filter(p=>R.includes(p.role)),total=inRole.length,ok=inRole.filter(elig).length;
assert.ok(ok>0&&ok<total,'the fixture mixes eligible and excluded players');
assert.equal(inRole.filter(E.utEligible).length,ok,'E.utEligible follows the rule');
// the rule itself, on synthetic players
{const t0=E.D.teams.find(t=>t.logo),t1=E.D.teams.find(t=>!t.logo);
 const e=o=>E.utEligible({id:'x',role:'mid',...o});
 assert.equal(e({photo:'p.webp'}),true,'photo');assert.equal(e({team:t0.id}),true,'team with logo');assert.equal(e({team:t1.id}),false,'team without logo');
 assert.equal(e({team:null,history:[{y:2020}]}),true,'free agent with history');assert.equal(e({team:null,traj:[1]}),true,'free agent with trajectory');
 assert.equal(e({team:null}),false,'free agent without history');assert.equal(e({team:null,history:[],traj:[],titles:{}}),false,'empty history');
 assert.equal(E.utEligible(null),false)}
// 10,000 simulated packs: zero ineligible card, every position appears
let seed=12345;const rng=()=>(seed=(seed*1664525+1013904223)>>>0)/4294967296;
const roles=new Set(),s0=E.initial('LOUD');s0.sandbox=true;let cards=0;
for(let i=0;i<2000;i++){s0.cards=[];for(const c of E.pack(s0,rng)){cards++;roles.add(c.role);assert.ok(elig(E.D.players.find(p=>p.id===c.id)),'ineligible card: '+c.id)}}
assert.equal(cards,10000);assert.equal([...roles].sort().join(),[...R].sort().join(),'all five positions come out');
// the odds and the free starter card use the same pool
assert.equal(U.odds().pool,ok,'odds computed over the eligible pool');
{const s=E.initial('LOUD');s.sandbox=false;s.coins=0;s.cards=[];const r=U.rescue(s);assert.equal(r.given.length,5);for(const c of r.given)assert.ok(elig(E.D.players.find(p=>p.id===c.id)),'free card ineligible')}
// old save: an ineligible card leaves the collection and the squad, is kept aside, returns when it becomes eligible; idempotent; no refund
{const s=E.initial('LOUD');const bad=E.D.players.find(p=>p.role==='mid'&&!elig(p)),good=E.D.players.find(p=>p.role==='top'&&elig(p));
 s.coins=777;s.cards=[{uid:'a',id:bad.id,role:'mid',rating:70,rarity:'OURO'},{uid:'b',id:good.id,role:'top',rating:70,rarity:'OURO'}];s.squad={mid:'a',top:'b'};
 U.photoSync(s);assert.equal(JSON.stringify(s.cards.map(c=>c.uid)),'["b"]','ineligible card hidden');assert.equal(s.squad.mid,undefined,'slot cleared');assert.equal(s.squad.top,'b');
 assert.equal(s.utNoPhoto.length,1,'kept in the save, not deleted');assert.equal(s.utNotice,true);assert.equal(s.coins,777,'no refund');
 const snap=JSON.stringify(s);U.photoSync(s);assert.equal(JSON.stringify(s),snap,'idempotent');
 bad.photo='photos/new.webp';U.photoSync(s);assert.equal(JSON.stringify(s.cards.map(c=>c.uid).sort()),'["a","b"]','returns when the photo arrives');assert.equal(s.utNoPhoto.length,0);
 assert.doesNotThrow(()=>{U.photoSync({cards:'x'});U.photoSync(null);U.photoSync({cards:[null,{uid:1}],utNoPhoto:'bad'})},'corrupted saves tolerated')}
// no photo hosted anywhere (tests, neutral build): the rule is off and nothing is hidden
{const {E:E2,U:U2}=boot(null);const s=E2.initial('LOUD');s.sandbox=true;s.cards=[];const out=E2.pack(s,rng);assert.equal(out.length,5);
 const before=JSON.stringify(s.cards);U2.photoSync(s);assert.equal(JSON.stringify(s.cards),before,'nothing hidden without any photo loaded')}
console.log('ut-photo: ok');
