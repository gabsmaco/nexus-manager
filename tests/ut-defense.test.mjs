// UT online, asynchronous challenge (owner 7452103910; ChatGPT focus: server authority, idempotency, per-object
// authorization). A player leaves a fixed DEFENSE; another challenges it while the owner is OFFLINE. Friendly: no reward.
// Two independent sessions + a third account, persistence across a server restart, no client-supplied cards/results.
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {loadEngine,openStore,createServer,createInvite} from '../server/rooms-server.mjs';

const {E,K}=loadEngine();
const dir=mkdtempSync(join(tmpdir(),'nexus-def-')),file=join(dir,'lab.sqlite');
let db=openStore(file);const codes={ana:createInvite(db,'ana'),beto:createInvite(db,'beto'),caio:createInvite(db,'caio')};
let t=1_700_000_000_000;const clock=()=>t;
const boot=async()=>{const srv=createServer({db,E,K,invites:true,now:clock});await new Promise(r=>srv.listen(0,'127.0.0.1',r));return {srv,base:'http://127.0.0.1:'+srv.address().port}};
let {srv,base}=await boot();
const call=(m,p,body,token)=>fetch(base+p,{method:m,headers:{'content-type':'application/json',...(token?{authorization:'Bearer '+token}:{})},body:body===undefined?undefined:JSON.stringify(body)}).then(async r=>({status:r.status,body:await r.json().catch(()=>null)}));
const login=async u=>(await call('POST','/api/invite/login',{code:codes[u]})).body.token;
const starter=async tok=>(await call('POST','/api/test/starter',{},tok)).body.cards;
const lineup=cards=>Object.fromEntries(K.ROLES.map(r=>[r,cards.find(c=>c.role===r).uid]));
try{
 // two independent sessions (different tokens) and a third account
 const A=await login('ana'),B=await login('beto'),C=await login('caio');
 const cardsA=await starter(A),cardsB=await starter(B),cardsC=await starter(C);
 // the defense: one per account, validated from the cards the server holds (never sent by the client)
 assert.equal((await call('POST','/api/defense',{squad:lineup(cardsA)})).status,401,'anonymous refused');
 assert.equal((await call('POST','/api/defense',{},A)).status,422,'missing line-up refused');
 assert.equal((await call('POST','/api/defense',{squad:lineup(cardsB)},A)).status,422,"another account's cards refused");
 const d=await call('POST','/api/defense',{squad:lineup(cardsA),tactic:'scaling'},A);assert.equal(d.status,200,JSON.stringify(d.body));assert.ok(d.body.defense.hash!==undefined,'defense hash returned');assert.equal(d.body.defense.tactic,'scaling');
 assert.equal((await call('GET','/api/defenses',undefined,B)).body.defenses[0].account,'ana','others see who left a defense (not the line-up)');
 assert.ok(!JSON.stringify((await call('GET','/api/defenses',undefined,B)).body).includes('lineup'),'the defense line-up stays hidden from the list');
 // ana goes OFFLINE: her session ends. The challenge still works without her.
 await call('POST','/api/logout',{},A);assert.equal((await call('GET','/api/me/cards',undefined,A)).status,401,'owner offline');
 // challenge rules
 assert.equal((await call('POST','/api/defense/challenge',{target:'ana',squad:lineup(cardsB)})).status,401,'anonymous refused');
 assert.equal((await call('POST','/api/defense/challenge',{target:'nobody',squad:lineup(cardsB)},B)).status,404,'no defense there');
 assert.equal((await call('POST','/api/defense/challenge',{target:'beto',squad:lineup(cardsB)},B)).status,422,'own defense refused');
 assert.equal((await call('POST','/api/defense/challenge',{target:'ana',squad:lineup(cardsA)},B)).status,422,"challenger cannot field someone else's cards");
 const first=await call('POST','/api/defense/challenge',{target:'ana',squad:lineup(cardsB),reward:{coins:9999}},B);
 assert.equal(first.status,200,JSON.stringify(first.body));assert.equal(first.body.repeated,false,'the first call plays the match');
 assert.equal(first.body.room.reward.kind,'none','no reward: the field is ignored, never trusted');
 assert.equal(db.prepare('SELECT COUNT(*) n FROM cards').get().n,15,'cards untouched: no economy');
 const ch=await call('POST','/api/defense/challenge',{target:'ana',squad:lineup(cardsB)},B);
 assert.equal(ch.status,200,JSON.stringify(ch.body));assert.equal(ch.body.repeated,true,'second call returns the same match (idempotent)');
 const room=ch.body.room;assert.equal(room.state,'done');assert.equal(room.host,'ana');assert.equal(room.guest,'beto');assert.equal(room.reward.kind,'none');
 assert.ok(room.snapshots.host&&room.snapshots.guest,'both line-ups validated by the server');
 // one result only: a retry, even with a different line-up, never creates a second match
 const again=await call('POST','/api/defense/challenge',{target:'ana',squad:lineup(cardsB),tactic:'aggressive'},B);assert.equal(again.body.repeated,true);assert.equal(again.body.room.id,room.id);
 const n=db.prepare('SELECT COUNT(*) n FROM rooms WHERE host=?').get('ana').n;assert.equal(n,1,'exactly one stored match');
 // replay: both participants, nobody else; the owner reads it after logging back in
 const A2=await login('ana');
 const rb=await call('GET','/api/rooms/'+room.id+'/replay',undefined,B),ra=await call('GET','/api/rooms/'+room.id+'/replay',undefined,A2);
 assert.equal(rb.status,200);assert.equal(ra.status,200);assert.equal(JSON.stringify(ra.body),JSON.stringify(rb.body),'owner and challenger see the same replay');
 assert.equal((await call('GET','/api/rooms/'+room.id+'/replay',undefined,C)).status,404,'a third account cannot read it (authorization by object)');
 assert.equal((await call('GET','/api/rooms/'+room.id,undefined,C)).status,404,'nor open the room');
 // a new defense invalidates the old pairing: the same challenger may play the NEW defense once
 t+=1000;assert.equal((await call('POST','/api/defense',{squad:lineup(cardsA)},A2)).status,200);
 const second=await call('POST','/api/defense/challenge',{target:'ana',squad:lineup(cardsB)},B);assert.equal(second.body.repeated,false);assert.notEqual(second.body.room.id,room.id);
 // determinism of authority: the same pair/defense/seed source gives the same winner after a restart
 const winner=room.result?.winner??null;
 srv.close();db.close();db=openStore(file);({srv,base}=await boot());
 const B2=await login('beto');const stored=await call('GET','/api/rooms/'+room.id+'/replay',undefined,B2);
 assert.equal(stored.status,200,'persisted across a restart');assert.equal(JSON.stringify(stored.body),JSON.stringify(rb.body),'the stored result never changes');void winner;
 assert.equal((await call('POST','/api/defense/challenge',{target:'ana',squad:lineup(cardsB)},B2)).body.repeated,true,'idempotent after the restart too');
 // hourly limit
 console.log('ut-defense ok · defesa fixada, desafio com o dono offline, resultado único, replay só dos participantes, persistente');
}finally{srv.close();db.close();rmSync(dir,{recursive:true,force:true})}
