// NEXUS — authoritative rooms server, proof of concept (task beta-servidor-poc, CHATGPT-REVIEW 7399997911).
// Zero dependencies: Node's http and built-in SQLite (node:sqlite). Reuses the pure room transitions of ut-contracts.js
// and the shared match engine, so the client and the server follow the same rules.
// - Authority: the server keeps each account's cards; "Pronto" builds the snapshot from the SERVER's copy (a client
//   cannot lock cards it does not own); the match runs once, on the server, with a secret the clients never see.
// - Persistence: every mutation is one SQLite transaction with a revision check (compare-and-set); results survive
//   restarts; a repeated "play" returns the stored result.
// - Test authentication only (NEXUS_TEST_AUTH=1): local, labelled as such, NOT the official login. Off by default.
// - Binds to 127.0.0.1 by default. No public exposure, no external service, no cost.
import http from 'node:http';
import vm from 'node:vm';
import {readFileSync,mkdirSync} from 'node:fs';
import {randomBytes,createHash} from 'node:crypto';
import {DatabaseSync} from 'node:sqlite';
import {fileURLToPath} from 'node:url';
import {dirname,join} from 'node:path';

const ROOT=join(dirname(fileURLToPath(import.meta.url)),'..');
const ENGINE_FILES=['data.js','real-base.js',...Array.from({length:7},(_,i)=>'real-players-'+i+'.js'),'leaguepedia-data.js','leaguepedia-adapter.js','ratings.js','draft-planner.js','engine.js','ut-contracts.js'];
export const SCHEMA=1;
const USER=/^[a-z0-9_-]{3,20}$/,ROOM=/^r[0-9a-f]{16}$/,MAX_BODY=16*1024;
const sha=s=>createHash('sha256').update(s).digest('hex');

export function loadEngine(root=ROOT){
 const ctx=vm.createContext({window:{},console:{log(){},warn(){},error(){}}});
 for(const f of ENGINE_FILES){vm.runInContext(readFileSync(join(root,f),'utf8'),ctx,{filename:f});if(f==='real-players-6.js')ctx.window.NEXUS_DATA=ctx.window.NEXUS_REAL}
 return {E:ctx.window.NexusEngine,K:ctx.window.NexusCards};
}

export function openStore(file=':memory:'){
 const db=new DatabaseSync(file);
 db.exec(`PRAGMA journal_mode=WAL;PRAGMA foreign_keys=ON;PRAGMA busy_timeout=3000;
  CREATE TABLE IF NOT EXISTS meta(k TEXT PRIMARY KEY,v TEXT NOT NULL);
  CREATE TABLE IF NOT EXISTS accounts(id TEXT PRIMARY KEY,created INTEGER NOT NULL);
  CREATE TABLE IF NOT EXISTS sessions(token_hash TEXT PRIMARY KEY,account TEXT NOT NULL REFERENCES accounts(id),expires INTEGER NOT NULL);
  CREATE TABLE IF NOT EXISTS cards(account TEXT NOT NULL REFERENCES accounts(id),uid TEXT NOT NULL,id TEXT NOT NULL,role TEXT NOT NULL,rating INTEGER NOT NULL,rarity TEXT NOT NULL,PRIMARY KEY(account,uid));
  CREATE TABLE IF NOT EXISTS rooms(id TEXT PRIMARY KEY,code TEXT NOT NULL UNIQUE,visibility TEXT NOT NULL,host TEXT NOT NULL,guest TEXT,invited TEXT,state TEXT NOT NULL,rev INTEGER NOT NULL,json TEXT NOT NULL);`);
 const v=db.prepare('SELECT v FROM meta WHERE k=?').get('schema');
 if(!v)db.prepare('INSERT INTO meta(k,v) VALUES(?,?)').run('schema',String(SCHEMA));
 else if(Number(v.v)>SCHEMA)throw new Error('banco de versão mais nova ('+v.v+'); recusa abrir');
 // the match secret is generated once and kept in the database (never sent to clients, never in the repository)
 if(!db.prepare('SELECT v FROM meta WHERE k=?').get('secret'))db.prepare('INSERT INTO meta(k,v) VALUES(?,?)').run('secret',randomBytes(32).toString('hex'));
 return db;
}
// isolated test/lab fixture: grants explicit cards to an account (validated); never called by the API
export function grantCards(db,K,account,cards){
 const ins=db.prepare('INSERT INTO cards(account,uid,id,role,rating,rarity) VALUES(?,?,?,?,?,?)');
 tx(db,()=>{ensureAccount(db,account);for(const c of cards){const e=K.validateCard(c);if(e.length)throw new Error('carta inválida: '+e.join(','));ins.run(account,c.uid,c.id,c.role,c.rating,c.rarity)}});
}
function ensureAccount(db,id){db.prepare('INSERT OR IGNORE INTO accounts(id,created) VALUES(?,?)').run(id,Date.now())}
function tx(db,fn){db.exec('BEGIN IMMEDIATE');try{const r=fn();db.exec('COMMIT');return r}catch(e){db.exec('ROLLBACK');throw e}}

class HttpError extends Error{constructor(status,msg){super(msg);this.status=status}}
const fail=(s,m)=>{throw new HttpError(s,m)};

export function createServer({db,E,K,now=()=>Date.now(),testAuth=false}){
 const secret=db.prepare('SELECT v FROM meta WHERE k=?').get('secret').v;
 const getRoom=id=>{const r=db.prepare('SELECT json,rev FROM rooms WHERE id=?').get(id);return r?JSON.parse(r.json):null};
 const save=(room,prevRev)=>{
  const info=prevRev==null
   ?db.prepare('INSERT INTO rooms(id,code,visibility,host,guest,invited,state,rev,json) VALUES(?,?,?,?,?,?,?,?,?)').run(room.id,room.code,room.visibility,room.host,room.guest,room.invited,room.state,room.rev,JSON.stringify(room))
   :db.prepare('UPDATE rooms SET guest=?,invited=?,state=?,rev=?,json=? WHERE id=? AND rev=?').run(room.guest,room.invited,room.state,room.rev,JSON.stringify(room),room.id,prevRev);
  if(info.changes!==1)fail(409,'conflito de revisão; tente de novo');
 };
 // one mutation = one transaction: read, pure transition, compare-and-set write
 const mutate=(id,fn)=>tx(db,()=>{const room=getRoom(id);if(!room)fail(404,'sala inexistente');const out=fn(room);if(out.error)fail(409,out.error);
  if(out.room.rev!==room.rev)save(out.room,room.rev);return out});
 const auth=req=>{const m=/^Bearer ([0-9a-f]{64})$/.exec(req.headers.authorization||'');if(!m)fail(401,'não autenticado');
  const s=db.prepare('SELECT account,expires FROM sessions WHERE token_hash=?').get(sha(m[1]));if(!s||s.expires<now())fail(401,'sessão inválida');return s.account};
 // what a user may see: participants see everything; others only open public rooms; the opponent's lineup only once both are locked
 const view=(room,user)=>{
  const side=user===room.host?'host':user===room.guest?'guest':null;
  if(!side&&!(room.visibility==='public'&&room.state==='open')&&room.invited!==user)return null;
  const both=room.state==='ready'||room.state==='done'||room.state==='playing';
  const snaps={};for(const k of ['host','guest'])if(room.snapshots[k])snaps[k]=(k===side||both)?room.snapshots[k]:{locked:true};
  return {id:room.id,code:side==='host'||room.invited===user?room.code:undefined,visibility:room.visibility,host:room.host,guest:room.guest,invited:side==='host'?room.invited:undefined,
   state:room.state,expiresAt:room.expiresAt,rev:room.rev,snapshots:snaps,reward:room.reward,result:room.result?{winner:room.result.winner,kills:room.result.kills,minutes:room.result.minutes}:null};
 };
 const routes=[
  ['GET',/^\/api\/health$/,()=>({ok:true,schema:SCHEMA,auth:testAuth?'teste-local':'desligada'})],
  ['POST',/^\/api\/test\/login$/,(req,b)=>{if(!testAuth)fail(404,'rota inexistente');if(!USER.test(b.user||''))fail(400,'usuário inválido');
   const token=randomBytes(32).toString('hex');tx(db,()=>{ensureAccount(db,b.user);db.prepare('INSERT INTO sessions(token_hash,account,expires) VALUES(?,?,?)').run(sha(token),b.user,now()+12*3600e3)});
   return {token,user:b.user,aviso:'autenticação de TESTE local; não é o login oficial'}}],
  ['GET',/^\/api\/me\/cards$/,req=>{const u=auth(req);return {cards:db.prepare('SELECT uid,id,role,rating,rarity FROM cards WHERE account=? ORDER BY uid').all(u)}}],
  ['GET',/^\/api\/rooms$/,req=>{const u=auth(req);return {rooms:db.prepare("SELECT json FROM rooms WHERE visibility='public' AND state='open'").all().map(r=>K.expire(JSON.parse(r.json),now()).room).filter(r=>r.state==='open').map(r=>view(r,u))}}],
  ['POST',/^\/api\/rooms$/,(req,b)=>{const u=auth(req);const out=K.createRoom({id:'r'+randomBytes(8).toString('hex'),host:u,visibility:b.visibility,now:now()});if(out.error)fail(400,out.error);
   tx(db,()=>save(out.room,null));return {room:view(out.room,u)}}],
  ['POST',/^\/api\/rooms\/join$/,(req,b)=>{const u=auth(req);const r=db.prepare('SELECT id FROM rooms WHERE code=?').get(String(b.code||''));if(!r)fail(404,'código não encontrado');
   const out=mutate(r.id,room=>K.join(room,{user:u,code:b.code,now:now()}));return {room:view(out.room,u)}}],
  ['GET',/^\/api\/rooms\/(r[0-9a-f]{16})$/,(req,b,m)=>{const u=auth(req);const room=getRoom(m[1]);const v=room&&view(K.expire(room,now()).room,u);if(!v)fail(404,'sala inexistente');return {room:v}}],
  ['POST',/^\/api\/rooms\/(r[0-9a-f]{16})\/join$/,(req,b,m)=>{const u=auth(req);const out=mutate(m[1],room=>K.join(room,{user:u,code:b.code,now:now()}));return {room:view(out.room,u)}}],
  ['POST',/^\/api\/rooms\/(r[0-9a-f]{16})\/invite$/,(req,b,m)=>{const u=auth(req);if(!USER.test(b.user||''))fail(400,'usuário inválido');const out=mutate(m[1],room=>K.invite(room,{by:u,user:b.user,now:now()}));return {room:view(out.room,u)}}],
  ['POST',/^\/api\/rooms\/(r[0-9a-f]{16})\/decline$/,(req,b,m)=>{const u=auth(req);const out=mutate(m[1],room=>K.decline(room,{user:u,now:now()}));return {ok:true,state:out.room.state}}],
  ['POST',/^\/api\/rooms\/(r[0-9a-f]{16})\/leave$/,(req,b,m)=>{const u=auth(req);const out=mutate(m[1],room=>K.leave(room,{user:u,now:now()}));return {room:view(out.room,u)||{state:out.room.state}}}],
  // the client sends only which of ITS cards go where; the snapshot is built from the server's copy of the collection
  ['POST',/^\/api\/rooms\/(r[0-9a-f]{16})\/ready$/,(req,b,m)=>{const u=auth(req);
   const cards=db.prepare('SELECT uid,id,role,rating,rarity FROM cards WHERE account=?').all(u).map(c=>({...c}));
   const squad=b.squad&&typeof b.squad==='object'?Object.fromEntries(K.ROLES.map(r=>[r,typeof b.squad[r]==='string'?b.squad[r]:null])):{};
   const snap=K.snapshot(squad,cards,b.tactic||'balanced');if(snap.error)fail(422,'elenco inválido: '+snap.error);
   const out=mutate(m[1],room=>K.ready(room,{user:u,snap,now:now()}));return {room:view(out.room,u)}}],
  ['POST',/^\/api\/rooms\/(r[0-9a-f]{16})\/play$/,(req,b,m)=>{const u=auth(req);
   const out=mutate(m[1],room=>{if(u!==room.host&&u!==room.guest)return {error:'usuário não está na sala'};return K.play(room,{E,P:E.P,now:now(),secret})});
   return {room:view(out.room,u),repeated:!!out.repeated}}],
  ['GET',/^\/api\/rooms\/(r[0-9a-f]{16})\/replay$/,(req,b,m)=>{const u=auth(req);const room=getRoom(m[1]);if(!room||(u!==room.host&&u!==room.guest))fail(404,'sala inexistente');
   if(room.state!=='done')fail(409,'partida ainda não jogada');const x=room.result;return {winner:x.winner,kills:x.kills,minutes:x.minutes,draft:x.draft,report:x.report,events:x.events}}],
 ];
 return http.createServer((req,res)=>{
  const send=(status,obj)=>{const body=JSON.stringify(obj);res.writeHead(status,{'content-type':'application/json; charset=utf-8','cache-control':'no-store','x-content-type-options':'nosniff','content-length':Buffer.byteLength(body)});res.end(body)};
  const url=new URL(req.url,'http://localhost');const hit=routes.find(([m,re])=>m===req.method&&re.test(url.pathname));
  if(!hit)return send(404,{error:'rota inexistente'});
  let size=0;const chunks=[];
  req.on('data',c=>{size+=c.length;if(size>MAX_BODY){send(413,{error:'corpo grande demais'});req.destroy();return}chunks.push(c)});
  req.on('end',()=>{if(res.writableEnded)return;let body={};
   if(chunks.length){try{body=JSON.parse(Buffer.concat(chunks).toString('utf8'))}catch{return send(400,{error:'JSON inválido'})}}
   if(!body||typeof body!=='object'||Array.isArray(body))return send(400,{error:'corpo inválido'});
   try{send(200,hit[2](req,body,hit[1].exec(url.pathname)))}catch(e){if(e instanceof HttpError)send(e.status,{error:e.message});else{send(500,{error:'erro interno'});console.error('erro interno:',e.message)}}});
 });
}

if(process.argv[1]===fileURLToPath(import.meta.url)){
 const arg=(k,d)=>{const i=process.argv.indexOf(k);return i>0?process.argv[i+1]:d};
 const host=arg('--host','127.0.0.1'),port=Number(arg('--port','8787')),file=arg('--db',join(ROOT,'.cache','rooms-lab.sqlite'));mkdirSync(dirname(file),{recursive:true});
 if(host!=='127.0.0.1'&&process.env.NEXUS_LAB_VM!=='1'){console.error('recusado: fora de 127.0.0.1 só dentro da VM de laboratório (NEXUS_LAB_VM=1)');process.exit(2)}
 const {E,K}=loadEngine(),db=openStore(file),testAuth=process.env.NEXUS_TEST_AUTH==='1';
 createServer({db,E,K,testAuth}).listen(port,host,()=>console.log(`NEXUS salas (PoC) em http://${host}:${port} · banco ${file} · autenticação ${testAuth?'de TESTE local':'desligada'}`));
}
