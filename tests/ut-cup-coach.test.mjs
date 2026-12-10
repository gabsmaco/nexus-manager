// pausa-coach, UT slice: up to 2 pauses per cup match (minute >= 8, 6 minutes apart); a decision recomputes the same match with the posture changed from that minute on;
// it is stored in the pending match (reload never undoes it), cannot be re-rolled, never pays before reveal(), and the replay shows the decided match.
import assert from 'node:assert/strict';import vm from 'node:vm';import {readFileSync} from 'node:fs';
const load=()=>{const c=vm.createContext({window:{},console:{log(){},warn(){}}});
 for(const f of ['data.js','real-base.js',...Array.from({length:7},(_,i)=>'real-players-'+i+'.js')])vm.runInContext(readFileSync(f,'utf8'),c);c.window.NEXUS_DATA=c.window.NEXUS_REAL;
 for(const f of ['leaguepedia-data.js','leaguepedia-adapter.js','ratings.js','draft-planner.js','engine.js','ut-cup.js'])vm.runInContext(readFileSync(f,'utf8'),c);return c.window};
const R=['top','jungle','mid','adc','sup'],J=x=>JSON.stringify(x);
const W=load(),E=W.NexusEngine,U=W.DomUtCup;
const fresh=(team='LOUD',tm='T1')=>{const s=E.initial(team),pl=R.map(r=>E.D.players.find(p=>p.team===tm&&p.role===r));s.cards=pl.map((p,i)=>({uid:'u'+i,id:p.id,rating:80,rarity:'OURO'}));s.squad=Object.fromEntries(R.map((r,i)=>[r,'u'+i]));s.coins=0;s.sandbox=false;return s};
// no pending match: refused
{const s=fresh();assert.match(U.decide(s,10,'split').error,/não há partida/i);assert.equal(U.coachState(s),null)}
let changed=0,n=0;
for(const [team,tm] of [['LOUD','T1'],['LOUD','Gen.G'],['paiN Gaming','T1'],['FURIA','T1']]){
 const s=fresh(team,tm),st=U.start(s);if(st.error)continue;n++;
 const before=J(s.utCup.pending.res),pre=J(st.game.report.feed.filter(e=>e.at<10*60)),coins0=s.coins;
 assert.equal(J(U.coachState(s)),J({used:0,max:2,min:8,gap:6,last:0,tactic:'balanced'}));
 // validations
 assert.match(U.decide(s,7,'split').error,/minuto 8/);assert.match(U.decide(s,10,'inexistente').error,/Postura/);assert.match(U.decide(s,10.5,'split').error,/minuto/);
 const d1=U.decide(s,10,'aggressive');assert.ok(!d1.error,d1.error);assert.equal(d1.used,1);
 // nothing before minute 10 changed; the stored pending result follows the new match; nothing was paid
 assert.equal(J(d1.game.report.feed.filter(e=>e.at<10*60)),pre,'antes da pausa a partida é a mesma');
 assert.equal(s.coins,coins0,'nada é pago antes de revelar');assert.equal(s.utCup.pending.res.win,d1.game.win);assert.equal(s.utCup.pending.res.kills,d1.game.kills);
 if(J(s.utCup.pending.res)!==before)changed++;
 // gap and maximum
 assert.match(U.decide(s,14,'split').error,/6 minutos/);const d2=U.decide(s,16,'scaling');assert.ok(!d2.error,d2.error);assert.equal(d2.used,2);
 assert.match(U.decide(s,30,'split').error,/duas pausas/);
 // reload (JSON round trip) keeps the decisions; the replay is the decided match and matches the stored result
 const s2=JSON.parse(J(s));assert.equal(U.coachState(s2).used,2);const rp=U.replay(s2);assert.ok(!rp.error,rp.error);assert.equal(rp.game.win,s2.utCup.pending.res.win);assert.equal(J(rp.game.report.feed),J(d2.game.report.feed));
 // reveal pays the result of the DECIDED match, once
 const r=U.reveal(s2);assert.ok(!r.error);assert.equal(r.win,d2.game.win);assert.equal(s2.coins,r.reward);assert.equal(U.reveal(s2).error?1:0,1,'segundo reveal não paga de novo');assert.equal(s2.coins,r.reward);
}
assert.ok(n>=2,'partidas testadas: '+n);
// the same decisions give the same match (determinism)
{const a=fresh(),b=fresh();U.start(a);U.start(b);assert.equal(J(U.decide(a,12,'split').game.report.feed),J(U.decide(b,12,'split').game.report.feed))}
// old pending without the field keeps working
{const s=fresh();U.start(s);delete s.utCup.pending.inp.coach;assert.equal(U.coachState(s).used,0);assert.ok(U.replay(s).game)}
console.log('ut-cup-coach: ok ('+n+' partidas; a decisão mudou o resultado em '+changed+')');
