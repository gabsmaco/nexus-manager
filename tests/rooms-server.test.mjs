// Authoritative rooms server (PoC) end to end over real HTTP on 127.0.0.1, with SQLite on disk.
// Cases from CHATGPT-REVIEW 7399997911: two independent test users, an unauthorised third, public and private rooms,
// invite accept/decline, Pronto only with a valid squad built from the SERVER's cards (bypass attempts refused), the
// match executed once on the server (concurrent plays -> one result), shared replay, persistence across a restart,
// account isolation. Cards here are an isolated test fixture (grantCards), never an API feature.
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {loadEngine,openStore,createServer,grantCards,backup} from '../server/rooms-server.mjs';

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
 const login=async u=>{const r=await call(base,'POST','/api/test/login',null,{user:u,pin:'pin'+u});assert.equal(r.status,200,u);assert.match(r.body.aviso,/TESTE/);return r.body.token};
 const ana=await login('ana'),beto=await login('beto'),caio=await login('caio');
 assert.equal((await call(base,'POST','/api/test/login',null,{user:'A B',pin:'1234'})).status,400);
 assert.equal((await call(base,'POST','/api/test/login',null,{user:'ana',pin:'errado1'})).status,401,'no impersonation without the PIN');
 assert.equal((await call(base,'POST','/api/test/login',null,{user:['ana'],pin:'pinana'})).status,400,'typed input: array user');
 assert.equal((await call(base,'GET','/api/rooms')).status,401);assert.equal((await call(base,'GET','/api/rooms',`${'0'.repeat(64)}`)).status,401);
 // fixture: explicit cards per account (server-side collection)
 const aCards=deck('a-'),bCards=deck('b-',5);grantCards(db,K,'ana',aCards,E);grantCards(db,K,'beto',bCards,E);grantCards(db,K,'caio',deck('c-',2).slice(0,3),E);
 assert.throws(()=>grantCards(db,K,'caio',[{uid:'c-x',id:'id-inexistente',role:'top',rating:70,rarity:'OURO'}],E),/fora do catálogo/);
 assert.equal((await call(base,'GET','/api/me/cards',beto)).body.cards.length,5);
 assert.ok((await call(base,'GET','/api/me/cards',beto)).body.cards.every(c=>c.uid.startsWith('b-')),'isolation: only own cards');

 // private room: third user without code or invite cannot see or enter; invite + decline; code works
 let r=await call(base,'POST','/api/rooms',ana,{visibility:'private'});assert.equal(r.status,200);const priv=r.body.room;assert.match(priv.code,/^[A-Z0-9]{6}$/);
 assert.equal((await call(base,'GET','/api/rooms/'+priv.id,caio)).status,404,'private room hidden from a third user');
 assert.equal((await call(base,'POST',`/api/rooms/${priv.id}/join`,caio,{})).status,404,'same answer as a missing room');
 assert.equal((await call(base,'POST','/api/rooms/r0000000000000000/join',caio,{})).status,404);
 assert.equal((await call(base,'POST',`/api/rooms/${priv.id}/invite`,beto,{user:'caio'})).status,404,'non-participant cannot probe a private room');
 assert.equal((await call(base,'POST',`/api/rooms/${priv.id}/invite`,ana,{user:'ana'})).status,409,'host cannot invite itself');
 assert.equal((await call(base,'POST',`/api/rooms/${priv.id}/invite`,ana,{user:['beto']})).status,400);
 assert.equal((await call(base,'POST',`/api/rooms/${priv.id}/invite`,ana,{user:'beto'})).status,200);
 assert.equal((await call(base,'GET','/api/rooms/'+priv.id,beto)).body.room.code,priv.code,'the invited user sees the code');
 assert.equal((await call(base,'POST',`/api/rooms/${priv.id}/decline`,beto,{})).status,200);
 assert.equal((await call(base,'POST',`/api/rooms/${priv.id}/join`,beto,{})).status,404,'declined invitation no longer opens the room');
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
 assert.equal((await call(base,'POST',`/api/rooms/${priv.id}/play`,caio,{})).status,404);
 const plays=await Promise.all([call(base,'POST',`/api/rooms/${priv.id}/play`,ana,{}),call(base,'POST',`/api/rooms/${priv.id}/play`,beto,{}),call(base,'POST',`/api/rooms/${priv.id}/play`,ana,{})]);
 assert.ok(plays.every(p=>p.status===200),JSON.stringify(plays.map(p=>p.status)));
 assert.equal(plays.filter(p=>!p.body.repeated).length,1,'executed once');
 // ut-online-sync: during the shared presentation nobody gets the result, and both see the same server clock
 assert.ok(plays.every(p=>p.body.room.result===null),'result hidden while the shared presentation runs');
 const pr0=plays[0].body.room.presentation;assert.ok(pr0&&pr0.t===0&&!pr0.revealed&&pr0.speed===K.SHOW.speed,'presentation starts after the lead: '+JSON.stringify(pr0));
 assert.ok(plays.every(p=>p.body.room.presentation.from===pr0.from),'one clock for everybody');
 clock+=K.SHOW.lead+60e3;// one real minute into the presentation = speed match minutes
 const mid=[await call(base,'GET',`/api/rooms/${priv.id}/replay`,ana),await call(base,'GET',`/api/rooms/${priv.id}/replay`,beto)];
 assert.deepEqual(mid[0].body,mid[1].body,'same partial view for both players');
 const pm=mid[0].body.presentation;assert.equal(pm.t,Math.min(pm.total,60*K.SHOW.speed),'server clock, not the client: '+pm.t);
 assert.equal(mid[0].body.winner,undefined,'no winner before the end');assert.equal(mid[0].body.kills,undefined,'no score before the end');
 assert.ok(mid[0].body.report.partial&&mid[0].body.report.feed.every(e=>e.t<=pm.t)&&mid[0].body.report.snapshots.every(x=>x.minute*60-5<=pm.t),'only what already happened');
 // rejoin = ask again: a fresh request resyncs to the same instant (stateless)
 assert.equal((await call(base,'GET',`/api/rooms/${priv.id}/replay`,ana)).body.presentation.t,pm.t,'rejoin resyncs');
 // connection drop: the browser closed and came back with a NEW session; the room is still listed, the same instant is
 // served, nothing of the result leaks, and the old session keeps working (no state lives in the client)
 {const ana2=await login('ana');const L=(await call(base,'GET','/api/rooms',ana2)).body;const rooms=[...(L.mine||[]),...(L.rooms||[])];
  assert.ok(rooms.some(x=>x.id===priv.id)||(await call(base,'GET',`/api/rooms/${priv.id}`,ana2)).status===200,'room found after reconnecting');
  const back=(await call(base,'GET',`/api/rooms/${priv.id}/replay`,ana2)).body;assert.equal(back.presentation.t,pm.t,'same instant after the drop');
  assert.equal(back.winner,undefined,'no result after reconnecting mid-match');assert.deepEqual(back.report.feed,mid[0].body.report.feed,'same partial report');
  assert.equal((await call(base,'GET',`/api/rooms/${priv.id}/replay`,ana)).status,200,'old session still valid')}
 clock=pr0.from+pm.total*1000/pm.speed;// the end of the shared presentation
 const fin=(await call(base,'GET',`/api/rooms/${priv.id}`,ana)).body.room;assert.ok(fin.presentation.revealed&&fin.result,'result revealed at the end');
 const res=fin.result;assert.deepEqual((await call(base,'GET',`/api/rooms/${priv.id}`,beto)).body.room.result,res,'same result for both');
 assert.ok(['ana','beto'].includes(res.winner));assert.equal(res.kills.length,2);
 // shared replay: both participants get the same report; third user cannot
 const ra=await call(base,'GET',`/api/rooms/${priv.id}/replay`,ana),rb=await call(base,'GET',`/api/rooms/${priv.id}/replay`,beto);
 assert.equal(ra.status,200);assert.deepEqual(ra.body,rb.body);assert.ok(ra.body.report);assert.equal((await call(base,'GET',`/api/rooms/${priv.id}/replay`,caio)).status,404);
 assert.equal(JSON.stringify(ra.body).includes(db.prepare("SELECT v FROM meta WHERE k='secret'").get().v),false,'secret never sent');

 // public room: listed for others; host leaving cancels; expiry after TTL
 // decision window on the server clock: same deadline for both, play refused while open, late answer refused
 {let w=await call(base,'POST','/api/rooms',beto,{visibility:'private',choiceMs:15e3});assert.equal(w.status,200);const wr=w.body.room;
  assert.equal((await call(base,'POST','/api/rooms/join',ana,{code:wr.code})).status,200);
  await call(base,'POST',`/api/rooms/${wr.id}/ready`,beto,{squad:squadOf(bCards)});w=await call(base,'POST',`/api/rooms/${wr.id}/ready`,ana,{squad:squadOf(aCards)});assert.equal(w.body.room.state,'ready');
  assert.equal((await call(base,'POST',`/api/rooms/${wr.id}/play`,ana,{})).status,409,'window open: no start');
  assert.equal((await call(base,'POST',`/api/rooms/${wr.id}/choose`,caio,{tactic:'split'})).status,404,'third user');
  assert.equal((await call(base,'POST',`/api/rooms/${wr.id}/choose`,ana,{tactic:'cheat'})).status,409,'invalid tactic refused');
  assert.equal((await call(base,'POST',`/api/rooms/${wr.id}/choose`,ana,{tactic:'scaling'})).status,200);
  clock+=15e3;assert.equal((await call(base,'POST',`/api/rooms/${wr.id}/choose`,beto,{tactic:'split'})).status,409,'deadline is the server clock');
  const pw=await call(base,'POST',`/api/rooms/${wr.id}/play`,beto,{});assert.equal(pw.status,200,'starts once the window closed: '+JSON.stringify(pw.body))}
 r=await call(base,'POST','/api/rooms',beto,{visibility:'public'});const pub=r.body.room;
 assert.ok((await call(base,'GET','/api/rooms',caio)).body.rooms.some(x=>x.id===pub.id));assert.equal((await call(base,'GET','/api/rooms',caio)).body.rooms[0].code,undefined,'code not leaked');
 r=await call(base,'POST','/api/rooms',caio,{visibility:'public'});const pub2=r.body.room;
 assert.equal((await call(base,'POST',`/api/rooms/${pub.id}/leave`,beto,{})).body.room.state,'cancelled');
 clock+=31*60e3;assert.equal((await call(base,'GET','/api/rooms',ana)).body.rooms.some(x=>x.id===pub2.id),false,'expired room not listed');
 assert.equal((await call(base,'POST',`/api/rooms/${pub2.id}/join`,ana,{})).status,404,'expired public room no longer visible');
 assert.equal(db.prepare('SELECT state FROM rooms WHERE id=?').get(pub2.id).state,'expired','expiry written back to SQLite');

 // hostile input
 assert.equal((await call(base,'POST','/api/rooms',ana,'{oops')).status,400);
 assert.equal((await call(base,'POST','/api/rooms',ana,{visibility:'x'})).status,400);
 assert.equal((await call(base,'POST','/api/rooms',ana,JSON.stringify({pad:'x'.repeat(20000)}))).status,413);
 assert.equal((await call(base,'GET','/api/rooms/../../etc',ana)).status,404);

 // stale invitation (GEMINI-REVIEW): ana invites beto, caio joins with the code; beto loses all access
 r=await call(base,'POST','/api/rooms',ana,{visibility:'private'});const st=r.body.room;
 await call(base,'POST',`/api/rooms/${st.id}/invite`,ana,{user:'beto'});
 assert.equal((await call(base,'POST','/api/rooms/join',caio,{code:st.code})).status,200);
 assert.equal((await call(base,'GET','/api/rooms/'+st.id,beto)).status,404,'stale invite gives no access');
 assert.equal((await call(base,'POST',`/api/rooms/${st.id}/join`,beto,{})).status,404);
 assert.equal((await call(base,'POST',`/api/rooms/${st.id}/ready`,caio,{squad:{top:'c-0',jungle:'c-1',mid:'c-2'}})).status,422,'caio has only 3 cards');
 assert.equal((await call(base,'POST',`/api/rooms/${st.id}/leave`,caio,{})).status,200);
 // reconnection + incremental sync
 const me=(await call(base,'GET','/api/me/rooms',ana)).body;assert.ok(me.rooms.some(x=>x.id===st.id)&&me.rooms.some(x=>x.id===priv.id));
 r=await call(base,'POST','/api/rooms',beto,{visibility:'private'});const rc=r.body.room;await call(base,'POST',`/api/rooms/${rc.id}/invite`,beto,{user:'ana'});
 assert.ok((await call(base,'GET','/api/me/rooms',ana)).body.invites.some(x=>x.id===rc.id&&x.code===rc.code),'pending invite found without a saved id');
 const rev=(await call(base,'GET','/api/rooms/'+rc.id,beto)).body.room.rev;
 assert.deepEqual((await call(base,'GET',`/api/rooms/${rc.id}?sinceRev=${rev}`,beto)).body,{changed:false,rev});
 // play after expiry (P0): both ready, then idle past the TTL -> expired, play refused
 r=await call(base,'POST','/api/rooms/join',ana,{code:rc.code});assert.equal(r.body.room.state,'full');
 assert.ok((await call(base,'GET',`/api/rooms/${rc.id}?sinceRev=${rev}`,beto)).body.room,'change visible to the other player');
 // wrong role / bad tactic / bad body types
 assert.equal((await call(base,'POST',`/api/rooms/${rc.id}/ready`,beto,{squad:{...squadOf(bCards),top:'b-2',mid:'b-0'}})).status,422,'card in the wrong role');
 assert.equal((await call(base,'POST',`/api/rooms/${rc.id}/ready`,beto,{squad:squadOf(bCards),tactic:''})).status,422,'empty tactic refused');
 assert.equal((await call(base,'POST',`/api/rooms/${rc.id}/ready`,beto,'[]')).status,400);assert.equal((await call(base,'POST',`/api/rooms/${rc.id}/ready`,beto,'null')).status,400);
 assert.equal((await call(base,'POST','/api/rooms/join',caio,{code:123456})).status,400);
 await call(base,'POST',`/api/rooms/${rc.id}/ready`,beto,{squad:squadOf(bCards)});r=await call(base,'POST',`/api/rooms/${rc.id}/ready`,ana,{squad:squadOf(aCards)});assert.equal(r.body.room.state,'ready');
 clock+=16*60e3;
 assert.equal((await call(base,'GET','/api/rooms/'+rc.id,ana)).body.room.state,'expired');
 assert.equal((await call(base,'POST',`/api/rooms/${rc.id}/play`,beto,{})).status,409,'no match after expiry');
 assert.equal(db.prepare('SELECT state FROM rooms WHERE id=?').get(rc.id).state,'expired');
 // decline after expiry; leave after done
 r=await call(base,'POST','/api/rooms',ana,{visibility:'private'});const dx=r.body.room;await call(base,'POST',`/api/rooms/${dx.id}/invite`,ana,{user:'caio'});
 clock+=31*60e3;assert.equal((await call(base,'POST',`/api/rooms/${dx.id}/decline`,caio,{})).status,409,'expired invitation refused');
 assert.equal((await call(base,'POST',`/api/rooms/${priv.id}/leave`,ana,{})).status,409,'cannot leave a finished match');
 // room cap and rate limit (separate server with low limits)
 for(let i=0;i<3;i++)assert.equal((await call(base,'POST','/api/rooms',caio,{visibility:'public'})).status,200);
 assert.equal((await call(base,'POST','/api/rooms',caio,{visibility:'public'})).status,429,'3 open rooms per account');
 {const lim=createServer({db,E,K,now,testAuth:true,rate:{perMin:3,loginPerMin:2}});await new Promise(r=>lim.listen(0,'127.0.0.1',r));const lb='http://127.0.0.1:'+lim.address().port;
  const st2=[];for(let i=0;i<4;i++)st2.push((await call(lb,'GET','/api/me/cards',ana)).status);assert.deepEqual(st2,[200,200,200,429]);
  const lg=[];for(let i=0;i<3;i++)lg.push((await call(lb,'POST','/api/test/login',null,{user:'dani',pin:'pindani'})).status);assert.deepEqual(lg,[200,200,429]);
  await new Promise(r=>lim.close(r))}
 // oversized body in several chunks: one 413, no crash
 {const {request}=await import('node:http');const u=new URL(base);
  const st3=await new Promise((ok,ko)=>{const q=request({host:u.hostname,port:u.port,method:'POST',path:'/api/rooms',headers:{authorization:'Bearer '+ana,'content-type':'application/json'}},res=>{res.resume();ok(res.statusCode)});q.on('error',e=>ok('reset'));
   for(let i=0;i<4;i++)q.write('x'.repeat(12*1024));q.end()});
  assert.ok(st3===413||st3==='reset',String(st3));assert.equal((await call(base,'GET','/api/health')).status,200,'server still up')}
 // logout ends the session
 const tmp=await login('eva');assert.equal((await call(base,'POST','/api/logout',tmp,{})).status,200);assert.equal((await call(base,'GET','/api/me/cards',tmp)).status,401);
 assert.equal((await call(base,'GET','/api/me/cards','abc')).status,401,'malformed token');
 // restart: same database file, new process state -> result and sessions persist
 await new Promise(r=>srv.close(r));db.close();({db,srv,base}=await start());
 const again=await call(base,'POST',`/api/rooms/${priv.id}/play`,beto,{});assert.equal(again.status,200);assert.equal(again.body.repeated,true);
 assert.deepEqual(again.body.room.result,res,'result survives the restart');
 {const bf=join(dir,'backup','salas.sqlite');backup(db,bf);assert.throws(()=>backup(db,bf),/já existe/);const rb=openStore(bf);
  {const x=JSON.parse(rb.prepare('SELECT json FROM rooms WHERE id=?').get(priv.id).json).result;assert.deepEqual({winner:x.winner,kills:x.kills,minutes:x.minutes},res,'restore from backup keeps the result');assert.ok(x.report)}
  assert.equal(rb.prepare("SELECT v FROM meta WHERE k='secret'").get().v,db.prepare("SELECT v FROM meta WHERE k='secret'").get().v);rb.close()}
 assert.equal((await call(base,'GET','/api/me/cards',beto)).status,200,'session survives the restart');clock+=12*3600e3+1;assert.equal((await call(base,'GET','/api/me/cards',beto)).status,401,'session expires');
 // test auth off: the login route does not exist
 const off=createServer({db,E,K,now,testAuth:false});await new Promise(r=>off.listen(0,'127.0.0.1',r));
 assert.equal((await call('http://127.0.0.1:'+off.address().port,'POST','/api/test/login',null,{user:'zed'})).status,404);await new Promise(r=>off.close(r));
 console.log('rooms-server ok: 2 usuários + terceiro, privada/pública, convite, Pronto só com cartas do servidor, partida única sob concorrência, replay compartilhado, reinício, entrada hostil');
}finally{await new Promise(r=>srv.close(r));db.close();try{rmSync(dir,{recursive:true,force:true})}catch{}}

// schema path: a v1 database (no accounts.pin) migrates to v2 idempotently; a newer one is refused
{const {DatabaseSync}=await import('node:sqlite');const {SCHEMA}=await import('../server/rooms-server.mjs');
 const d2=mkdtempSync(join(tmpdir(),'nexus-mig-')),f2=join(d2,'v1.sqlite');
 try{const old=new DatabaseSync(f2);old.exec("CREATE TABLE meta(k TEXT PRIMARY KEY,v TEXT NOT NULL);INSERT INTO meta VALUES('schema','1');CREATE TABLE accounts(id TEXT PRIMARY KEY,created INTEGER NOT NULL);INSERT INTO accounts VALUES('velho',1);");old.close();
  let m=openStore(f2);assert.equal(m.prepare("SELECT v FROM meta WHERE k='schema'").get().v,String(SCHEMA));assert.ok(m.prepare('PRAGMA table_info(accounts)').all().some(c=>c.name==='pin'));
  assert.equal(m.prepare('SELECT id FROM accounts').get().id,'velho','existing account kept');m.close();
  m=openStore(f2);m.prepare("UPDATE meta SET v='99' WHERE k='schema'").run();m.close();assert.throws(()=>openStore(f2),/mais nova/);
  console.log('rooms-server migração ok: v1→v'+SCHEMA+' idempotente, banco mais novo recusado');
 }finally{rmSync(d2,{recursive:true,force:true})}}
