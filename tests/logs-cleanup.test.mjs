// tools/logs-cleanup.mjs with a throwaway RSA key and a fake fetch: nothing here touches Google or any real credential.
import assert from 'node:assert/strict';
import {generateKeyPairSync,createVerify} from 'node:crypto';
import {writeFileSync,mkdtempSync,readFileSync} from 'node:fs';
import {tmpdir} from 'node:os';import {join} from 'node:path';
import {loadSa,makeJwt,getToken,listExpired,cleanup,SCOPE} from '../tools/logs-cleanup.mjs';
const {publicKey,privateKey}=generateKeyPairSync('rsa',{modulusLength:2048});
const sa={client_email:'cleaner@proj.iam.gserviceaccount.com',project_id:'proj-x',private_key:privateKey.export({type:'pkcs8',format:'pem'}),token_uri:'https://oauth2.googleapis.com/token'};
const NOW=Date.parse('2026-12-09T12:00:00Z');
// 1. the JWT is a valid RS256 token with the right audience, scope and a 1 h lifetime
{const [h,c,s]=makeJwt(sa,NOW).split('.');const dec=x=>JSON.parse(Buffer.from(x.replace(/-/g,'+').replace(/_/g,'/'),'base64').toString());
 assert.deepEqual(dec(h),{alg:'RS256',typ:'JWT'});const cl=dec(c);assert.equal(cl.iss,sa.client_email);assert.equal(cl.scope,SCOPE);assert.equal(cl.aud,sa.token_uri);assert.equal(cl.exp-cl.iat,3600);
 const v=createVerify('RSA-SHA256');v.update(h+'.'+c);assert.ok(v.verify(publicKey,Buffer.from(s.replace(/-/g,'+').replace(/_/g,'/'),'base64')),'assinatura RS256 confere')}
// 2. fake Firestore: expired documents served in batches of at most 400 by runQuery; every commit must hold at most 400 deletes
function fake(total){
 let left=total;const calls={token:0,query:[],commit:[]};
 const fetch=async(url,o)=>{
  if(url.startsWith('https://oauth2.googleapis.com/token')){calls.token++;assert.match(o.body,/grant_type=urn%3Aietf%3Aparams%3Aoauth%3Agrant-type%3Ajwt-bearer&assertion=[\w-]+\.[\w-]+\.[\w-]+/);return {ok:true,status:200,json:async()=>({access_token:'T0KEN'})}}
  assert.equal(o.headers.authorization,'Bearer T0KEN');
  const body=JSON.parse(o.body);
  if(url.endsWith(':runQuery')){calls.query.push(body);const n=Math.min(left,body.structuredQuery.limit);
   return {ok:true,status:200,json:async()=>[{readTime:'x'},...Array.from({length:n},(_,i)=>({document:{name:'projects/proj-x/databases/(default)/documents/logs/u'+(total-left+i)+'__20261101__load'}}))]}}
  if(url.endsWith(':commit')){calls.commit.push(body.writes.length);assert.ok(body.writes.length<=400);assert.ok(body.writes.every(w=>typeof w.delete==='string'&&w.delete.includes('/documents/logs/')),'só apaga em logs/');left-=body.writes.length;return {ok:true,status:200,json:async()=>({})}}
  throw new Error('url inesperada '+url)};
 return {fetch,calls,left:()=>left};
}
{const f=fake(403);const r=await cleanup({sa,fetch:f.fetch,now:NOW});assert.equal(r.removed,403);assert.equal(f.left(),0);assert.deepEqual(f.calls.commit,[400,3]);assert.equal(f.calls.token,1);
 const q=f.calls.query[0].structuredQuery;assert.deepEqual(q.from,[{collectionId:'logs'}]);assert.equal(q.where.fieldFilter.op,'LESS_THAN');assert.equal(q.where.fieldFilter.field.fieldPath,'exp');
 assert.equal(q.where.fieldFilter.value.timestampValue,'2026-12-09T12:00:00.000Z');assert.deepEqual(q.select,{fields:[{fieldPath:'__name__'}]},'só os nomes: o conteúdo nem é lido');
 const out=JSON.stringify(r);assert.doesNotMatch(out,/iam\.gserviceaccount|PRIVATE KEY|T0KEN/,'o resumo não vaza credencial')}
// 3. dry run deletes nothing; empty log does nothing
{const f=fake(120);const r=await cleanup({sa,fetch:f.fetch,now:NOW,dry:true});assert.equal(r.expiredInFirstBatch,120);assert.equal(f.calls.commit.length,0);assert.equal(f.left(),120)}
{const f=fake(0);const r=await cleanup({sa,fetch:f.fetch,now:NOW});assert.equal(r.removed,0);assert.equal(f.calls.commit.length,0)}
// 4. rounds are capped so a bad run cannot loop forever
{const f=fake(4000);const r=await cleanup({sa,fetch:f.fetch,now:NOW,maxRounds:3});assert.equal(r.removed,1200);assert.equal(r.rounds,3)}
// 5. failures are explicit and carry no secret: refused credential, Firestore error, missing and broken files
await assert.rejects(()=>getToken(sa,{fetch:async()=>({ok:false,status:400}),now:NOW}),e=>e.code==='TOKEN'&&/HTTP 400/.test(e.message)&&!/PRIVATE|T0KEN/.test(e.message));
await assert.rejects(()=>listExpired('proj-x','T',{fetch:async()=>({ok:false,status:403})}),e=>e.code==='HTTP'&&/403/.test(e.message));
const dir=mkdtempSync(join(tmpdir(),'logs-cleanup-'));
assert.throws(()=>loadSa(join(dir,'nao-existe.json')),e=>e.code==='NO_SA');
writeFileSync(join(dir,'ruim.json'),'{nao e json');assert.throws(()=>loadSa(join(dir,'ruim.json')),e=>e.code==='BAD_SA');
writeFileSync(join(dir,'incompleta.json'),JSON.stringify({client_email:'a@b'}));assert.throws(()=>loadSa(join(dir,'incompleta.json')),e=>e.code==='BAD_SA');
writeFileSync(join(dir,'ok.json'),JSON.stringify(sa));assert.equal(loadSa(join(dir,'ok.json')).project_id,'proj-x');
// 6. the repository never carries a key: the script has no key material and .gitignore blocks the usual file names
const src=readFileSync(new URL('../tools/logs-cleanup.mjs',import.meta.url),'utf8');assert.doesNotMatch(src,/BEGIN (RSA )?PRIVATE KEY|@[\w-]+\.iam\.gserviceaccount/);
const gi=readFileSync(new URL('../.gitignore',import.meta.url),'utf8');for(const p of ['.dom-secrets/','*-sa.json'])assert.ok(gi.includes(p),'.gitignore: '+p);
console.log('logs-cleanup: ok');
