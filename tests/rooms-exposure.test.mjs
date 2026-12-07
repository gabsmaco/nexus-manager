// BETA checklist: an invitation expires; behind a tunnel one stranger cannot exhaust everybody's sign-in limit; the
// tunnel header is ignored unless the owner names it.
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {loadEngine,openStore,createServer,createInvite,INVITE_DAYS} from '../server/rooms-server.mjs';
const {E,K}=loadEngine(),dir=mkdtempSync(join(tmpdir(),'nexus-exp-')),file=join(dir,'lab.sqlite');
let t=Date.now();const db=openStore(file),code=createInvite(db,'ana',t);
const open=[];const boot=async proxyHeader=>{const srv=createServer({db,E,K,invites:true,now:()=>t,rate:{perMin:1e6,loginPerMin:3},proxyHeader});await new Promise(r=>srv.listen(0,'127.0.0.1',r));open.push(srv);
 const base='http://127.0.0.1:'+srv.address().port;return (c,ip)=>fetch(base+'/api/invite/login',{method:'POST',headers:{'content-type':'application/json',...(ip?{'cf-connecting-ip':ip}:{})},body:JSON.stringify({code:c})}).then(r=>r.status)};
try{
 // default: the header is ignored, so a client cannot dodge the limit by inventing addresses
 const plain=await boot(null);
 for(let i=1;i<=3;i++)assert.equal(await plain('AAAAAAAAAA','203.0.113.'+i),401);
 assert.equal(await plain(code,'203.0.113.99'),429,'header ignored by default');
 // behind the tunnel (owner names the header): the stranger is limited, the guest still gets in
 const tunnel=await boot('CF-Connecting-IP');
 for(let i=0;i<3;i++)assert.equal(await tunnel('AAAAAAAAAA','203.0.113.7'),401);
 assert.equal(await tunnel('AAAAAAAAAA','203.0.113.7'),429,'the stranger is blocked');
 assert.equal(await tunnel(code,'198.51.100.2'),200,'the guest is not');
 for(let i=0;i<3;i++)await tunnel('AAAAAAAAAA','not-an-address-'+i);
 assert.equal(await tunnel('AAAAAAAAAA','another-invention'),429,'junk in the header shares one limit');
 // expiry
 t+=INVITE_DAYS*864e5-1000;assert.equal(await tunnel(code,'198.51.100.3'),200,'valid until the last day');
 t+=2000;assert.equal(await tunnel(code,'198.51.100.4'),401,'expired');
 // a database from before the column: it is added, and the old invitation still works
 const old=join(dir,'legacy.sqlite');{const d=openStore(old);d.exec('DROP TABLE invites;CREATE TABLE invites(code_hash TEXT PRIMARY KEY,account TEXT NOT NULL,created INTEGER NOT NULL,revoked INTEGER)');d.prepare('INSERT INTO invites VALUES(?,?,?,NULL)').run('h','velho',1);d.close()}
 const d=openStore(old);assert.equal(d.prepare('SELECT expires FROM invites').get().expires,null,'column added, row kept');d.close();openStore(old).close();
 console.log('rooms-exposure ok: convite vence; atrás do túnel o limite é por convidado');
}finally{for(const s of open)s.close();db.close();try{rmSync(dir,{recursive:true,force:true,maxRetries:5,retryDelay:100})}catch{/* Windows may hold the WAL briefly */}}
