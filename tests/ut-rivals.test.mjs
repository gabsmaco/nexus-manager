// Fictional rivals of the offline Ultimate cup (plan 100, item L): deterministic, never collide with real names, never change the result, hide real names/photos.
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
const mk=withRivals=>{const c=vm.createContext({window:{},console:{log(){},warn(){}}});const run=f=>vm.runInContext(readFileSync(f,'utf8'),c,{filename:f});
 run('data.js');run('real-base.js');for(let i=0;i<7;i++)run('real-players-'+i+'.js');c.window.NEXUS_DATA=c.window.NEXUS_REAL;
 for(const f of ['leaguepedia-data.js','leaguepedia-adapter.js','ratings.js','draft-planner.js','engine.js','career-growth.js','draft-phase.js','match-report.js','ut-cup.js'])run(f);
 if(withRivals)run('ut-rivals.js');return c.window};
const W=mk(true),N=W.NexusUtRivals,E=W.NexusEngine,Wold=mk(false);
// same seed = same rival; different stages differ
const a=N.club('utrival|1|0',0),b=N.club('utrival|1|0',0),c2=N.club('utrival|1|1',1);
assert.equal(JSON.stringify(a),JSON.stringify(b));assert.notEqual(a.name,c2.name);assert.equal(a.fictional,true);assert.equal(a.nicks.length,5);assert.equal(new Set(a.nicks).size,5);
assert.match(a.tag,/^[A-Z]{3}$/);assert.ok(a.crest.initials.length>=1);assert.ok(a.blurb.includes(a.name));
// 200 generations: no collision with any catalogue player, nickname or team name; nicknames unique inside the squad
const T=N.taken();assert.ok(T.size>1000,'real name set loaded: '+T.size);
for(let i=0;i<200;i++){const k=N.club('seed|'+i,i%3);assert.ok(!T.has(N.norm(k.name)),'clube colide: '+k.name);for(const n of k.nicks)assert.ok(!T.has(N.norm(n)),'apelido colide: '+n+' ('+k.name+')');assert.equal(new Set(k.nicks.map(N.norm)).size,5)}
// the cup: result identical with and without the module, real red names/ids/photos gone from the report, rival exposed
const R=['top','jungle','mid','adc','sup'];
function play(w){const U=w.DomUtCup;const s=w.NexusEngine.initial('LOUD');s.cards=[];s.squad={};s.coins=0;
 R.forEach((r,i)=>{const p=w.NexusEngine.utPool([r])[i+3];const uid='u'+r;s.cards.push({uid,id:p.id,role:r,rating:70,rarity:'comum'});s.squad[r]=uid});
 s.sandbox=true;const x=U.start(s);return {s,x}}
const n1=play(W),n0=play(Wold);
assert.ok(!n1.x.error,String(n1.x.error));
assert.equal(n1.x.game.win,n0.x.game.win);assert.equal(n1.x.game.kills,n0.x.game.kills);assert.equal(n1.x.game.enemy,n0.x.game.enemy);assert.equal(JSON.stringify(n1.x.game.report.feed),JSON.stringify(n0.x.game.report.feed));
assert.ok(n1.x.rival&&n1.x.rival.fictional);assert.equal(n0.x.rival,null);
const realRed=n0.x.game.report.players[1].map(p=>p.name),rep=JSON.stringify(n1.x.game.report);
for(const nm of realRed)assert.ok(!rep.includes(JSON.stringify(nm)),'nome real vazou: '+nm);
assert.deepEqual(JSON.parse(JSON.stringify(n1.x.game.report.players[1].map(p=>p.name))),JSON.parse(JSON.stringify(n1.x.rival.nicks)));
// the cup report carries no team names or player ids (the arena then shows no photo); if a later engine adds them, they must not resolve to real players
const pi=n1.x.game.report.playerIds;if(pi&&pi[1])for(const id of pi[1])assert.ok(!E.P[id],'id real resolvivel: '+id);
assert.ok(!realRed.includes(n1.x.game.report.mvp),'MVP nao pode mostrar o nome real do inimigo');
// reveal/replay still work and pay once
const r=W.DomUtCup.reveal(n1.s);assert.ok(!r.error);const r2=W.DomUtCup.reveal(n1.s);assert.ok(r2.already||r2.error);
console.log('ut-rivals: ok');
