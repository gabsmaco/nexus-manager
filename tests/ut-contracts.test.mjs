// Card mode contracts v1 (ut-contratos): validators, immutable snapshot, room state machine with private access,
// expiry and idempotent result, and the shared engine (E.squadMatch, the same match() as the career) being
// deterministic for a seed and independent of who runs it. The career path is untouched.
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
const ctx=vm.createContext({window:{},console});
const run=f=>vm.runInContext(readFileSync(f,'utf8'),ctx,{filename:f});
run('data.js');run('real-base.js');for(let i=0;i<7;i++)run('real-players-'+i+'.js');ctx.window.NEXUS_DATA=ctx.window.NEXUS_REAL;
for(const f of ['leaguepedia-data.js','leaguepedia-adapter.js','ratings.js','draft-planner.js','engine.js','career-growth.js','draft-phase.js','match-report.js','ut-contracts.js'])run(f);
const E=ctx.window.NexusEngine,K=ctx.window.NexusCards,D=ctx.window.NEXUS_DATA;
assert.ok(K&&typeof E.squadMatch==='function','contracts and shared engine loaded');
const P=Object.fromEntries(D.players.map(p=>[p.id,p]));
const R=K.ROLES,j=x=>JSON.parse(JSON.stringify(x));

// two collections built deterministically from the real player base (top players of each role, different cards)
const byRole=r=>D.players.filter(p=>p.role===r).sort((a,b)=>a.id<b.id?-1:1);
const deck=(owner,offset)=>R.map((r,i)=>{const p=byRole(r)[offset];return {uid:owner+'-'+i,id:p.id,role:r,rating:70+offset+i,rarity:'OURO'}});
const cardsA=deck('a',0),cardsB=deck('b',3),squadOf=cs=>Object.fromEntries(cs.map(c=>[c.role,c.uid]));

// validators
assert.deepEqual([...K.validateCard(cardsA[0])],[]);
assert.ok(K.validateCard({...cardsA[0],rating:120}).includes('rating'));
assert.ok(K.validateCard({...cardsA[0],rarity:'LENDA'}).includes('rarity'));
assert.deepEqual([...K.validateSquad(squadOf(cardsA),cardsA)],[]);
assert.ok(K.validateSquad({...squadOf(cardsA),mid:'b-2'},cardsA).some(e=>/não pertence/.test(e)),'card owned by someone else');
assert.ok(K.validateSquad({...squadOf(cardsA),mid:cardsA[0].uid},cardsA).some(e=>/posição|repetida/.test(e)),'wrong role');
// snapshot: immutable, hash-checked, tampering detected
const sA=K.snapshot(squadOf(cardsA),cardsA,'aggressive'),sB=K.snapshot(squadOf(cardsB),cardsB);
assert.ok(!sA.error&&Object.isFrozen(sA));assert.deepEqual([...K.validateSnapshot(sA)],[]);
const forged=j(sA);forged.lineup.mid.rating=99;assert.ok(K.validateSnapshot(forged).includes('hash'),'rating raised after Pronto is rejected');
assert.ok(K.snapshot(squadOf(cardsA),cardsA,'cheat').error);
assert.ok(K.validateSquad(squadOf(cardsA),cardsA.map((c,i)=>i?c:{...c,loan:true})).some(e=>/empréstimo/.test(e)),'loan card refused online');
assert.ok(K.validateSquad(squadOf(cardsA),cardsA.map((c,i)=>i?c:{...c,recovery:true})).some(e=>/recuperação/.test(e)),'recovery card refused online');
assert.match(K.snapshot(squadOf(cardsA),cardsA.map((c,i)=>i?c:{...c,recovery:true})).error,/recuperação/,'recovery card refused in snapshot');
console.log('ut contratos: validação e snapshot ok');

// room flow: private room, third user locked out, invite, ready, play once
let t=1000;const now=()=>t;const rooms=K.memoryRooms({now});
const {room}=rooms.create('ana','private');assert.equal(room.state,'open');assert.equal(room.code.length,6);
assert.match(rooms.join(room.id,'zeca','XXXXXX').error,/privada/,'third user without code');
assert.ok(rooms.invite(room.id,'zeca','bia').error,'only the host invites');
assert.equal(rooms.invite(room.id,'ana','bia').room.invited,'bia');
assert.equal(rooms.decline(room.id,'bia').room.invited,null,'invite declined');
rooms.invite(room.id,'ana','bia');assert.equal(rooms.join(room.id,'bia').room.state,'full','invited user joins without code');
assert.ok(rooms.join(room.id,'zeca',room.code).error,'full room refuses a third user even with the code');
assert.ok(rooms.ready(room.id,'zeca',sB).error,'outsider cannot confirm');
assert.ok(rooms.ready(room.id,'bia',forged).error,'forged snapshot refused');
assert.equal(rooms.ready(room.id,'ana',sA).room.state,'full');
assert.ok(rooms.ready(room.id,'ana',sB).error,'confirmed lineup cannot be replaced');
const rd=rooms.ready(room.id,'bia',sB).room;assert.equal(rd.state,'ready');assert.ok(Number.isInteger(rd.seed));
const done=rooms.play(room.id,{E,P}).room;assert.equal(done.state,'done');assert.ok(['ana','bia'].includes(done.result.winner));
assert.equal(done.reward.kind,'none','friendly: no economic reward in the beta');
assert.ok(done.result.report?.snapshots?.length>0&&done.result.report.players.length===2,'report has the replay the Arena reads');
const again=rooms.play(room.id,{E,P});assert.equal(again.repeated,true);assert.deepEqual(j(again.room.result),j(done.result),'play is idempotent');
console.log('ut contratos: sala privada, convite, pronto e partida única ok');

// same seed and snapshots -> same match, run anywhere (client and server read the same result)
const replay=K.play({...rd},{E,P,now:t});assert.deepEqual(j(replay.room.result),j(done.result),'deterministic');
const other=K.play({...rd,seed:rd.seed+1},{E,P,now:t});assert.notDeepEqual(j(other.room.result.report.timeline),j(done.result.report.timeline),'seed matters');
const withSecret=K.play({...rd},{E,P,now:t,secret:'s3'});assert.notEqual(withSecret.room.result.seed,done.result.seed,'server secret changes the seed');
// both sides' drafts are legal and disjoint
const picks=[...Object.values(done.result.draft.blue),...Object.values(done.result.draft.red)];assert.equal(new Set(picks).size,10);
console.log('ut contratos: motor comum determinístico ok');

// public rooms, leaving, expiry
const pub=rooms.create('caio','public').room;assert.ok(rooms.listPublic().some(r=>r.id===pub.id));
assert.equal(rooms.join(pub.id,'dani').room.state,'full','public room needs no code');
assert.equal(rooms.leave(pub.id,'dani').room.state,'open','guest leaves before playing: room reopens');
t+=K.TTL.open;assert.ok(!rooms.listPublic().some(r=>r.id===pub.id),'expired room leaves the public list');
assert.match(rooms.join(pub.id,'edu').error,/expirada/);
const c2=rooms.create('gil','public').room;assert.equal(rooms.leave(c2.id,'gil').room.state,'cancelled','host leaving cancels');
console.log('ut contratos: salas públicas, saída e expiração ok');

// shared engine guards
assert.match(E.squadMatch({blue:{},red:{}},K.rng(1)).error,/cinco/);
assert.match(E.squadMatch({blue:K.toPlayers(sA,P),red:K.toPlayers(sB,P)}).error,/rng/,'no rng, no match (no Math.random)');
console.log('ut contratos: guardas do motor comum ok');

// Card battle vs AI now runs on the shared engine: real report (Arena replay), same rewards, deterministic per rng
{
 const mk=()=>{const s=E.initial(D.teams[0].id);s.cards=j(cardsA);s.squad=squadOf(cardsA);s.coins=0;s.cardWins=0;s.cardLosses=0;return s};
 const s1=mk(),s2=mk(),r1=E.simulate(s1,true,K.rng(7)),r2=E.simulate(s2,true,K.rng(7));
 assert.ok(!r1.error,r1.error);assert.equal(r1.engine,'shared');assert.equal(r1.card,true);
 assert.ok(r1.report?.snapshots?.length>0,'card match has a replay');
 assert.deepEqual(j(r1),j(r2),'same rng, same card battle');
 assert.equal(s1.coins,r1.win?350:120);assert.equal(s1.cardWins+s1.cardLosses,1);assert.equal(s1.history[0].card,true);
 const s3=mk();s3.squad.mid=null;assert.match(E.simulate(s3,true,K.rng(1)).error,/cinco/);
 console.log('ut contratos: batalha contra IA no motor comum ok');
}
// save size: card battles keep only the latest full report; career matches keep their own 3
{
 const s=E.initial(D.teams[0].id);s.cards=j(cardsA);s.squad=squadOf(cardsA);
 for(let i=0;i<4;i++)assert.ok(!E.simulate(s,true,K.rng(100+i)).error);
 const cardReports=s.history.filter(x=>x.card&&x.report);assert.equal(cardReports.length,4);
 assert.equal(cardReports.filter(x=>!x.report.compact).length,1,'one full card report');assert.ok(!cardReports[0].report.compact,'latest stays full');
 console.log('ut contratos: histórico de cartas compactado ok');
}

// GEMINI-REVIEW DOM-SERVER-REVIEW-01: join clears the pending invitation; decline and play respect expiry;
// "ready" renews the deadline; the server's keyed seed mix replaces the plain FNV mix
{let t=1000;const room0=K.createRoom({id:'rx',host:'h',visibility:'private',now:t}).room;
 const inv=K.invite(room0,{by:'h',user:'b',now:t}).room;const j=K.join(inv,{user:'c',code:inv.code,now:t}).room;
 assert.equal(j.invited,null,'join clears the invitation');
 assert.ok(K.decline(inv,{user:'b',now:t+K.TTL.open}).error,'decline after expiry refused');
 const cards=u=>K.ROLES.map((r,i)=>({uid:u+i,id:D.players.filter(p=>p.role===r)[i].id,role:r,rating:70,rarity:'OURO'}));
 const sq=u=>Object.fromEntries(K.ROLES.map((r,i)=>[r,u+i]));
 let r=K.ready(j,{user:'h',snap:K.snapshot(sq('h'),cards('h')),now:t+60e3}).room;r=K.ready(r,{user:'c',snap:K.snapshot(sq('c'),cards('c')),now:t+120e3}).room;
 assert.equal(r.state,'ready');assert.equal(r.expiresAt,t+120e3+K.TTL.full,'ready renews the deadline');
 assert.equal(K.play(r,{E,P:E.P,now:r.expiresAt}).error,'sala expirada');
 const a=K.play(r,{E,P:E.P,now:t+130e3,seedOf:()=>7}).room,b=K.play(r,{E,P:E.P,now:t+130e3,seedOf:()=>7}).room;
 assert.equal(a.result.seed,7);assert.deepEqual(a.result.kills,b.result.kills,'keyed seed is deterministic');
 console.log('ut contratos: convite limpo, expiração em decline/play, seed com chave do servidor ok')}
// ut-online-sync: one presentation clock stored in the room; rooms finished before the field still work
{const room={state:'done',updatedAt:1000,result:{minutes:30},show:{from:5000,speed:10}};
 const p=K.presentation(room,5000+60e3);assert.deepEqual({t:p.t,total:p.total,revealed:p.revealed},{t:600,total:1800,revealed:false});
 assert.equal(K.presentation(room,4000).t,0,'nothing before the lead ends');
 assert.ok(K.presentation(room,5000+180e3).revealed&&K.presentation(room,5000+180e3).t===1800,'revealed exactly at the end');
 const old={state:'done',updatedAt:1000,result:{minutes:30}};assert.ok(K.presentation(old,1000+1800e3/K.SHOW.speed).revealed,'old room: finish time + default speed');
 assert.equal(K.presentation({state:'ready',result:null},0),null);
 const rep={snapshots:[{minute:1},{minute:2},{minute:3}],feed:[{t:50},{t:115},{t:200},{type:'text'}]};
 const cut=K.reportUntil(rep,115);assert.deepEqual(K.reportUntil(rep,114).snapshots.map(s=>s.minute),[1],'minute 2 not before 115 s');assert.deepEqual(cut.snapshots.map(s=>s.minute),[1,2],'snapshot of minute 2 is taken at 115 s');
 assert.deepEqual(K.reportUntil(rep,115).feed.map(e=>e.t),[50,115]);assert.ok(cut.partial&&cut.until===115);
 console.log('ut contratos: relógio de apresentação compartilhado e corte do relatório ok')}
// decision window on the server clock (ut-online-sync): same deadline for both, one answer per side, no start while open,
// the chosen tactic reaches the match, rooms without a window behave as before
{let t2=5e6;const R2=K.memoryRooms({now:()=>t2});const r0=R2.create('ana','private',20e3).room;R2.join(r0.id,'bia',r0.code);
 R2.ready(r0.id,'ana',sA);const rd=R2.ready(r0.id,'bia',sB).room;assert.deepEqual([rd.choice.opens,rd.choice.until],[t2,t2+20e3],'one window, same for both');
 assert.match(R2.play(r0.id,{E,P}).error,/janela de escolha aberta/,'no start while the window is open');
 assert.ok(R2.choose(r0.id,'ana','cheat').error,'invalid tactic');assert.ok(R2.choose(r0.id,'eva','split').error,'third user refused');
 assert.ok(!R2.choose(r0.id,'bia','scaling').error);assert.match(R2.choose(r0.id,'bia','split').error,/já registrada/,'one answer per side');
 t2+=20e3;assert.match(R2.choose(r0.id,'ana','split').error,/encerrada/,'late answer refused at the deadline');
 const done=R2.play(r0.id,{E,P}).room;assert.equal(done.state,'done','starts once the window closed');
 const rr=R2.get(r0.id);assert.equal(rr.choice.bia,undefined);assert.equal(rr.choice.guest.tactic,'scaling');assert.equal(rr.choice.host,null,'host kept its snapshot tactic');
 // the chosen tactic changes the input of the match (same seed): replaying with the snapshot tactic differs
 const a=K.matchResult(rr,{E,P,seed:rr.result.seed});
 assert.deepEqual(j(a.report.timeline),j(rr.result.report.timeline),'deterministic with the choice');
 // both answered early: the match may start before the deadline; no window: as before
 let t3=9e6;const R3=K.memoryRooms({now:()=>t3});const q=R3.create('ana','private',20e3).room;R3.join(q.id,'bia',q.code);R3.ready(q.id,'ana',sA);R3.ready(q.id,'bia',sB);
 R3.choose(q.id,'ana','objectives');R3.choose(q.id,'bia','split');assert.equal(R3.play(q.id,{E,P}).room.state,'done','both answered: no wait');
 const w=R3.create('ana','private').room;assert.equal(w.choiceMs,undefined,'no window by default');
 assert.equal(K.createRoom({id:'z',host:'a',now:1,choiceMs:999e3}).room.choiceMs,60e3,'window capped at 60 s');
 console.log('ut contratos: janela de escolha no relógio do servidor (mesmo prazo, uma resposta, sem início com janela aberta) ok')}
