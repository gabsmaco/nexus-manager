// Team palette (plan 100, item I), real browser: the club's variables are set on the page, change with the club, and the hero shows the accent bar; no gold accent.
//   NEXUS_BROWSER="<edge/chrome>" node tests/browser/team-palette.mjs dist
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {join,extname,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
const dist=resolve(process.argv[2]||'dist'),exe=process.env.NEXUS_BROWSER;
if(!exe){console.log('team-palette browser: sem NEXUS_BROWSER, pulado');process.exit(0)}
const {chromium}=await import(process.env.NEXUS_PLAYWRIGHT?pathToFileURL(resolve(process.env.NEXUS_PLAYWRIGHT)).href:'playwright-core');
const MIME={'.html':'text/html','.js':'text/javascript','.css':'text/css','.png':'image/png','.webp':'image/webp','.json':'application/json','.svg':'image/svg+xml'};
const srv=createServer(async(q,r)=>{try{const u=decodeURIComponent(q.url.split('?')[0]);const f=u==='/'?'/index.html':u;const b=await readFile(join(dist,f));r.writeHead(200,{'content-type':MIME[extname(f)]||'application/octet-stream'});r.end(b)}catch(e){r.writeHead(404);r.end()}});
await new Promise(ok=>srv.listen(0,'127.0.0.1',ok));
const base='http://127.0.0.1:'+srv.address().port+'/',br=await chromium.launch({executablePath:exe,headless:true}),errs=[];
try{
 const look=async club=>{const p=await (await br.newContext({viewport:{width:1280,height:800}})).newPage();p.on('pageerror',e=>errs.push(e.message));
  await p.goto(base+'?start='+encodeURIComponent(club)+'&tutorial=off',{waitUntil:'load'});await p.waitForSelector('#nav button[data-id="home"]');await p.waitForTimeout(400);
  const r=await p.evaluate(()=>{const cs=getComputedStyle(document.documentElement),u=document.querySelector('.v4-bug .us');return{acc:cs.getPropertyValue('--team-accent').trim(),fg:cs.getPropertyValue('--team-fg').trim(),bar:u?getComputedStyle(u).borderBottomColor:'',ratio:window.NexusTeamPalette.ratio(cs.getPropertyValue('--team-accent').trim(),'#100d0e'),gold:window.NexusTeamPalette.isGold(cs.getPropertyValue('--team-accent').trim()),mid:cs.getPropertyValue('--team-mid').trim(),tile:(document.querySelector('.v4-bug .us .tc')||{}).dataset?.tile||'',tileBg:u?getComputedStyle(u.querySelector('.tc')||u).backgroundColor:'',grad:u?getComputedStyle(u).backgroundImage:''}});await p.context().close();return r};
 const a=await look('LOUD'),b=await look('paiN Gaming'),c=await look('Vivo Keyd Stars');
 assert.equal(a.acc,'#2cff6b');assert.equal(a.mid.toLowerCase(),'#095526');assert.equal(a.tile,'tint');assert.equal(b.tile,'white');assert.match(a.grad,/linear-gradient/);assert.notEqual(a.acc,b.acc,'a paleta muda com o clube');
 for(const x of [a,b,c]){assert.ok(/^#[0-9a-f]{6}$/.test(x.acc)&&/^#[0-9a-f]{6}$/.test(x.fg));assert.ok(x.ratio>=4.5,'contraste '+x.ratio);assert.equal(x.gold,false);assert.ok(x.bar&&x.bar!=='rgba(0, 0, 0, 0)','barra do clube visível')}
 assert.deepEqual(errs,[]);console.log('team-palette browser: ok');
}finally{await br.close();srv.close()}
