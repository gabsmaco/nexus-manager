// Before/after screenshots for visual-neutral refactors (design tokens, CSS consolidation).
//   node tools/visual-diff.mjs capture <dir> [--width 1366]   full-page shots of the static views, animations off,
//                                                             Data Dragon blocked (offline-stable)
//   node tools/visual-diff.mjs compare <dirA> <dirB>         pixel diff per view: count, bounding box, max channel delta
// Needs dist/ and playwright-core from live-demo/node_modules. ONE headless browser. Run tools/mem-guard.mjs first.
import http from 'node:http';
import {readFile,mkdir,readdir} from 'node:fs/promises';
import {existsSync} from 'node:fs';
import {join,normalize,extname,resolve,dirname} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
const root=resolve(dirname(fileURLToPath(import.meta.url)),'..'),dist=join(root,'dist');
export const NOISE_PX=20;
export const VIEWS=['home','roster','market','crew','sponsors','staff','pickban','league','cards','settings','inbox'];
const exe=()=>[process.env.NEXUS_BROWSER,'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe','C:/Program Files/Microsoft/Edge/Application/msedge.exe','C:/Program Files/Google/Chrome/Application/chrome.exe','/usr/bin/chromium','/usr/bin/google-chrome'].find(p=>p&&existsSync(p));
const pw=()=>import(pathToFileURL(join(root,'live-demo/node_modules/playwright-core/index.mjs')).href).catch(()=>import('playwright-core'));
// Runs in the page: pixel diff of two PNG data URLs.
export async function diffInPage([a,c]){const ld=s=>new Promise(r=>{const i=new Image();i.onload=()=>r(i);i.src=s});const [x,y]=await Promise.all([ld(a),ld(c)]);
 if(x.width!==y.width||x.height!==y.height)return {size:[x.width,x.height,y.width,y.height],n:-1};
 const cv=new OffscreenCanvas(x.width,x.height),g=cv.getContext('2d');g.drawImage(x,0,0);const A=g.getImageData(0,0,x.width,x.height).data;g.clearRect(0,0,x.width,x.height);g.drawImage(y,0,0);const B=g.getImageData(0,0,x.width,x.height).data;
 let n=0,x0=1e9,y0=1e9,x1=-1,y1=-1,max=0;for(let i=0;i<A.length;i+=4){const d=Math.max(Math.abs(A[i]-B[i]),Math.abs(A[i+1]-B[i+1]),Math.abs(A[i+2]-B[i+2]));if(d){n++;const px=(i/4)%x.width,py=(i/4-px)/x.width;if(px<x0)x0=px;if(py<y0)y0=py;if(px>x1)x1=px;if(py>y1)y1=py;if(d>max)max=d}}
 return {n,box:n?[x0,y0,x1,y1]:null,max}}
async function capture(out,width){
 if(!existsSync(join(dist,'index.html'))){console.error('dist/ não existe: rode node build.mjs');process.exit(2)}
 await mkdir(out,{recursive:true});const {chromium}=await pw();
 const types={'.html':'text/html; charset=utf-8','.js':'text/javascript','.css':'text/css','.webp':'image/webp','.png':'image/png','.jpg':'image/jpeg','.json':'application/json','.svg':'image/svg+xml'};
 const s=http.createServer(async(q,r)=>{try{let p=decodeURIComponent(new URL(q.url,'http://x').pathname);if(p==='/')p='/index.html';const f=normalize(join(dist,p));if(!f.startsWith(normalize(dist)))throw 0;const b=await readFile(f);r.writeHead(200,{'content-type':types[extname(f)]||'application/octet-stream'});r.end(b)}catch{if(!r.headersSent)r.writeHead(404);r.end()}});
 await new Promise(o=>s.listen(0,'127.0.0.1',o));const b=await chromium.launch({executablePath:exe(),headless:true});
 try{const p=await b.newPage({viewport:{width,height:900},reducedMotion:'reduce'});await p.route(/ddragon\.leagueoflegends\.com/,r=>r.abort());if(p.clock?.setFixedTime)await p.clock.setFixedTime(new Date('2026-12-03T12:00:00Z'));// save timestamps and clocks render the same in every capture
  await p.goto(`http://127.0.0.1:${s.address().port}/?start=paiN%20Gaming`);await p.waitForSelector('#nav button[data-id]',{state:'attached'});
  await p.addStyleTag({content:'*,*::before,*::after{animation:none!important;transition:none!important;caret-color:transparent!important}'});
  for(const id of VIEWS){const ok=await p.evaluate(i=>{const e=document.querySelector(`#nav button[data-id="${i}"]`);if(e)e.click();return !!e},id);if(!ok)continue;await p.waitForTimeout(500);await p.screenshot({path:join(out,id+'.png'),fullPage:true})}}
 finally{await b.close();s.close()}console.log('capturas em',out)}
async function compare(a,c){const {chromium}=await pw(),b=await chromium.launch({executablePath:exe(),headless:true}),p=await b.newPage();let changed=0;
 try{for(const f of (await readdir(c)).filter(x=>x.endsWith('.png')&&!existsSync(join(a,x)))){console.log(f.padEnd(14),'tela nova, ausente em',a);changed++}// both directions
  for(const f of (await readdir(a)).filter(x=>x.endsWith('.png'))){if(!existsSync(join(c,f))){console.log(f.padEnd(14),'ausente em',c);changed++;continue}
  const d=await p.evaluate(diffInPage,['data:image/png;base64,'+(await readFile(join(a,f))).toString('base64'),'data:image/png;base64,'+(await readFile(join(c,f))).toString('base64')]);
  /* rounding noise = tiny delta AND tiny area (5 px observed); a wide 1/255 shift is a change */const noise=d.n>0&&d.max<=1&&d.n<=NOISE_PX;if(d.n&&!noise)changed++;console.log(f.padEnd(14),d.n<0?'tamanho diferente '+d.size.join('x'):d.n?`${d.n} px diferentes, caixa ${d.box.join(',')}, delta máx ${d.max}/255${noise?' (ruído de arredondamento, ignorado)':''}`:'idêntica')}}
 finally{await b.close()}process.exitCode=changed?1:0}
if(process.argv[1]===fileURLToPath(import.meta.url)){const [cmd,x,y]=process.argv.slice(2),i=process.argv.indexOf('--width'),w=i>0?Number(process.argv[i+1]):1366;
 if(cmd==='capture'&&x)await capture(x,w);else if(cmd==='compare'&&x&&y)await compare(x,y);else{console.log('Uso: node tools/visual-diff.mjs capture <dir> [--width N] | compare <dirA> <dirB>');process.exitCode=2}}
