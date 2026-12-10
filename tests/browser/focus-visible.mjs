// Keyboard focus is visible on every main screen (plan 095-G / 096-2): tabbing through Central, Elenco, Mercado, Partida, Ultimate, Salas and Configuracoes,
// every focused control shows SOME indicator (outline, shadow, border or background different from its unfocused look). Controls that bring their own indicator
// (tabs, cards) count as long as it is visible; the check compares computed styles, it does not require one specific look.
//   NEXUS_BROWSER="<edge/chrome>" node tests/browser/focus-visible.mjs dist
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {join,extname,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
const dist=resolve(process.argv[2]||'dist'),exe=process.env.NEXUS_BROWSER;
if(!exe){console.log('focus-visible: sem NEXUS_BROWSER, pulado');process.exit(0)}
const {chromium}=await import(process.env.NEXUS_PLAYWRIGHT?pathToFileURL(resolve(process.env.NEXUS_PLAYWRIGHT)).href:'playwright-core');
const MIME={'.html':'text/html','.js':'text/javascript','.css':'text/css','.png':'image/png','.webp':'image/webp','.json':'application/json','.svg':'image/svg+xml'};
const srv=createServer(async(q,r)=>{try{const u=decodeURIComponent(q.url.split('?')[0]);const f=u==='/'?'/index.html':u;const b=await readFile(join(dist,f));r.writeHead(200,{'content-type':MIME[extname(f)]||'application/octet-stream'});r.end(b)}catch(e){r.writeHead(404);r.end()}});
await new Promise(ok=>srv.listen(0,'127.0.0.1',ok));
const base='http://127.0.0.1:'+srv.address().port+'/',br=await chromium.launch({executablePath:exe,headless:true}),errs=[];
const SCREENS=['home','roster','market','pickban','cards','rooms','settings'];
try{
 const p=await (await br.newContext({viewport:{width:1280,height:800}})).newPage();p.on('pageerror',e=>errs.push(e.message));
 await p.goto(base+'?start=paiN%20Gaming&tutorial=off&terms=off',{waitUntil:'load'});await p.waitForSelector('#nav button[data-id="home"]');
 await p.evaluate(()=>{try{localStorage.setItem('dom-menu-all','1')}catch(e){}render()});
 if(process.env.FV_NEGATIVE)await p.addStyleTag({content:'*:focus,*:focus-visible{outline:none!important;box-shadow:none!important}'});// self-check: with every indicator removed the test must fail
 const bad=[];let total=0;
 for(const id of SCREENS){
  await p.evaluate(i=>{go(i);window.scrollTo(0,0)},id);await p.waitForTimeout(500);
  await p.evaluate(()=>document.activeElement&&document.activeElement.blur());
  const seen=new Set();
  for(let n=0;n<60;n++){
   await p.keyboard.press('Tab');
   const r=await p.evaluate(()=>{const e=document.activeElement;if(!e||e===document.body)return null;const sig=e.tagName+'|'+(e.id||'')+'|'+(e.dataset&&e.dataset.a||'')+'|'+(e.dataset&&e.dataset.id||'')+'|'+(e.className&&String(e.className).slice(0,30));
    const rc=e.getBoundingClientRect();if(!rc.width||!rc.height)return {sig,skip:true};
    const pick=cs=>[cs.outlineStyle,cs.outlineWidth,cs.outlineColor,cs.boxShadow,cs.borderTopColor,cs.borderBottomColor,cs.backgroundColor,cs.color,cs.textDecorationLine,cs.transform,cs.filter].join('|');
    const on=pick(getComputedStyle(e));const hasOutline=getComputedStyle(e).outlineStyle!=='none'&&parseFloat(getComputedStyle(e).outlineWidth)>0;
    const act=document.activeElement;act.blur();const off=pick(getComputedStyle(e));e.focus({preventScroll:true});
    return {sig,hasOutline,changed:on!==off}});
   if(!r||r.skip)continue;if(seen.has(r.sig))continue;seen.add(r.sig);total++;
   if(!r.hasOutline&&!r.changed)bad.push(id+': '+r.sig)}
 }
 assert.ok(total>40,'percorreu controles suficientes: '+total);
 assert.deepEqual(bad.slice(0,30),[],'controles sem indicador de foco ('+bad.length+' de '+total+')');
 assert.deepEqual(errs,[]);console.log('focus-visible: ok ('+total+' controles)');
}finally{await br.close();srv.close()}
