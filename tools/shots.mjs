// Clean screenshots of nav views (no demo overlay), for visual review and the capture pack.
//   node tools/shots.mjs --out <dir> [--views home,league] [--size 1280x720] [--team "paiN Gaming"]
// Serves dist/ on 127.0.0.1 (random port), fresh browser context (isolated storage), one view per shot.
import http from 'node:http';
import {readFile,mkdir} from 'node:fs/promises';
import {join,normalize,extname,resolve,dirname} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
const root=resolve(dirname(fileURLToPath(import.meta.url)),'..'),dist=join(root,'dist');
const arg=(k,d)=>{const i=process.argv.indexOf(k);return i>0?process.argv[i+1]:d};
const out=resolve(arg('--out','shots')),views=arg('--views','home,league,crew,roster,market,cards,pickban,arena').split(','),[W,H]=arg('--size','1280x720').split('x').map(Number),team=arg('--team','paiN Gaming');
const types={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css','.webp':'image/webp','.png':'image/png','.jpg':'image/jpeg','.svg':'image/svg+xml','.json':'application/json'};
const srv=http.createServer(async(q,r)=>{try{let p=decodeURIComponent(new URL(q.url,'http://x').pathname);if(p==='/')p='/index.html';const f=normalize(join(dist,p));if(!f.startsWith(normalize(dist)))throw 0;
 const b=await readFile(f);r.writeHead(200,{'content-type':types[extname(f)]||'application/octet-stream'});r.end(b)}catch{r.writeHead(404);r.end()}});
await new Promise(ok=>srv.listen(0,'127.0.0.1',ok));
const {chromium}=await import(pathToFileURL(join(root,'live-demo','node_modules','playwright-core','index.mjs')).href);
const browser=await chromium.launch({executablePath:process.env.NEXUS_BROWSER,headless:true});
try{
 await mkdir(out,{recursive:true});const ctx=await browser.newContext({viewport:{width:W,height:H}});const page=await ctx.newPage();
 await page.goto(`http://127.0.0.1:${srv.address().port}/?start=${encodeURIComponent(team)}`);
 await page.waitForFunction(()=>typeof s!=='undefined'&&s.team,null,{timeout:30000});
 for(const v of views){
  const b=page.locator(`#nav button[data-id="${v}"]`);if(!await b.count()){console.log('sem aba:',v);continue}
  await b.click();await page.waitForTimeout(700);await page.evaluate(()=>window.scrollTo(0,0));
  const f=join(out,`${v}-${W}x${H}.png`);await page.screenshot({path:f});console.log(f);
 }
}finally{await browser.close();srv.close()}
