// Pilot authentication over the owner's private Tailscale network (beta-servidor-poc, pilot on this PC):
// identity = Tailscale-User-Login set by Tailscale Serve; accepted only on loopback with the tailnet host; the account id
// is a hash (login never stored); off unless configured; the test login stays off; two people get separate accounts.
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync,readFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import http from 'node:http';
import {loadEngine,openStore,createServer,tailnetAccount} from '../server/rooms-server.mjs';

// the pure rule
const H='dom.example.ts.net',req=(h)=>({headers:h});
assert.match(tailnetAccount(req({host:H,'tailscale-user-login':'ana@example.com'}),'127.0.0.1',H),/^ts[0-9a-f]{12}$/);
assert.equal(tailnetAccount(req({host:H,'tailscale-user-login':'ANA@example.com'}),'::ffff:127.0.0.1',H),tailnetAccount(req({host:H,'tailscale-user-login':'ana@example.com'}),'127.0.0.1',H),'case-insensitive, stable');
assert.notEqual(tailnetAccount(req({host:H,'tailscale-user-login':'beto@example.com'}),'127.0.0.1',H),tailnetAccount(req({host:H,'tailscale-user-login':'ana@example.com'}),'127.0.0.1',H));
assert.equal(tailnetAccount(req({host:H,'tailscale-user-login':'ana@example.com'}),'192.168.0.9',H),null,'not through the local proxy: refused');
assert.match(tailnetAccount(req({host:H+':8443','tailscale-user-login':'ana@example.com'}),'127.0.0.1',H),/^ts[0-9a-f]{12}$/,'Serve on another port keeps the name');
assert.equal(tailnetAccount(req({host:'evil.example:8443','tailscale-user-login':'ana@example.com'}),'127.0.0.1',H),null);
assert.equal(tailnetAccount(req({host:'127.0.0.1:8787','tailscale-user-login':'ana@example.com'}),'127.0.0.1',H),null,'wrong host: refused');
assert.equal(tailnetAccount(req({host:H}),'127.0.0.1',H),null,'no identity header: refused');
assert.equal(tailnetAccount(req({host:H,'tailscale-user-login':'ana@example.com'}),'127.0.0.1',null),null,'not configured: refused');

// over real HTTP
const {E,K}=loadEngine();
const dir=mkdtempSync(join(tmpdir(),'nexus-ts-')),file=join(dir,'lab.sqlite');
const db=openStore(file),srv=createServer({db,E,K,tailnet:{host:H}});await new Promise(r=>srv.listen(0,'127.0.0.1',r));
const port=srv.address().port;
// node:http, because fetch does not let the caller set the Host header that Tailscale Serve forwards
const call=(method,path,{who,token,host=H,body}={})=>new Promise((ok,ko)=>{const data=method==='POST'?JSON.stringify(body||{}):undefined;
 const q=http.request({host:'127.0.0.1',port,path,method,headers:{host,'content-type':'application/json',...(who?{'tailscale-user-login':who}:{}),...(token?{authorization:'Bearer '+token}:{})}},r=>{let d='';r.on('data',c=>d+=c);r.on('end',()=>{let j={};try{j=JSON.parse(d)}catch{}ok({status:r.statusCode,body:j})})});q.on('error',ko);q.end(data)});
try{
 assert.equal((await call('GET','/api/health')).body.auth,'tailnet');
 assert.equal((await call('POST','/api/tailnet/login')).status,401,'no identity');
 assert.equal((await call('POST','/api/tailnet/login',{who:'ana@example.com',host:'127.0.0.1:'+port})).status,401,'direct access, not via Serve');
 assert.equal((await call('POST','/api/test/login')).status,404,'test login stays off');
 const a=await call('POST','/api/tailnet/login',{who:'ana@example.com'}),b=await call('POST','/api/tailnet/login',{who:'beto@example.com'});
 assert.equal(a.status,200);assert.equal(b.status,200);assert.notEqual(a.body.user,b.body.user);assert.match(a.body.user,/^ts[0-9a-f]{12}$/);
 const again=await call('POST','/api/tailnet/login',{who:'ana@example.com'});assert.equal(again.body.user,a.body.user,'same person, same account');
 // the starter pack is granted once per account and only to the authenticated account
 const s1=await call('POST','/api/test/starter',{token:a.body.token});assert.equal(s1.status,200);assert.equal(s1.body.cards.length,5);
 const s2=await call('POST','/api/test/starter',{token:a.body.token});assert.deepEqual(s2.body.cards.map(c=>c.uid),s1.body.cards.map(c=>c.uid),'idempotent');
 assert.equal((await call('POST','/api/test/starter')).status,401);
 // a room between the two accounts works with these sessions
 const room=(await call('POST','/api/rooms',{token:a.body.token,body:{visibility:'public'}})).body;
 assert.ok(room.room&&room.room.host===a.body.user,'room created by the pilot account');
 // the login itself is never stored
 db.exec('PRAGMA wal_checkpoint(FULL)');const raw=readFileSync(file).toString('latin1');assert.ok(!raw.includes('ana@example.com')&&!raw.includes('beto@example.com'),'no login stored');
 console.log('rooms-tailnet ok: identidade do Tailscale só pelo proxy local, conta por hash, pacote inicial único, login nunca guardado');
}finally{srv.close();db.close();rmSync(dir,{recursive:true,force:true})}
