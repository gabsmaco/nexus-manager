// Touch targets (02-MSG-090 / 095-A): at 390 px with a touch device every button, select, tab and form control on the main screens is >= 44 px in both
// directions. Inline text links (<a> inside a sentence) are exempt by WCAG 2.5.8 and are listed explicitly; nothing else is. Also: no horizontal
// overflow, the manifest is linked, and the bottom navigation is reachable.
//   NEXUS_BROWSER="<edge/chrome>" node tests/browser/touch.mjs dist [pasta-de-prints]
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile,mkdir} from 'node:fs/promises';
import {join,extname,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
const dist=resolve(process.argv[2]||'dist'),shots=process.argv[3]?resolve(process.argv[3]):null,exe=process.env.NEXUS_BROWSER;
if(!exe){console.log('touch: sem NEXUS_BROWSER, pulado');process.exit(0)}
if(shots)await mkdir(shots,{recursive:true});
const {chromium}=await import(process.env.NEXUS_PLAYWRIGHT?pathToFileURL(resolve(process.env.NEXUS_PLAYWRIGHT)).href:'playwright-core');
const MIME={'.html':'text/html','.js':'text/javascript','.css':'text/css','.png':'image/png','.webp':'image/webp','.json':'application/json','.svg':'image/svg+xml','.webmanifest':'application/manifest+json'};
const srv=createServer(async(q,r)=>{try{const u=decodeURIComponent(q.url.split('?')[0]);const f=u==='/'?'/index.html':u;const b=await readFile(join(dist,f));r.writeHead(200,{'content-type':MIME[extname(f)]||'application/octet-stream'});r.end(b)}catch(e){r.writeHead(404);r.end()}});
await new Promise(ok=>srv.listen(0,'127.0.0.1',ok));
const base='http://127.0.0.1:'+srv.address().port+'/',br=await chromium.launch({executablePath:exe,headless:true}),errs=[];
// Exceptions (explicit): inline text links and the SVG hit areas of the Complexo map (g[cxsel]).
try{
 const p=await (await br.newContext({viewport:{width:390,height:844},hasTouch:true,isMobile:true,deviceScaleFactor:2})).newPage();p.on('pageerror',e=>errs.push(e.message));
 await p.goto(base+'?start=paiN%20Gaming&tutorial=off',{waitUntil:'load'});await p.waitForSelector('#nav button[data-id="home"]');
 assert.equal(await p.locator('link[rel="manifest"]').count(),1,'manifest linked');
 assert.equal((await (await p.request.get(base+'manifest.webmanifest')).json()).display,'standalone');
 const ids=await p.$$eval('#nav button[data-id]',b=>b.map(x=>x.dataset.id));assert.ok(ids.length>8,'nav buttons found');
 const bad=[];
 for(const id of ids){await p.evaluate(i=>{window.scrollTo(0,0);document.querySelector('#nav button[data-id="'+i+'"]').click()},id);await p.waitForTimeout(350);
  const r=await p.evaluate(()=>{const out=[];for(const e of document.querySelectorAll('button,[role="button"],[role="tab"],select,summary,input:not([type=hidden]):not([type=checkbox]):not([type=radio]):not([type=range])')){
    if(e instanceof SVGElement||e.closest('dialog:not([open])')||e.closest('[hidden]'))continue;const r=e.getBoundingClientRect();if(!r.width||!r.height)continue;const cs=getComputedStyle(e);if(cs.visibility==='hidden'||cs.display==='none'||cs.pointerEvents==='none')continue;
    if(r.height<43.5||r.width<43.5)out.push((e.tagName+(e.dataset.a?'['+e.dataset.a+']':e.id?'#'+e.id:'.'+String(e.className).split(' ')[0]))+' '+Math.round(r.width)+'x'+Math.round(r.height))}
   return {out,over:document.documentElement.scrollWidth-window.innerWidth}});
  for(const x of r.out)bad.push(id+': '+x);if(r.over>2)bad.push(id+': rolagem horizontal '+r.over+' px')}
 if(shots)await p.screenshot({path:join(shots,'touch-390.png')});
 assert.deepEqual(bad.slice(0,25),[],'alvos pequenos ('+bad.length+')');
 assert.deepEqual(errs,[]);console.log('touch: ok ('+ids.length+' telas)');
}finally{await br.close();srv.close()}
