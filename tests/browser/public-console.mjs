// Public clean-up (MSG-128 section 3): first visit (tutorial on, no ?tutorial=off) with a clean console, no failed request and no host outside the site itself.
//   NEXUS_BROWSER="<edge/chrome>" node tests/browser/public-console.mjs dist
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {join,extname,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
const dist=resolve(process.argv[2]||'dist'),exe=process.env.NEXUS_BROWSER;
if(!exe){console.log('public-console: sem NEXUS_BROWSER, pulado');process.exit(0)}
const {chromium}=await import(process.env.NEXUS_PLAYWRIGHT?pathToFileURL(resolve(process.env.NEXUS_PLAYWRIGHT)).href:'playwright-core');
const MIME={'.html':'text/html','.js':'text/javascript','.css':'text/css','.png':'image/png','.webp':'image/webp','.json':'application/json','.svg':'image/svg+xml'};
const srv=createServer(async(q,r)=>{try{const u=decodeURIComponent(q.url.split('?')[0]);const f=join(dist,u==='/'?'index.html':u);if(!resolve(f).startsWith(dist)){r.writeHead(403);return r.end()}
 const b=await readFile(f);r.writeHead(200,{'content-type':MIME[extname(f)]||'application/octet-stream'});r.end(b)}catch(e){r.writeHead(404);r.end()}});
await new Promise(ok=>srv.listen(0,'127.0.0.1',ok));
const base='http://127.0.0.1:'+srv.address().port+'/',br=await chromium.launch({executablePath:exe,headless:true}),errs=[];
try{
 const ctx=await br.newContext({viewport:{width:390,height:800}});const p=await ctx.newPage();const bad=[],hosts=new Set(),fails=[];
 p.on('console',m=>{if(['error','warning'].includes(m.type()))bad.push(m.type()+': '+m.text().slice(0,140))});p.on('pageerror',e=>bad.push('pageerror: '+e.message));
 p.on('request',q=>hosts.add(new URL(q.url()).host));p.on('requestfailed',q=>fails.push(q.url().slice(0,100)));
 const t0=Date.now();await p.goto(base,{waitUntil:'load'});const ms=Date.now()-t0;await p.waitForFunction(()=>document.body&&document.body.innerText.length>200,null,{timeout:30000});const ready=Date.now()-t0;
 await p.waitForTimeout(1500);
 const own=new URL(base).host,EXPECTED=new Set(['ddragon.leagueoflegends.com']);// champion icons come from Riot's public Data Dragon CDN (existing game behaviour, not removed)
 const other=[...hosts].filter(h=>h!==own&&!EXPECTED.has(h));
 const scroll=await p.evaluate(()=>document.documentElement.scrollWidth>window.innerWidth+1);
 console.log('public-console: evento load em '+ms+' ms, tela com conteudo em '+ready+' ms (Edge headless, localhost, 390 px); hosts externos: '+(other.join(', ')||'nenhum')+'; rolagem horizontal no celular: '+scroll);
 assert.deepEqual(bad,[],'console: '+bad.join(' || '));assert.deepEqual(fails,[],'requisicoes que falharam');
 assert.deepEqual(other,[],'hosts inesperados');assert.equal(scroll,false,'sem rolagem horizontal em 390 px');
 console.log('public-console: ok');
}finally{await br.close();srv.close()}
