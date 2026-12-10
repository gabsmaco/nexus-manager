// UT recovery (owner report 2026-12-06): no card for a position and fewer coins than a pack = no way to play inside UT.
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
const c=vm.createContext({window:{},console:{log(){},warn(){}}});
for(const f of ['data.js','real-base.js',...Array.from({length:7},(_,i)=>'real-players-'+i+'.js')])vm.runInContext(readFileSync(f,'utf8'),c);c.window.NEXUS_DATA=c.window.NEXUS_REAL;
for(const f of ['leaguepedia-data.js','leaguepedia-adapter.js','ratings.js','draft-planner.js','engine.js','ut-cup.js'])vm.runInContext(readFileSync(f,'utf8'),c);
const {NexusEngine:E,DomUtCup:U}=c.window,R=['top','jungle','mid','adc','sup'],plain=x=>JSON.parse(JSON.stringify(x));
const stuck=()=>{const s=E.initial('LOUD');s.sandbox=false;s.coins=120;s.cards=R.filter(r=>r!=='adc').map(r=>{const p=E.D.players.find(x=>x.role===r);return {uid:'u-'+r,id:p.id,role:r,rating:70,rarity:'PRATA'}});s.squad=Object.fromEntries(s.cards.map(x=>[x.role,x.uid]));return s};
const s=stuck();
assert.equal(E.pack(s),null,'cannot buy a pack');assert.ok(E.simulate(s,true).error,'cannot play: the trap');
assert.deepEqual(plain(U.missing(s)),['adc']);
const got=U.rescue(s);assert.equal(got.given.length,1);assert.equal(got.given[0].role,'adc');assert.equal(got.given[0].free,true);assert.equal(s.coins,120,'no coins are given');
const again=stuck();assert.equal(U.rescue(again).given[0].id,got.given[0].id,'no randomness');
assert.equal(U.rescue(s).error!==undefined,true,'never granted twice');assert.equal(s.cards.filter(x=>x.free).length,1);
const game=E.simulate(s,true);assert.equal(game.error,undefined,'now the battle runs');assert.ok(s.coins>120,'and pays, win or lose');
// a free card never turns into coins, even when a better copy of the same player exists
s.cards.push({uid:'dup',id:got.given[0].id,role:'adc',rating:99,rarity:'FLASH'});s.squad.adc='dup';
assert.ok(!U.quote(s).cards.some(x=>x.uid==='free-adc'),'free card is not recyclable');
// not offered when a pack is affordable or in sandbox; empty or corrupted collections are handled
const rich=stuck();rich.coins=500;assert.deepEqual(plain(U.missing(rich)),[]);
const box=stuck();box.sandbox=true;assert.deepEqual(plain(U.missing(box)),[]);
const empty=E.initial('LOUD');empty.sandbox=false;empty.coins=0;empty.cards=null;empty.squad=null;
assert.equal(U.rescue(empty).given.length,5);assert.equal(E.simulate(empty,true).error,undefined);
const old=stuck();for(const x of old.cards)delete x.role;old.cards.push(null,{});assert.deepEqual(plain(U.missing(old)),['adc'],'old cards without a role still count');
// the button must reach its handler: the main UT handler swallows every action that starts with "ut"
const ui=readFileSync('ui-ut.js','utf8'),action=ui.match(/'Completar elenco de graça','([a-z]+)'/)?.[1];
assert.ok(action,'button action found');assert.ok(!/^ut/.test(action),'not swallowed by the "ut" prefix handler');
assert.ok(ui.includes(`closest('[data-a="${action}"]`)&&ui.includes(`a==='${action}'`),'handled by the capture handler');
console.log('ut-rescue ok: posição sem carta e sem moedas ganha uma carta básica, uma vez, sem virar moeda');
