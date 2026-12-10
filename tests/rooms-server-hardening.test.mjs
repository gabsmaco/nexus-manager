// Lote F (MSG-137 item 2, audit A4): Host and Origin checks, JSON-only bodies and security headers on everything the rooms server serves.
import assert from 'node:assert/strict';
import {mkdtempSync,mkdirSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {request} from 'node:http';
import {loadEngine,openStore,createServer,hostAllowed,originAllowed,SECURITY_HEADERS} from '../server/rooms-server.mjs';
const {E,K}=loadEngine();const dir=mkdtempSync(join(tmpdir(),'nexus-hard-')),web=join(dir,'site');mkdirSync(web);writeFileSync(join(web,'index.html'),'<!doctype html><title>x</title>');
const db=openStore(join(dir,'h.sqlite')),srv=createServer({db,E,K,testAuth:true,staticDir:web});await new Promise(r=>srv.listen(0,'127.0.0.1',r));const port=srv.address().port;
const raw=(method,path,headers,body)=>new Promise(ok=>{const q=request({host:'127.0.0.1',port,method,path,headers},res=>{let t='';res.on('data',d=>t+=d);res.on('end',()=>ok({status:res.statusCode,headers:res.headers,body:t}))});q.on('error',e=>ok({status:0,err:String(e)}));if(body)q.write(body);q.end()});
// pure helpers
assert.ok(hostAllowed('127.0.0.1:8787')&&hostAllowed('localhost')&&hostAllowed('algo.trycloudflare.com')&&hostAllowed('dom-manager-jogo.vercel.app'));
assert.ok(!hostAllowed('evil.example.com')&&!hostAllowed('')&&!hostAllowed('127.0.0.1.evil.com'));
assert.ok(originAllowed(undefined,'x')&&originAllowed('https://dom-manager-jogo.vercel.app','abc.trycloudflare.com')&&originAllowed('http://127.0.0.1:5000','127.0.0.1:8787'));
assert.ok(!originAllowed('https://evil.example.com','abc.trycloudflare.com')&&!originAllowed('not a url','x'));
// security headers on static files and on the generated config
for(const p of ['/','/rooms-config.js']){const r=await raw('GET',p,{host:'127.0.0.1:'+port});assert.equal(r.status,200,p);for(const k of ['x-frame-options','referrer-policy','strict-transport-security','content-security-policy-report-only'])assert.ok(r.headers[k],p+' sem '+k);assert.equal(r.headers['x-content-type-options'],'nosniff')}
assert.ok(SECURITY_HEADERS['x-frame-options']);
// Host not allowed -> 421; Origin not allowed on POST -> 403; non-JSON body -> 415; JSON body ok path reaches the router (404 for an unknown route, not 415/403/421)
assert.equal((await raw('GET','/api/rooms',{host:'evil.example.com'})).status,421);
assert.equal((await raw('POST','/api/rooms',{host:'127.0.0.1:'+port,origin:'https://evil.example.com','content-type':'application/json'},'{}')).status,403);
assert.equal((await raw('POST','/api/inexistente',{host:'127.0.0.1:'+port,'content-type':'text/plain'},'{"a":1}')).status,404,'unknown route is 404 before the body is read');
assert.equal((await raw('POST','/api/test/login',{host:'127.0.0.1:'+port,'content-type':'text/plain'},'{"user":"a","pin":"1234"}')).status,415);
const ok=await raw('POST','/api/test/login',{host:'127.0.0.1:'+port,'content-type':'application/json'},JSON.stringify({user:'ana',pin:'1234'}));assert.ok([200,401,403,404].includes(ok.status),'JSON login reaches the handler: '+ok.status);
srv.close();db.close();console.log('rooms-server-hardening: ok');
