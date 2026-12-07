// NEXUS — authoritative rooms server, proof of concept (task beta-servidor-poc, CHATGPT-REVIEW 7399997911).
// Zero dependencies: Node's http and built-in SQLite (node:sqlite). Reuses the pure room transitions of ut-contracts.js
// and the shared match engine, so the client and the server follow the same rules.
// - Authority: the server keeps each account's cards; "Pronto" builds the snapshot from the SERVER's copy (a client
//   cannot lock cards it does not own); the match runs once, on the server, seeded by an HMAC with a secret the clients
//   never see.
// - Persistence: every mutation is one SQLite transaction with a revision check (compare-and-set); expirations are
//   written back; results survive restarts; a repeated "play" returns the stored result. Versioned schema with
//   idempotent migrations; a newer database is refused.
// - Privacy: a non-participant gets the same 404 whether a private room exists or not; a stale invitation gives no access.
// - Test authentication only (NEXUS_TEST_AUTH=1): local, labelled, account protected by a test PIN; NOT the official
//   login. Off by default. Rate limited per account and per address.
// - Invitation sign-in for the closed pilot (invites=true, NEXUS_INVITE_AUTH=1): the owner creates one code per guest on
//   this PC (--invite <nickname>, --revoke <nickname>); only a hash of the code is stored; a guest signs in with the code
//   alone. Replaces the removed Tailscale sign-in (owner's decision 7440028996). No external service.
// - Binds to 127.0.0.1 by default. No public exposure, no external service, no cost.
// Review that shaped v2: GEMINI-REVIEW DOM-SERVER-REVIEW-01 (expiry in play/decline, stale invites, HMAC seed, typed
// input, double 413, schema path, code collisions, reconnection, incremental sync, rate limit).
import http from 'node:http';
import {isMainThread} from 'node:worker_threads';
import vm from 'node:vm';
import {readFileSync,writeFileSync,mkdirSync,existsSync,statSync} from 'node:fs';
import {randomBytes,createHash,createHmac,timingSafeEqual} from 'node:crypto';
import {DatabaseSync} from 'node:sqlite';
import {fileURLToPath} from 'node:url';
import {dirname,join,normalize,extname,sep} from 'node:path';

const ROOT=join(dirname(fileURLToPath(import.meta.url)),'..');
const ENGINE_FILES=['data.js','real-base.js',...Array.from({length:7},(_,i)=>'real-players-'+i+'.js'),'leaguepedia-data.js','leaguepedia-adapter.js','ratings.js','draft-planner.js','engine.js','ut-contracts.js'];
export const SCHEMA=2;
// log lines never carry secrets (BETA-ACCEL-01: logs sanitizados): session tokens and other long hex strings, Bearer
// headers, pin/token/secret/password/key values, e-mail addresses; bounded length, no control characters
export function sanitize(s){return String(s??'').replace(/[\u0000-\u001f\u007f]+/g,' ')
 .replace(/Bearer\s+[^\s"',;]+/gi,'Bearer [oculto]').replace(/\b(pin|token|secret|senha|password|passwd|key|chave)(["']?\s*[:=]\s*["']?)[^\s"',;}&]+/gi,'$1$2[oculto]')
 .replace(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g,'[e-mail]').replace(/\b[0-9a-f]{24,}\b/gi,'[hex oculto]').slice(0,300)}
const USER=/^[a-z0-9_-]{3,20}$/,PIN=/^[A-Za-z0-9]{4,32}$/,CODE=/^[A-Z0-9]{6}$/,MAX_BODY=16*1024,SESSION_MS=12*3600e3;
const sha=s=>createHash('sha256').update(s).digest('hex');
const isUser=v=>typeof v==='string'&&USER.test(v);
export const FRIEND_MAX=50,PENDING_MAX=20,MSG_MAX=280,MSG_PER_MIN=10,MSG_PER_DAY=200,MSG_KEEP=100;
export const FEEDBACK_CATS=['bug','jogabilidade','visual','ideia','outro'];
export function listFeedback(db,since=0){return db.prepare('SELECT account,at,cat,text FROM feedback WHERE at>=? ORDER BY at').all(since)}
// invitation codes: 10 characters from an unambiguous alphabet (no 0/O/1/I); only sha256('invite:'+code) is stored
const INVITE=/^[A-HJ-NP-Z2-9]{10}$/,INV_ABC='ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export function createInvite(db,account,at=Date.now()){if(!isUser(account))throw new Error('apelido inválido (3 a 20: a-z, 0-9, _ ou -)');
 let code='';const r=randomBytes(10);for(const x of r)code+=INV_ABC[x%INV_ABC.length];
 db.prepare('INSERT INTO invites(code_hash,account,created,revoked) VALUES(?,?,?,NULL)').run(sha('invite:'+code),account,at);return code}
// revocation is one transaction (DBA 7444065409 P1.4): the code is revoked AND every session ends, or nothing changes
export function revokeInvites(db,account,at=Date.now()){return tx(db,()=>{const n=db.prepare('UPDATE invites SET revoked=? WHERE account=? AND revoked IS NULL').run(at,account).changes;
 db.prepare('DELETE FROM sessions WHERE account=?').run(account);return n})}

export function loadEngine(root=ROOT){
 const ctx=vm.createContext({window:{},console:{log(){},warn(){},error(){}}});
 for(const f of ENGINE_FILES){vm.runInContext(readFileSync(join(root,f),'utf8'),ctx,{filename:f});if(f==='real-players-6.js')ctx.window.NEXUS_DATA=ctx.window.NEXUS_REAL}
 return {E:ctx.window.NexusEngine,K:ctx.window.NexusCards};
}

// schema migrations: from version n to n+1, each idempotent (safe to re-run after a crash mid-way)
const MIGRATIONS={
 1:db=>{if(!db.prepare('PRAGMA table_info(accounts)').all().some(c=>c.name==='pin'))db.exec('ALTER TABLE accounts ADD COLUMN pin TEXT')},
};
export function openStore(file=':memory:'){
 const db=new DatabaseSync(file);
 try{return initStore(db)}catch(e){db.close();throw e}
}
function initStore(db){
 db.exec(`PRAGMA journal_mode=WAL;PRAGMA foreign_keys=ON;PRAGMA busy_timeout=3000;
  CREATE TABLE IF NOT EXISTS meta(k TEXT PRIMARY KEY,v TEXT NOT NULL);`);
 const row=db.prepare('SELECT v FROM meta WHERE k=?').get('schema');
 const fresh=!row,cur=fresh?SCHEMA:Number(row.v);
 if(!Number.isInteger(cur)||cur<1)throw new Error('versão de banco inválida ('+(row&&row.v)+'); recusa abrir');
 if(cur>SCHEMA)throw new Error('banco de versão mais nova ('+cur+'); recusa abrir');
 db.exec(`CREATE TABLE IF NOT EXISTS accounts(id TEXT PRIMARY KEY,created INTEGER NOT NULL${fresh?',pin TEXT':''});
  CREATE TABLE IF NOT EXISTS sessions(token_hash TEXT PRIMARY KEY,account TEXT NOT NULL REFERENCES accounts(id),expires INTEGER NOT NULL);
  CREATE TABLE IF NOT EXISTS cards(account TEXT NOT NULL REFERENCES accounts(id),uid TEXT NOT NULL,id TEXT NOT NULL,role TEXT NOT NULL,rating INTEGER NOT NULL,rarity TEXT NOT NULL,PRIMARY KEY(account,uid));
  CREATE TABLE IF NOT EXISTS rooms(id TEXT PRIMARY KEY,code TEXT NOT NULL UNIQUE,visibility TEXT NOT NULL,host TEXT NOT NULL,guest TEXT,invited TEXT,state TEXT NOT NULL,rev INTEGER NOT NULL,json TEXT NOT NULL);
  CREATE INDEX IF NOT EXISTS rooms_open ON rooms(visibility,state);
  CREATE TABLE IF NOT EXISTS invites(code_hash TEXT PRIMARY KEY,account TEXT NOT NULL,created INTEGER NOT NULL,revoked INTEGER);
  CREATE TABLE IF NOT EXISTS feedback(id INTEGER PRIMARY KEY,account TEXT NOT NULL,at INTEGER NOT NULL,cat TEXT NOT NULL,text TEXT NOT NULL);
  CREATE TABLE IF NOT EXISTS defenses(account TEXT PRIMARY KEY REFERENCES accounts(id),at INTEGER NOT NULL,snap TEXT NOT NULL);
  CREATE TABLE IF NOT EXISTS challenges(challenger TEXT NOT NULL,target TEXT NOT NULL,def_at INTEGER NOT NULL,room TEXT NOT NULL,played_at INTEGER NOT NULL DEFAULT 0,PRIMARY KEY(challenger,target,def_at));`);
 // DBA 7452447108 P1: the hourly limit counts the time of the CHALLENGE (played_at), not the defense's publication time; additive and idempotent
 if(!db.prepare("SELECT 1 FROM pragma_table_info('challenges') WHERE name='played_at'").get())db.exec('ALTER TABLE challenges ADD COLUMN played_at INTEGER NOT NULL DEFAULT 0');
 db.exec('CREATE INDEX IF NOT EXISTS challenges_by ON challenges(challenger,played_at)');// invites/feedback/defenses/challenges: additive, idempotent
 // friends and 1-to-1 chat (additive, idempotent, no schema bump): the pair is stored ordered (a<b); status 'pending' (by = who asked) or 'ok'
 db.exec(`CREATE TABLE IF NOT EXISTS friends(a TEXT NOT NULL,b TEXT NOT NULL,status TEXT NOT NULL,by TEXT NOT NULL,at INTEGER NOT NULL,PRIMARY KEY(a,b));
  CREATE TABLE IF NOT EXISTS chat(id INTEGER PRIMARY KEY AUTOINCREMENT,a TEXT NOT NULL,b TEXT NOT NULL,sender TEXT NOT NULL,at INTEGER NOT NULL,text TEXT NOT NULL);
  CREATE INDEX IF NOT EXISTS chat_pair ON chat(a,b,id);
  CREATE TABLE IF NOT EXISTS chat_sent(account TEXT NOT NULL,at INTEGER NOT NULL);
  CREATE INDEX IF NOT EXISTS chat_sent_by ON chat_sent(account,at);
  CREATE TABLE IF NOT EXISTS chat_read(account TEXT NOT NULL,peer TEXT NOT NULL,upto INTEGER NOT NULL,PRIMARY KEY(account,peer));
  CREATE INDEX IF NOT EXISTS friends_b ON friends(b,a);CREATE INDEX IF NOT EXISTS friends_by ON friends(by,status,at);
  CREATE INDEX IF NOT EXISTS sessions_exp ON sessions(expires);CREATE INDEX IF NOT EXISTS sessions_acc ON sessions(account);`);
 if(fresh)db.prepare('INSERT INTO meta(k,v) VALUES(?,?)').run('schema',String(SCHEMA));
 else for(let v=cur;v<SCHEMA;v++){const m=MIGRATIONS[v];if(!m)throw new Error('sem migração '+v+'→'+(v+1));tx(db,()=>{m(db);db.prepare('UPDATE meta SET v=? WHERE k=?').run(String(v+1),'schema')})}
 // the match secret is generated once and kept in the database (never sent to clients, never in the repository)
 if(!db.prepare('SELECT v FROM meta WHERE k=?').get('secret'))db.prepare('INSERT INTO meta(k,v) VALUES(?,?)').run('secret',randomBytes(32).toString('hex'));
 return db;
}
// consistent online backup (SQLite VACUUM INTO): a single file that openStore() opens as-is to restore
export function backup(db,file){
 if(existsSync(file))throw new Error('backup recusado: arquivo já existe ('+file+')');
 mkdirSync(dirname(file),{recursive:true});db.prepare('VACUUM INTO ?').run(file);return file;
}
// verified backup (DBA audit 7444065409 P1.3): VACUUM INTO, then open the COPY in isolation (never the live database),
// integrity_check + foreign_key_check, row counts, and a manifest with SHA-256 and size written next to it.
// A copy that fails any check is reported as such (ok:false) and never presented as a good backup.
export function verifiedBackup(db,file){
 backup(db,file);const copy=new DatabaseSync(file,{readOnly:true});
 try{const integrity=copy.prepare('PRAGMA integrity_check').all().map(r=>Object.values(r)[0]).join(';');
  const fk=copy.prepare('PRAGMA foreign_key_check').all().length;
  const rows=Object.fromEntries(['accounts','sessions','cards','rooms','invites','feedback'].map(t=>[t,copy.prepare('SELECT COUNT(*) n FROM '+t).get().n]));
  const schema=Number(copy.prepare("SELECT v FROM meta WHERE k='schema'").get()?.v);
  const buf=readFileSync(file),m={file:file.split(/[\\/]/).pop(),at:new Date().toISOString(),schema,sha256:createHash('sha256').update(buf).digest('hex'),size:buf.length,integrity,foreignKeyErrors:fk,rows,ok:integrity==='ok'&&fk===0&&schema===SCHEMA};
  writeFileSync(file+'.manifest.json',JSON.stringify(m,null,1));return m}
 finally{copy.close()}
}
// isolated test/lab fixture: grants explicit cards to an account (validated against the catalogue); never called by the API
export function grantCards(db,K,account,cards,E=null){
 const ins=db.prepare('INSERT INTO cards(account,uid,id,role,rating,rarity) VALUES(?,?,?,?,?,?)');
 tx(db,()=>{ensureAccount(db,account);for(const c of cards){const e=K.validateCard(c);if(e.length)throw new Error('carta inválida: '+e.join(','));if(E&&!E.P[c.id])throw new Error('carta fora do catálogo: '+c.id);ins.run(account,c.uid,c.id,c.role,c.rating,c.rarity)}});
}
function ensureAccount(db,id){db.prepare('INSERT OR IGNORE INTO accounts(id,created) VALUES(?,?)').run(id,Date.now())}
// the original error wins over a failing ROLLBACK (SQLite may already have ended the transaction)
function tx(db,fn){db.exec('BEGIN IMMEDIATE');try{const r=fn();db.exec('COMMIT');return r}catch(e){try{db.exec('ROLLBACK')}catch{}throw e}}

class HttpError extends Error{constructor(status,msg){super(msg);this.status=status}}
const fail=(s,m)=>{throw new HttpError(s,m)};

// fixed-window counter per key (account or address); in memory: a restart resets it, which is fine for a lab
function limiter(max,windowMs,now){const m=new Map();return key=>{const t=now(),e=m.get(key);
 if(!e||t-e.start>=windowMs){m.set(key,{start:t,n:1});if(m.size>10000)for(const [k,v] of m)if(t-v.start>=windowMs)m.delete(k);return true}
 return ++e.n<=max}}

// lab starter pack: 5 real catalogue players (one per role) chosen by the SERVER from the account name; test label.
// The client never sends cards, and local offline cards never migrate here (ut-contracts: no official economy).
export function starterPack(E,K,account){return K.ROLES.map((r,i)=>{const pool=E.D.players.filter(p=>p.role===r&&E.P[p.id]).sort((a,b)=>a.id<b.id?-1:1);
 const p=pool[K.fnv('starter:'+account+':'+r)%pool.length];return {uid:'lab-'+account+'-'+i,id:p.id,role:r,rating:70+K.fnv(account+r)%9,rarity:'PRATA'}})}
const MIME={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.json':'application/json','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp','.svg':'image/svg+xml','.woff2':'font/woff2','.ico':'image/x-icon','.mp3':'audio/mpeg','.ogg':'audio/ogg'};

export function createServer({db,E,K,now=()=>Date.now(),show=K.SHOW,testAuth=false,invites=false,rate={perMin:120,loginPerMin:10},staticDir=null,pool=null,alert=null}){
 // sign-in modes are mutually exclusive (DBA 7444065409 P1.4): the test login never coexists with invitations
 if(testAuth&&invites)throw new Error('modos de login exclusivos: teste local OU convite, nunca os dois');
 const inflight=new Map();
 // alert.log: ids are random but the route is logged generically anyway
 const routeOf=p=>String(p).replace(/r[0-9a-f]{16}/g,'r:id').slice(0,80);
 const secret=db.prepare('SELECT v FROM meta WHERE k=?').get('secret').v;
 const seedFor=room=>s=>createHmac('sha256',secret).update(room.id+':'+s).digest().readUInt32BE(0);
 const allow=limiter(rate.perMin,60e3,now),allowLogin=limiter(rate.loginPerMin,60e3,now),chatLimit=limiter(MSG_PER_MIN,60e3,now);
 const pair=(p,q)=>p<q?[p,q]:[q,p];
 const getRoom=id=>{const r=db.prepare('SELECT json FROM rooms WHERE id=?').get(id);return r?JSON.parse(r.json):null};
 const save=(room,prevRev)=>{
  const info=prevRev==null
   ?db.prepare('INSERT INTO rooms(id,code,visibility,host,guest,invited,state,rev,json) VALUES(?,?,?,?,?,?,?,?,?)').run(room.id,room.code,room.visibility,room.host,room.guest,room.invited,room.state,room.rev,JSON.stringify(room))
   :db.prepare('UPDATE rooms SET guest=?,invited=?,state=?,rev=?,json=? WHERE id=? AND rev=?').run(room.guest,room.invited,room.state,room.rev,JSON.stringify(room),room.id,prevRev);
  if(info.changes!==1)fail(409,'conflito de revisão; tente de novo');
 };
 // expiry is written back, so the database never keeps a room "open" past its time
 const settle=room=>{const ex=K.expire(room,now()).room;if(ex.rev!==room.rev)save(ex,room.rev);return ex};
 const sweep=()=>tx(db,()=>{for(const r of db.prepare("SELECT json FROM rooms WHERE state IN ('open','full','ready')").all())settle(JSON.parse(r.json))});
 const isPart=(room,u)=>u===room.host||u===room.guest;
 const pendingInvite=(room,u)=>room.state==='open'&&room.invited===u;
 // who may see a room at all: participants, the user with a pending invitation, anyone for an open public room
 const visible=(room,u)=>isPart(room,u)||pendingInvite(room,u)||(room.visibility==='public'&&room.state==='open');
 // one mutation = one transaction: read, settle expiry, pure transition, compare-and-set write.
 // A transition error is reported after the commit, so the expiry written by settle() is kept.
 const mutate=(id,u,fn,{code}={})=>{
  const out=tx(db,()=>{const stored=getRoom(id);
   // same answer for "does not exist" and "exists but not yours", unless the private code is presented
   if(!stored||!(visible(stored,u)||(code!==undefined&&code===stored.code)))fail(404,'sala inexistente');
   const room=settle(stored),r=fn(room);if(r.error)return r;if(r.room.rev!==room.rev)save(r.room,room.rev);return r});
  if(out.error)fail(409,out.error);return out;
 };
 const auth=req=>{const m=/^Bearer ([0-9a-f]{64})$/.exec(req.headers.authorization||'');if(!m)fail(401,'não autenticado');
  const s=db.prepare('SELECT account,expires FROM sessions WHERE token_hash=?').get(sha(m[1]));if(!s||s.expires<now())fail(401,'sessão inválida');
  if(!allow('u:'+s.account))fail(429,'muitas requisições; aguarde um minuto');return s.account};
 // what a user may see: the opponent's lineup only once both are locked; the code only to the host and the invited user
 const view=(room,user)=>{
  if(!visible(room,user))return null;const side=user===room.host?'host':user===room.guest?'guest':null;
  const both=room.state==='ready'||room.state==='done'||room.state==='playing';
  const snaps={};if(side)for(const k of ['host','guest'])if(room.snapshots[k])snaps[k]=(k===side||both)?room.snapshots[k]:{locked:true};
  return {id:room.id,code:side==='host'||pendingInvite(room,user)?room.code:undefined,visibility:room.visibility,host:room.host,guest:room.guest,invited:side==='host'?room.invited:undefined,
   state:room.state,expiresAt:room.expiresAt,rev:room.rev,snapshots:snaps,reward:room.reward,
   // decision window: the deadline and the server time (clients show a countdown from it); the opponent's choice stays
   // hidden while the window is open, only "already answered" is shown
   choice:side&&room.choice?(()=>{const c=room.choice,o=side==='host'?'guest':'host',closed=now()>=c.until||(c.host&&c.guest);
    return {opens:c.opens,until:c.until,serverNow:now(),mine:c[side]||null,other:c[o]?(closed?c[o]:{answered:true}):null}})():undefined,
   // ut-online-sync: winner and score only once the shared presentation clock reaches the end
   presentation:side?K.presentation(room,now()):null,result:side&&room.result&&K.presentation(room,now())?.revealed?{winner:room.result.winner,kills:room.result.kills,minutes:room.result.minutes}:null};
 };
 const tactic=b=>{if(b.tactic===undefined)return 'balanced';if(typeof b.tactic!=='string'||!K.TACTICS.includes(b.tactic))fail(422,'tática inválida');return b.tactic};
 const routes=[
  ['GET',/^\/api\/health$/,()=>({ok:true,schema:SCHEMA,auth:testAuth?'teste-local':invites?'convite':'desligada'})],
  // private suggestion channel (BETA): signed-in guests only; category + up to 1000 characters; stored on this PC with
  // the account nickname and time only (no address, no device data: LGPD minimisation); at most 20 per account per day
  ['POST',/^\/api\/feedback$/,(req,b)=>{const u=auth(req);b=b||{};
   if(typeof b.cat!=='string'||!FEEDBACK_CATS.includes(b.cat))fail(422,'categoria inválida');
   const text=typeof b.text==='string'?b.text.replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g,'').trim():'';if(text.length<3||text.length>1000)fail(422,'escreva de 3 a 1000 caracteres');
   if(db.prepare('SELECT COUNT(*) n FROM feedback WHERE account=? AND at>?').get(u,now()-864e5).n>=20)fail(429,'limite diário de sugestões atingido');
   db.prepare('INSERT INTO feedback(account,at,cat,text) VALUES(?,?,?,?)').run(u,now(),b.cat,text);return {ok:true,aviso:'sugestão recebida; fica só no computador do titular'}}],
  // pilot sign-in by invitation code (created by the owner on this PC); same session rules as the test login
  ['POST',/^\/api\/invite\/login$/,(req,b,m,ip)=>{if(!invites)fail(404,'rota inexistente');if(!allowLogin('inv:'+ip))fail(429,'muitas tentativas; aguarde um minuto');
   if(typeof b.code!=='string'||!INVITE.test(b.code.trim().toUpperCase()))fail(400,'código de convite inválido');
   const inv=db.prepare('SELECT account,revoked FROM invites WHERE code_hash=?').get(sha('invite:'+b.code.trim().toUpperCase()));if(!inv||inv.revoked)fail(401,'convite inexistente ou revogado');
   const token=randomBytes(32).toString('hex');
   tx(db,()=>{if(!db.prepare('SELECT 1 FROM accounts WHERE id=?').get(inv.account))db.prepare('INSERT INTO accounts(id,created,pin) VALUES(?,?,NULL)').run(inv.account,now());
    db.prepare('DELETE FROM sessions WHERE expires<?').run(now());db.prepare('INSERT INTO sessions(token_hash,account,expires) VALUES(?,?,?)').run(sha(token),inv.account,now()+SESSION_MS)});
   return {token,user:inv.account,aviso:'conta do piloto fechado (convite)'}}],
  // test login: the first login creates the account with a test PIN; later logins need the same PIN (no impersonation)
  ['POST',/^\/api\/test\/login$/,(req,b,m,ip)=>{if(!testAuth)fail(404,'rota inexistente');if(!allowLogin('ip:'+ip))fail(429,'muitas tentativas; aguarde um minuto');
   if(!isUser(b.user))fail(400,'usuário inválido');if(typeof b.pin!=='string'||!PIN.test(b.pin))fail(400,'PIN de teste inválido (4 a 32 letras ou números)');
   const token=randomBytes(32).toString('hex'),ph=sha('pin:'+b.user+':'+b.pin);
   tx(db,()=>{const a=db.prepare('SELECT pin FROM accounts WHERE id=?').get(b.user);
    if(!a)db.prepare('INSERT INTO accounts(id,created,pin) VALUES(?,?,?)').run(b.user,now(),ph);
    else if(a.pin==null)db.prepare('UPDATE accounts SET pin=? WHERE id=?').run(ph,b.user);
    else if(!timingSafeEqual(Buffer.from(a.pin),Buffer.from(ph)))fail(401,'usuário ou PIN incorretos');
    db.prepare('DELETE FROM sessions WHERE expires<?').run(now());
    db.prepare('INSERT INTO sessions(token_hash,account,expires) VALUES(?,?,?)').run(sha(token),b.user,now()+SESSION_MS)});
   return {token,user:b.user,aviso:'autenticação de TESTE local; não é o login oficial'}}],
  ['POST',/^\/api\/logout$/,req=>{auth(req);const t=/^Bearer ([0-9a-f]{64})$/.exec(req.headers.authorization)[1];db.prepare('DELETE FROM sessions WHERE token_hash=?').run(sha(t));return {ok:true}}],
  // lab only: grants the server-chosen starter pack once (idempotent)
  ['POST',/^\/api\/test\/starter$/,req=>{if(!testAuth&&!invites)fail(404,'rota inexistente');const u=auth(req);
   if(!db.prepare('SELECT 1 FROM cards WHERE account=?').get(u))grantCards(db,K,u,starterPack(E,K,u),E);
   return {cards:db.prepare('SELECT uid,id,role,rating,rarity FROM cards WHERE account=? ORDER BY uid').all(u).map(c=>({...c})),aviso:'pacote de TESTE do laboratório, atribuído pelo servidor'}}],
  ['GET',/^\/api\/me\/cards$/,req=>{const u=auth(req);return {cards:db.prepare('SELECT uid,id,role,rating,rarity FROM cards WHERE account=? ORDER BY uid').all(u).map(c=>({...c}))}}],
  // reconnection: the rooms this account is in and its pending invitations, without needing a saved room id
  ['GET',/^\/api\/me\/rooms$/,req=>{const u=auth(req);sweep();
   const rows=db.prepare("SELECT json FROM rooms WHERE (host=? OR guest=? OR (invited=? AND state='open')) AND state IN ('open','full','ready','playing','done') ORDER BY rowid DESC LIMIT 50").all(u,u,u);
   const rooms=rows.map(r=>JSON.parse(r.json));
   return {rooms:rooms.filter(r=>isPart(r,u)).map(r=>view(r,u)),invites:rooms.filter(r=>!isPart(r,u)&&pendingInvite(r,u)).map(r=>view(r,u))}}],
  ['GET',/^\/api\/rooms$/,req=>{const u=auth(req);sweep();return {rooms:db.prepare("SELECT json FROM rooms WHERE visibility='public' AND state='open' ORDER BY rowid DESC LIMIT 100").all().map(r=>view(JSON.parse(r.json),u))}}],
  ['POST',/^\/api\/rooms$/,(req,b)=>{const u=auth(req);
   if(db.prepare("SELECT COUNT(*) n FROM rooms WHERE host=? AND state='open'").get(u).n>=3){sweep();if(db.prepare("SELECT COUNT(*) n FROM rooms WHERE host=? AND state='open'").get(u).n>=3)fail(429,'limite de 3 salas abertas por conta')}
   // the 6-character code is derived from the id; on the rare collision a new id is drawn
   for(let i=0;i<5;i++){const out=K.createRoom({id:'r'+randomBytes(8).toString('hex'),host:u,visibility:b.visibility,now:now(),choiceMs:Number.isFinite(b.choiceMs)?b.choiceMs:0});if(out.error)fail(400,out.error);
    if(db.prepare('SELECT 1 FROM rooms WHERE code=?').get(out.room.code))continue;tx(db,()=>save(out.room,null));return {room:view(out.room,u)}}
   fail(503,'não foi possível gerar um código; tente de novo')}],
  ['POST',/^\/api\/rooms\/join$/,(req,b,m,ip)=>{const u=auth(req);if(typeof b.code!=='string'||!CODE.test(b.code))fail(400,'código inválido');
   if(!allowLogin('code:'+u))fail(429,'muitas tentativas de código; aguarde um minuto');
   const r=db.prepare('SELECT id FROM rooms WHERE code=?').get(b.code);if(!r)fail(404,'código não encontrado');
   const out=mutate(r.id,u,room=>K.join(room,{user:u,code:b.code,now:now()}),{code:b.code});return {room:view(out.room,u)}}],
  // incremental sync: ?sinceRev=N answers {changed:false} while nothing changed (cheap polling for the other player)
  ['GET',/^\/api\/rooms\/(r[0-9a-f]{16})$/,(req,b,m,ip,url)=>{const u=auth(req);const stored=getRoom(m[1]);if(!stored||!visible(stored,u))fail(404,'sala inexistente');
   const room=tx(db,()=>settle(stored));const v=view(room,u);if(!v)fail(404,'sala inexistente');
   const since=Number(url.searchParams.get('sinceRev'));if(Number.isInteger(since)&&since>=room.rev)return {changed:false,rev:room.rev};return {room:v}}],
  ['POST',/^\/api\/rooms\/(r[0-9a-f]{16})\/join$/,(req,b,m)=>{const u=auth(req);if(b.code!==undefined&&typeof b.code!=='string')fail(400,'código inválido');
   const out=mutate(m[1],u,room=>K.join(room,{user:u,code:b.code,now:now()}),{code:b.code});return {room:view(out.room,u)}}],
  ['POST',/^\/api\/rooms\/(r[0-9a-f]{16})\/invite$/,(req,b,m)=>{const u=auth(req);if(!isUser(b.user))fail(400,'usuário inválido');const out=mutate(m[1],u,room=>K.invite(room,{by:u,user:b.user,now:now()}));return {room:view(out.room,u)}}],
  // decision window on the server clock: the deadline is the server's, never the client's
  ['POST',/^\/api\/rooms\/(r[0-9a-f]{16})\/choose$/,(req,b,m)=>{const u=auth(req);if(typeof b.tactic!=='string')fail(400,'tática inválida');const out=mutate(m[1],u,room=>K.choose(room,{user:u,tactic:b.tactic,now:now()}));return {room:view(out.room,u)}}],
  ['POST',/^\/api\/rooms\/(r[0-9a-f]{16})\/decline$/,(req,b,m)=>{const u=auth(req);const out=mutate(m[1],u,room=>K.decline(room,{user:u,now:now()}));return {ok:true,state:out.room.state}}],
  ['POST',/^\/api\/rooms\/(r[0-9a-f]{16})\/leave$/,(req,b,m)=>{const u=auth(req);const out=mutate(m[1],u,room=>K.leave(room,{user:u,now:now()}));return {room:view(out.room,u)||{state:out.room.state}}}],
  // the client sends only which of ITS cards go where; the snapshot is built from the server's copy of the collection
  ['POST',/^\/api\/rooms\/(r[0-9a-f]{16})\/ready$/,(req,b,m)=>{const u=auth(req);const t=tactic(b);
   if(!b.squad||typeof b.squad!=='object'||Array.isArray(b.squad))fail(422,'elenco inválido: escalação ausente');
   const cards=db.prepare('SELECT uid,id,role,rating,rarity FROM cards WHERE account=?').all(u).map(c=>({...c}));
   const squad=Object.fromEntries(K.ROLES.map(r=>[r,typeof b.squad[r]==='string'?b.squad[r]:null]));
   const snap=K.snapshot(squad,cards,t);if(snap.error)fail(422,'elenco inválido: '+snap.error);
   const off=K.ROLES.filter(r=>!E.P[snap.lineup[r].id]);if(off.length)fail(422,'elenco inválido: jogador fora do catálogo em '+off.join(', '));
   const out=mutate(m[1],u,room=>K.ready(room,{user:u,snap,now:now()}));return {room:view(out.room,u)}}],
  ['POST',/^\/api\/rooms\/(r[0-9a-f]{16})\/play$/,(req,b,m)=>{const u=auth(req);
   const inline=()=>{const out=mutate(m[1],u,room=>{if(!isPart(room,u))return {error:'usuário não está na sala'};return K.play(room,{E,P:E.P,now:now(),seedOf:seedFor(room),show})});
    return {room:view(out.room,u),repeated:!!out.repeated}};
   const cur=pool&&getRoom(m[1]);// open choice window: inline answers with the proper refusal, the worker never starts early (7444065409)
   if(!cur||!isPart(cur,u)||settle(cur).state!=='ready'||K.windowOpen(cur,now()))return inline();
   // the heavy match runs in a worker; both players' requests for the same room share ONE computation
   const key=cur.id+':'+cur.rev;let job=inflight.get(key);
   if(!job){job=pool.run({room:{host:cur.host,guest:cur.guest,snapshots:cur.snapshots,choice:cur.choice||null},seed:seedFor(cur)(cur.seed)>>>0}).finally(()=>inflight.delete(key));inflight.set(key,job)}
   return job.then(result=>{if(result?.error)fail(409,result.error);
    const out=mutate(m[1],u,room=>{if(!isPart(room,u))return {error:'usuário não está na sala'};if(room.state==='done')return {room,repeated:true};
     // the room changed while the worker ran: fall back to the inline computation (same rules, same seed source)
     if(room.rev!==cur.rev)return K.play(room,{E,P:E.P,now:now(),seedOf:seedFor(room),show});return K.finish(room,result,now(),show)});
    return {room:view(out.room,u),repeated:!!out.repeated}})}],
  // ASYNCHRONOUS UT CHALLENGE (owner 7452103910, task force 7452212868): a player leaves a fixed DEFENSE line-up; another
  // challenges it while the owner is offline. Friendly only: no reward, no economy. The server builds the room through the
  // same contracts as the live flow (createRoom/join/ready/play), validates both snapshots against the cards each account
  // owns, mixes in its own secret for the seed and stores ONE result; the same pair against the same defense is idempotent.
  ['POST',/^\/api\/defense$/,(req,b)=>{const u=auth(req);b=b||{};const t=tactic(b);
   if(!b.squad||typeof b.squad!=='object'||Array.isArray(b.squad))fail(422,'elenco inválido: escalação ausente');
   const cards=db.prepare('SELECT uid,id,role,rating,rarity FROM cards WHERE account=?').all(u).map(c=>({...c}));
   const squad=Object.fromEntries(K.ROLES.map(r=>[r,typeof b.squad[r]==='string'?b.squad[r]:null]));
   const snap=K.snapshot(squad,cards,t);if(snap.error)fail(422,'elenco inválido: '+snap.error);
   const off=K.ROLES.filter(r=>!E.P[snap.lineup[r].id]);if(off.length)fail(422,'elenco inválido: jogador fora do catálogo em '+off.join(', '));
   const before=db.prepare('SELECT at FROM defenses WHERE account=?').get(u),at=Math.max(now(),(before?before.at:0)+1);db.prepare('INSERT INTO defenses(account,at,snap) VALUES(?,?,?) ON CONFLICT(account) DO UPDATE SET at=excluded.at,snap=excluded.snap').run(u,at,JSON.stringify(snap));
   return {defense:{account:u,at,hash:snap.hash,tactic:snap.tactic}}}],
  ['GET',/^\/api\/defenses$/,req=>{const u=auth(req);return {defenses:db.prepare('SELECT account,at FROM defenses WHERE account<>? ORDER BY at DESC LIMIT 50').all(u)}}],
  ['POST',/^\/api\/defense\/challenge$/,(req,b)=>{const u=auth(req);b=b||{};const t=tactic(b);
   if(!isUser(b.target))fail(400,'alvo inválido');if(b.target===u)fail(422,'não é possível desafiar a própria defesa');
   if(!b.squad||typeof b.squad!=='object'||Array.isArray(b.squad))fail(422,'elenco inválido: escalação ausente');
   const def=db.prepare('SELECT at,snap FROM defenses WHERE account=?').get(b.target);if(!def)fail(404,'esse jogador não deixou uma defesa');
   // same defense, same challenger: the stored result is returned, never a second match
   const prev=db.prepare('SELECT room FROM challenges WHERE challenger=? AND target=? AND def_at=?').get(u,b.target,def.at);
   if(prev){const r=getRoom(prev.room);return {room:view(r,u),repeated:true}}
   if(db.prepare('SELECT COUNT(*) n FROM challenges WHERE challenger=? AND played_at>?').get(u,now()-60*60e3).n>=30)fail(429,'limite de 30 desafios por hora');
   const cards=db.prepare('SELECT uid,id,role,rating,rarity FROM cards WHERE account=?').all(u).map(c=>({...c}));
   const squad=Object.fromEntries(K.ROLES.map(r=>[r,typeof b.squad[r]==='string'?b.squad[r]:null]));
   const mineSnap=K.snapshot(squad,cards,t);if(mineSnap.error)fail(422,'elenco inválido: '+mineSnap.error);
   const off=K.ROLES.filter(r=>!E.P[mineSnap.lineup[r].id]);if(off.length)fail(422,'elenco inválido: jogador fora do catálogo em '+off.join(', '));
   const theirs=JSON.parse(def.snap);if(K.validateSnapshot(theirs).length)(alert?.log('warn','ut-defense','DEFENSE_INVALID',{}),fail(409,'a defesa guardada ficou inválida; peça para o dono refazê-la'));
   const t0=now();let room;
   const built=K.createRoom({id:'r'+randomBytes(8).toString('hex'),host:b.target,visibility:'private',now:t0});if(built.error)fail(400,built.error);room=built.room;
   const j=K.join(room,{user:u,code:room.code,now:t0});if(j.error)fail(409,j.error);room=j.room;
   // the defender's line-up is the stored snapshot (validated when it was left); the challenger's was just validated
   let r1=K.ready(room,{user:b.target,snap:theirs,now:t0});if(r1.error)fail(409,r1.error);
   let r2=K.ready(r1.room,{user:u,snap:mineSnap,now:t0});if(r2.error)fail(409,r2.error);
   const played=K.play(r2.room,{E,P:E.P,now:t0,seedOf:seedFor(r2.room),show});if(played.error)fail(409,played.error);
   const done=played.room;
   const won=tx(db,()=>{const w=db.prepare('SELECT room FROM challenges WHERE challenger=? AND target=? AND def_at=?').get(u,b.target,def.at);if(w)return w.room;
    if(db.prepare('SELECT COUNT(*) n FROM challenges WHERE challenger=? AND played_at>?').get(u,t0-60*60e3).n>=30)fail(429,'limite de 30 desafios por hora');
    if(db.prepare('SELECT 1 FROM rooms WHERE code=?').get(done.code))fail(503,'colisão de código; tente de novo');
    save(done,null);db.prepare('INSERT INTO challenges(challenger,target,def_at,room,played_at) VALUES(?,?,?,?,?)').run(u,b.target,def.at,done.id,t0);return null});
   if(won)return {room:view(getRoom(won),u),repeated:true};
   return {room:view(done,u),repeated:false}}],
  // FRIENDS AND CHAT (owner 05-PROMPT-003): only existing accounts; a request is accepted or refused by the other side;
  // chat only between accepted friends. Limits: 50 friends, 20 pending requests, 20 new requests a day, messages of 1-280
  // characters, 10 a minute and 200 a day per account, the last 100 messages of a conversation kept. Removing a friend
  // deletes the conversation. A request to an unknown nickname gets the same answer as a real one (no account probing).
  ['GET',/^\/api\/friends$/,req=>{const u=auth(req);
   const rows=db.prepare('SELECT a,b,status,by FROM friends WHERE a=? OR b=? ORDER BY at DESC').all(u,u),peer=r=>r.a===u?r.b:r.a;
   const unread=db.prepare('SELECT COUNT(*) n FROM chat WHERE a=? AND b=? AND sender<>? AND id>COALESCE((SELECT upto FROM chat_read WHERE account=? AND peer=?),0)');
   const friends=rows.filter(r=>r.status==='ok').map(r=>{const p=peer(r);return {user:p,unread:unread.get(r.a,r.b,u,u,p).n}}).sort((x,y)=>x.user<y.user?-1:1);
   return {friends,incoming:rows.filter(r=>r.status==='pending'&&r.by!==u).map(peer),outgoing:rows.filter(r=>r.status==='pending'&&r.by===u).map(peer),
    limits:{friends:FRIEND_MAX,pending:PENDING_MAX,text:MSG_MAX,perMinute:MSG_PER_MIN,perDay:MSG_PER_DAY,kept:MSG_KEEP}}}],
  ['POST',/^\/api\/friends\/request$/,(req,b)=>{const u=auth(req);if(!isUser(b.user))fail(400,'apelido inválido (3 a 20: a-z, 0-9, _ ou -)');if(b.user===u)fail(422,'você não pode adicionar a si mesmo');
   const [x,y]=pair(u,b.user),neutral={ok:true,state:'pending',aviso:'se essa conta existir, o pedido foi enviado'};
   // Same answer and same stored effect whether or not the account exists (no nickname probing): a request to a name nobody has just waits, bounded by the limits and a 30-day expiry.
   return tx(db,()=>{db.prepare("DELETE FROM friends WHERE status='pending' AND at<?").run(now()-30*864e5);
    const row=db.prepare('SELECT status,by FROM friends WHERE a=? AND b=?').get(x,y);
    if(row?.status==='ok')return {ok:true,state:'friends'};
    if(row&&row.by===u)return neutral;
    if(db.prepare("SELECT COUNT(*) n FROM friends WHERE (a=? OR b=?) AND status='ok'").get(u,u).n>=FRIEND_MAX)fail(429,'limite de '+FRIEND_MAX+' amigos');
    if(row){db.prepare("UPDATE friends SET status='ok',at=? WHERE a=? AND b=?").run(now(),x,y);return {ok:true,state:'friends'}}// they had asked you first: now friends
    if(db.prepare("SELECT COUNT(*) n FROM friends WHERE by=? AND status='pending'").get(u).n>=PENDING_MAX)fail(429,'limite de '+PENDING_MAX+' pedidos pendentes');
    if(db.prepare('SELECT COUNT(*) n FROM friends WHERE by=? AND at>?').get(u,now()-864e5).n>=PENDING_MAX)fail(429,'limite diário de pedidos de amizade');
    db.prepare("INSERT INTO friends(a,b,status,by,at) VALUES(?,?,'pending',?,?)").run(x,y,u,now());return neutral})}],
  ['POST',/^\/api\/friends\/accept$/,(req,b)=>{const u=auth(req);if(!isUser(b.user))fail(400,'apelido inválido');const [x,y]=pair(u,b.user);
   return tx(db,()=>{const row=db.prepare('SELECT status,by FROM friends WHERE a=? AND b=?').get(x,y);
    if(!row||row.status!=='pending'||row.by===u)fail(404,'pedido inexistente');
    if(db.prepare("SELECT COUNT(*) n FROM friends WHERE (a=? OR b=?) AND status='ok'").get(u,u).n>=FRIEND_MAX)fail(429,'limite de '+FRIEND_MAX+' amigos');
    db.prepare("UPDATE friends SET status='ok',at=? WHERE a=? AND b=?").run(now(),x,y);return {ok:true,state:'friends'}})}],
  // decline a request, cancel your own request, or unfriend: the same call; the conversation goes with the friendship
  ['POST',/^\/api\/friends\/remove$/,(req,b)=>{const u=auth(req);if(!isUser(b.user))fail(400,'apelido inválido');const [x,y]=pair(u,b.user);
   return tx(db,()=>{db.prepare('DELETE FROM friends WHERE a=? AND b=?').run(x,y);db.prepare('DELETE FROM chat WHERE a=? AND b=?').run(x,y);
    db.prepare('DELETE FROM chat_read WHERE (account=? AND peer=?) OR (account=? AND peer=?)').run(x,y,y,x);return {ok:true}})}],
  // ?with=<friend>&after=<last id seen>; first load (after=0) returns the last 50; reading marks the conversation as read
  ['GET',/^\/api\/friends\/messages$/,(req,b,m,ip,url)=>{const u=auth(req),w=url.searchParams.get('with');if(!isUser(w))fail(400,'apelido inválido');
   const [x,y]=pair(u,w);if(db.prepare("SELECT 1 FROM friends WHERE a=? AND b=? AND status='ok'").get(x,y)===undefined)fail(404,'amizade inexistente');
   const after=Number(url.searchParams.get('after')||0);if(!Number.isInteger(after)||after<0)fail(400,'posição inválida');
   const rows=after>0?db.prepare('SELECT id,sender,at,text FROM chat WHERE a=? AND b=? AND id>? ORDER BY id LIMIT 100').all(x,y,after)
    :db.prepare('SELECT id,sender,at,text FROM chat WHERE a=? AND b=? ORDER BY id DESC LIMIT 50').all(x,y).reverse();
   if(rows.length)db.prepare('INSERT INTO chat_read(account,peer,upto) VALUES(?,?,?) ON CONFLICT(account,peer) DO UPDATE SET upto=MAX(upto,excluded.upto)').run(u,w,rows[rows.length-1].id);
   return {messages:rows.map(r=>({id:r.id,from:r.sender,at:r.at,text:r.text}))}}],
  ['POST',/^\/api\/friends\/messages$/,(req,b)=>{const u=auth(req);if(!isUser(b.to))fail(400,'apelido inválido');
   const [x,y]=pair(u,b.to);if(db.prepare("SELECT 1 FROM friends WHERE a=? AND b=? AND status='ok'").get(x,y)===undefined)fail(404,'amizade inexistente');
   const text=typeof b.text==='string'?b.text.replace(/[\u0000-\u001f\u007f\s]+/g,' ').trim():'';if(text.length<1||text.length>MSG_MAX)fail(422,'escreva de 1 a '+MSG_MAX+' caracteres');
   if(!chatLimit('c:'+u))fail(429,'muitas mensagens; aguarde um minuto');
   return tx(db,()=>{// the daily count lives apart from the conversation: pruning old messages must not reset it
    db.prepare('DELETE FROM chat_sent WHERE at<=?').run(now()-864e5);
    if(db.prepare('SELECT COUNT(*) n FROM chat_sent WHERE account=?').get(u).n>=MSG_PER_DAY)fail(429,'limite diário de '+MSG_PER_DAY+' mensagens');
    db.prepare('INSERT INTO chat_sent(account,at) VALUES(?,?)').run(u,now());
    const id=Number(db.prepare('INSERT INTO chat(a,b,sender,at,text) VALUES(?,?,?,?,?)').run(x,y,u,now(),text).lastInsertRowid);
    db.prepare('DELETE FROM chat WHERE a=? AND b=? AND id<=COALESCE((SELECT id FROM chat WHERE a=? AND b=? ORDER BY id DESC LIMIT 1 OFFSET ?),0)').run(x,y,x,y,MSG_KEEP);
    db.prepare('INSERT INTO chat_read(account,peer,upto) VALUES(?,?,?) ON CONFLICT(account,peer) DO UPDATE SET upto=MAX(upto,excluded.upto)').run(u,b.to,id);
    return {message:{id,from:u,at:now(),text}}})}],
  ['GET',/^\/api\/rooms\/(r[0-9a-f]{16})\/replay$/,(req,b,m)=>{const u=auth(req);const room=getRoom(m[1]);if(!room||!isPart(room,u))fail(404,'sala inexistente');
   if(room.state!=='done')fail(409,'partida ainda não jogada');const x=room.result,pr=K.presentation(room,now());
   // during the shared presentation only what already happened on the server clock; everything once it ended
   if(!pr.revealed)return {presentation:pr,minutes:x.minutes,draft:x.draft,report:K.reportUntil(x.report,pr.t),events:(x.events||[]).filter(e=>Number.isFinite(e?.t)&&e.t<=pr.t)};
   return {presentation:pr,winner:x.winner,kills:x.kills,minutes:x.minutes,draft:x.draft,report:x.report,events:x.events}}],
 ];
 const server=http.createServer((req,res)=>{
  res.on('error',()=>{});
  const send=(status,obj)=>{if(res.headersSent)return;const body=JSON.stringify(obj);res.writeHead(status,{'content-type':'application/json; charset=utf-8','cache-control':'no-store','x-content-type-options':'nosniff','content-length':Buffer.byteLength(body)});res.end(body)};
  const url=new URL(req.url,'http://localhost');
  // lab: serve the built page from the same origin (read-only, no directory listing, no traversal)
  if(staticDir&&req.method==='GET'&&!url.pathname.startsWith('/api/')){
   if(url.pathname==='/rooms-config.js'){const b='window.NEXUS_ROOMS_API="/api";window.NEXUS_ROOMS_LAB='+(testAuth?'true':'false')+';window.NEXUS_ROOMS_AUTH='+(invites?'"convite"':testAuth?'"teste"':'null')+';\n';res.writeHead(200,{'content-type':MIME['.js'],'cache-control':'no-store'});return res.end(b)}
   let p;try{p=decodeURIComponent(url.pathname)}catch{return send(400,{error:'caminho inválido'})}
   if(p.endsWith('/'))p+='index.html';const full=normalize(join(staticDir,p));
   if(!full.startsWith(normalize(staticDir+sep))||!existsSync(full)||!statSync(full).isFile())return send(404,{error:'arquivo inexistente'});
   res.writeHead(200,{'content-type':MIME[extname(full).toLowerCase()]||'application/octet-stream','x-content-type-options':'nosniff','cache-control':'no-store'});return res.end(readFileSync(full))}
  const hit=routes.find(([m,re])=>m===req.method&&re.test(url.pathname));
  if(!hit){req.resume();return send(404,{error:'rota inexistente'})}
  let size=0,aborted=false;const chunks=[];
  req.on('error',()=>{aborted=true});
  req.on('data',c=>{if(aborted)return;size+=c.length;if(size>MAX_BODY){aborted=true;chunks.length=0;res.setHeader('connection','close');send(413,{error:'corpo grande demais'});req.resume();return}chunks.push(c)});
  req.on('end',()=>{if(aborted||res.writableEnded)return;let body={};
   if(chunks.length){try{body=JSON.parse(Buffer.concat(chunks).toString('utf8'))}catch{return send(400,{error:'JSON inválido'})}}
   if(!body||typeof body!=='object'||Array.isArray(body))return send(400,{error:'corpo inválido'});
   const onErr=e=>{if(e instanceof HttpError)send(e.status,{error:e.message});
    else if(/SQLITE_BUSY|database is locked/i.test(String(e.message))){send(503,{error:'servidor ocupado; tente de novo'});alert?.log('warn','rooms-api','DB_BUSY',{route:routeOf(url.pathname)})}
    else{send(500,{error:'erro interno'});console.error('erro interno:',sanitize(e.message));alert?.log('error','rooms-api','API_500',{route:routeOf(url.pathname),method:req.method},e)}};
   try{const out=hit[2](req,body,hit[1].exec(url.pathname),req.socket.remoteAddress||'?',url);
    if(out&&typeof out.then==='function')out.then(v=>send(200,v),onErr);else send(200,out)}
   catch(e){onErr(e)}});
 });
 // measured (tools/rooms-capacity.mjs): matches run synchronously, so under load the event loop is busy for seconds and
 // Node's default 5 s keep-alive closed sockets the client was reusing (ECONNRESET at 25 concurrent pairs). Keep idle
 // keep-alive sockets longer than any client reuse window; headersTimeout must stay above keepAliveTimeout.
 server.keepAliveTimeout=65000;server.headersTimeout=66000;
 return server;
}

// isMainThread: a match worker imports this module with the parent's argv and must not start a server
if(isMainThread&&process.argv[1]===fileURLToPath(import.meta.url)){
 const arg=(k,d)=>{const i=process.argv.indexOf(k);return i>0?process.argv[i+1]:d};
 const host=arg('--host','127.0.0.1'),port=Number(arg('--port','8787')),file=arg('--db',join(ROOT,'.cache','rooms-lab.sqlite'));mkdirSync(dirname(file),{recursive:true});
 if(host!=='127.0.0.1'&&process.env.NEXUS_LAB_VM!=='1'){console.error('recusado: fora de 127.0.0.1 só dentro da VM de laboratório (NEXUS_LAB_VM=1)');process.exit(2)}
 if(process.argv.includes('--backup')){const db=openStore(file),out=backup(db,arg('--backup'));db.close();console.log('backup gravado em',out);process.exit(0)}
 if(process.argv.includes('--feedback')){const db=openStore(file);try{for(const f of listFeedback(db))console.log(new Date(f.at).toISOString()+' ['+f.cat+'] '+f.account+': '+f.text)}finally{db.close()}process.exit(0)}
 if(process.argv.includes('--invite')||process.argv.includes('--revoke')){const db=openStore(file);try{if(process.argv.includes('--invite'))console.log('convite de '+arg('--invite')+': '+createInvite(db,arg('--invite'))+'  (entregue em mãos; não fica guardado em lugar nenhum)');
  else console.log('convites revogados de '+arg('--revoke')+': '+revokeInvites(db,arg('--revoke')))}finally{db.close()}process.exit(0)}
 const invites=process.env.NEXUS_INVITE_AUTH==='1';
 const {E,K}=loadEngine(),db=openStore(file),testAuth=process.env.NEXUS_TEST_AUTH==='1',st=arg('--static',null),staticDir=st?normalize(join(process.cwd(),st)):null;
 const {createPool,defaultSize}=await import('./match-pool.mjs');const pool=defaultSize()>0?createPool({root:ROOT}):null;
 const {createAlertLog}=await import('./alert-log.mjs');let build=process.env.NEXUS_BUILD||'dev';if(build==='dev'){try{build=(await import('node:child_process')).execSync('git rev-parse --short HEAD',{cwd:ROOT,stdio:['ignore','pipe','ignore']}).toString().trim()||'dev'}catch{}}
 const alert=createAlertLog({dir:join(ROOT,'.cache','logs'),build});
 process.on('uncaughtException',e=>{alert.log('fatal','process','UNCAUGHT',{},e);console.error('exceção não tratada:',sanitize(e.message));process.exit(1)});
 process.on('unhandledRejection',e=>alert.log('error','process','UNHANDLED_REJECTION',{},e instanceof Error?e:new Error(String(e))));
 const srv=createServer({db,E,K,testAuth,invites,staticDir,pool,alert}).listen(port,host,()=>console.log(`NEXUS salas (PoC) em http://${host}:${port} · banco ${file} · autenticação ${testAuth?'de TESTE local':invites?'por convite':'desligada'} · partidas em ${pool?pool.size+' worker(s)':'linha (ROOMS_WORKERS=0)'}`));
 const stop=()=>{pool?.close();srv.close(()=>{db.close();process.exit(0)});setTimeout(()=>process.exit(0),3000).unref()};
 process.on('SIGINT',stop);process.on('SIGTERM',stop);
}
