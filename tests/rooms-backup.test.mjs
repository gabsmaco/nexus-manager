// backup-externo: catalogued verified backups of the multiplayer database. Manifest lineage (id/parent/build/schema/SHA-256/
// size), atomic promotion, retention that never deletes the newest good copy, logical export without secrets, restore drill
// in an isolated copy with measured RTO.
import assert from 'node:assert/strict';
import {mkdtempSync,existsSync,readFileSync,readdirSync,rmSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {openStore,createInvite} from '../server/rooms-server.mjs';
import {full,exportLogical,drill,catalog,lastGood} from '../tools/rooms-backup.mjs';
const root=mkdtempSync(join(tmpdir(),'nexus-rb-')),db=join(root,'salas.sqlite'),dir=join(root,'bk');
const s=openStore(db);const code=createInvite(s,'ana');s.close();
const t=n=>new Date(Date.UTC(2026,11,6,10,0,n));
const m1=full({db,dir,keep:2,now:t(1),buildId:'aaa1111'});
assert.equal(m1.ok,true);assert.equal(m1.parent,null);assert.equal(m1.build,'aaa1111');assert.equal(m1.kind,'full');
assert.match(m1.sha256,/^[0-9a-f]{64}$/);assert.ok(m1.size>0);assert.equal(m1.rows.invites,1);
assert.ok(existsSync(join(dir,m1.id,'salas.sqlite'))&&existsSync(join(dir,m1.id,'salas.sqlite.manifest.json')),'promoted folder is complete');
assert.ok(!readdirSync(dir).some(f=>f.startsWith('.tmp-')),'no half-written folder left');
const m2=full({db,dir,keep:2,now:t(2),buildId:'bbb2222'});assert.equal(m2.parent,m1.id,'lineage: parent is the previous good copy');
const m3=full({db,dir,keep:2,now:t(3),buildId:'ccc3333'});
const c=catalog(dir);assert.deepEqual(c.copies.map(x=>x.id),[m2.id,m3.id],'retention keeps the newest 2');
assert.ok(!existsSync(join(dir,m1.id)),'old copy removed from disk');assert.equal(lastGood(c).id,m3.id);
// retention never deletes the newest good copy, even with keep below 1 copy's worth
full({db,dir,keep:1,now:t(4),buildId:'ddd4444'});assert.equal(catalog(dir).copies.length,1);assert.ok(existsSync(join(dir,lastGood(catalog(dir)).id,'salas.sqlite')));
assert.throws(()=>full({db,dir,now:t(4)}),/já existe/,'same id refused');
assert.throws(()=>full({db:join(root,'nope.sqlite'),dir}),/inexistente/);
// logical export: readable tables, no session table, no secret columns, the invite code never appears
const ex=exportLogical({db,dir,now:t(5)});const raw=readFileSync(ex.file,'utf8'),j=JSON.parse(raw);
assert.equal(j.kind,'export');assert.ok(j.tables.invites&&!j.tables.sessions,'sessions left out');assert.ok(!raw.includes(code),'invite code not exported');
{const d=new (await import('node:sqlite')).DatabaseSync(db,{readOnly:true});const secret=d.prepare("SELECT v FROM meta WHERE k='secret'").get()?.v;d.close();assert.ok(secret&&secret.length>=32,'the database holds a match secret');assert.ok(!raw.includes(secret),'the match secret never leaves in an export')}
for(const rows of Object.values(j.tables))for(const r of rows)for(const k of Object.keys(r))assert.ok(!['token','token_hash','pass','pin','hash','code_hash','secret'].includes(k),'secret column '+k);
// restore drill in an isolated copy, RTO measured
const d=drill({dir});assert.equal(d.ok,true,JSON.stringify(d));assert.ok(d.rtoMs>=0&&d.rtoMs<30000,'RTO measured: '+d.rtoMs+' ms');assert.equal(d.rows.invites,1);
rmSync(root,{recursive:true,force:true});
console.log('rooms-backup ok · linhagem, promoção atômica, retenção protegida, export sem segredos, restore isolado em '+d.rtoMs+' ms');
