// Closed-pilot sign-in by invitation (replaces the removed Tailscale sign-in, owner's decision 7440028996):
// off unless enabled; a code signs in one account; wrong or revoked codes are refused; revoking ends sessions; only a
// hash of the code is stored; the test login stays off; the starter pack is granted once per account.
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync,readFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {loadEngine,openStore,createServer,createInvite,revokeInvites} from '../server/rooms-server.mjs';

const {E,K}=loadEngine();
const dir=mkdtempSync(join(tmpdir(),'nexus-inv-')),file=join(dir,'lab.sqlite');
const db=openStore(file);
assert.throws(()=>createInvite(db,'A B'),/apelido/);
const ana=createInvite(db,'ana'),beto=createInvite(db,'beto');assert.match(ana,/^[A-HJ-NP-Z2-9]{10}$/);assert.notEqual(ana,beto);
const srv=createServer({db,E,K,invites:true});await new Promise(r=>srv.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+srv.address().port;
const call=(m,p,body,token)=>fetch(base+p,{method:m,headers:{'content-type':'application/json',...(token?{authorization:'Bearer '+token}:{})},body:body===undefined?undefined:JSON.stringify(body)}).then(async r=>({status:r.status,body:await r.json().catch(()=>({}))}));
try{
 assert.equal((await call('GET','/api/health')).body.auth,'convite');
 assert.equal((await call('POST','/api/test/login',{user:'ana',pin:'1234'})).status,404,'test login off');
 assert.equal((await call('POST','/api/invite/login',{code:'ABC'})).status,400,'malformed');
 assert.equal((await call('POST','/api/invite/login',{code:'ZZZZZZZZZZ'})).status,401,'unknown code');
 const a=await call('POST','/api/invite/login',{code:ana.toLowerCase()});assert.equal(a.status,200,'case-insensitive');assert.equal(a.body.user,'ana');
 const b=await call('POST','/api/invite/login',{code:beto});assert.equal(b.body.user,'beto');
 const s1=await call('POST','/api/test/starter',{},a.body.token);assert.equal(s1.body.cards.length,5);
 const s2=await call('POST','/api/test/starter',{},a.body.token);assert.deepEqual(s2.body.cards.map(c=>c.uid),s1.body.cards.map(c=>c.uid),'once per account');
 const room=await call('POST','/api/rooms',{visibility:'public'},a.body.token);assert.equal(room.body.room.host,'ana');
 // revoke: code refused, existing sessions end
 assert.equal(revokeInvites(db,'ana'),1);
 assert.equal((await call('POST','/api/invite/login',{code:ana})).status,401,'revoked');
 assert.equal((await call('GET','/api/me/cards',undefined,a.body.token)).status,401,'session ended on revoke');
 assert.equal((await call('GET','/api/me/cards',undefined,b.body.token)).status,200,'other guest unaffected');
 db.exec('PRAGMA wal_checkpoint(FULL)');const raw=readFileSync(file).toString('latin1');assert.ok(!raw.includes(ana)&&!raw.includes(beto),'codes never stored');
 console.log('rooms-invite ok: convite por código (só o hash é guardado), revogação encerra sessões, login de teste desligado, pacote inicial único');
}finally{srv.close();db.close();rmSync(dir,{recursive:true,force:true})}
// off by default
{const d2=mkdtempSync(join(tmpdir(),'nexus-inv2-')),db2=openStore(join(d2,'x.sqlite')),s=createServer({db:db2,E,K});await new Promise(r=>s.listen(0,'127.0.0.1',r));
 const r=await fetch('http://127.0.0.1:'+s.address().port+'/api/invite/login',{method:'POST',headers:{'content-type':'application/json'},body:'{"code":"ABCDEFGHJK"}'});
 assert.equal(r.status,404,'invitation sign-in is off unless enabled');s.close();db2.close();rmSync(d2,{recursive:true,force:true})}
