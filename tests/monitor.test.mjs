// DOM Development Monitor: token required, read-only (non-GET refused), sanitised output, stale/no-data states,
// heartbeat validation, measured request time. Runs on a random local port; no network exposure.
import assert from 'node:assert/strict';
import {createServer,sanitize,freshness,tokenOk,status,STALE_MS} from '../tools/monitor/server.mjs';
import {beat} from '../tools/heartbeat.mjs';
assert.equal(sanitize('ghp_abcdefghijklmnopqrstuvwxyz0123456789 ok'),'[oculto] ok');
assert.equal(sanitize('contato a@b.com'),'contato [oculto]');
assert.equal(sanitize('ligar +55 11 91234-5678'),'ligar [oculto]','phone numbers never shown');
assert.equal(sanitize('ab '.repeat(150)).length,200);
const now=Date.parse('2026-12-03T03:00:00Z');
assert.equal(freshness('2026-12-03T02:50:00Z',STALE_MS.heartbeat,now),'atual');assert.equal(freshness('2026-12-03T01:00:00Z',STALE_MS.heartbeat,now),'antigo');assert.equal(freshness(null,1,now),'sem dado');
assert.equal(tokenOk('a'.repeat(48),'a'.repeat(48)),true);assert.equal(tokenOk('b'.repeat(48),'a'.repeat(48)),false);assert.equal(tokenOk('',''),false,'empty token never valid');assert.equal(tokenOk('short','short'),false);
assert.throws(()=>beat('dançando','x'));assert.deepEqual(beat('executando','t',54,['a','b'],'2026-12-03T00:00:00Z'),{state:'executando',task:'t',cycle:54,next:['a','b'],at:'2026-12-03T00:00:00Z'});
const st=status();assert.equal(st.quotas.tokens,'indisponível','quotas never estimated');if(st.liveDemo)assert.ok(st.liveDemo.total>0&&st.liveDemo.passed<=st.liveDemo.total,'live demo parsed from the report table');assert.ok(st.repo.head&&st.system.ramTotalGB>0);
const TOKEN='f'.repeat(48),srv=createServer(TOKEN);await new Promise(r=>srv.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+srv.address().port;
try{
 assert.equal((await fetch(base+'/api/status')).status,401,'no token: denied');
 assert.equal((await fetch(base+'/api/status',{headers:{Authorization:'Bearer wrong'}})).status,401);
 const t0=performance.now(),r=await fetch(base+'/api/status',{headers:{Authorization:'Bearer '+TOKEN}}),ms=performance.now()-t0;
 assert.equal(r.status,200);const d=await r.json();assert.ok(d.repo&&d.system&&d.heartbeat);assert.equal(r.headers.get('cache-control'),'no-store');
 assert.ok(ms<3000,'status request took '+Math.round(ms)+' ms');console.log('  /api/status em',Math.round(ms),'ms');
 assert.equal((await fetch(base+'/api/status',{method:'POST',headers:{Authorization:'Bearer '+TOKEN}})).status,405,'read-only');
 const page=await (await fetch(base+'/')).text();assert.ok(page.includes('DOM Development Monitor')&&!page.includes(TOKEN),'page never carries the token');
 assert.equal((await fetch(base+'/../.cache/monitor-token')).status,404,'no file serving');
}finally{srv.close()}
console.log('monitor ok');
