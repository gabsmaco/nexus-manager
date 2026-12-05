// Permanent visual gate (CHATGPT-REVIEW 7367335257): per nav view, how many images are real and loaded, how many are
// broken, and how many places show a dignified fallback (initials, "sem retrato autorizado", vacant slot) instead of a
// portrait. Nothing is invented: a missing portrait must be a labelled fallback, never a broken image or a fake face.
//   node tools/visual-gate.mjs [--json out.json] [--views home,roster] [--width 1366]
// Needs dist/ (node build.mjs) and playwright-core from live-demo/node_modules. Run tools/mem-guard.mjs first.
// Exit 1 when any image of the site itself (photos/, logos/, local files) is broken. Champion art comes from Riot's Data
// Dragon CDN and is reported apart: offline it is "externo indisponível", not a site defect.
import http from 'node:http';
import {readFile,writeFile} from 'node:fs/promises';
import {existsSync} from 'node:fs';
import {join,normalize,extname,resolve,dirname} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
const root=resolve(dirname(fileURLToPath(import.meta.url)),'..'),dist=join(root,'dist');

export const kindOf=src=>{const s=String(src||'');if(/ddragon\.leagueoflegends\.com/.test(s))return 'campeao';if(/(^|\/)photos\//.test(s))return 'foto';if(/(^|\/)logos\//.test(s))return 'escudo';if(/^data:/.test(s))return 'embutida';return /^https?:/.test(s)&&!/127\.0\.0\.1/.test(s)?'externa':'local'};
// Runs in the page (kindOf is passed as source text).
export function inventory(kindSrc){const kindOf=new Function('return '+kindSrc)();const out={imgs:{},broken:[],fallbacks:{}};
 for(const i of document.querySelectorAll('img')){const r=i.getBoundingClientRect(),cs=getComputedStyle(i);if(cs.display==='none'||!i.getAttribute('src'))continue;
  const k=kindOf(i.currentSrc||i.src),o=out.imgs[k]=out.imgs[k]||{ok:0,broken:0,pending:0};
  if(!i.complete)o.pending++;else if(i.naturalWidth>0)o.ok++;else{o.broken++;if(out.broken.length<10)out.broken.push(k+': '+(i.getAttribute('src')||'').slice(0,80))}void r}
 // CSS backgrounds (portrait cards, crests): counted as loaded when present; their failures cannot be observed here
 const bg={};for(const el of document.body.querySelectorAll('*')){const b=getComputedStyle(el).backgroundImage;if(!b||b==='none'||!b.includes('url('))continue;for(const m of b.matchAll(/url\("?([^")]+)/g)){const k=kindOf(m[1]);bg[k]=(bg[k]||0)+1}}out.backgrounds=bg;
 for(const el of document.querySelectorAll('[class*="nophoto"],.failed,.vacant,.ghost,svg.crest')){const c=[...el.classList].find(x=>/nophoto|failed|vacant|ghost|crest/.test(x))||'outro';out.fallbacks[c]=(out.fallbacks[c]||0)+1}
 for(const f of window.NEXUS_PHOTO_FAIL||[]){const k=kindOf(f);out.imgs[k]=out.imgs[k]||{ok:0,broken:0,pending:0};out.imgs[k].broken++;if(out.broken.length<10)out.broken.push(k+' (trocada por iniciais): '+String(f).slice(0,80))}
 window.NEXUS_PHOTO_FAIL=[];return out}
export function summarize(rows){const tot={},fb={};let siteBroken=0;
 for(const r of rows){for(const [k,v] of Object.entries(r.imgs)){const t=tot[k]=tot[k]||{ok:0,broken:0,pending:0};t.ok+=v.ok;t.broken+=v.broken;t.pending+=v.pending;if(k!=='campeao'&&k!=='externa')siteBroken+=v.broken}
  for(const [k,v] of Object.entries(r.fallbacks))fb[k]=(fb[k]||0)+v}
 return {views:rows.length,totals:tot,fallbacks:fb,siteBroken}}

async function main(){
 const args=process.argv.slice(2),opt=k=>{const i=args.indexOf('--'+k);return i>=0?args[i+1]:null};
 if(!existsSync(join(dist,'index.html'))){console.error('dist/ não existe: rode node build.mjs');process.exit(2)}
 const {chromium}=await import(pathToFileURL(join(root,'live-demo/node_modules/playwright-core/index.mjs')).href).catch(()=>import('playwright-core'));
 const types={'.html':'text/html; charset=utf-8','.js':'text/javascript','.css':'text/css','.webp':'image/webp','.png':'image/png','.jpg':'image/jpeg','.json':'application/json','.svg':'image/svg+xml','.woff2':'font/woff2'};
 const server=http.createServer(async(q,r)=>{try{let p=decodeURIComponent(new URL(q.url,'http://x').pathname);if(p==='/')p='/index.html';const f=normalize(join(dist,p));if(!f.startsWith(normalize(dist)))throw 0;
  const b=await readFile(f);r.writeHead(200,{'content-type':types[extname(f)]||'application/octet-stream'});r.end(b)}catch{if(!r.headersSent)r.writeHead(404);r.end()}});
 await new Promise(ok=>server.listen(0,'127.0.0.1',ok));const url=`http://127.0.0.1:${server.address().port}/?start=paiN%20Gaming`;// explicit career (first run shows the club selector)
 const exe=[process.env.NEXUS_BROWSER,'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe','C:/Program Files/Microsoft/Edge/Application/msedge.exe','C:/Program Files/Google/Chrome/Application/chrome.exe'].find(p=>p&&existsSync(p));
 const browser=await chromium.launch({executablePath:exe,headless:true});const rows=[],W=Number(opt('width'))||1366;
 try{const ctx=await browser.newContext({viewport:{width:W,height:900}}),page=await ctx.newPage();await page.goto(url,{waitUntil:'load'});await page.waitForSelector('#nav button[data-id]',{state:'attached'});
  const ids=await page.$$eval('#nav button[data-id]',b=>b.map(x=>x.dataset.id)),want=opt('views')?.split(',');
  for(const id of ids.filter(i=>!want||want.includes(i))){await page.evaluate(i=>{window.NEXUS_PHOTO_FAIL=[];document.querySelector(`#nav button[data-id="${i}"]`).click()},id);
   await page.evaluate(()=>document.querySelectorAll('img[loading="lazy"]').forEach(i=>i.loading='eager'));
   await page.waitForLoadState('networkidle',{timeout:8000}).catch(()=>{});await page.waitForTimeout(300);
   rows.push({view:id,...await page.evaluate(inventory,kindOf.toString())})}
  await ctx.close()}finally{await browser.close();server.close()}
 const sum=summarize(rows);if(opt('json'))await writeFile(opt('json'),JSON.stringify({width:W,rows,...sum},null,1));
 const f=o=>Object.entries(o).map(([k,v])=>`${k} ${v.ok} ok/${v.broken} quebradas${v.pending?'/'+v.pending+' pendentes':''}`).join(' · ')||'nenhuma';
 for(const r of rows)console.log(`${r.view.padEnd(10)} ${f(r.imgs)}${Object.keys(r.backgrounds||{}).length?' | fundos CSS: '+Object.entries(r.backgrounds).map(([k,v])=>k+' '+v).join(', '):''}${Object.keys(r.fallbacks).length?' | substitutos: '+Object.entries(r.fallbacks).map(([k,v])=>k+' '+v).join(', '):''}${r.broken.length?'\n           quebradas: '+r.broken.join('; '):''}`);
 console.log(`total: ${f(sum.totals)} | substitutos dignos: ${Object.entries(sum.fallbacks).map(([k,v])=>k+' '+v).join(', ')||'0'} | quebradas do próprio site: ${sum.siteBroken}`);
 process.exitCode=sum.siteBroken?1:0}
if(process.argv[1]===fileURLToPath(import.meta.url))await main();
