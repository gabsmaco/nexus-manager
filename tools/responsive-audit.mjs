// Global responsiveness audit (owner priority 2, CHATGPT-REVIEW 7368164796): serves dist/ locally, opens ONE headless
// browser, visits every nav view at 360/390/768/1024/1366/1920 px and 1366 px at 125% zoom, and reports horizontal
// overflow of the page plus the elements that cause it (outside their own horizontal scroll container).
//   node tools/responsive-audit.mjs [--json out.json] [--views home,roster] [--shots dir]
// Needs dist/ (node build.mjs) and playwright-core from live-demo/node_modules. Run tools/mem-guard.mjs first.
import http from 'node:http';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {existsSync} from 'node:fs';
import {join,normalize,extname,resolve,dirname} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
const root=resolve(dirname(fileURLToPath(import.meta.url)),'..'),dist=join(root,'dist');
export const SIZES=[{w:360,h:740},{w:390,h:844},{w:768,h:1024},{w:1024,h:768},{w:1366,h:768},{w:1920,h:1080},{w:1366,h:768,zoom:1.25}];
// Runs in the page: overflow of the document and the offending elements, ignoring content clipped by an ancestor that
// scrolls or clips horizontally (a table inside overflow-x:auto is fine; the page itself must not scroll sideways).
export function measure(){
 const W=document.documentElement.clientWidth,doc=document.documentElement.scrollWidth-W;
 const clipped=el=>{for(let p=el.parentElement;p&&p!==document.body;p=p.parentElement){const o=getComputedStyle(p).overflowX;if(o!=='visible')return true}return false};
 const name=el=>el.tagName.toLowerCase()+(el.id?'#'+el.id:'')+(el.classList.length?'.'+[...el.classList].slice(0,3).join('.'):'');
 const out=[];
 for(const el of document.body.querySelectorAll('*')){const r=el.getBoundingClientRect();if(!r.width||r.right<=W+1)continue;
  const cs=getComputedStyle(el);if(cs.position==='fixed'||cs.visibility==='hidden'||cs.display==='none')continue;if(clipped(el))continue;
  // report only the outermost offender of each branch
  if(out.some(o=>o.el.contains(el)))continue;out.push({el,sel:name(el),right:Math.round(r.right),width:Math.round(r.width)})}
 return {W,doc,offenders:out.slice(0,8).map(({sel,right,width})=>({sel,over:right-W,width}))};
}
export function summarize(rows){const bad=rows.filter(r=>r.doc>0);return {checked:rows.length,overflow:bad.length,worst:bad.sort((a,b)=>b.doc-a.doc).slice(0,15)}}
async function main(){
 const args=process.argv.slice(2),opt=k=>{const i=args.indexOf('--'+k);return i>=0?args[i+1]:null};
 if(!existsSync(join(dist,'index.html'))){console.error('dist/ não existe: rode node build.mjs');process.exit(2)}
 const {chromium}=await import(pathToFileURL(join(root,'live-demo/node_modules/playwright-core/index.mjs')).href).catch(()=>import('playwright-core'));
 const types={'.html':'text/html; charset=utf-8','.js':'text/javascript','.css':'text/css','.webp':'image/webp','.png':'image/png','.jpg':'image/jpeg','.json':'application/json','.svg':'image/svg+xml','.woff2':'font/woff2'};
 const server=http.createServer(async(q,r)=>{try{let p=decodeURIComponent(new URL(q.url,'http://x').pathname);if(p==='/')p='/index.html';const f=normalize(join(dist,p));if(!f.startsWith(normalize(dist)))throw 0;
  const b=await readFile(f);r.writeHead(200,{'content-type':types[extname(f)]||'application/octet-stream'});r.end(b)}catch{if(!r.headersSent)r.writeHead(404);r.end()}});
 await new Promise(ok=>server.listen(0,'127.0.0.1',ok));const url=`http://127.0.0.1:${server.address().port}/?start=paiN%20Gaming`;// explicit career (first run shows the club selector)
 const exe=[process.env.NEXUS_BROWSER,'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe','C:/Program Files/Microsoft/Edge/Application/msedge.exe','C:/Program Files/Google/Chrome/Application/chrome.exe'].find(p=>p&&existsSync(p));
 const browser=await chromium.launch({executablePath:exe,headless:true});const rows=[],errors=[];const shots=opt('shots');if(shots)await mkdir(shots,{recursive:true});
 try{for(const s of SIZES){
  // 125% zoom: the CSS viewport shrinks by the zoom factor and pixels get denser, like the browser's zoom.
  const z=s.zoom||1,ctx=await browser.newContext({viewport:{width:Math.round(s.w/z),height:Math.round(s.h/z)},deviceScaleFactor:z});
  const page=await ctx.newPage();page.on('pageerror',e=>errors.push(e.message));await page.goto(url,{waitUntil:'load'});await page.waitForSelector('#nav button[data-id]',{state:'attached'});
  const ids=await page.$$eval('#nav button[data-id]',b=>b.map(x=>x.dataset.id));const want=opt('views')?.split(',');
  for(const id of ids.filter(i=>!want||want.includes(i))){await page.evaluate(i=>document.querySelector(`#nav button[data-id="${i}"]`).click(),id);await page.waitForTimeout(400);
   const m=await page.evaluate(measure);const label=`${s.w}${z!==1?'@'+z*100+'%':''}`;rows.push({size:label,view:id,...m});
   if(shots&&(m.doc>0||args.includes("--shots-all")))await page.screenshot({path:join(shots,`${label}-${id}.png`)})}
  await ctx.close()}}
 finally{await browser.close();server.close()}
 const sum=summarize(rows);sum.pageErrors=[...new Set(errors)].slice(0,5);
 if(opt('json'))await writeFile(opt('json'),JSON.stringify({rows,...sum},null,1));
 console.log(`telas verificadas: ${sum.checked}; com barra horizontal: ${sum.overflow}`);
 for(const r of sum.worst)console.log(`${r.size.padEnd(9)} ${r.view.padEnd(9)} +${r.doc}px  ${r.offenders.map(o=>o.sel+' +'+o.over).join(', ')}`);
 if(sum.pageErrors.length)console.log('erros na página:',sum.pageErrors.join(' | '));
 process.exitCode=sum.overflow?1:0;
}
if(process.argv[1]===fileURLToPath(import.meta.url))await main();
