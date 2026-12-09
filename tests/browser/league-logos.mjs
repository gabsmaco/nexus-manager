// Real-browser proof for ui-leaguelogos.js: a league name that is exactly the whole text gets its logo (when the file is hosted),
// LCS never does (the PandaScore image for it is another league's), and with the switch off nothing is added.
//   NEXUS_BROWSER="<edge/chrome>" node tests/browser/league-logos.mjs dist
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {join,extname,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
const dist=resolve(process.argv[2]||'dist'),exe=process.env.NEXUS_BROWSER;
if(!exe){console.log('league-logos: sem NEXUS_BROWSER, pulado');process.exit(0)}
const {chromium}=await import(process.env.NEXUS_PLAYWRIGHT?pathToFileURL(resolve(process.env.NEXUS_PLAYWRIGHT)).href:'playwright-core');
const MIME={'.html':'text/html','.js':'text/javascript','.css':'text/css','.png':'image/png','.webp':'image/webp','.json':'application/json'};
const srv=createServer(async(q,r)=>{try{const u=decodeURIComponent(q.url.split('?')[0]);const f=join(dist,u==='/'?'index.html':u);
 if(!resolve(f).startsWith(dist)){r.writeHead(403);return r.end()}
 const b=await readFile(f);r.writeHead(200,{'content-type':MIME[extname(f)]||'application/octet-stream'});r.end(b)}catch(e){r.writeHead(404);r.end()}});
await new Promise(ok=>srv.listen(0,'127.0.0.1',ok));
const url='http://127.0.0.1:'+srv.address().port+'/';
const br=await chromium.launch({executablePath:exe,headless:true});
try{
 const p=await (await br.newContext()).newPage();
 await p.goto(url,{waitUntil:'load'});await p.waitForTimeout(1500);
 const probe=async()=>p.evaluate(async()=>{
  const host=document.createElement('div');host.id='ll-probe';
  host.innerHTML='<span id="a">CBLOL</span> <span id="b">LCK</span> <span id="c">LCS</span> <span id="d">Final do CBLOL de 2026 em Sao Paulo</span>';
  document.body.appendChild(host);await new Promise(r=>setTimeout(r,600));
  const has=id=>!!document.querySelector('#'+id+' img.ll-i');
  const ok=id=>{const i=document.querySelector('#'+id+' img.ll-i');return !!i&&i.complete&&i.naturalWidth>0};
  return {hosted:(window.NEXUS_HOSTED_MEDIA||[]).filter(x=>x.startsWith('logos/league-')).length,a:has('a'),aLoaded:ok('a'),b:has('b'),c:has('c'),d:has('d')}});
 const r=await probe();
 if(r.hosted<5){console.log('league-logos: sem logos/league-*.png neste build (a pasta logos/ nao vai ao Git), pulado');process.exit(0)}
 assert.equal(r.a,true,'CBLOL ganha logo');assert.equal(r.aLoaded,true,'a imagem do CBLOL carrega de verdade');
 assert.equal(r.b,true,'LCK ganha logo');
 assert.equal(r.c,false,'LCS nunca ganha logo (a imagem da PandaScore e de outra liga)');
 assert.equal(r.d,false,'texto longo que so cita a liga nao e alterado');
 await p.evaluate(()=>localStorage.setItem('nexus-leaguelogos','off'));await p.reload({waitUntil:'load'});await p.waitForTimeout(1200);
 const off=await probe();assert.equal(off.a,false,'com o interruptor desligado nada e adicionado');
 console.log('league-logos: ok');
}finally{await br.close();srv.close()}
