// DOM Development Monitor (CHATGPT-REVIEW 7365444248): read-only status of the development cycle, separate from the game.
//   node tools/monitor/server.mjs [--port 8787]
// Binds 127.0.0.1 only. Another address (e.g. a Tailscale IP) needs NEXUS_MONITOR_HOST AND the owner's specific approval
// (see docs/ops/MONITOR.md): never port forwarding, never public. Every /api call needs the token stored in
// .cache/monitor-token (git-ignored, created on first run); the page gets it once via #t=... and keeps it in sessionStorage.
// No command execution, no raw logs, no secrets: commit subjects and short sanitised strings only. Zero dependencies.
import http from 'node:http';
import os from 'node:os';
import {readFileSync,writeFileSync,existsSync,mkdirSync,readdirSync,statSync,statfsSync} from 'node:fs';
import {randomBytes,timingSafeEqual} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
const ROOT=fileURLToPath(new URL('../..',import.meta.url)),CACHE=ROOT+'.cache/';
export const STALE_MS={heartbeat:30*60e3,tests:24*3600e3,system:5*60e3};
// Strip anything that looks like a credential, a token, an e-mail or a phone number; cap length.
export function sanitize(v,max=200){
 return String(v??'').replace(/gh[pousr]_[A-Za-z0-9]{20,}/g,'[oculto]').replace(/\b[A-Za-z0-9_-]{32,}\b/g,'[oculto]').replace(/[\w.+-]+@[\w-]+\.[\w.]+/g,'[oculto]').replace(/\+?\d[\d\s().-]{8,}\d/g,'[oculto]').slice(0,max);
}
export function freshness(at,limit,now=Date.now()){const t=Date.parse(at||'');if(!Number.isFinite(t))return 'sem dado';return now-t>limit?'antigo':'atual'}
export function tokenOk(given,real){const a=Buffer.from(String(given||'')),b=Buffer.from(String(real||''));return b.length>=32&&a.length===b.length&&timingSafeEqual(a,b)}
export function loadToken(dir=CACHE){mkdirSync(dir,{recursive:true});const f=dir+'monitor-token';if(!existsSync(f))writeFileSync(f,randomBytes(24).toString('hex'),{mode:0o600});return readFileSync(f,'utf8').trim()}
const readJSON=f=>{try{return JSON.parse(readFileSync(f,'utf8'))}catch{return null}};
const git=(...a)=>{try{return execFileSync('git',a,{cwd:ROOT,encoding:'utf8',timeout:5000}).trim()}catch{return ''}};
let cpuPrev=os.cpus().map(c=>c.times);
function cpuPct(){const now=os.cpus().map(c=>c.times);let idle=0,total=0;now.forEach((t,i)=>{const p=cpuPrev[i]||t;for(const k in t){const d=t[k]-p[k];total+=d;if(k==='idle')idle+=d}});cpuPrev=now;return total>0?Math.round(100*(1-idle/total)):null}
let paging={value:null,at:null};
async function refreshPaging(){try{const {pagingRate}=await import('../mem-guard.mjs');paging={value:pagingRate(),at:new Date().toISOString()}}catch{}}
export function status(root=ROOT){
 const hb=readJSON(root+'.cache/heartbeat.json'),rg=readJSON(root+'.cache/regress.json');
 let demo=null;try{const dirs=readdirSync(root+'live-demo/reports').filter(d=>/^\d{4}-/.test(d)).sort();const last=dirs.at(-1);if(last){const md=readFileSync(root+'live-demo/reports/'+last+'/report.md','utf8');const rows=md.split('\n').filter(l=>/^\| .+ \| \d+ \| \d+ \|/.test(l)).map(l=>l.split('|').map(x=>x.trim()));demo={at:statSync(root+'live-demo/reports/'+last).mtime.toISOString(),passed:rows.length?rows.filter(r=>r[3]==='0').length:null,total:rows.length||null}}}catch{}
 let disk=null;try{const s=statfsSync(root);disk={freeGB:+(s.bavail*s.bsize/2**30).toFixed(1),totalGB:+(s.blocks*s.bsize/2**30).toFixed(1)}}catch{}
 const now=new Date().toISOString();
 return {
  generated:now,
  repo:{branch:sanitize(git('rev-parse','--abbrev-ref','HEAD'),60),head:sanitize(git('rev-parse','--short','HEAD'),12),commits:git('log','-6','--format=%h%x09%cI%x09%s').split('\n').filter(Boolean).map(l=>{const [h,at,s]=l.split('\t');return {hash:sanitize(h,12),at,subject:sanitize(s,120)}})},
  heartbeat:hb?{state:sanitize(hb.state,20),task:sanitize(hb.task),cycle:hb.cycle??null,next:(Array.isArray(hb.next)?hb.next:[]).slice(0,5).map(x=>sanitize(x,120)),at:hb.at,fresh:freshness(hb.at,STALE_MS.heartbeat)}:{fresh:'sem dado'},
  tests:rg?{ok:rg.ok===true,count:Array.isArray(rg.tests)?rg.tests.length:null,totalMs:rg.totalMs??null,at:rg.at,fresh:freshness(rg.at,STALE_MS.tests),slowest:(rg.tests||[]).slice().sort((a,b)=>b.ms-a.ms).slice(0,3).map(t=>({test:sanitize(t.test,60),ms:t.ms}))}:{fresh:'sem dado'},
  liveDemo:demo,
  system:{at:now,cpuPct:cpuPct(),ramFreeGB:+(os.freemem()/2**30).toFixed(2),ramTotalGB:+(os.totalmem()/2**30).toFixed(2),floorGB:1,pagingPerSec:paging.value,pagingAt:paging.at,disk},
  quotas:{tokens:'indisponível',context:'indisponível',usage:'indisponível'}
 };
}
const PAGE=readFileSync(new URL('./index.html',import.meta.url),'utf8'),MANIFEST=readFileSync(new URL('./manifest.webmanifest',import.meta.url),'utf8');
export function createServer(token){
 return http.createServer((req,res)=>{
  const url=new URL(req.url,'http://x'),sec={'X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','Cache-Control':'no-store','X-Frame-Options':'DENY','Content-Security-Policy':"default-src 'self'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; connect-src 'self'"};
  if(req.method!=='GET'){res.writeHead(405,sec).end();return}
  if(url.pathname==='/'){res.writeHead(200,{...sec,'Content-Type':'text/html; charset=utf-8'}).end(PAGE);return}
  if(url.pathname==='/manifest.webmanifest'){res.writeHead(200,{...sec,'Content-Type':'application/manifest+json'}).end(MANIFEST);return}
  if(url.pathname==='/api/status'){const auth=(req.headers.authorization||'').replace(/^Bearer\s+/i,'');
   if(!tokenOk(auth,token)){res.writeHead(401,{...sec,'Content-Type':'application/json'}).end('{"error":"não autorizado"}');return}
   res.writeHead(200,{...sec,'Content-Type':'application/json; charset=utf-8'}).end(JSON.stringify(status()));return}
  res.writeHead(404,sec).end();
 });
}
if(process.argv[1]===fileURLToPath(import.meta.url)){
 const i=process.argv.indexOf('--port'),port=i>0?+process.argv[i+1]:8787,host=process.env.NEXUS_MONITOR_HOST||'127.0.0.1',token=loadToken();
 refreshPaging();setInterval(refreshPaging,60e3).unref();
 createServer(token).listen(port,host,()=>console.log(`DOM Development Monitor em http://${host}:${port}/  (abra uma vez com #t=<token de .cache/monitor-token>; somente leitura)`));
}
