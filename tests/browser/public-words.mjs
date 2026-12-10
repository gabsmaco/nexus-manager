// Public clean-up (MSG-128/130): no development text visible on any screen. Visits every page the shell offers and fails on forbidden words
// (beta, MSG-xx, TODO, undefined, null, NaN, [object, internal ids). Only TEXT is checked; game content (names, photos, crests) is never touched.
//   NEXUS_BROWSER="<edge/chrome>" node tests/browser/public-words.mjs dist [--list]
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {join,extname,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
const dist=resolve(process.argv[2]||'dist'),exe=process.env.NEXUS_BROWSER;
if(!exe){console.log('public-words: sem NEXUS_BROWSER, pulado');process.exit(0)}
const {chromium}=await import(process.env.NEXUS_PLAYWRIGHT?pathToFileURL(resolve(process.env.NEXUS_PLAYWRIGHT)).href:'playwright-core');
const MIME={'.html':'text/html','.js':'text/javascript','.css':'text/css','.png':'image/png','.webp':'image/webp','.json':'application/json','.svg':'image/svg+xml'};
const srv=createServer(async(q,r)=>{try{const u=decodeURIComponent(q.url.split('?')[0]);const f=join(dist,u==='/'?'index.html':u);if(!resolve(f).startsWith(dist)){r.writeHead(403);return r.end()}
 const b=await readFile(f);r.writeHead(200,{'content-type':MIME[extname(f)]||'application/octet-stream'});r.end(b)}catch(e){r.writeHead(404);r.end()}});
await new Promise(ok=>srv.listen(0,'127.0.0.1',ok));
const base='http://127.0.0.1:'+srv.address().port+'/',br=await chromium.launch({executablePath:exe,headless:true}),errs=[];
try{
 const ctx=await br.newContext({viewport:{width:1280,height:800}});await ctx.addInitScript(()=>{try{localStorage.setItem('dom-menu-all','1')}catch(e){}});const p=await ctx.newPage();p.on('pageerror',e=>errs.push(e.message));
 await p.goto(base+'?start=paiN%20Gaming&tutorial=off',{waitUntil:'load'});await p.waitForSelector('#nav button[data-id="home"]');
 const BAD=/\bbeta\b|MSG-\d|\bTODO\b|\bundefined\b|\bnull\b|\bNaN\b|\[object|\bP[0-3]-\d+|Lote [A-C]\b|convidado-teste|\bdebug\b|em constru[cç][aã]o|\bdemo\b|\bLab\b|\bpiloto\b|laborat[oó]rio|\bseed\b|experimental|ZIP V12|sint[eé]tic[ao]|Data Dragon/i;
 const ids=await p.evaluate(()=>[...new Set([...(typeof nav!=='undefined'?nav.map(x=>x[0]):[]),...Object.keys(window.NEXUS_VIEWS||{})])]);
 for(const s of ['Versão beta','MSG-12','undefined','convidado-teste'])assert.ok(BAD.test(s),'controle negativo: a regex precisa pegar '+s);
 const found=[];
 for(const id of ids){
  const txt=await p.evaluate(async id=>{try{go(id);await new Promise(r=>setTimeout(r,350));return document.body.innerText}catch(e){return 'ERRO '+e.message}},id);
  for(const line of txt.split(String.fromCharCode(10))){const m=BAD.exec(line);if(m)found.push(id+' | '+m[0]+' | '+line.trim().slice(0,110))}}
 const uniq=[...new Set(found)];
 if(process.argv.includes('--list')||uniq.length){console.log(uniq.length+' ocorrencias em '+ids.length+' telas');uniq.forEach(x=>console.log('  '+x))}
 assert.equal(uniq.length,0,'texto de desenvolvimento visivel: '+uniq.slice(0,8).join(' || '));
 assert.deepEqual(errs,[]);console.log('public-words: ok');
}finally{await br.close();srv.close()}
