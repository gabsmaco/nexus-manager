// Private demo (7388055807 / 7388086599): badge, pruning that never removes current / previous / open session,
// atomic current.json, and the loopback launcher (identity, pinned release, traversal refused, second launch reuses).
import assert from 'node:assert/strict';
import {mkdtempSync,mkdirSync,writeFileSync,readFileSync,rmSync,existsSync} from 'node:fs';
import {join} from 'node:path';import {tmpdir} from 'node:os';import {spawn,spawnSync} from 'node:child_process';
import {injectBadge,toPrune,writeCurrent,readCurrent} from '../tools/private-demo.mjs';

const b1=injectBadge('<html><body><p>x</p></body></html>',{sha:'abc1234',version:'0.4.2',date:'03/12/2026 15:00',ci:'aprovado',notes:['Arena <b>placar</b>']});
assert.match(b1,/DEMO PRIVADA · 0\.4\.2 · abc1234 · 03\/12\/2026 15:00/);assert.match(b1,/Arena &lt;b&gt;placar&lt;\/b&gt;/,'notes escaped');
assert.ok(b1.indexOf('dom-demo-badge')<b1.indexOf('</body>'));assert.match(b1,/max-width:min\(340px,86vw\)/,'expanded badge does not cover the playtest viewport');
const b2=injectBadge(b1,{sha:'def5678',date:'d',ci:'x'});assert.equal(b2.match(/dom-demo-badge/g).length,1,'idempotent: one badge');assert.match(b2,/def5678/);

const rel=[1,2,3,4,5,6].map(i=>({sha:'s'+i,time:i}));
assert.deepEqual(toPrune(rel,{keep:3,current:'s6',prev:'s5'}),['s3','s2','s1']);
assert.deepEqual(toPrune(rel,{keep:3,current:'s6',prev:'s5',running:'s1'}),['s3','s2'],'open session release kept');
assert.deepEqual(toPrune(rel,{keep:3,current:'s2',prev:'s1'}),['s3'],'rolled-back current kept even if old');

const h=mkdtempSync(join(tmpdir(),'dom-demo-'));
try{assert.equal(readCurrent(h),null);writeCurrent(h,{sha:'abc1234'});assert.equal(readCurrent(h).sha,'abc1234');assert.ok(!existsSync(join(h,'current.json.tmp')));
 const port=String(46000+process.pid%1500),env={...process.env,NEXUS_DEMO_HOME:h,NEXUS_DEMO_PORT:port};
 const L=join(process.cwd(),'tools','demo-launcher.mjs');
 // no release yet: friendly page, exit 2, nothing served
 rmSync(join(h,'current.json'));const none=spawnSync(process.execPath,[L,'--no-open'],{env,encoding:'utf8'});assert.equal(none.status,2);assert.ok(existsSync(join(h,'aviso.html')));
 mkdirSync(join(h,'releases','abc1234'),{recursive:true});writeFileSync(join(h,'releases','abc1234','index.html'),'<body>demo abc</body>');writeFileSync(join(h,'secret.txt'),'no');
 writeCurrent(h,{sha:'abc1234',version:'0.4.2'});
 const srv=spawn(process.execPath,[L,'--no-open'],{env,stdio:'ignore'});
 try{const base='http://127.0.0.1:'+port;let id=null;for(let i=0;i<50&&!id;i++){try{id=await (await fetch(base+'/__dom-demo')).json()}catch{await new Promise(r=>setTimeout(r,100))}}
  assert.equal(id?.app,'dom-demo');assert.equal(id.sha,'abc1234');
  assert.match(await (await fetch(base+'/')).text(),/demo abc/);
  for(const p of ['/..%2f..%2fsecret.txt','/../secret.txt','/%2e%2e/secret.txt'])assert.equal((await fetch(base+p)).status,404,p);
  writeCurrent(h,{sha:'zzz9999'});assert.equal((await (await fetch(base+'/__dom-demo')).json()).sha,'abc1234','pinned: promotion does not change an open session');
  const again=spawnSync(process.execPath,[L,'--no-open'],{env,encoding:'utf8'});assert.equal(again.status,0,'second launch reuses the running demo');assert.match(again.stdout,/já aberta/);
  assert.equal(JSON.parse(readFileSync(join(h,'running.json'),'utf8')).sha,'abc1234')}
 finally{srv.kill()}}
finally{await new Promise(r=>setTimeout(r,300));rmSync(h,{recursive:true,force:true})}
console.log('private-demo ok');
