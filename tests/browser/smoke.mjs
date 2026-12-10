// Browser smoke test (optional, not in CI yet). Usage:
//   npm i --no-save playwright-core && node build.mjs
//   NEXUS_BROWSER="C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe" node tests/browser/smoke.mjs dist <screenshots-dir>
// Serves dist/ locally, checks every screen on desktop and mobile, sponsor signing, persistence and console errors.
import {chromium} from 'playwright-core';
import http from 'node:http';import {readFile} from 'node:fs/promises';import {extname,join,normalize} from 'node:path';
const root=process.argv[2],out=process.argv[3];
const types={'.html':'text/html','.js':'text/javascript','.css':'text/css','.webp':'image/webp','.png':'image/png','.md':'text/plain'};
const srv=http.createServer(async(q,r)=>{try{let p=decodeURIComponent(new URL(q.url,'http://x').pathname);if(p==='/')p='/index.html';const f=normalize(join(root,p));if(!f.startsWith(normalize(root)))throw 0;const b=await readFile(f);r.writeHead(200,{'content-type':types[extname(f)]||'application/octet-stream'});r.end(b)}catch{r.writeHead(404);r.end()}}).listen(0);
const port=srv.address().port;
const browser=await chromium.launch({executablePath:process.env.NEXUS_BROWSER||undefined,headless:true});
const errors=[];const results={};
for(const [name,vp] of [['desktop',{width:1440,height:900}],['mobile',{width:390,height:844}]]){
 const page=await browser.newPage({viewport:vp});
 page.on('pageerror',e=>errors.push(name+': '+e.message));page.on('console',m=>{if(m.type()==='error')errors.push(name+' console: '+m.text())});page.on('response',r=>{if(r.status()>=400)errors.push(name+' '+r.status()+' '+r.url())});
 await page.goto(`http://localhost:${port}/?start=paiN%20Gaming`,{waitUntil:'load'});
 await page.waitForSelector('#nav button',{state:'attached'});
 // secondary items sit behind 'Mais' and the whole menu is collapsed on phones
 const nav=async id=>{const sel=`#nav button[data-id="${id}"]`;if(!await page.isVisible(sel)&&await page.isVisible('[data-a="menumore"]'))await page.click('[data-a="menumore"]');if(await page.isVisible(sel))await page.click(sel);else await page.evaluate(x=>go(x),id)};
 const navs=await page.$$eval('#nav button',b=>b.map(x=>x.textContent.trim()));
 await nav('sponsors');
 await page.waitForSelector('.nx-deals');
 const offers=await page.$$eval('.nx-deal.offer',d=>d.length),rows=await page.$$eval('tbody tr',t=>t.length);
 await page.screenshot({path:`${out}/sponsors-${name}.png`,fullPage:true});
 const money0=await page.textContent('#wallet');
 await page.click('.nx-deal.offer button[data-a="spaccept"]');
 const active=await page.$$eval('.nx-deal:not(.offer)',d=>d.length),toast=await page.textContent('#toast');
 // Saved to localStorage and survives a reload.
 await page.reload({waitUntil:'load'});await page.click('button[data-id="sponsors"]');
 const afterReload=await page.$$eval('.nx-deal:not(.offer)',d=>d.length);
 // Other screens still render.
 const screens={};for(const id of ['home','roster','market','pickban','league','cards','settings']){await nav(id);screens[id]=(await page.textContent('#view')).length}
 await nav('home');await page.screenshot({path:`${out}/home-${name}.png`});
 results[name]={navs,offers,rows,money0,active,toast,afterReload,screens};
 await page.close();
}
await browser.close();srv.close();
console.log(JSON.stringify({results,errors},null,1));
