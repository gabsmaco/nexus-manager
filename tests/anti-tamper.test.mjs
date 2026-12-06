// DOM PROTECTION (P0) — online anti-manipulation, played as a cheater against the authoritative rooms server.
// The client only chooses WHICH of its own server-held cards play and a tactic; ratings, rarity, catalogue identity,
// seed, result and reward are the server's. Forged fields are refused or ignored, and the stored result is exactly
// what the engine recomputes from the server-held snapshot and the server's HMAC seed.
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createHmac} from 'node:crypto';
import {loadEngine,openStore,createServer,grantCards} from '../server/rooms-server.mjs';
const {E,K}=loadEngine();
const deck=(prefix,shift=0)=>K.ROLES.map((r,i)=>{const p=E.D.players.filter(x=>x.role===r)[i+shift];return {uid:prefix+i,id:p.id,role:r,rating:70+i,rarity:'OURO'}});
const squadOf=cs=>Object.fromEntries(cs.map(c=>[c.role,c.uid]));
const dir=mkdtempSync(join(tmpdir(),'nexus-tamper-')),db=openStore(join(dir,'t.sqlite'));
const srv=createServer({db,E,K,now:()=>1_800_000_000_000,testAuth:true});await new Promise(r=>srv.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+srv.address().port;
const call=(m,p,t,b)=>fetch(base+p,{method:m,headers:{'content-type':'application/json',...(t?{authorization:'Bearer '+t}:{})},body:b===undefined?undefined:JSON.stringify(b)}).then(async r=>({status:r.status,body:await r.json().catch(()=>null)}));
const login=async u=>(await call('POST','/api/test/login',null,{user:u,pin:'pin'+u})).body.token;
try{
 const ana=await login('ana'),beto=await login('beto'),A=deck('a-'),B=deck('b-',5);grantCards(db,K,'ana',A,E);grantCards(db,K,'beto',B,E);
 const before=JSON.stringify((await call('GET','/api/me/cards',ana)).body.cards);
 const room=(await call('POST','/api/rooms',ana,{visibility:'private'})).body.room;await call('POST','/api/rooms/join',beto,{code:room.code});
 const R=p=>call('POST',`/api/rooms/${room.id}/ready`,ana,p);
 // 1. refused: another account's card, a card that does not exist, an object instead of a uid, one card in two roles, unknown tactic
 const refused={foreign:(await R({squad:{...squadOf(A),mid:B[2].uid}})).status,ghost:(await R({squad:{...squadOf(A),top:'a-999'}})).status,
  objUid:(await R({squad:{...squadOf(A),top:{uid:'a-0',rating:99}}})).status,reuse:(await R({squad:{...squadOf(A),jungle:A[0].uid}})).status,
  badTactic:(await R({squad:squadOf(A),tactic:'godmode'})).status};
 for(const [k,v] of Object.entries(refused))assert.ok(v>=400&&v<500,'refused: '+k+' ('+v+')');
 // 2. valid squad + forged stats, identity swap, seed, result, reward, money, inventory: accepted, extras ignored
 const star=E.D.players.filter(p=>p.role==='mid').sort((a,b)=>E.rating(b)-E.rating(a))[0];
 assert.equal((await R({squad:squadOf(A),cards:A.map(c=>({...c,rating:99,rarity:'FLASH',id:star.id})),rating:99,seed:'ffffffff',
  result:{winner:'ana'},reward:{kind:'coins',amount:1e9},money:1e9,coins:1e9,inventory:['flash-1']})).status,200);
 assert.equal((await call('POST',`/api/rooms/${room.id}/ready`,beto,{squad:squadOf(B)})).status,200);
 // 3. the play request cannot carry a result or seed either
 const play=await call('POST',`/api/rooms/${room.id}/play`,ana,{result:{winner:'ana',kills:[50,0]},seed:'0'});assert.equal(play.status,200);
 // 4. inspect the server's own store
 const stored=JSON.parse(db.prepare('SELECT json FROM rooms WHERE id=?').get(room.id).json);
 const lineup=stored.snapshots.host.lineup; // snapshots are keyed by side; ana is the host
 for(const c of A){const l=lineup[c.role];assert.equal(l.id,c.id,'catalogue identity is the server\'s ('+c.role+')');assert.equal(l.rating,c.rating,'rating is the server\'s')}
 assert.ok(!Object.values(lineup).some(l=>l.id===star.id&&!A.some(c=>c.id===star.id)),'no identity swap');
 // independent recomputation: same engine, server HMAC seed from the stored secret -> same result as stored
 const secret=db.prepare('SELECT v FROM meta WHERE k=?').get('secret').v;
 assert.notEqual(String(stored.seed),'ffffffff','server seed, not the forged one');assert.notEqual(String(stored.seed),'0');
 const seed=createHmac('sha256',secret).update(stored.id+':'+stored.seed).digest().readUInt32BE(0)>>>0; // as the server does (seedFor)
 const again=K.matchResult(stored,{E,P:E.P,seed});
 assert.ok(!again.error,'recomputable: '+again.error);
 assert.equal(JSON.stringify(again),JSON.stringify(stored.result),'stored result = engine(server snapshot, server seed)');
 assert.ok(!stored.reward||stored.reward.kind==='none','beta friendlies carry no economic reward');
 assert.equal(JSON.stringify((await call('GET','/api/me/cards',ana)).body.cards),before,'inventory unchanged by forged fields');
 console.log('anti-tamper ok: carta alheia/inexistente/reutilizada/forjada recusadas; rating, identidade, seed, resultado, recompensa e dinheiro forjados ignorados; resultado = motor(snapshot do servidor, seed HMAC)');
}finally{srv.close();db.close?.();rmSync(dir,{recursive:true,force:true})}
