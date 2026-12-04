// Authoritative rooms server (PoC) end to end over real HTTP on 127.0.0.1, with SQLite on disk.
// Cases from CHATGPT-REVIEW 7399997911: two independent test users, an unauthorised third, public and private rooms,
// invite accept/decline, Pronto only with a valid squad built from the SERVER's cards (bypass attempts refused), the
// match executed once on the server (concurrent plays -> one result), shared replay, persistence across a restart,
// account isolation. Cards here are an isolated test fixture (grantCards), never an API feature.
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {loadEngine,openStore,createServer,grantCards} from '../server/rooms-server.mjs';

const {E,K}=loadEngine();
const dir=mkdtempSync(join(tmpdir(),'nexus-rooms-')),file=join(dir,'lab.sqlite');
let clock=1_800_000_000_000;const now=()=>clock;
const start=async()=>{const db=openStore(file),srv=createServer({db,E,K,now,testAuth:true});await new Promise(r=>srv.listen(0,'127.0.0.1',r));return {db,srv,base:'http://127.0.0.1:'+srv.address().port}};
const call=(base,method,path,token,body)=>fetch(base+path,{method,headers:{'content-type':'application/json',...(token?{authorization:'Bearer '+token}:{})},body:body===undefined?undefined:typeof body==='string'?body:JSON.stringify(body)}).then(async r=>({status:r.status,body:await r.json()}));
const deck=(prefix,shift=0)=>K.ROLES.map((r,i)=>{const p=E.D.players.filter(x=>x.role===r)[i+shift];return {uid:prefix+i,id:p.id,role:r,rating:70+i,rarity:'OURO'}});
const squadOf=cs=>Object.fromEntries(cs.map(c=>[c.role,c.uid]));

let {db,srv,base}=await start();
try{
 // health; test login (labelled); invalid names; no token
 assert.equal((await call(base,'GET','/api/health')).body.auth,'teste-local');
 const login=async u=>{const r=await call(base,'POST','/api/test/login',null,{user:u});assert.equal(r.status,200,u);assert.match(r.body.aviso,/TESTE/);return r.body.token};
 const ana=await login('ana'),beto=await login('beto'),caio=await login('caio');
 assert.equal((await call(base,'POST','/api/test/login',null,{user:'A B'})).status,400);
 assert.equal((await call(base,'GET','/api/rooms')).status,401);assert.equal((await call(base,'GET','/api/rooms',`${'0'.repeat(64)}`)).status,401);
 // fixture: explicit cards per account (server-side collection)
 const aCards=deck('a-'),bCards=deck('b-',5);grantCards(db,K,'ana',aCards);grantCards(db,K,'beto',bCards);grantCards(db,K,'caio',deck('c-',2).slice(0,3));
 assert.equal((await call(base,'GET','/api/me/cards',beto)).body.cards.length,5);
 assert.ok((await call(base,'GET','/api/me/cards',beto)).body.cards.every(c=>c.uid.startsWith('b-')),'isolation: only own cards');

 // private room: third user without code or invite cannot see or enter; invite + decline; code works
 let r=await call(base,'POST','/api/rooms',ana,{visibility:'private'});assert.equal(r.status,200);const priv=r.body.room;assert.match(priv.code,/^[A-Z0-9]{6}$/);
 assert.equal((await call(base,'GET','/api/rooms/'+priv.id,caio)).status,404,'private room hidden from a third user');
 assert.equal((await call(base,'POST',`/api/rooms/${priv.id}/join`,caio,{})).status,409);
 assert.equal((await call(base,'POST',`/api/rooms/${priv.id}/invite`,beto,{user:'caio'})).status,409,'only the host invites');
 assert.equal((await call(base,'POST',`/api/rooms/${priv.id}/invite`,ana,{user:'beto'})).status,200);
 assert.equal((await call(base,'GET','/api/rooms/'+priv.id,beto)).body.room.code,priv.code,'the invited user sees the code');
 assert.equal((await call(base,'POST',`/api/rooms/${priv.id}/decline`,beto,{})).status,200);
 assert.equal((await call(base,'POST',`/api/rooms/${priv.id}/join`,beto,{})).status,409,'declined invitation no longer opens the room');
 r=await call(base,'POST','/api/rooms/join',beto,{code:priv.code});assert.equal(r.status,200);assert.equal(r.body.room.state,'full');
 assert.equal((await call(base,'POST',`/api/rooms/${priv.id}/join`,caio,{code:priv.code})).status,409,'full room: third user refused');

 // Pronto: bypass attempts refused (cards not owned, another account's cards, malformed); the valid squad locks
 const bad=[[{...squadOf(aCards),sup:'b-4'},'carta de outra conta'],[{top:'a-0'},'incompleto'],[{...squadOf(aCards),mid:'a-0'},'duplicada'],['x','malformado']];
 for(const [sq,tag] of bad){const x=await call(base,'POST',`/api/rooms/${priv.id}/ready`,ana,{squad:sq});assert.equal(x.status,422,tag);}
 // a forged client snapshot is ignored: only the squad mapping is read, the server builds the snapshot
 r=await call(base,'POST',`/api/rooms/${priv.id}/ready`,ana,{squad:squadOf(aCards),tactic:'aggressive',snap:{lineup:'forjado'}});assert.equal(r.status,200);
 assert.equal(r.body.room.snapshots.host.tactic,'aggressive');assert.equal(r.body.room.snapshots.host.lineup.top.rating,70,'rating from the server copy');
 assert.deepEqual((await call(base,'GET','/api/rooms/'+priv.id,beto)).body.room.snapshots.host,{locked:true},'opponent lineup hidden until both lock');
 assert.equal((await call(base,'POST',`/api/rooms/${priv.id}/ready`,ana,{squad:squadOf(aCards)})).status,409,'locked lineup is immutable');
 assert.equal((await call(base,'POST',`/api/rooms/${priv.id}/play`,ana,{})).status,409,'not ready yet');
 r=await call(base,'POST',`/api/rooms/${priv.id}/ready`,beto,{squad:squadOf(bCards)});assert.equal(r.body.room.state,'ready');

 // play: third user refused; concurrent plays -> exactly one result; repeats return it
 assert.equal((await call(base,'POST',`/api/rooms/${priv.id}/play`,caio,{})).status,409);
 const plays=await Promise.all([call(base,'POST',`/api/rooms/${priv.id}/play`,ana,{}),call(base,'POST',`/api/rooms/${priv.id}/play`,beto,{}),call(base,'POST',`/api/rooms/${priv.id}/play`,ana,{})]);
 assert.ok(plays.every(p=>p.status===200),JSON.stringify(plays.map(p=>p.status)));
 assert.equal(plays.filter(p=>!p.body.repeated).length,1,'executed once');
 const res=plays[0].body.room.result;assert.ok(plays.every(p=>JSON.stringify(p.body.room.result)===JSON.stringify(res)));
 assert.ok(['ana','beto'].includes(res.winner));assert.equal(res.kills.length,2);
 // shared replay: both participants get the same report; third user cannot
 const ra=await call(base,'GET',`/api/rooms/${priv.id}/replay`,ana),rb=await call(base,'GET',`/api/rooms/${priv.id}/replay`,beto);
 assert.equal(ra.status,200);assert.deepEqual(ra.body,rb.body);assert.ok(ra.body.report);assert.equal((await call(base,'GET',`/api/rooms/${priv.id}/replay`,caio)).status,404);
 assert.equal(JSON.stringify(ra.body).includes(db.prepare("SELECT v FROM meta WHERE k='secret'").get().v),false,'secret never sent');

 // public room: listed for others; host leaving cancels; expiry after TTL
 r=await call(base,'POST','/api/rooms',beto,{visibility:'public'});const pub=r.body.room;
 assert.ok((await call(base,'GET','/api/rooms',caio)).body.rooms.some(x=>x.id===pub.id));assert.equal((await call(base,'GET','/api/rooms',caio)).body.rooms[0].code,undefined,'code not leaked');
 r=await call(base,'POST','/api/rooms',caio,{visibility:'public'});const pub2=r.body.room;
 assert.equal((await call(base,'POST',`/api/rooms/${pub.id}/leave`,beto,{})).body.room.state,'cancelled');
 clock+=31*60e3;assert.equal((await call(base,'GET','/api/rooms',ana)).body.rooms.some(x=>x.id===pub2.id),false,'expired room not listed');
 assert.equal((await call(base,'POST',`/api/rooms/${pub2.id}/join`,ana,{})).status,409);

 // hostile input
 assert.equal((await call(base,'POST','/api/rooms',ana,'{oops')).status,400);
 assert.equal((await call(base,'POST','/api/rooms',ana,{visibility:'x'})).status,400);
 assert.equal((await call(base,'POST','/api/rooms',ana,JSON.stringify({pad:'x'.repeat(20000)}))).status,413);
 assert.equal((await call(base,'GET','/api/rooms/../../etc',ana)).status,404);

 // restart: same database file, new process state -> result and sessions persist
 await new Promise(r=>srv.close(r));db.close();({db,srv,base}=await start());
 const again=await call(base,'POST',`/api/rooms/${priv.id}/play`,beto,{});assert.equal(again.status,200);assert.equal(again.body.repeated,true);
 assert.deepEqual(again.body.room.result,res,'result survives the restart');
 // test auth off: the login route does not exist
 const off=createServer({db,E,K,now,testAuth:false});await new Promise(r=>off.listen(0,'127.0.0.1',r));
 assert.equal((await call('http://127.0.0.1:'+off.address().port,'POST','/api/test/login',null,{user:'zed'})).status,404);await new Promise(r=>off.close(r));
 console.log('rooms-server ok: 2 usuários + terceiro, privada/pública, convite, Pronto só com cartas do servidor, partida única sob concorrência, replay compartilhado, reinício, entrada hostil');
}finally{await new Promise(r=>srv.close(r));db.close();rmSync(dir,{recursive:true,force:true})}
