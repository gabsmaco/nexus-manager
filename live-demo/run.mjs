// NEXUS Live Demo — a visible browser plays the game like a person would.
// Local only: serves dist/ on 127.0.0.1, isolated browser context (test saves only), never touches production.
//
//   live-demo.cmd                      (Windows: build + install + run, visible, continuous)
//   node live-demo/run.mjs [--headless] [--cycles N] [--speed 2] [--ci] [--no-watch]
//
// --ci      headless, 1 cycle (a full season by default is too long: plays --matches games), exit code 1 on failure
// Controls in the page (bottom-right): Iniciar, Pausar, Continuar, velocidade, Reiniciar.
// While running, a rebuild of dist/ (node build.mjs) reloads the same tab and the test save continues.
import http from 'node:http';
import {readFile,stat,readdir,mkdir,writeFile} from 'node:fs/promises';
import {existsSync} from 'node:fs';
import {extname,join,normalize,dirname,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {execSync} from 'node:child_process';

const here=dirname(fileURLToPath(import.meta.url)),root=resolve(here,'..'),dist=join(root,'dist');
const args=process.argv.slice(2),flag=k=>args.includes('--'+k),opt=(k,d)=>{const i=args.indexOf('--'+k);return i>=0?args[i+1]:d};
const CAPTURE=flag('capture'),CI=flag('ci'),HEADLESS=CI||flag('headless'),WATCH=!CI&&!flag('no-watch');
const MAX_CYCLES=Number(opt('cycles',CI?1:Infinity)),MATCHES=Number(opt('matches',CI?4:Infinity));
const {chromium}=await import('playwright-core').catch(()=>{console.error('playwright-core não instalado. Rode: npm install --prefix live-demo');process.exit(2)});

/* ---------- Browser discovery (installed browsers only; nothing is downloaded) ---------- */
function browserPath(){
 const c=[process.env.NEXUS_BROWSER,
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe','C:/Program Files/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Google/Chrome/Application/chrome.exe',process.env.LOCALAPPDATA&&join(process.env.LOCALAPPDATA,'Google/Chrome/Application/chrome.exe'),
  '/usr/bin/google-chrome','/usr/bin/chromium','/usr/bin/chromium-browser','/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'];
 const p=c.find(x=>x&&existsSync(x));if(!p)throw Error('Nenhum Edge/Chrome encontrado. Defina NEXUS_BROWSER com o caminho do navegador.');return p;
}

/* ---------- Static server for dist/ ---------- */
if(!existsSync(join(dist,'index.html')))throw Error('dist/ não existe. Rode: node build.mjs');
const types={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css','.webp':'image/webp','.png':'image/png','.jpg':'image/jpeg','.json':'application/json','.md':'text/plain; charset=utf-8','.svg':'image/svg+xml'};
const server=http.createServer(async(q,r)=>{try{let p=decodeURIComponent(new URL(q.url,'http://x').pathname);if(p==='/')p='/index.html';
 if(p==='/favicon.ico'){r.writeHead(204);return r.end()}
 const f=normalize(join(dist,p));if(!f.startsWith(normalize(dist)))throw 0;const b=await readFile(f);
 r.writeHead(200,{'content-type':types[extname(f)]||'application/octet-stream','cache-control':'no-store'});r.end(b)}catch{r.writeHead(404);r.end()}});
await new Promise(ok=>server.listen(Number(opt('port',0)),'127.0.0.1',ok));
const URL_=`http://127.0.0.1:${server.address().port}/`;

/* ---------- Report ---------- */
const stamp=new Date().toISOString().replace(/[:.]/g,'-').slice(0,19),out=join(here,'reports',stamp);
await mkdir(join(out,'shots'),{recursive:true});
let commit='?';try{commit=execSync('git rev-parse --short HEAD',{cwd:root}).toString().trim()}catch{}
let tree=null;try{tree=(await import('../tools/regress.mjs')).currentTreeKey()}catch{}// exact code+data tree this run tested (private demo gate)
// --viewport 390x844 or 1366x768@1.25: plays the same scenario at that size and records horizontal overflow per step
const VP=(m=>m&&{w:+m[1],h:+m[2],z:m[3]?+m[3]:1})(String(opt('viewport','')).match(/^(\d+)x(\d+)(?:@([\d.]+))?$/));
const {measure:measureOverflow}=await import('../tools/responsive-audit.mjs');
const report={tree,overflow:[],started:new Date().toISOString(),commit,url:URL_,browser:'',headless:HEADLESS,capture:CAPTURE,builds:[],cycles:0,matches:0,seasons:0,steps:[],features:{},errors:[],perf:{}};
let shotN=0;
async function saveReport(){
 const f=Object.entries(report.features),pass=f.filter(([,v])=>v.fail===0).length;
 report.summary={features:f.length,passing:pass,failing:f.length-pass,steps:report.steps.length,errors:report.errors.length};
 await writeFile(join(out,'report.json'),JSON.stringify(report,null,1));
 const md=[`# NEXUS Live Demo — ${report.started}`,'',`Commit ${commit} · ${report.browser} · ${HEADLESS?'headless':'visível'} · ciclos ${report.cycles} · partidas ${report.matches} · temporadas concluídas ${report.seasons}`,'',
  '| Funcionalidade | Aprovado | Reprovado | Tempo médio (ms) | Último erro |','|---|---|---|---|---|',
  ...f.map(([k,v])=>`| ${k} | ${v.pass} | ${v.fail} | ${Math.round(v.ms/Math.max(1,v.pass+v.fail))} | ${(v.lastError||'').replace(/\|/g,'/').slice(0,120)} |`),
  '','## Erros da página',...(report.errors.slice(-40).map(e=>`- ${e.at} [${e.step}] ${e.text.slice(0,200)}`)),report.errors.length?'':'Nenhum.',
  '','## Desempenho',...Object.entries(report.perf).map(([k,v])=>`- ${k}: ${typeof v==='number'?Math.round(v):JSON.stringify(v)}`)].join('\n');
 await writeFile(join(out,'report.md'),md);
 await writeFile(join(here,'reports','latest.json'),JSON.stringify({dir:out,...report.summary,commit,updated:new Date().toISOString()}));
}

/* ---------- Controls shared with the page overlay ---------- */
const ctl={state:CI?'running':'idle',speed:Number(opt('speed',1)),restart:false,step:'',cycle:0};
class Restart extends Error{}
// headless/CI: nobody uses the control panel, and it sits bottom-right over the product (it covered the tutorial chip close button), so it is not drawn
// menu: show every page (the staged menu hides some), also in the extra browsers that the room steps open
const MENU_ALL=()=>{try{localStorage.setItem("dom-menu-all","1")}catch(e){}};
const HIDE_PANEL="(()=>{addEventListener('DOMContentLoaded',()=>{const st=document.createElement('style');st.textContent='#nx-demo{display:none!important}';document.head.appendChild(st)})})()";
const OVERLAY=`(()=>{const boot=()=>{if(window.__nxDemo)return;window.__nxDemo=1;
 const css=document.createElement('style');css.textContent=\`
 #nx-cursor{position:fixed;left:0;top:0;width:22px;height:22px;pointer-events:none;z-index:2147483647;transform:translate(-3px,-2px);transition:none}
 #nx-cursor svg{filter:drop-shadow(0 2px 3px #000a)}
 .nx-ripple{position:fixed;width:34px;height:34px;margin:-17px 0 0 -17px;border:2px solid #53e1c3;border-radius:50%;pointer-events:none;z-index:2147483646;animation:nxr .5s ease-out forwards}
 @keyframes nxr{from{transform:scale(.3);opacity:1}to{transform:scale(1.6);opacity:0}}
 #nx-demo{position:fixed;right:14px;bottom:14px;z-index:2147483645;background:#08130fef;border:1px solid #2a8f6f;border-radius:12px;padding:10px 12px;color:#e9eef9;font:12px/1.4 system-ui,sans-serif;width:300px;box-shadow:0 10px 30px #000a}
 #nx-demo.left{right:auto;left:14px}#nx-demo b{color:#53e1c3;letter-spacing:1px}#nx-demo .r{display:flex;gap:6px;flex-wrap:wrap;margin-top:7px}
 #nx-demo button{all:unset;cursor:pointer;background:#16302a;border:1px solid #2a8f6f;border-radius:7px;padding:4px 8px;font-weight:650}
 #nx-demo button.on{background:#53e1c3;color:#08130f}#nx-demo .s{color:#9fb3c8;margin-top:6px;white-space:pre-line;max-height:84px;overflow:hidden}\`;
 document.documentElement.appendChild(css);
 const c=document.createElement('div');c.id='nx-cursor';c.innerHTML='<svg width="22" height="22" viewBox="0 0 22 22"><path d="M2 2 L2 18 L7 13.5 L10.5 20.5 L13.5 19 L10 12 L17 12 Z" fill="#fff" stroke="#08130f" stroke-width="1.5"/></svg>';
 document.documentElement.appendChild(c);
 addEventListener('mousemove',e=>{c.style.left=e.clientX+'px';c.style.top=e.clientY+'px'},true);
 addEventListener('mousedown',e=>{const r=document.createElement('div');r.className='nx-ripple';r.style.left=e.clientX+'px';r.style.top=e.clientY+'px';document.documentElement.appendChild(r);setTimeout(()=>r.remove(),600)},true);
 const p=document.createElement('div');p.id='nx-demo';
 p.innerHTML='<b>◈ NEXUS LIVE DEMO</b> <small>save de teste · local</small><div class="r"><button data-c="start">▶ Iniciar</button><button data-c="pause">⏸ Pausar</button><button data-c="resume">⏵ Continuar</button><button data-c="restart">↺ Reiniciar</button></div><div class="r" id="nx-speed">'+[0.5,1,2,4].map(v=>'<button data-c="speed:'+v+'">'+v+'x</button>').join('')+'</div><div class="s" id="nx-status">aguardando…</div>';
 document.documentElement.appendChild(p);
 p.addEventListener('click',e=>{const b=e.target.closest('button');if(b&&window.nexusDemoCtl)window.nexusDemoCtl(b.dataset.c)});
 window.__nxStatus=(t,speed,state)=>{const s=document.getElementById('nx-status');if(s)s.textContent=t;p.querySelectorAll('#nx-speed button').forEach(b=>b.classList.toggle('on',b.dataset.c==='speed:'+speed));
  p.querySelectorAll('[data-c=start],[data-c=pause],[data-c=resume]').forEach(b=>b.classList.toggle('on',{start:'idle',pause:'paused',resume:'running'}[b.dataset.c]===state))};
};
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',boot);else boot();
})();`;

/* ---------- Browser session ---------- */
// RAM guard (permanent rule, CLAUDE.md): do not open a browser without a safe margin; never kill other processes.
{const {memStatus}=await import('../tools/mem-guard.mjs');const m=memStatus();console.log('memória livre',m.free,'GB de',m.total,'GB');if(!m.ok&&!process.env.NEXUS_IGNORE_MEM){console.error('Memória insuficiente (mínimo '+m.min+' GB). Live Demo adiada; nada foi encerrado.');process.exit(3)}}
const browser=await chromium.launch({executablePath:browserPath(),headless:HEADLESS,args:HEADLESS?[]:['--start-maximized','--new-window']});
report.browser=browser.version();
let ctx,page,stepName='boot',liveStream=null;
const liveFinal=async()=>{try{if(liveStream&&page&&!page.isClosed())liveStream.push(await page.screenshot({type:'jpeg',quality:60,scale:'css',timeout:3000}))}catch{}await liveStream?.close().catch(()=>{});liveStream=null};
async function openSession(){
 if(ctx)await ctx.close().catch(()=>{});
 // --video: records the real run (webm per page, in the report folder) as raw gameplay footage for the trailer (COORDENACAO.md)
 const vsize=VP?{width:Math.round(VP.w/VP.z),height:Math.round(VP.h/VP.z)}:{width:1440,height:900};
 ctx=await browser.newContext({...(VP?{viewport:vsize,deviceScaleFactor:VP.z}:{viewport:HEADLESS?vsize:null}),...(flag('video')?{recordVideo:{dir:join(out,'video'),size:vsize}}:{})}); // fresh, isolated storage = test save only
 await ctx.exposeBinding('nexusDemoCtl',(_src,cmd)=>{
  if(cmd==='start'||cmd==='resume')ctl.state='running';else if(cmd==='pause')ctl.state='paused';
  else if(cmd==='restart'){ctl.restart=true;ctl.state='running'}else if(cmd?.startsWith('speed:'))ctl.speed=Number(cmd.slice(6))||1;
  status();
 });
 await ctx.addInitScript(OVERLAY);if(HEADLESS)await ctx.addInitScript(HIDE_PANEL);
 // capturas-limpas: count third-party media requested during the run (portraits, crests, champion art); a capture pack
 // for external use needs 0 (the --pi-neutro build), and the report records it
 report.mediaRequests=0;ctx.on('request',r=>{if(/\/(photos|logos)\/|ddragon|data-dragon/i.test(r.url()))report.mediaRequests++});
 // start menu (ui-startmenu.js): marked as seen in every demo tab, except while its own step is testing it
 const MENU_SEEN=()=>{try{if(!sessionStorage.getItem("dom-menu-test"))sessionStorage.setItem("dom-menu-seen","1")}catch(e){}};await ctx.addInitScript(MENU_SEEN);
// the staged menu (lot 1C) hides pages a young career has not unlocked; the scenario walks every page, so it plays as a veteran (own step tests the lite menu)
await ctx.addInitScript(MENU_ALL);
 if(VP)await ctx.addInitScript(()=>{addEventListener('DOMContentLoaded',()=>{const st=document.createElement('style');st.textContent='#nx-demo{display:none!important}';document.head.appendChild(st)})});// harness panel would cover targets on small screens
 // --capture (capturas-limpas, Muse 7399413594 / ChatGPT 7399085826): clean HUD for the capture pack: the harness panel,
 // the fake cursor and the click ripples never appear in the screenshots (the test steps are the same)
 if(CAPTURE)await ctx.addInitScript(()=>{addEventListener('DOMContentLoaded',()=>{const st=document.createElement('style');st.id='nx-capture';st.textContent='#nx-demo,#nx-cursor,.nx-ripple{display:none!important}';document.head.appendChild(st)})});
 // --video needs Playwright's ffmpeg binary (a download the owner has not authorized): without it, warn and run without video
 try{page=await ctx.newPage()}catch(e){if(!flag('video')||!/ffmpeg/i.test(String(e.message)))throw e;console.log('aviso: --video exige o ffmpeg do Playwright (não instalado); seguindo sem vídeo');await ctx.close();
  ctx=await browser.newContext(VP?{viewport:vsize,deviceScaleFactor:VP.z}:{viewport:HEADLESS?vsize:null});await ctx.addInitScript(OVERLAY);if(HEADLESS)await ctx.addInitScript(HIDE_PANEL);await ctx.addInitScript(MENU_SEEN);await ctx.addInitScript(MENU_ALL);page=await ctx.newPage()}
 page.on('pageerror',e=>logError('pageerror',e.message));
 page.on('console',m=>{if(m.type()==='error')logError('console',m.text())});
 page.on('dialog',d=>d.accept().catch(()=>{}));
 const t=Date.now();await page.goto(URL_,{waitUntil:'load'});report.perf.firstLoadMs=Date.now()-t;
 await page.bringToFront();
 // NEXUS LIVE (DOM MONITOR 3.2): CDP screencast of the page these tests are ALREADY driving, relayed as MJPEG on
 // 127.0.0.1 (tools/live-stream.mjs). No second browser, no per-frame disk writes; runs only while the monitor watches.
 if(!liveStream){const LS=await import('../tools/live-stream.mjs').catch(()=>null);
  liveStream=LS&&await LS.createLiveStream({getPage:()=>page,dir:join(root,'.cache','live'),memOk:()=>process.env.NEXUS_IGNORE_MEM?true:memGuard.memStatus().ok,
   getState:()=>({feature:stepName,done:LDP.n,ok:LDP.ok,fail:LDP.fail,ci:CI}),log:m=>console.log(m)}).catch(e=>{console.log('NEXUS LIVE indisponível: '+e.message);return null})}
 await page.waitForSelector('#nav button[data-id]');
}
function logError(kind,text){report.errors.push({at:new Date().toISOString(),step:stepName,kind,text});if(curFeature)curFeature.errors.push(text)}
async function status(extra=''){
 const f=Object.values(report.features),pass=f.reduce((n,v)=>n+v.pass,0),fail=f.reduce((n,v)=>n+v.fail,0);
 const label={idle:'pronto · clique em Iniciar',running:'rodando',paused:'pausado'}[ctl.state];
 const txt=`${label} · ${ctl.speed}x · ciclo ${ctl.cycle} · commit ${commit}\npasso: ${stepName}\nok ${pass} · falhas ${fail} · partidas ${report.matches} · temporadas ${report.seasons}${extra?'\n'+extra:''}`;
 await page?.evaluate(([t,s,st])=>window.__nxStatus?.(t,s,st),[txt,ctl.speed,ctl.state]).catch(()=>{});
}
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function gate(){
 while(ctl.state!=='running'){if(ctl.restart)break;await sleep(150)}
 if(ctl.restart){ctl.restart=false;throw new Restart()}
 // Reloads happen only between features (see feature()), never in the middle of a step.
}
const pace=ms=>sleep(ms/ctl.speed);

/* ---------- Human-like input ---------- */
let mouse={x:200,y:200};
async function moveTo(x,y){
 const d=Math.hypot(x-mouse.x,y-mouse.y),steps=Math.max(6,Math.min(40,Math.round(d/25/ctl.speed)));
 for(let i=1;i<=steps;i++){const t=i/steps,e=t<.5?2*t*t:1-Math.pow(-2*t+2,2)/2;
  await page.mouse.move(mouse.x+(x-mouse.x)*e,mouse.y+(y-mouse.y)*e);await sleep(8/ctl.speed)}
 mouse={x,y};
}
// Panels that re-render asynchronously (e.g. the backup list read from IndexedDB) can detach the element between
// locating and clicking: retry with a fresh locator instead of failing the feature.
async function click(selector,opts={}){
 for(let i=0;;i++){try{return await clickOnce(selector,opts)}catch(e){if(i>=2||!/not attached|detached|sem área clicável/i.test(String(e?.message)))throw e;/* redrawn panel: no box yet */await page.waitForTimeout(250)}}
}
async function clickOnce(selector,{timeout=6000}={}){
 await gate();
 const el=page.locator(selector).first();
 await el.waitFor({state:'visible',timeout});
 await el.scrollIntoViewIfNeeded();
 // Never click through something else (e.g. the demo panel): check what is really under the point.
 let x,y;
 for(let tries=0;;tries++){
  const b=await el.boundingBox();if(!b)throw Error('sem área clicável: '+selector);
  x=b.x+b.width/2+(Math.random()*2-1)*Math.min(2,b.width/4);y=b.y+b.height/2+(Math.random()*2-1)*Math.min(1,b.height/4);// human-like aim, never near the edge of a small target
  const hit=await el.evaluate((n,[x,y])=>{const h=document.elementFromPoint(x,y);if(!h)return 'none';if(n.contains(h))return 'ok';if(h.closest('#nx-demo'))return 'overlay';/* name what covers the target, for diagnosis (arena-mk-flaky) */return 'other: '+h.tagName.toLowerCase()+(h.id?'#'+h.id:'')+(typeof h.className==='string'&&h.className?'.'+h.className.trim().split(/\s+/).slice(0,3).join('.'):'')},[x,y]);
  if(hit==='ok')break;
  if(tries>=3)throw Error('alvo encoberto ('+hit+'): '+selector);
  if(hit==='overlay')await page.evaluate(()=>document.getElementById('nx-demo')?.classList.toggle('left'));
  else{await page.waitForTimeout(450);/* transient layers (toast, post-game banner) settle before the next try */await el.evaluate(n=>n.scrollIntoView({block:'center',inline:'center'}))}
  await sleep(120);
 }
 // The pointer travels for dozens of frames: confirm the target is still under the final point before pressing,
 // as a person would. A shift is logged with both boxes (it may be a real layout jump in the product).
 for(let moved=0;;moved++){
  const b0=await el.boundingBox();await moveTo(x,y);
  const hit=await el.evaluate((n,[x,y])=>{const h=document.elementFromPoint(x,y);return !!h&&n.contains(h)},[x,y]);if(hit)break;
  const b1=await el.boundingBox();console.log('  clique: alvo moveu durante o movimento do mouse '+JSON.stringify({selector,b0,b1}));
  if(moved>=2||!b1)throw Error('alvo instável: '+selector);
  await el.scrollIntoViewIfNeeded();await sleep(120);const b2=await el.boundingBox();if(!b2)throw Error('alvo instável: '+selector);
  x=b2.x+b2.width/2;y=b2.y+b2.height/2;
 }
 await pace(180);await page.mouse.down();await sleep(60);await page.mouse.up();
 await pace(450);
}
const openSettings=()=>page.evaluate(()=>document.querySelectorAll('.org-closed>.org-h').forEach(h=>h.click()));
async function nav(id){await click(`#nav button[data-id="${id}"]`);await page.waitForFunction(i=>document.querySelector(`#nav button[data-id="${i}"]`)?.classList.contains('active'),id,{timeout:5000});if(id==='settings')await openSettings()}
const game=fn=>page.evaluate(fn);
async function toastText(){return (await page.textContent('#toast').catch(()=>''))||''}

/* ---------- Features (pass/fail, timing, screenshot on failure) ---------- */
let curFeature=null;
// Between steps: if available RAM drops below the floor, pause and resume (up to 10 checks, 30 s apart); never kills.
const memGuard=await import('../tools/mem-guard.mjs');
async function memPause(){if(process.env.NEXUS_IGNORE_MEM||memGuard.memStatus().ok)return;const r=await memGuard.waitForMargin({readPaging:()=>null,log:(s,i)=>console.log(`  memória ${s.free} GB abaixo do piso ${s.min} GB; pausa (tentativa ${i})`)});if(!r.ok){console.error('Memória insuficiente durante a Live Demo; parada sem encerrar outros processos.');process.exit(3)}console.log('  memória recuperada; retomando')}
// DOM MONITOR telemetry (local file only; the total is unknown in advance, the monitor estimates it from the last report)
const DS=await import('../tools/dev-status.mjs').catch(()=>null);const LDP={n:0,ok:0,fail:0};
async function feature(name,fn){
 await memPause();await gate();if(reloadPending&&!inFeature)await applyReload();
 DS?.progress('live-demo',{phase:'executando',done:LDP.n,total:null,detail:name+' · '+LDP.ok+' ok, '+LDP.fail+' falhas'});
 inFeature=true;let r;try{r=await runFeature(name,fn);return r}finally{inFeature=false;LDP.n++;if(r===false)LDP.fail++;else LDP.ok++;
  DS?.progress('live-demo',{phase:'executando',done:LDP.n,total:null,detail:LDP.ok+' ok, '+LDP.fail+' falhas · último: '+name})}
}
let inFeature=false;
async function runFeature(name,fn){
 stepName=name;await status();
 const v=report.features[name]??={pass:0,fail:0,ms:0,lastError:''};curFeature={errors:[]};
 const t=Date.now(),before=report.errors.length;let ok=true,err='';
 try{const r=await fn();if(r===false){ok=false;err='verificação falhou'}}
 catch(e){if(e instanceof Restart)throw e;ok=false;err=e.message.split('\n')[0]}
 if(ok&&report.errors.length>before){ok=false;err='erro na página: '+report.errors.at(-1).text}
 const ms=Date.now()-t;v.ms+=ms;ok?v.pass++:v.fail++;if(!ok)v.lastError=err;
 const step={at:new Date().toISOString(),cycle:ctl.cycle,name,ok,ms,error:err||undefined};
 if(!ok||CI&&shotN<40){step.shot=`shots/${String(++shotN).padStart(4,'0')}-${name.replace(/\W+/g,'_')}${ok?'':'-FALHA'}.png`;await page.screenshot({path:join(out,step.shot)}).catch(()=>{});
  // the shot is the END state of the step, which may be another screen (MUSE-REVIEW 7398528810): record which one
  step.screen=await page.evaluate(()=>{const b=document.querySelector('#nav button.active');return b?(b.getAttribute('aria-label')||b.textContent.trim()):null}).catch(()=>null)}
 if(VP){const m=await page.evaluate(measureOverflow).catch(()=>null);if(m&&m.doc>0){step.overflow=m.doc;report.overflow.push({name,doc:m.doc,offenders:m.offenders});if(report.overflow.length<=40)await page.screenshot({path:join(out,`shots/overflow-${String(report.overflow.length).padStart(3,'0')}.png`)}).catch(()=>{})}}
 report.steps.push(step);if(report.steps.length>3000)report.steps.splice(0,1000);
 if(!ok){console.log(`✗ ${name}: ${err}`);await page.keyboard.press('Escape').catch(()=>{})}
 await status(ok?'':'falhou: '+err.slice(0,80));
 if(report.steps.length%10===0)await saveReport();
 return ok;
}

/* ---------- Scenario ---------- */
async function inbox(){
 await feature('Mensagens: ler, filtrar e arquivar',async()=>{
  await nav('inbox');
  const n0=await game(()=>E.inbox(s).length);if(n0<1)return false;
  const unread0=await game(()=>E.inboxUnread(s));
  // V4 stage: the unread counter matches the engine.
  const kvUnread=await page.evaluate(()=>document.querySelector('.ib-stage .ib-kvs b')?.textContent);
  if(String(unread0)!==kvUnread)return false;
  await click('[data-a="ibview"][data-id="unread"]');
  await click('.ib-row');
  const opened=await page.evaluate(()=>window.DomInbox.state().open);
  await click('[data-a="ibarchive"]');
  const archived=await game(()=>E.inbox(s,{view:'archived'}).map(m=>m.id));
  await click('[data-a="ibview"][data-id="all"]');
  await nav('home');
  // The Central V4 editorial column shows the unread count and never lists an archived message.
  const strip=await page.evaluate(id=>{const n=E.inboxUnread(s),t=document.querySelector('.v4-news .v4-more')?.textContent||'';return (n?t.includes(String(n)):true)&&!document.querySelector('.v4-news [data-a="ibjump"][data-id="'+id+'"]')},opened);
  return !!opened&&archived.includes(opened)&&strip&&await game(()=>E.inboxUnread(s))<unread0;
 });
}
async function riotArtSwitch(){
 await feature('Configurações: apagar todos os saves pede duas confirmações e, sem digitar APAGAR, não apaga nada',async()=>{
  await page.click('#nav button[data-id="settings"]');await page.waitForSelector('#wipe-panel',{state:'attached',timeout:6000});await openSettings();
  const before=await page.evaluate(()=>localStorage.getItem(store));
  const seen=[];const onDlg=d=>{seen.push(d.type())};page.on('dialog',onDlg);
  await page.click('#wipe-panel [data-wipe]');await page.waitForTimeout(400);page.off('dialog',onDlg);
  const after=await page.evaluate(()=>localStorage.getItem(store));
  return seen[0]==='confirm'&&seen[1]==='prompt'&&before&&after===before&&await page.evaluate(()=>typeof window.nexusWipeAll==='function');
 });
 await feature('Tutorial: abre, avança um passo, pula com Esc, deixa o chip de continuar e o botão ? da tela',async()=>{
  await page.evaluate(()=>window.nexusTutorial.start());await page.waitForSelector('.tut-card',{timeout:4000});
  const t0=await page.textContent('.tut-card h3');await page.click('[data-tut="next"]');await page.waitForTimeout(500);
  const t1=await page.textContent('.tut-card h3');await page.keyboard.press('Escape');await page.waitForTimeout(300);
  const chip=!!(await page.$('.tut-chip'));await page.click('[data-tut="dismiss"]');await page.evaluate(()=>localStorage.removeItem('dom-tutorial-v2'));
  return t0==='Bem-vindo ao DOM!'&&t1==='Central'&&chip&&!!(await page.$('.tut-q'));
 });
 await feature('Configurações: cada seção abre e fecha ao clicar no título',async()=>{
  // earlier steps may have opened sections already, so the check is "a click flips it, a second click flips it back"
  await page.click('#nav button[data-id="settings"]');await page.waitForSelector('#sandbox',{state:'attached',timeout:6000});await page.waitForTimeout(300);
  const st=()=>page.evaluate(()=>[...document.querySelectorAll('#view > section.panel.org')].map(p=>p.classList.contains('org-closed')));
  const flip=i=>page.evaluate(k=>[...document.querySelectorAll('#view > section.panel.org')][k].querySelector(':scope > .org-h').click(),i);
  const a=await st();if(a.length<3){console.log('  seções: poucas',a.length);return false}
  const k=a.length-1;await flip(k);await page.waitForTimeout(150);const b=await st();await flip(k);await page.waitForTimeout(150);const c=await st();
  const fits=await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+1);
  await openSettings();
  return b[k]!==a[k]&&c[k]===a[k]&&fits;
 });
 await feature('Configurações: o modo de testes (Sandbox) segue disponível na demo local, sem login',async()=>{
  await page.click('#nav button[data-id="settings"]');await page.waitForSelector('#sandbox',{state:'attached',timeout:6000});
  return await page.locator('#sandbox').evaluate(el=>!(el.closest('label')||el.parentElement).hidden&&!el.disabled);
 });
 await feature('Configurações: registros de diagnóstico só existem com login; na demo local não há painel nem envio',async()=>{
  await page.click('#nav button[data-id="settings"]');await page.waitForSelector('#sandbox',{state:'attached',timeout:6000});
  return await page.evaluate(()=>!document.getElementById('logsPanel')&&!!window.NexusLog&&window.NexusLog.enabled()===false&&window.NexusLog.pending()===0);
 });
 await feature('Privacidade: a página curta dos termos abre e diz o que coleta, por quanto tempo e como apagar a conta',async()=>{
  const t=await page.evaluate(async()=>{const r=await fetch('privacidade.html');return r.ok?await r.text():''});
  return /O que o jogo coleta/.test(t)&&/30 dias/.test(t)&&/Apagar conta e dados de login/.test(t)&&/conteúdo do seu save/.test(t);
 });
 await feature('Configurações: diagnóstico local mostra carga, cópias e erros, sem dados pessoais',async()=>{
  await page.click('#nav button[data-id="settings"]');await page.waitForSelector('#dgBox',{state:'attached',timeout:6000});await openSettings();
  await page.click('#diagPanel [data-dg="refresh"]');await page.waitForFunction(()=>/Erros na página/.test(document.getElementById('dgBox').textContent),null,{timeout:6000});
  const t=await page.locator('#dgBox').textContent();
  const personal=await page.evaluate(()=>{try{const n=JSON.parse(localStorage.getItem('dom-account')).name;return !!n&&document.getElementById('dgBox').textContent.includes(n)}catch(e){return false}});
  if(!/Carga da página/.test(t)||!/Cópias de segurança: \d+/.test(t)||/@/.test(t)||personal){console.log('  diagnóstico: '+t.slice(0,300));return false}
  return true;
 });
 await feature('Configurações: desligar a arte da Riot salva a carreira e usa monogramas',async()=>{
  const flip=async()=>{await page.click('#nav button[data-id="settings"]');await page.waitForSelector('#riotart',{state:'attached'});await openSettings();await Promise.all([page.waitForEvent('load'),page.click('#riotart')]);await page.waitForSelector('#nav button[data-id="settings"]')};
  const art=()=>page.evaluate(()=>String(window.NexusChampionIcon).includes('ddragon'));
  const roster=()=>page.evaluate(()=>[...document.querySelectorAll('#nav button')].length);
  const before=await roster();
  await flip();const off=await art();
  await flip();const on=await art();
  return off===false&&on===true&&before===await roster();
 });
}
async function clubShirts(){
 await feature('Elenco: todo jogador com foto veste a camisa do clube da carreira',async()=>{
  await page.click('#nav button[data-id="roster"]');await page.waitForTimeout(900);
  const r=await page.evaluate(()=>{const a=[...document.querySelectorAll('.avatar')].filter(e=>e.querySelector(':scope>img'));return {photos:a.length,bare:a.filter(e=>!e.querySelector(':scope>.kit')).length}});
  if(r.bare||r.photos<5)console.log('  camisas: '+JSON.stringify(r));
  return r.photos>=5&&r.bare===0;
 });
}
async function phoneMenu(){
 await feature('Celular: o menu mostra ícone e nome em cada item',async()=>{
  const size=page.viewportSize()||{width:1366,height:768};
  await page.setViewportSize({width:390,height:844});await page.waitForTimeout(300);
  const bad=await page.evaluate(()=>[...document.querySelectorAll('#nav button[data-id]')].filter(b=>{const seen=q=>{const r=b.querySelector(q)?.getBoundingClientRect(),o=b.getBoundingClientRect();return !!r&&r.width>6&&r.height>6&&r.top>=o.top-1&&r.bottom<=o.bottom+1};return !(seen('i')&&seen('span'))}).map(b=>b.dataset.id));
  await page.setViewportSize(size);await page.waitForTimeout(300);
  if(bad.length)console.log('  menu vazio no celular: '+bad.join(', '));
  return bad.length===0;
 });
}
async function inboxLevels(){
 await feature('Mensagens: filtros por prioridade e texto dobrado',async()=>{
  await nav('inbox');
  for(const level of ['decision','know','noise']){
   await click('[data-a="ibview"][data-id="'+level+'"]');
   const ok=await page.evaluate(v=>document.querySelectorAll('.ib-row').length===E.inbox(s).filter(m=>E.inboxPriority(m)===v).length,level);
   if(!ok)return false;
  }
  await click('[data-a="ibview"][data-id="all"]');
  return await page.evaluate(()=>!!document.querySelector('.ib-impact')&&!!document.querySelector('.ib-full summary'));
 });
}
async function inboxChoice(){
 const target=await game(()=>(E.inbox(s).find(m=>m.choices&&m.choices.length&&!m.resolved)||{}).id);
 if(!target)return;
 await feature('Mensagens: responder com consequência',async()=>{
  const before=await game(()=>E.inboxEffects(s).length+E.inboxPromises(s).length),lineup=await game(()=>JSON.stringify(s.lineup));
  await page.evaluate(id=>window.DomInboxOpen(id),target);
  await click('.ib-choice:not([disabled])');
  const after=await game(()=>E.inboxEffects(s).length+E.inboxPromises(s).length);
  const resolved=await page.evaluate(id=>E.inbox(s).concat(E.inbox(s,{view:'archived'})).find(m=>m.id===id)?.resolved,target);
  // a 'better player available' message answers by changing the lineup, not by creating an effect or a promise
  const changed=after>before||await game(()=>JSON.stringify(s.lineup))!==lineup;
  if(!resolved||!changed)console.log('  mensagem: '+JSON.stringify(await page.evaluate(id=>{const m=E.inbox(s).concat(E.inbox(s,{view:'archived'})).find(x=>x.id===id);return {id,kind:m?.kind||m?.type,subject:m?.subject||m?.title,choices:(m?.choices||[]).map(c=>c.id||c.label),resolved:m?.resolved,day:s.day}},target)));
  return !!resolved&&changed;
 });
}
async function complex(){
 await feature('Complexo do clube: mapa e atalhos',async()=>{
  await nav('complex');
  if(!await page.locator('.cx-v4 .cx-h1').count())return false; // V4 frame around the pixel map
  const n=await page.evaluate(()=>document.querySelectorAll('.cx-b').length);
  if(n<6)return false;
  if(await game(()=>window.DomComplex.version())===5&&await page.locator('#cxMap.v5 .cx-mk').count()<10)return false; // V5: floating markers on every building
  // At night the lighting overlay must not swallow clicks (the CI runner, on UTC, hit this at 18:00).
  const nightOk=await page.evaluate(()=>{window.__domHour=21;render();const e=document.querySelector('.cx-b[data-id="shop"] .cx-hit');e.scrollIntoView({block:'center',inline:'center'});const b=e.getBoundingClientRect(),top=document.elementFromPoint(b.x+b.width/2,b.y+b.height/2);delete window.__domHour;render();return !!top?.closest('.cx-b[data-id="shop"]')});
  if(!nightOk)return false;
  await click('.cx-b[data-id="shop"]');
  if(!await page.locator('.cx-side .cx-int').count())return false;
  await click('[data-a="cxzoom"][data-id="in"]');
  if((await page.evaluate(()=>window.DomComplex.zoom()))<=1)return false;
  await click('.cx-side [data-a="go"]');
  const ok1=await game(()=>page==='cards');
  await nav('complex');await click('.cx-card[data-id="roster"]');
  return ok1&&await game(()=>page==='roster');
 });
}
async function staffHire(){
 await feature('Comissão técnica: só reais (legado fictício removido sem custo, rescisão de real)',async()=>{
  await nav('staff');
  // Older save with a generated professional: flagged legacy, removed explicitly at no cost.
  await page.evaluate(()=>{s.money=Math.max(s.money,5e6);s.staff=s.staff||{version:1};E.migrateStaff(s);s.staff.hired.coach={id:'st-9-coach-0',role:'coach',name:'Gerado Antigo',skill:80,weekly:3000,fictional:true,hired:1,until:999};E.migrateStaff(s);render()});
  if(await page.locator('#staffPanel [data-a="smhire"]').count())return false;
  const m0=await game(()=>s.money);
  await click('#staffPanel [data-a="cwlegacy"]');
  if(await game(()=>!!s.staff.hired.coach)||await game(()=>s.money)!==m0)return false;
  // A real professional, then the 4-week severance.
  const ok=await game(()=>{const id=NexusStaff.query({status:'EMPREGADO'}).map(p=>p.id).find(i=>E.staffTerms(s,i).ok&&E.staffTerms(s,i).role==='physio')||NexusStaff.query({status:'EMPREGADO'}).map(p=>p.id).find(i=>E.staffTerms(s,i).ok);const t=E.staffTerms(s,id);return E.staffOffer(s,id,{weekly:t.ask,fee:t.release}).status==='aceita'?t.role:''});
  if(!ok)return false;
  await page.evaluate(()=>render());
  const w=await page.evaluate(r=>s.staff.hired[r].weekly,ok);
  const m1=await game(()=>s.money);
  await click(`#staffPanel [data-a="smfire"][data-id="${ok}"]`);
  return await game(()=>Object.keys(E.staffInfo(s).hired).length)===0&&await game(()=>s.money)===m1-w*4;
 });
}
async function transferTalks(){
 await feature('Comissão técnica: base real, filtro, perfil e comparação',async()=>{
  await nav('crew');
  const total=await game(()=>NexusStaff.people().length);
  if(!total||await page.locator('.cw-row').count()<1)return false;
  await page.selectOption('#cwStatus','EMPREGADO');await click('[data-a="cwgo"]');
  const shown=await game(()=>NexusStaff.query({status:'EMPREGADO'}).length);
  if(!(await page.locator('.cw .cw-sec small').innerText()).includes(String(shown)))return false;
  await click('.cw-row [data-a="cwcmp"]');await click('.cw-row:nth-child(2) [data-a="cwcmp"]');
  if(await page.locator('.cw-cmp thead th').count()!==3)return false;
  await click('.cw-row [data-a="cwprof"]');
  const ok=await page.locator('#modal .cw-bars div').count()===5&&(await page.locator('#modal').innerText()).includes('Não é avaliação real');
  await click('#modal [data-a="close"]');
  return ok;
 });
 await feature('Comissão técnica: proposta a profissional real (contraproposta, contratação e delegação)',async()=>{
  await nav('crew');
  await page.evaluate(()=>{s.money=Math.max(s.money,5e6);for(const r of Object.keys(s.staff?.hired||{}))delete s.staff.hired[r];render()});
  const pid=await game(()=>NexusStaff.query({status:'EMPREGADO'}).map(p=>p.id).find(id=>E.staffTerms(s,id).ok&&E.staffTerms(s,id).role==='coach'));
  if(!pid)return false;
  await page.selectOption('#cwStatus','EMPREGADO');await click('[data-a="cwgo"]');
  await click(`.cw-row [data-a="cwoffer"][data-id="${pid}"]`);
  const t=await page.evaluate(id=>E.staffTerms(s,id),pid);
  await page.fill('#cwW',String(Math.ceil(t.ask*0.9)));await page.fill('#cwF',String(Math.ceil(t.release*0.9)));
  await click('#modal [data-a="cwsend"]');
  if(!await page.locator('#modal .cw-counter').count())return false;
  const m0=await game(()=>s.money);
  await click('#modal [data-a="cwsend"]');
  const hired=await game(()=>s.staff.hired.coach);
  return !!(hired&&hired.real&&hired.person===pid&&await game(()=>s.money)===m0-t.release-t.ask*2&&await page.locator('.cw-side .cw-g.on').count()&&await game(()=>E.staffFocus(s).by===s.staff.hired.coach.name)&&(await page.locator('.cw-side').innerText()).includes('Treino delegado'));
 });
 await feature('Comissão técnica: promover jogador do elenco a treinador',async()=>{
  await nav('crew');
  await page.evaluate(()=>{for(const r of Object.keys(s.staff?.hired||{}))delete s.staff.hired[r];render()});
  const any=await game(()=>(s.roster||[]).some(i=>E.staffPromoteTerms(s,i).ok));
  if(!any)return true;// no veteran in this squad: the screen simply offers no promotion
  const btnP=page.locator('.cw-side [data-a="cwpromo"]').first();
  if(!await btnP.count())return false;
  const id=await btnP.getAttribute('data-id'),m0=await game(()=>s.money);
  await btnP.click();
  await click('#modal [data-a="cwpromogo"]');
  const ok=await page.evaluate(i=>!s.roster.includes(i)&&s.staff.hired.coach?.formerPlayer===i,id);
  await page.evaluate(()=>{E.autoLine(s);render()});
  return ok&&await game(()=>s.money)===m0;
 });
 await feature('Academy: chamar e devolver (vínculo documentado, clube T1 temporário)',async()=>{
  // The test save's club has no documented Academy: switch to a temporary T1 career, then restore the save untouched.
  await page.evaluate(()=>{window.__acBak=JSON.stringify(s);s=E.initial('T1');s.money=5e6;page='roster';render()});
  let ok=await page.locator('.ac:not(.pn) .ac-p').count()>0&&/vínculo documentado/.test(await page.locator('.ac:not(.pn) .ac-h small').textContent());
  const id=ok?await page.locator('.ac [data-a="acup"]').first().getAttribute('data-id'):null;
  if(ok){await click('.ac [data-a="acup"]');ok=await game(()=>s.roster.length)>0&&await page.evaluate(i=>s.roster.includes(i)&&s.academy.history[0].dir==='up',id)}
  if(ok){await click('.ac [data-a="acdown"]');ok=await page.evaluate(i=>!s.roster.includes(i)&&s.academy.history[0].dir==='down',id)}
  await page.evaluate(()=>{s=JSON.parse(window.__acBak);delete window.__acBak;save();page='home';render()});
  return ok;
 });
 await feature('Peneiras: abrir, partida-teste, shortlist, convite e encerrar (talentos fictícios)',async()=>{
  // Runs on a copy of the test save and restores it, so the demo save keeps no trial state.
  await page.evaluate(()=>{window.__pnBak=JSON.stringify(s);s.money=Math.max(s.money,1e6);s.trials=null;page='roster';render()});
  let ok=/talentos fictícios/.test(await page.locator('.pn .ac-h small').textContent());
  if(ok){await click('.pn [data-a="pnopen"]');ok=await page.locator('.pn .pn-c').count()>=4}
  if(ok){await click('.pn [data-a="pnmatch"]');ok=await game(()=>s.trials.campaign.matches)===1}
  if(ok){await click('.pn [data-a="pnshort"]');await click('.pn [data-a="pninvite"]');ok=await game(()=>s.trials.prospects.length)===1&&await page.locator('.pn-base .ac-p').count()===1}
  if(ok){await click('.pn [data-a="pnclose"]');ok=await game(()=>s.trials.campaign===null&&s.trials.history.length===1)}
  await page.evaluate(()=>{s=JSON.parse(window.__pnBak);delete window.__pnBak;save();page='home';render()});
  return ok;
 });
 // owner's decision 2026-12-04 (7412804513): Showtana's reports are IMPRENSA (shape the 2027 start), always labelled with source
 await feature('Mercado: relato de imprensa rotulado como não confirmado, com validade e sem o nome do jornalista na tela',async()=>{
  await nav('market');
  const st=await page.evaluate(()=>{const li=[...document.querySelectorAll('.mk-radar li')].find(x=>/Trymbi/.test(x.textContent));return {li:!!li,label:li?.querySelector('.mk-st')?.textContent||'',src:/imprensa/.test(li?.textContent||'')&&/válido até \d\d\/\d\d\/\d{4}/.test(li?.textContent||'')&&!/Showtana/.test(document.querySelector('.mk-radar')?.outerHTML||''),rumorsKept:[...document.querySelectorAll('.mk-radar .mk-st')].some(x=>/Rumor|Não verificado/.test(x.textContent))}});
  if(!(st.li&&/Não confirmado/.test(st.label)&&st.src)){console.log('  imprensa: '+JSON.stringify(st));return false}
  return true;
 });
 await feature('Mercado lote 2: filtros combinados (idade, overall, ordenação) com total real e sem recriar a busca',async()=>{
  await nav('market');
  await page.evaluate(()=>{document.querySelector('#search').__mark=1});
  await page.selectOption('[data-mkf="minOvr"]','75');await page.selectOption('[data-mkf="age"]','21-24');await page.selectOption('[data-mkf="sort"]','young');
  const st=await page.evaluate(()=>{const all=window.__mkResults();const n=+document.querySelector('[data-mk-count]').textContent;const rows=[...document.querySelectorAll('.mk-list .mk-row .mk-ovr')].map(x=>+x.textContent);
   const ages=all.map(p=>E.player(s,p.id).age);return {n,len:all.length,rowsOk:rows.length>0&&rows.every(v=>v>=75),agesOk:ages.every(a=>a>=21&&a<=24),sorted:ages.every((a,i)=>!i||ages[i-1]<=a),same:document.querySelector('#search').__mark===1,note:!!document.querySelector('.mk-f2-note')}});
  await page.click('[data-a="mkclear"]');
  const back=await page.evaluate(()=>window.__mkResults().length);
  if(!(st.n===st.len&&st.len>0&&st.rowsOk&&st.agesOk&&st.sorted&&st.same&&st.note&&back>st.len)){console.log('  filtros: '+JSON.stringify({...st,back}));return false}
  return true;
 });
 await feature('Mercado: negociação em fases (clube, atleta, registro)',async()=>{
  await nav('market');
  const id=await page.evaluate(()=>{s.money=Math.max(s.money,8e7);const mine=new Set(s.roster);return E.D.players.filter(p=>E.R.includes(p.role)&&p.team&&!mine.has(p.id)&&E.quote(s,p.id)).sort((a,b)=>E.rating(a)-E.rating(b))[0].id});
  await page.evaluate(i=>negotiation(i,false),id);
  await click('#modal [data-a="tkstart"]');
  await click('#modal [data-a="tkclub"]');
  await click('#modal [data-a="tkplayer"]');
  await click('#modal [data-a="tkdone"]');
  const ok=await page.evaluate(i=>s.roster.includes(i)&&E.talks(s)[0].stage==='done',id);
  if(await page.locator('dialog#modal[open]').count())await click('dialog#modal [data-a="close"]');
  return ok&&await page.locator('#talksPanel').count()>0;
 });
}
async function ultimateTeam(){
 await feature('Ultimate Team: sem carta de uma posição e sem moedas, completar o elenco de graça',async()=>{
  await nav('cards');
  if(!await page.locator('.ut-v4 .ut-tabs').count())return false;
  const keep=await page.evaluate(()=>{const k=JSON.stringify([s.cards,s.squad,s.coins,s.sandbox]);s.sandbox=false;s.coins=120;s.cards=[];s.squad={};render();return k});
  await page.waitForSelector('.ut-rescue [data-a="drescue"]',{timeout:4000});await pace(600);
  await click('.ut-rescue [data-a="drescue"]');await page.waitForTimeout(300);
  const ok=await page.evaluate(()=>s.cards.length===5&&s.coins===120&&Object.keys(s.squad).length===5)&&!await page.locator('.ut-rescue').count();
  await page.evaluate(k=>{[s.cards,s.squad,s.coins,s.sandbox]=JSON.parse(k);save();render()},keep);
  return ok;
 });
 await feature('Ultimate Team: abrir pacote com revelação, squad e escalação automática',async()=>{
  await nav('cards');
  if(!await page.locator('.ut-v4 .ut-tabs').count())return false; // V4 wrapper
  await page.evaluate(()=>{s.coins=Math.max(s.coins,1000);render()});
  await click('[data-a="pack"]');
  // the pack comes sealed (owner 05-PROMPT-009): open it by the pack itself; no cards before the click
  await page.waitForSelector('.ut-sealed[data-a="utbreak"]',{timeout:6000});
  if(await page.locator('.ut-pack .ut-flip').count())return false;
  await pace(600);
  await click('.ut-sealed[data-a="utbreak"]');
  await page.waitForSelector('.ut-pack .ut-flip',{timeout:6000});
  if(await page.locator('.ut-pack .ut-flip').count()!==5)return false;
  await click('.ut-pack .ut-flip');
  await click('[data-a="utrevealall"]');
  if(!await page.evaluate(()=>window.DomUT.revealedAll()))return false;
  await pace(600);
  // 7389329074: a revealed card opens its sheet (no new pack, coins and collection unchanged); closing keeps the pack
  const pre=await page.evaluate(()=>({coins:s.coins,cards:s.cards.length}));
  await click('.ut-pack .ut-flip.open');await page.waitForSelector('dialog#modal[open] .ut-sheet',{timeout:4000});
  // Career sheet: shown whenever the real-data record of the opened player has career numbers.
  if(!await page.evaluate(()=>{const n=document.querySelector('.ut-sheet-id h2')?.textContent;const r=(window.NEXUS_REAL?.players||[]).filter(p=>p.name===n);return !(r.length&&r.every(p=>Number.isFinite(p.career?.games)))||!!document.querySelector('.ut-sheet .ut-facts, .ut-sheet .ut-stats, .ut-sheet .ut-tl')}))return false;
  const post=await page.evaluate(()=>({coins:s.coins,cards:s.cards.length,name:document.querySelector('#modal .ut-sheet h2')?.textContent,sim:/simulada/.test(document.querySelector('#modal').textContent),attrs:document.querySelectorAll('#modal .ut-attrs span').length}));
  await page.keyboard.press('Escape');await page.waitForTimeout(200);
  if(post.coins!==pre.coins||post.cards!==pre.cards||!post.name||!post.sim||post.attrs!==6||await page.evaluate(()=>document.getElementById('modal').open)||!await page.locator('.ut-pack .ut-flip').count()){console.log('  ut ficha:',JSON.stringify({pre,post}));return false}
  // ut-visual-cartas: mark one card, open another, compare side by side (nothing drawn or charged)
  await page.locator('.ut-pack .ut-flip.open').nth(0).click();await page.waitForSelector('dialog#modal[open] [data-a="utcmp"]',{timeout:4000});
  await click('#modal [data-a="utcmp"]');await page.keyboard.press('Escape');await page.waitForTimeout(200);
  await page.locator('.ut-pack .ut-flip.open').nth(1).click();await page.waitForSelector('dialog#modal[open] [data-a="utcmpgo"]',{timeout:4000});
  await click('#modal [data-a="utcmpgo"]');await page.waitForSelector('dialog#modal[open] .ut-cmpt',{timeout:4000});
  const cmp=await page.evaluate(()=>({rows:document.querySelectorAll('#modal .ut-cmpt tbody tr').length,coins:s.coins,cards:s.cards.length}));
  await pace(900);await page.keyboard.press('Escape');await page.waitForTimeout(200);
  if(cmp.rows<7||cmp.coins!==pre.coins||cmp.cards!==pre.cards){console.log('  ut comparação:',JSON.stringify(cmp));return false}
  await click('[data-a="utab"][data-id="squad"]');
  await click('[data-a="utauto"]');
  const ok=await page.evaluate(()=>{const roles=new Set(s.cards.map(c=>c.role));return E.R.filter(r=>roles.has(r)).every(r=>s.cards.some(c=>c.uid===s.squad[r]))});
  // icones-svg: squad positions and rarity gems are the project's SVG icons, not typographic symbols
  const ic=await page.evaluate(()=>({svg:document.querySelectorAll('#view .ut-role svg.nx-ic, #view .ut-gem svg.nx-ic').length,sym:/[⛰❦➶⛨⬢]/.test(document.getElementById('view').textContent)}));
  if(!ic.svg||ic.sym){console.log('  ut ícones:',JSON.stringify(ic));return false}
  await click('[data-a="utab"][data-id="lobby"]');
  return ok&&await page.locator('.ut-hero').count()===1;
 });
 await feature('Ultimate Nexus: animação de abrir pacote fica ligada mesmo com "reduzir movimento" no sistema; só some se o jogador pedir',async()=>{
  await page.emulateMedia({reducedMotion:'reduce'});
  try{
   await page.click('#nav button[data-id="settings"]');await page.waitForSelector('#packAnimSel',{state:'attached',timeout:6000});
   if(await page.locator('#packAnimSel').inputValue()!=='on')return false;
   // back to the lobby tab first: a pack left sealed on screen hides the buy button
   const open=async()=>{await nav('cards');if(await page.locator('[data-a="utab"][data-id="lobby"]').count())await click('[data-a="utab"][data-id="lobby"]');await page.evaluate(()=>{s.coins=Math.max(s.coins,1000);render()});await click('[data-a="pack"]');await pace(500)};
   await open();const sealed=await page.locator('.ut-sealed[data-a="utbreak"]').count();
   await page.evaluate(()=>NexusPackAnim.set('system'));await open();const skipped=!(await page.locator('.ut-sealed[data-a="utbreak"]').count())&&(await page.locator('.ut-pack .ut-flip').count())>0;
   console.log('  animação de pacote: '+JSON.stringify({ligada_com_sistema_reduzido:sealed,seguir_sistema_pula:skipped}));
   return sealed===1&&skipped;
  }finally{await page.evaluate(()=>NexusPackAnim.set('on'));await page.emulateMedia({reducedMotion:null});await nav('cards')}
 });
 await feature('Ultimate Team: química explicada e copa offline na DOM Arena com recompensa única por etapa',async()=>{
  await nav('cards');await page.evaluate(()=>{const b=document.querySelector('[data-a="utab"][data-id="lobby"]');if(b)b.click()});await pace(300);
  const panel=await page.evaluate(()=>({chem:!!document.querySelector('.ut-chem .ut-chem-bar'),steps:document.querySelectorAll('.ut-cup-steps li').length,play:!!document.querySelector('[data-a="dcup"],[data-a="dcupnew"]')}));
  if(!panel.chem||panel.steps!==3||!panel.play){console.log('  copa: '+JSON.stringify(panel));return false}
  // like a player: open packs until the collection covers the five positions, then fill the squad automatically
  for(let i=0;i<8&&!await game(()=>DomUtCup.chem(s).complete);i++){
   const covered=await game(()=>E.R.every(r=>s.cards.some(c=>c.role===r)));
   if(!covered){await page.evaluate(()=>{s.coins=Math.max(s.coins||0,600);render()});await click('[data-a="pack"]');await page.waitForSelector('[data-a="utrevealall"]',{timeout:4000}).catch(()=>{});
    if(await page.locator('[data-a="utrevealall"]').count())await click('[data-a="utrevealall"]');await pace(300);}
   await click('[data-a="utab"][data-id="squad"]');await click('[data-a="utauto"]');await click('[data-a="utab"][data-id="lobby"]');
  }
  if(!await game(()=>DomUtCup.chem(s).complete)){console.log('  copa: squad incompleto após abrir pacotes');return false}
  if(await page.locator('[data-a="dcupnew"]').count())await click('[data-a="dcupnew"]');
  const before=await game(()=>({coins:s.coins,paid:DomUtCup.migrate(s).paid.length}));
  // ut-arena-copa: the stage opens in the DOM Arena with the real engine report; nothing is revealed or paid before the end
  await click('[data-a="dcup"]');await page.waitForSelector('.da-shell .da-mode.ext',{timeout:8000}).catch(()=>{});
  const inArena=await page.evaluate(()=>({label:document.querySelector('.da-mode.ext')?.textContent||'',canvas:!!document.querySelector('.da-shell canvas')}));
  const mid=await game(()=>({coins:s.coins,pending:!!DomUtCup.migrate(s).pending,results:DomUtCup.migrate(s).results.length}));
  if(!/COPA UT/.test(inArena.label)||!inArena.canvas||!mid.pending||mid.coins!==before.coins){console.log('  copa: arena '+JSON.stringify({inArena,mid,before}));return false}
  // reload in the middle of the match: still pending, no re-roll, nothing paid
  await page.evaluate(()=>save());await page.reload({waitUntil:'load'});await page.waitForSelector('#nav button[data-id]');
  const mid2=await game(()=>({coins:s.coins,pending:DomUtCup.migrate(s).pending?.id}));
  await nav('cards');await click('[data-a="utab"][data-id="lobby"]');
  if(!mid2.pending||mid2.coins!==before.coins||!await page.locator('[data-a="dcupwatch"]').count()){console.log('  copa: recarga '+JSON.stringify(mid2));return false}
  // watch again and jump to the end like 'pular': the end of the replay reveals and pays once
  await click('[data-a="dcupwatch"]');await page.waitForSelector('.da-shell .da-mode.ext',{timeout:8000});
  await page.evaluate(()=>{const A=window.NexusArena;A.seek(A.state().duration)});await pace(600);
  const after=await game(()=>({coins:s.coins,paid:DomUtCup.migrate(s).paid.length,last:DomUtCup.migrate(s).results[0],pending:DomUtCup.migrate(s).pending}));
  if(after.pending){console.log('  copa: o fim da partida não revelou');return false}
  // reload: the stage is not paid again
  await page.evaluate(()=>save());await page.reload({waitUntil:'load'});await page.waitForSelector('#nav button[data-id]');
  const re=await game(()=>({coins:s.coins,paid:DomUtCup.migrate(s).paid.length}));
  const sandbox=await game(()=>!!s.sandbox);
  const paidOk=after.paid===before.paid+1&&(sandbox||after.coins===before.coins+after.last.reward)&&re.paid===after.paid&&re.coins===after.coins;
  if(!paidOk)console.log('  copa: '+JSON.stringify({before,after,re,sandbox}));
  // odds table (five rarities, from the real draw) and duplicate recycling with the value shown before confirming
  await nav('cards');await click('[data-a="utab"][data-id="lobby"]');
  const rows=await page.locator('.ut-odds tr').count();if(rows!==5){console.log('  probabilidades: '+rows+' linhas');return false}
  // ut-visual-cartas: the collection is paginated (no card silently hidden) and each rarity shows its own shape
  await click('[data-a="utab"][data-id="collection"]');
  const col=await page.evaluate(()=>({n:s.cards.length,shown:document.querySelectorAll('.ut-grid .ut-card').length,next:!!document.querySelector('[data-a="utpage"][data-id="1"]'),gems:document.querySelectorAll('.ut-grid .ut-gem').length}));
  if(col.shown!==Math.min(40,col.n)||col.gems!==col.shown||(col.n>40)!==col.next){console.log('  coleção: '+JSON.stringify(col));return false}
  if(col.next){await click('[data-a="utpage"][data-id="1"]');const p2=await page.evaluate(()=>document.querySelectorAll('.ut-grid .ut-card').length);if(p2!==Math.min(40,col.n-40)){console.log('  coleção página 2: '+p2);return false}}
  await click('[data-a="utab"][data-id="lobby"]');
  if(await page.locator('[data-a="drecprep"]').count()){
   const q=await game(()=>DomUtCup.quote(s));const c0=await game(()=>s.coins);
   await click('[data-a="drecprep"]');await page.waitForSelector('[data-a="drecgo"]',{timeout:3000});
   await click('[data-a="drecgo"]');await pace(300);
   const st=await game(()=>({coins:s.coins,left:DomUtCup.quote(s).cards.length}));
   if(st.left!==0||(!sandbox&&st.coins!==c0+q.coins)){console.log('  reciclagem: '+JSON.stringify({q:q.coins,c0,st}));return false}
  }
  return paidOk;
 });
 await feature('Janela da pré-temporada da IA: Academy documentada, livre com saída documentada, uma vez por temporada (cópia do save)',async()=>{
  // runs on a deep copy: the demo save is never changed. Opens a vacancy at an AI club, then checks the window fills it.
  const r=await page.evaluate(()=>{if(!E.aiWindow)return {err:'E.aiWindow ausente'};const c=JSON.parse(JSON.stringify(s));c.season.number=Math.max(2,(c.season.number||1)+1);
   const club=c.season.teams.find(id=>id!==c.team);for(const p of E.D.players)if(p.role==='sup'&&E.clubOf(c,p.id)===club)c.career.ownership[p.id]=null;
   const m=E.aiWindow(c),again=E.aiWindow(c);const ok=m.some(x=>x.to===club&&x.role==='sup')&&again.length===0&&/SIMULADO/.test(c.log[0])&&m.every(x=>E.clubOf(c,x.id)===x.to&&!c.roster.includes(x.id));
   return {ok,n:m.length,src:m.map(x=>x.source),untouched:!s.career.aiWindow||s.career.aiWindow.lastSeason<c.season.number}});
  console.log('  janela IA: '+JSON.stringify(r));return !!(r.ok&&r.untouched);
 });
 await feature('Sem Reserva IA: adversário sem jogador elegível adia a partida, sem resultado nem pontos (cópia do save)',async()=>{
  const r=await page.evaluate(()=>{const c=JSON.parse(JSON.stringify(s));const op=E.next(c)?.id;if(!op||!E.opponentGaps)return {err:'sem adversário ou API'};
   for(const p of E.D.players){if(p.role!=='sup')continue;if(E.clubOf(c,p.id)===op)c.career.ownership[p.id]=null;if(E.clubOf(c,p.id)==null&&!c.roster.includes(p.id))c.career.ownership[p.id]='__fora__'}
   const before=JSON.stringify({r:c.season.round,res:c.season.results.length,h:c.history.length}),x=E.simulate(c);
   return {postponed:x.postponed===true,msg:String(x.error||''),same:before===JSON.stringify({r:c.season.round,res:c.season.results.length,h:c.history.length}),
    synthetic:Object.values(E.draftTools.enemyPlayers(c)).some(p=>String(p.id).startsWith('ai-')),untouched:!s.season.postponed}});
  console.log('  sem reserva: '+JSON.stringify({...r,msg:r.msg.slice(0,70)}));return !!(r.postponed&&r.same&&!r.synthetic&&/Sem resultado nem pontos/.test(r.msg)&&r.untouched);
 });
 await feature('Elenco inicial 2027: paiN com o quinteto informado pela imprensa (Showtana), rotulado, sem duplicar jogador',async()=>{
  const r=await page.evaluate(()=>{const P=window.NexusProjection;if(!P||!P.info())return {err:'projeção ausente'};const n=E.initial('paiN Gaming'),own={};
   for(const p of E.D.players)(own[p.id]??=new Set()).add(p.team);
   return {lineup:n.lineup,label:E.D.players.find(p=>p.id==='Rabelo')?.projection?.label||null,src:/Showtana/.test(E.D.players.find(p=>p.id==='Trymbi')?.projection?.source?.name||''),
    dup:Object.values(own).some(t=>t.size>1),unresolved:P.info().unresolved.length,loud:E.initial('LOUD').roster.includes('Rabelo')}});
  console.log('  elenco 2027: '+JSON.stringify(r));const L=r.lineup||{};
  return !r.err&&L.top==='Boal'&&L.jungle==='STEPZ (Eloy Rodríguez)'&&L.mid==='Namiru'&&L.adc==='Rabelo'&&L.sup==='Trymbi'&&/imprensa/.test(r.label||'')&&r.src&&!r.dup&&!r.loud&&r.unresolved===0;
 });
 // v1-roteiro-30min: no dead end. Every screen in the navigation offers a next action, and every empty state explains
 // itself (text, not a blank box). Buttons without a handler are covered offline by tests/action-audit.test.mjs.
 await feature('Roteiro de 30 min: todas as telas com próxima ação e estados vazios explicados',async()=>{
  const ids=await page.evaluate(()=>[...document.querySelectorAll('#nav button[data-id]')].map(b=>b.dataset.id));
  const bad=[];
  for(const id of ids){
   await nav(id);
   const r=await page.evaluate(()=>{const v=document.getElementById('view');const vis=e=>{const b=e.getBoundingClientRect();return b.width>0&&b.height>0&&getComputedStyle(e).visibility!=='hidden'};
    const acts=[...v.querySelectorAll('button:not([disabled]),[data-a],select:not([disabled]),input:not([disabled]),a[href],summary')].filter(vis).length;
    const empties=[...v.querySelectorAll('[class*="empty"]')].filter(vis).map(e=>e.textContent.replace(/\s+/g,' ').trim()).filter(t=>t.length<12);
    // one title per screen (redesign-03): the view's own H1 or the shell title, never both
    const titles=[...document.querySelectorAll('main h1,#pageTitle')].filter(vis).length;
    // one balance on screen: top-bar Caixa or the header money, never both
    const money=[...document.querySelectorAll('.dm-cash,#wallet .dm-w-money')].filter(vis).length;
    return {acts,empties,titles,money,title:document.getElementById('pageTitle')?.textContent||''}});
   if(r.money>1)bad.push(id+': saldo exibido '+r.money+' vezes');
   if(r.titles!==1)bad.push(id+': '+r.titles+' títulos principais visíveis (esperado 1)');
   if(!r.acts)bad.push(id+': nenhuma próxima ação');
   if(r.empties.length)bad.push(id+': estado vazio sem explicação '+JSON.stringify(r.empties));
  }
  await nav('home');
  if(ids.length<8||bad.length){console.log('  roteiro: '+JSON.stringify({telas:ids.length,bad}));return false}
  console.log('  roteiro: '+ids.length+' telas, todas com próxima ação e um único título');
  return true;
 });
 await feature('Salas: lobby, sala privada, convite, Pronto travado e amistoso (teste local)',async()=>{
  // explicit LOCAL TEST transport (both sides in this browser); the screen must say it is not multiplayer
  await page.evaluate(()=>{window.NEXUS_SALAS_LOCAL=true});
  await nav('rooms');
  if(!await page.locator('.rm-banner').filter({hasText:'não é multiplayer'}).count())return false;
  await page.check('input[name="rmvis"][value="private"]');await click('[data-a="rmcreate"]');
  const code=await page.evaluate(()=>DomRooms.room()?.code);if(!/^[A-Z0-9]{6}$/.test(code||''))return false;
  await click('[data-a="rmguestjoin"]');
  if(await page.evaluate(()=>DomRooms.room()?.state)!=='full')return false;
  const squadErr=await page.locator('.rm-err').count();
  if(squadErr){
   // incomplete squad (CHATGPT-REVIEW 7398812487): never filled in. Pronto blocked, count and vacant positions shown,
   // no fallback lineup. The valid-squad flow to the result is covered by tests/rooms-ui.test.mjs (isolated fixture).
   const t=await page.locator('.rm-err').textContent();
   const ok=/Pronto bloqueado — .*[0-4] de 5/.test(t)&&!await page.locator('[data-a="rmconfirm"],[data-a="rmtestsquad"]').count();
   console.log('  squad incompleto: Pronto bloqueado, sem preenchimento');await click('[data-a="rmback"]');return ok;
  }
  await click('[data-a="rmconfirm"]');
  if(!await page.locator('.rm-warn').filter({hasText:'não pode ser alterado'}).count())return false;
  await click('[data-a="rmready"]');await click('[data-a="rmguestready"]');
  if(await page.evaluate(()=>DomRooms.room()?.state)!=='ready')return false;
  const before=await page.evaluate(()=>JSON.stringify({m:s.money,c:s.coins,h:(s.history||[]).length}));
  await click('[data-a="rmplay"]');
  // the battle opens by itself, live; no replay button
  const live=await page.waitForSelector('.da-mode.ext',{timeout:5000}).then(e=>e.textContent(),()=>'');
  const r=await page.evaluate(()=>({st:DomRooms.room()?.state,res:DomRooms.room()?.result,after:JSON.stringify({m:s.money,c:s.coins,h:(s.history||[]).length})}));
  // arena-replay-amistoso: the finished friendly opens in the DOM Arena; same kills as the result; career save untouched
  const hist0=await page.evaluate(()=>JSON.stringify(s.history||[]));
  await page.waitForFunction(()=>window.__domArena&&window.__domArena.duration>0,null,{timeout:5000});await page.evaluate(()=>{const A=window.NexusArena;A.seek(A.state().duration)});
  // 7407421093: no masked timeout; if the replay never reaches its end the step fails with the arena state
  const reached=await page.waitForFunction(()=>window.__domArena?.done,null,{timeout:5000}).then(()=>true,()=>false);
  if(!reached){console.log("  replay amistoso: não chegou ao fim em 5 s "+JSON.stringify(await page.evaluate(()=>window.__domArena)));await click('[data-a="daextclose"]').catch(e=>console.log("  replay amistoso: fechar falhou "+e.message));return false}
  const rp=await page.evaluate(()=>({st:{...window.__domArena},hist:JSON.stringify(s.history||[])}));
  const sameKills=rp.st.totalKills===r.res.kills[0]+r.res.kills[1]&&rp.st.shownKills===rp.st.totalKills;
  await click('[data-a="daextclose"]');
  const back=await page.evaluate(()=>({rooms:!!document.querySelector('.rm-room'),ext:window.NexusArena.external(),txt:document.querySelector('.rm-result')?.textContent||'',replay:!!document.querySelector('[data-a="rmreplay"]')}));
  if(!sameKills||rp.hist!==hist0||!back.rooms||back.ext)console.log('  replay amistoso: '+JSON.stringify({kills:r.res.kills,st:rp.st,histOk:rp.hist===hist0,back}));
  await click('[data-a="rmback"]');
  return r.st==='done'&&/AO VIVO/.test(live)&&/Vitória|Derrota/.test(back.txt)&&!back.replay&&r.res.kills.length===2&&r.after===before&&sameKills&&rp.hist===hist0&&back.rooms&&!back.ext;
 });
 // Two real browsers (isolated contexts) against the authoritative lab server (CHATGPT-REVIEW 7399997911/7400012559):
 // in-process server on 127.0.0.1 serving dist/ with an in-memory database; test login with PIN; server-chosen lab pack;
 // invite seen by polling; cards picked by hand; one match on the server; the same result on both screens.
 // (local rooms step above also covers: a batalha ao vivo da sala de teste)
 await feature('UT: batalha contra IA animada na DOM Arena (um único resultado do motor)',async()=>{
  // ut-live-battle: the engine simulates once; the Arena plays that report; the result is announced at the end
  await nav('cards');if(await page.locator('[data-a="utab"][data-id="lobby"]').count())await click('[data-a="utab"][data-id="lobby"]');
  if(!await page.locator('[data-a="cardplay"]').count()){console.log('  batalha UT: botão ausente (squad sem cartas)');return true}
  const before=await page.evaluate(()=>({n:(s.cardWins||0)+(s.cardLosses||0),hist:s.history.length}));
  await click('[data-a="cardplay"]');await page.waitForSelector('.da-shell .da-mode.ext',{timeout:8000}).catch(()=>{});
  const inArena=await page.evaluate(()=>({label:document.querySelector('.da-mode.ext')?.textContent||'',canvas:!!document.querySelector('.da-shell canvas')}));
  await pace(1500);await page.evaluate(()=>{const A=window.NexusArena;A.seek(A.state().duration)});await pace(600);
  const after=await page.evaluate(()=>({n:(s.cardWins||0)+(s.cardLosses||0)}));
  // "Nova partida" at the end stays in Ultimate Team (patch 49): it never leads to the Career draft
  const foot=await page.evaluate(()=>({again:document.querySelectorAll('.da-shell [data-a="cardplay"]').length,career:document.querySelectorAll('.da-shell [data-a="go"]').length}));
  let again=false;
  if(foot.again&&!foot.career){await page.click('.da-shell [data-a="cardplay"]');await page.waitForSelector('.da-shell .da-mode.ext',{timeout:8000}).catch(()=>{});await pace(800);
   again=await page.evaluate(b=>/ULTIMATE TEAM/.test(document.querySelector('.da-mode.ext')?.textContent||'')&&(s.cardWins||0)+(s.cardLosses||0)===b+2,before.n)}
  console.log('  batalha UT: '+JSON.stringify({label:inArena.label.slice(0,60),canvas:inArena.canvas,antes:before.n,depois:after.n,novaPartida:foot,outra:again}));
  await nav('cards');
  return /ULTIMATE TEAM/.test(inArena.label)&&inArena.canvas&&after.n===before.n+1&&again;
 });
 await feature('Salas: janela de escolha de tática no relógio do servidor (teste local)',async()=>{
  // ut-online-sync step 3: after both Prontos, one deadline for both; no start while open; one final answer
  await page.evaluate(()=>{window.NEXUS_SALAS_LOCAL=true});await nav('rooms');
  if(await page.locator('[data-a="rmback"]').count())await click('[data-a="rmback"]');
  await page.check('input[name="rmvis"][value="public"]');await page.check('#rmWin');await click('[data-a="rmcreate"]');
  if(await page.evaluate(()=>DomRooms.room()?.choiceMs)!==20000)return false;
  await click('[data-a="rmguestjoin"]');
  if(await page.locator('.rm-err').count()){console.log('  squad incompleto: janela coberta por tests/rooms-ui.test.mjs');await click('[data-a="rmleave"]');return true}
  await click('[data-a="rmconfirm"]');await click('[data-a="rmready"]');await click('[data-a="rmguestready"]');
  const open=await page.locator('.rm-win').count()&&!await page.locator('[data-a="rmplay"]').count();
  await page.selectOption('#rmFinal','scaling');await click('[data-a="rmchoose"]');
  const r=await page.evaluate(()=>({t:DomRooms.room()?.choice?.host?.tactic,txt:document.querySelector('.rm-room')?.textContent||''}));
  console.log('  janela aberta: '+!!open+' · tática final: '+r.t);await click('[data-a="rmback"]');
  return !!open&&r.t==='scaling'&&/Sua tática final/.test(r.txt);
 });
 await feature('Salas online (laboratório): dois navegadores, convite, Pronto e partida única no servidor',async()=>{
  let lab,db,c1,c2;
  try{
   const S=await import('../server/rooms-server.mjs');const {E:SE,K:SK}=S.loadEngine();db=S.openStore(':memory:');
   // ut-online-sync: a real shared presentation clock, fast for the demo (1 s lead, 40x: a 30-min match takes ~45 s)
   const SPEED=40;lab=S.createServer({db,E:SE,K:SK,testAuth:true,staticDir:dist,show:{lead:1000,speed:SPEED}});await new Promise(ok=>lab.listen(0,'127.0.0.1',ok));
   const LAB=`http://127.0.0.1:${lab.address().port}/?start=paiN%20Gaming`;
   const open=async()=>{const c=await browser.newContext({viewport:{width:1440,height:900}});await c.addInitScript(MENU_ALL);const p=await c.newPage();await p.goto(LAB);
    await p.waitForFunction(()=>typeof s!=='undefined'&&s.team&&window.DomRooms,null,{timeout:30000});
    await p.click('#nav button[data-id="rooms"]');await p.waitForSelector('.rm-hero');return [c,p]};
   let a,b;[c1,a]=await open();[c2,b]=await open();
   if(await a.evaluate(()=>DomRooms.transport())!=='http')return false;
   const login=async(p,u,pin)=>{await p.fill('#rmUser',u);await p.fill('#rmPin',pin);await p.click('[data-a="rmlogin"]');await p.waitForSelector('.rm-banner >> text=conectado como')};
   await login(a,'ana','1234');await login(b,'beto','5678');
   await a.check('input[name="rmvis"][value="private"]');await a.click('[data-a="rmcreate"]');await a.waitForSelector('.rm-room');
   await a.fill('#rmInvite','beto');await a.click('[data-a="rminvite"]');
   await b.waitForSelector('[data-a="rmaccept"]',{timeout:15000});await b.click('[data-a="rmaccept"]');await b.waitForSelector('.rm-state.rm-full');
   await a.waitForSelector('.rm-state.rm-full',{timeout:15000});
   const pickAll=async p=>{await p.click('[data-a="rmstarter"]');await p.waitForSelector('select[data-rmpick]');
    if(!/elenco vazio: 0 de 5/.test(await p.locator('.rm-err').textContent()))return false;// nothing preselected
    for(const r of ['top','jungle','mid','adc','sup']){const v=await p.locator(`select[data-rmpick="${r}"] option`).nth(1).getAttribute('value');await p.selectOption(`select[data-rmpick="${r}"]`,v)}
    await p.click('[data-a="rmconfirm"]');await p.click('[data-a="rmready"]');return true};
   if(!await pickAll(a))return false;
   await b.waitForSelector('text=revelado quando os dois confirmarem',{timeout:15000});
   if(!await pickAll(b))return false;await b.waitForSelector('.rm-state.rm-ready');await a.waitForSelector('.rm-state.rm-ready',{timeout:15000});
   await Promise.all([a.click('[data-a="rmplay"]'),b.click('[data-a="rmplay"]')]);
   // the battle opens by itself on both browsers (no click), with no winner or score yet
   await a.waitForSelector('.da-shell canvas',{timeout:30000});await b.waitForSelector('.da-shell canvas',{timeout:30000});
   const early=await a.evaluate(()=>({res:DomRooms.room().result,txt:document.querySelector('.da-mode')?.textContent||''}));
   if(early.res||!/AO VIVO SINCRONIZADO/.test(early.txt)){console.log('  salas online: resultado antes do fim da transmissão '+JSON.stringify(early));return false}
   // UT online step 2: both watch the match in the DOM Arena on the server's clock (same instant, nothing to speed up)
   const API=`http://127.0.0.1:${lab.address().port}/api`,rid=await a.evaluate(()=>DomRooms.room().id);
   await a.waitForTimeout(4500);
   const [sa,sb]=await Promise.all([a.evaluate(()=>({t:window.__domArena?.t,done:window.__domArena?.done,tag:document.querySelector('.da-mode')?.textContent||''})),b.evaluate(()=>({t:window.__domArena?.t,done:window.__domArena?.done}))]);
   if(!/AO VIVO SINCRONIZADO/.test(sa.tag)||!(sa.t>0)||Math.abs(sa.t-sb.t)>SPEED*2||sa.done){console.log('  salas sincronizadas: '+JSON.stringify({sa,sb}));return false}
   // TV mode (02-MSG-086): the room match draws no speed/play/seek controls at all, only the note, and the clock keeps following the server
   const ctl=await a.evaluate(()=>({btn:document.querySelectorAll('[data-a="daspeed"],[data-a="daplay"],[data-a="daseek"]').length,note:!!document.querySelector('.da-tvnote')}));
   if(ctl.btn!==0||!ctl.note){console.log('  salas sincronizadas: controles na transmissão '+JSON.stringify(ctl));return false}
   const t1=await a.evaluate(()=>window.__domArena.t);await a.waitForTimeout(1500);
   const t2=await a.evaluate(()=>window.__domArena.t);if(!(t2>t1)||t2-t1>SPEED*3){console.log('  salas sincronizadas: controle alterou o relógio '+t1+' → '+t2);return false}
   // 3rd client: the host rejoining from another session gets the same instant; someone outside the room gets nothing
   const tok=async(u,pin)=>(await (await fetch(API+'/test/login',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({user:u,pin})})).json()).token;
   const get=async t=>{const x=await fetch(API+'/rooms/'+rid+'/replay',{headers:{authorization:'Bearer '+t}});return {status:x.status,j:await x.json().catch(()=>({}))}};
   const third=await get(await tok('ana','1234')),ta3=await a.evaluate(()=>window.__domArena.t),out3=await get(await tok('caio','9999'));
   const lagT=third.j.presentation?third.j.presentation.t-ta3:null;
   if(third.status!==200||third.j.winner!==undefined&&!third.j.presentation?.revealed||lagT==null||lagT<0||lagT>SPEED*6||out3.status!==404){console.log('  3º cliente: '+JSON.stringify({status:third.status,lagT,revealed:third.j.presentation?.revealed,winner:third.j.winner,fora:out3.status}));return false}
   report.perf.salasSync=`mesmo instante nos 2 navegadores (diferença ${Math.round(Math.abs(sa.t-sb.t))} s de partida), 3º cliente ${Math.round(lagT)} s à frente (atraso fixo), fora da sala: ${out3.status}`;
   // the end and the winner only when the server reveals them; then back to the rooms for the final result
   await a.waitForFunction(()=>window.__domArena?.done,null,{timeout:120000});await b.waitForFunction(()=>window.__domArena?.done,null,{timeout:120000});
   await a.click('[data-a="daextclose"]');await b.click('[data-a="daextclose"]');
   await a.waitForSelector('.rm-result:not(.rm-live)',{timeout:60000});await b.waitForSelector('.rm-result:not(.rm-live)',{timeout:60000});
   const ra=await a.evaluate(()=>DomRooms.room().result),rb=await b.evaluate(()=>DomRooms.room().result);
   const ta=await a.locator('.rm-result:not(.rm-live) b').first().textContent(),tb=await b.locator('.rm-result:not(.rm-live) b').first().textContent();// first <b> = Vitória/Derrota (the result card now also has the score in a second <b>)
   await a.screenshot({path:join(out,'salas-online-a.png')});await b.screenshot({path:join(out,'salas-online-b.png')});
   const rematch=await a.locator('[data-a="rmrematch"]').count()+await b.locator('[data-a="rmrematch"]').count();// S2: only the host sees Revanche (the guest gets a hint); both see Voltar às salas on the result screen
   const ok=JSON.stringify(ra)===JSON.stringify(rb)&&new Set([ta,tb]).size===2&&rematch===1;
   console.log('  salas online: '+ta+' × '+tb+' · '+ra.kills.join('×')+' · '+ra.minutes+' min');return ok;
  }finally{if(c1)await c1.close();if(c2)await c2.close();if(lab)await new Promise(ok=>lab.close(ok));if(db)db.close()}
 });
 // closed pilot: invitation-code sign-in (replaces the removed Tailscale sign-in, 7440028996) and the one-time starter pack
 await feature('Salas do piloto: entrar com código de convite e enviar sugestão',async()=>{
  let lab,db,c;
  try{
   const S=await import('../server/rooms-server.mjs');const {E:SE,K:SK}=S.loadEngine();db=S.openStore(':memory:');const code=S.createInvite(db,'convidado1');
   lab=S.createServer({db,E:SE,K:SK,invites:true,staticDir:dist});await new Promise(ok=>lab.listen(0,'127.0.0.1',ok));
   c=await browser.newContext({viewport:{width:1440,height:900}});await c.addInitScript(MENU_ALL);const p=await c.newPage();await p.goto(`http://127.0.0.1:${lab.address().port}/?start=paiN%20Gaming`);
   await p.waitForFunction(()=>typeof s!=='undefined'&&s.team&&window.DomRooms,null,{timeout:30000});
   await p.click('#nav button[data-id="rooms"]');await p.waitForSelector('.rm-hero');
   if(await p.locator('#rmUser').count())return false;// invitation mode asks for the code only
   await p.fill('#rmPin',code.toLowerCase());await p.click('[data-a="rmlogin"]');await p.waitForSelector('.rm-banner >> text=conectado como');
   // (the starter pack is offered inside a full room, as in the lab flow above; its once-per-account rule is in rooms-invite)
   // private suggestion channel: the guest sends one; it stays on this PC (listFeedback)
   await p.selectOption('#rmFbCat','ideia');await p.fill('#rmFbText','Live Demo: sugestão de teste');await p.click('[data-a="rmfeedback"]');
   await p.waitForSelector('text=Sugestão enviada');return S.listFeedback(db).length===1;
  }finally{if(c)await c.close();if(lab)await new Promise(ok=>lab.close(ok));if(db)db.close()}
 });
 // UT online, asynchronous challenge (owner 7452103910): the owner leaves a defense and goes OFFLINE; a second, independent
 // browser challenges it; the server plays ONE friendly match (no reward) and the owner sees the same result afterwards
 await feature('UT online: desafio assíncrono (defesa fixada, dono offline, resultado único)',async()=>{
  let lab,db,c1,c2,a1;
  try{
   const S=await import('../server/rooms-server.mjs');const {E:SE,K:SK}=S.loadEngine();db=S.openStore(':memory:');
   const codes={dono:S.createInvite(db,'dono'),rival:S.createInvite(db,'rival')};
   lab=S.createServer({db,E:SE,K:SK,invites:true,staticDir:dist});await new Promise(ok=>lab.listen(0,'127.0.0.1',ok));const url=`http://127.0.0.1:${lab.address().port}/?start=paiN%20Gaming`;
   const open=async(code)=>{const c=await browser.newContext({viewport:{width:1440,height:900}});await c.addInitScript(MENU_ALL);const p=await c.newPage();await p.goto(url);
    await p.waitForFunction(()=>typeof s!=='undefined'&&s.team&&window.DomRooms,null,{timeout:30000});await p.click('#nav button[data-id="rooms"]');await p.waitForSelector('.rm-hero');
    await p.fill('#rmPin',code.toLowerCase());await p.click('[data-a="rmlogin"]');await p.waitForSelector('.rm-banner >> text=conectado como');
    // the starter pack: the lab hands every account the same 5 cards once (server-side, never from the browser)
    await p.evaluate(()=>fetch('/api/test/starter',{method:'POST',headers:{authorization:'Bearer '+sessionStorage.getItem('nexus.rooms.token')}}));await p.reload();await p.waitForFunction(()=>window.DomRooms,null,{timeout:30000});await p.click('#nav button[data-id="rooms"]');await p.waitForSelector('.rm-async');await p.waitForFunction(()=>document.querySelector('[data-rmpick="top"]')?.options.length>1,null,{timeout:15000});return {c,p}};
   // every change re-renders the lobby (new <select> nodes), so each position is looked up again
const pickAll=async p=>{for(const r of ['top','jungle','mid','adc','sup']){await p.evaluate(role=>{const sel=document.querySelector('[data-rmpick="'+role+'"]');const o=sel&&[...sel.options].find(x=>x.value);if(o){sel.value=o.value;sel.dispatchEvent(new Event('change',{bubbles:true}))}},r)}};
   ({c:c1,p:a1}=await open(codes.dono));
   await a1.waitForSelector('.rm-async');await pickAll(a1);await a1.click('[data-a="rmdefend"]');await a1.waitForSelector('text=Defesa fixada');
   await a1.evaluate(()=>fetch('/api/logout',{method:'POST',headers:{authorization:'Bearer '+sessionStorage.getItem('nexus.rooms.token')}}));// the owner goes offline (session ended on the server)
   await c1.close();c1=null;
   const second=await open(codes.rival);c2=second.c;const b=second.p;
   await b.waitForSelector('.rm-async li >> text=dono',{timeout:15000});await pickAll(b);await b.click('.rm-async [data-a="rmchallenge"]');
   await b.waitForSelector('.rm-result, .rm-room',{timeout:30000});
   const n=db.prepare("SELECT COUNT(*) n FROM rooms WHERE host='dono' AND state='done'").get().n;
   const noReward=db.prepare("SELECT COUNT(*) n FROM cards").get().n===10;
   console.log('  desafio assíncrono: '+n+' partida guardada, sem recompensa='+noReward);
   await b.screenshot({path:join(out,'ut-desafio-assincrono.png')});
   return n===1&&noReward;
  }finally{if(c1)await c1.close();if(c2)await c2.close();if(lab)await new Promise(ok=>lab.close(ok));if(db)db.close()}
 });
}
async function careerHome(){
 await feature('Central: próxima partida, titulares, agenda, classificação e perfil',async()=>{
  await nav('home');
  await page.evaluate(()=>{E.autoLine(s);render()});
  // each requirement is named, so a failure says which one (a playoffs agenda once failed silently here)
  const need={titulares:['.v4-squad .v4-p[data-a="profile"]',5],jogar:['.v4-left .v4-play'],entrosamento:['.v4-chem'],atalhos:['.v4-mode',6],classificacao:['.hm-tab li.me'],agenda:['.hm-rounds li.next']};
  const miss=[];for(const [k,[sel,n]] of Object.entries(need)){const c=await page.locator(sel).count();if(n?c!==n:!c)miss.push(k+'='+c)}
  if(miss.length){console.log('  central: faltando '+miss.join(', ')+' (fase '+await game(()=>s.season?.phase||'-')+')');return false}
  // Real hit-test: the centre and the corners of Jogar/Simular and of each story must not be covered by a portrait.
  const covered=await page.evaluate(()=>{const bad=[];const toast=document.getElementById('toast');if(toast)toast.style.visibility='hidden';for(const el of document.querySelectorAll('.v4-play,.v4-sim,.v4-story,.v4-more')){el.scrollIntoView({block:'center'});const b=el.getBoundingClientRect();if(!b.width)continue;for(const [x,y] of [[b.left+b.width/2,b.top+b.height/2],[b.left+b.width*.15,b.top+b.height*.3],[b.right-b.width*.15,b.top+b.height*.3],[b.left+b.width*.15,b.bottom-b.height*.3],[b.right-b.width*.15,b.bottom-b.height*.3]]){const hit=document.elementFromPoint(x,y);if(hit&&!el.contains(hit))bad.push(el.className+' <- '+(hit.closest('.v4-p')?.className||hit.tagName))}}if(toast)toast.style.visibility='';scrollTo(0,0);return bad});
  if(covered.length){console.log('  sobreposição:',covered.slice(0,4).join('; '));return false}
  // the profile only shows a story for players that have real data (honest: no invented history), so open the first starter that has one
  const withStory=await page.evaluate(()=>[...document.querySelectorAll('.v4-squad .v4-p[data-a="profile"]')].map(e=>e.dataset.id).find(id=>/ut-career/.test(window.NexusPlayerStory(id)||''))||null);
  if(!withStory){console.log('  nenhum dos 5 titulares tem história real');return false}
  await page.evaluate(id=>document.querySelector(`.v4-squad .v4-p[data-a="profile"][data-id="${id}"]`).click(),withStory);// the cards overlap on purpose (fan); the hit-test above already covers Jogar/Simular
  await page.waitForSelector('dialog#modal[open]',{timeout:5000});
  const ok=await page.locator('dialog#modal[open]').count()===1&&await page.locator('dialog#modal .pl-tabs').count()===1&&await page.locator('dialog#modal .ut-facts, dialog#modal .ut-stats, dialog#modal .ut-tl').count()>0;
  if(!ok)console.log('  perfil sem a história real do jogador');
  if(await page.locator('dialog#modal[open]').count())await click('dialog#modal [data-a="close"]');
  return ok;
 });
 await feature('Central: escalação incompleta leva ao Elenco (sem Jogar ativo) e o card VS usa o escudo do clube',async()=>{
  await nav('home');
  const keep=await game(()=>({...s.lineup}));
  await page.evaluate(()=>{s.lineup.jungle=null;render()});
  const st=await page.evaluate(()=>({fix:document.querySelector('.v4-left .v4-play.v4-fix')?.dataset.id,sim:!!document.querySelector('.v4-sim.ghosted[disabled]'),top:document.querySelector('.dm-cta.dm-cta-fix')?.textContent||'',crest:document.querySelectorAll('.v4-bug em.v4-cr .teamlogo').length}));
  await page.evaluate(k=>{Object.assign(s.lineup,k);render()},keep);
  const back=await page.locator('.v4-left .v4-play:not(.v4-fix)').count();
  if(!(st.fix==='roster'&&st.sim&&/escala/i.test(st.top)&&st.crest===2&&back===1)){console.log('  escalação incompleta: '+JSON.stringify({...st,back}));return false}
  return true;
 });
 // Playoffs: the agenda and the subtitle follow the club's open series (once "Nada agendado" and "MD1" here).
 // Separate browser context: isolated storage, the demo save is never touched.
 await feature('Central nos playoffs: agenda mostra a série e o formato MD3',async()=>{
  const c2=await browser.newContext({viewport:{width:1440,height:900}});await c2.addInitScript(MENU_ALL);
  try{
   const p=await c2.newPage();const u=new URL(page.url());u.searchParams.set('start','paiN Gaming');u.searchParams.delete('trace');
   await p.goto(u.toString());await p.waitForFunction(()=>typeof s!=='undefined'&&s.team&&typeof E!=='undefined',null,{timeout:30000});
   const r=await p.evaluate(()=>{const q=E.seasonInfo(s),opp=(q.standings||[]).map(x=>x.id||x.team).find(id=>id&&id!==s.team);
    s.season.phase='playoffs';s.season.playoffs={stage:'semifinal',qualified:[s.team,opp],series:[{a:s.team,b:opp,stage:'semifinal',bestOf:3,scoreA:1,scoreB:0,winner:null}]};
    page='home';render();const row=document.querySelector('.hm-rounds li.next');return {opp,row:row?.textContent||'',sub:document.body.textContent.includes('Playoffs · MD3')}});
   const ok=/Playoffs/.test(r.row)&&/Semifinal/.test(r.row)&&/1–0/.test(r.row)&&r.sub;
   if(!ok)console.log('  playoffs: '+JSON.stringify(r).slice(0,300));
   return ok;
  }finally{await c2.close()}
 });
}
async function matchEntries(){
 await feature('Partida: todos os pontos de entrada levam ao fluxo único',async()=>{
  // Central, top bar, menu, keyboard shortcut and the campus card: none may open the legacy Draft Lab.
  const land=async()=>{await pace(250);return await game(()=>page)};const seen=[];
  await nav('home');await click('.v4-play');seen.push(await land());
  await nav('home');await click('.dm-cta');seen.push(await land());
  await nav('home');await click('#nav [data-a="go"][data-id="pickban"]');seen.push(await land());
  await nav('home');const k=await page.evaluate(()=>DomShell.order().flatMap(([,x])=>x).indexOf('pickban')+1);if(k>0&&k<10){await page.keyboard.press(String(k));seen.push(await land())}
  await nav('complex');await click('.cx-card[data-id="pickban"]');seen.push(await land());
  const legacyInMenu=await page.locator('#nav [data-id="draft"]').count();
  await status('entradas: '+seen.join(', '));
  return seen.length>=5&&seen.every(p=>p==='pickban')&&legacyInMenu===0;
 });
}
async function sidebar(){
 if(!VP||VP.w/VP.z>900)await feature('Menu horizontal: compactar e expandir',async()=>{
  await nav('home');
  await click('[data-a="dmcollapse"]');await pace(400);
  const col=await page.evaluate(()=>[DomShell.collapsed(),getComputedStyle(document.querySelector('#nav .dm-nav[data-id="roster"] span')).display]);
  await click('[data-a="dmcollapse"]');await pace(300);
  const back=await page.evaluate(()=>[DomShell.collapsed(),getComputedStyle(document.querySelector('#nav .dm-nav[data-id="roster"] span')).display]);
  return col[0]===true&&col[1]==='none'&&back[0]===false&&back[1]!=='none';
 });
}
async function storage(){
 // job offers: on a copy of the career with the season closed; accept one, check, then put the career back
 await feature('Temporada encerrada: proposta de emprego troca de clube mantendo as cartas',async()=>{
  const keep=await page.evaluate(()=>JSON.stringify(s));
  try{
   await page.evaluate(()=>{E.seasonInfo(s);s.season.phase='finished';s.season.finished=true;s.coins=777;save()});
   await nav('league');await page.waitForSelector('#jobOffers [data-a="jobaccept"]',{timeout:6000});
   const to=await page.locator('#jobOffers [data-a="jobaccept"]').first().getAttribute('data-id');
   await click('#jobOffers [data-a="jobaccept"]');
   await page.waitForFunction(t=>s.team===t,to,{timeout:15000});
   return await page.evaluate(()=>s.coins===777&&E.lineup(s).length===5&&s.manager.past.length>0&&NexusStore.status().ok);
  }finally{await page.evaluate(t=>{s=JSON.parse(t);save();render()},keep)}
 });
 // owner's requests of 08/12: team crest next to team names, and the menu fits without sideways scrolling
 await feature('Telas: escudo junto do nome do time e menu sem rolagem lateral',async()=>{
  await nav('market');await page.waitForTimeout(700);
  const r=await page.evaluate(()=>({crests:document.querySelectorAll('#view .tl-i').length,side:document.documentElement.scrollWidth-window.innerWidth,settings:(document.querySelector('#nav button[data-id="settings"]')?.getBoundingClientRect().width||0)>20}));
  const ok=r.crests>0&&r.side<=1&&r.settings;if(!ok)console.log('  telas: '+JSON.stringify(r));return ok;
 });
 // owner's request of 08/12: real shirts. They exist only where the local pictures exist (never in CI).
 await feature('Elenco: camisa real do time quando o arquivo local existe',async()=>{
  await nav('roster');await page.waitForTimeout(1200);
  const r=await page.evaluate(()=>({files:(window.NEXUS_KIT_FILES||[]).length,list:Array.isArray(window.NEXUS_KIT_FILES),mine:[...document.querySelectorAll('#view .avatar>.kit[data-art]')].filter(k=>(window.NEXUS_KIT_FILES||[]).includes(k.dataset.art)).length,art:document.querySelectorAll('#view .avatar>.kit.art').length}));
  console.log('  camisas: '+JSON.stringify(r));return r.list&&(r.mine===0||r.art>0);
 });
 await feature('Armazenamento: cópia de segurança e restauração',async()=>{
  await nav('settings');
  await page.evaluate(()=>NexusStore.backup(store,'Cópia da demo',JSON.stringify(s)));
  const day=await game(()=>s.day);
  await page.evaluate(()=>{s.day+=1;save();render()});
  await page.waitForSelector('#storePanel [data-a="stbrestore"]',{timeout:6000});
  await click('#storePanel [data-a="stbrestore"]');
  await page.waitForFunction(d=>s.day===d,day,{timeout:6000});
  return await page.evaluate(()=>NexusStore.status().ok&&localStorage.getItem(store)===JSON.stringify(s));
 });
 // STORE-V2: on by default; writes next to the current save, is confirmed equal after a reload, recovers a record that is
 // ahead (after a backup), and can be switched off and on in Configurações
 await feature('Armazenamento: salvamento reforçado grava junto, recupera e liga/desliga',async()=>{
  const ready=()=>page.waitForFunction(()=>window.NexusSaveV2&&typeof s!=='undefined'&&s.team,null,{timeout:20000});
  const flip=async()=>{await nav('settings');await page.waitForSelector('#savev2',{state:'attached'});await openSettings();await Promise.all([page.waitForEvent('load'),page.click('#savev2')]);await ready()};
  const keep=await page.evaluate(()=>JSON.stringify(s));
  const wrote=await page.evaluate(async()=>{s.day+=1;save();await NexusSaveV2.idle();const x=await NexusSaveV2.read();return NexusSaveV2.on()&&!!x&&x.day===s.day&&x.team===s.team});
  await page.reload();await page.waitForFunction(()=>window.NexusSaveV2&&NexusSaveV2.check(),null,{timeout:20000});
  const check=await page.evaluate(()=>NexusSaveV2.check());
  const ahead=await page.evaluate(async()=>{const v=NexusStoreV2.createStoreV2({db:NexusStoreV2.idbDb(indexedDB)});const r=await v.load(store);const x=r.state;x.save.day+=3;x.seq+=5;await v.save(store,x,r.rev);return x.save.day});
  await page.reload();await ready();
  const recovered=await page.waitForFunction(d=>s.day===d,ahead,{timeout:15000}).then(()=>true,()=>false);
  const backed=await page.evaluate(async d=>{for(const b of await NexusStore.backups(store)){const x=await NexusStore.readBackup(store,b.id);if(x&&x.day===d)return true}return false},ahead-3);
  await flip();const off=await page.evaluate(()=>!NexusSaveV2.on()&&NexusSaveV2.status()==='desligado');
  await flip();const back=await page.evaluate(()=>NexusSaveV2.on());
  await page.evaluate(t=>{s=JSON.parse(t);save();render()},keep);
  const ok=wrote&&check==='igual ao atual na abertura'&&recovered&&backed&&off&&back;
  if(!ok)console.log('  salvamento reforçado: '+JSON.stringify({wrote,check,recovered,backed,off,back}));return ok;
 });
 // store-abas: a second tab on the same save advances it; the stale first tab must not overwrite it, must warn,
 // keep its own progress as a backup, and continue from the newest save after a reload.
 await feature('Armazenamento: duas abas no mesmo save sem perda',async()=>{
  const p2=await ctx.newPage();
  try{
   await p2.goto(page.url());await p2.waitForFunction(()=>window.NexusStore&&typeof s!=='undefined'&&s.team,null,{timeout:20000});
   // 1) this tab has no unsaved progress: it follows the newer save by itself and keeps saving
   const dayA=await p2.evaluate(()=>{s.day+=2;return save()&&s.day});
   const adopted=await page.waitForFunction(d=>s.day===d,dayA,{timeout:6000}).then(()=>true,()=>false);
   const savesAfter=await page.evaluate(()=>save()&&NexusStore.status().ok);
   if(!adopted||!savesAfter){console.log('  abas: aba sem progresso pendente não adotou o save novo '+JSON.stringify({adopted,savesAfter,day:await game(()=>s.day),dayA,dirty:await game(()=>window.NexusStoreUI?.dirtyKeys()),ev:await game(()=>window.NexusStoreUI?.lastEvent)}));return false}
   await p2.reload();await p2.waitForFunction(()=>window.NexusStore&&typeof s!=='undefined'&&s.team,null,{timeout:20000});
   // 2) this tab has unsaved progress when the other one saves: refuse, keep a backup, warn
   await page.waitForTimeout(600);// let the reload's own startup save reach this tab first
   await page.evaluate(()=>{s.day+=1});// progress not saved yet
   const day2=await p2.evaluate(()=>{s.day+=3;return save()&&s.day});if(!day2){console.log('  abas: a 2ª aba não salvou');return false}
   const w2=await p2.evaluate(()=>NexusStore.writer);
   await page.waitForFunction(()=>/outra aba/.test(document.getElementById('toast')?.textContent||''),null,{timeout:6000}).catch(()=>{});
   const warnedEarly=/outra aba/.test(await toastText());
   const r=await page.evaluate(async()=>{const L=async()=>(await NexusStore.backups(store)).map(x=>x.label.slice(0,12)+'@'+x.at%100000);const before=await L();const ok=save();await NexusStore.pending;return {ok,where:NexusStore.status().where,before,after:await L()}});
   // the other tab may autosave again: what matters is that the stored save is still tab 2's, not this tab's
   const kept=await page.evaluate(()=>{const m=JSON.parse(localStorage.getItem(store+':meta')||'{}'),x=JSON.parse(localStorage.getItem(store)||'{}');return {writer:m.writer,day:x.day}});
   // look for the label anywhere in the list (several backups may be close in time); log the store status on failure
   const bk=await page.evaluate(()=>NexusStore.backups(store).then(b=>b.map(x=>x.label).find(l=>/Conflito entre abas/.test(l))||b.map(x=>x.label).join('|')));
   if(r.ok||r.where!=='conflict'||kept.writer!==w2||kept.day!==day2||!/Conflito entre abas/.test(bk)||!warnedEarly){const diag=await page.evaluate(()=>NexusStore.status());console.log('  abas: '+JSON.stringify({r,kept,w2,day2,bk,warnedEarly,diag}));return false}
   await p2.close();
   await page.reload();await page.waitForFunction(()=>window.NexusStore&&typeof s!=='undefined'&&s.team,null,{timeout:20000});
   return await page.evaluate(d=>s.day===d&&save()&&NexusStore.status().ok,day2);
  }finally{if(!p2.isClosed())await p2.close()}
 });
 // Session Trace (local playtest log): visible chip, semantic events only, valid NDJSON, pause/clear, save untouched.
 // Clicks are dispatched on the element (same click event the logger captures): this step checks the log, not aiming.
 await feature('Session Trace: registro visível, só eventos permitidos, exportar, pausar e limpar',async()=>{
  const p3=await ctx.newPage();
  try{
   const u=new URL(page.url());u.searchParams.set('trace','1');u.searchParams.delete('start');
   await p3.goto(u.toString());await p3.waitForFunction(()=>window.NexusTrace&&document.getElementById('dom-trace'),null,{timeout:20000});
   const save0=await p3.evaluate(()=>localStorage.getItem(store));
   await p3.evaluate(q=>document.querySelector(q).click(),'#nav button[data-id="market"]');await p3.waitForTimeout(300);
   const r=await p3.evaluate(()=>{const nd=NexusTrace.ndjson(),p=NexusTraceLib.parse(nd);return {n:p.events.length,bad:p.bad.length,nav:p.events.some(e=>e.type==='nav'&&e.page==='market'),
    free:p.events.some(e=>Object.values(e).some(v=>typeof v==='string'&&/\s/.test(v))),chip:document.getElementById('dom-trace').textContent}});
   await p3.evaluate(q=>document.querySelector(q).click(),'#dom-trace [data-tr="toggle"]');const before=await p3.evaluate(()=>NexusTrace.size);
   await p3.evaluate(q=>document.querySelector(q).click(),'#nav button[data-id="home"]');const paused=await p3.evaluate(b=>NexusTrace.paused&&NexusTrace.size===b,before);
   await p3.evaluate(()=>NexusTrace.clear());const cleared=await p3.evaluate(()=>NexusTrace.size===0);
   const saveSame=await p3.evaluate(s0=>{const a=JSON.parse(s0||'{}'),b=JSON.parse(localStorage.getItem(store)||'{}');return a.team===b.team&&a.day===b.day},save0);
   const ok=r.n>=2&&r.bad===0&&r.nav&&!r.free&&/REC/.test(r.chip)&&paused&&cleared&&saveSame;
   if(!ok)console.log('  trace: '+JSON.stringify({r,paused,cleared,saveSame}));
   // the regular game (no badge, no ?trace) records nothing
   const off=await page.evaluate(()=>!window.NexusTrace&&!document.getElementById('dom-trace'));
   if(!off)console.log('  trace: ligado fora da demo privada');
   return ok&&off;
  }finally{if(!p3.isClosed())await p3.close()}
 });
}
async function simulation(){
 await feature('Simulação: delegar treino e simular uma semana',async()=>{
  await nav('staff');
  await click('[data-a="smdel"][data-id="training|staff"]');
  if(await game(()=>E.migrateDelegation(s).areas.training)!=='staff')return false;
  const before=await game(()=>s.wins+s.losses);
  await click('[data-a="smgo"][data-id="week"]');
  await page.waitForFunction(()=>!window.DomSim.running(),null,{timeout:120000});
  const last=await page.evaluate(()=>window.DomSim.last());
  await click('[data-a="smdel"][data-id="training|manual"]');
  return !!last&&last.played>0&&await game(()=>s.wins+s.losses)===before+last.played;
 });
}
async function newCareer(){
 // 7389029372: a profile without a save shows the club selector (no club hired automatically); nothing is stored
 // before the confirmation; the sheet shows roster and simulated labels; confirming starts at the chosen club.
 // owner's request of 08/12: a first-time player creates an account and starts with no career
 await feature('Conta: primeira entrada cria a conta e começa sem carreira',async()=>{
  if(!await page.evaluate(()=>window.NexusAccount?.needs()))return !!await page.evaluate(()=>window.NexusAccount);
  await page.waitForSelector('#accnew');
  const first=await page.evaluate(()=>({bar:document.getElementById('dmContext')?.offsetParent!=null,saved:!!localStorage.getItem(store),tabs:[...document.querySelectorAll('#nav button[data-id]')].filter(b=>b.offsetParent).map(b=>b.dataset.id).sort().join()}));
  await page.fill('#accnewName','ab');await click('#accnew button');const refused=await page.locator('#accnew').count();
  await page.fill('#accnewName','Treinador Demo');await click('#accnew button');await page.waitForSelector('.nc-pick');
  const after=await page.evaluate(()=>({name:window.NexusAccount.name(),hello:document.querySelector('.nc-eyebrow')?.textContent||'',saved:!!localStorage.getItem(store)}));
  const ok=!first.bar&&!first.saved&&first.tabs==='home,rooms'&&refused===1&&after.name==='Treinador Demo'&&/Treinador Demo/.test(after.hello)&&!after.saved;
  if(!ok)console.log('  conta: '+JSON.stringify({first,refused,after}));return ok;
 });
 await feature('Nova carreira: escolha explícita do clube com ficha',async()=>{
  const sel=await page.evaluate(()=>!!document.querySelector('.nc-pick'));
  if(!sel){const ok=await page.evaluate(()=>!!localStorage.getItem(store));if(!ok)console.log('  nova carreira: seletor ausente sem save');return ok}
  const before=await page.evaluate(()=>localStorage.getItem(store));if(before){console.log('  nova carreira: save gravado antes da escolha');return false}
  await page.selectOption('#ncregion','Brazil');await page.waitForTimeout(150);
  await click('#ncsearch');await page.keyboard.type('pain',{delay:40});await page.waitForTimeout(150);
  await click('[data-a="ncteam"][data-id="paiN Gaming"]');await page.waitForSelector('.nc-sheet .nc-roster li');
  const sh=await page.evaluate(()=>({rows:document.querySelectorAll('.nc-roster li').length,sim:/simulad/.test(document.querySelector('.nc-kv')?.textContent||''),stored:!!localStorage.getItem(store),titles:document.querySelector('.nc-titles')?.textContent||''}));
  if(sh.rows<1||!sh.sim||sh.stored||!sh.titles||sh.titles.includes('[object')){console.log('  nova carreira:',JSON.stringify(sh));return false}
  await page.screenshot({path:join(out,'shots','nova-carreira.png')}).catch(()=>{});
  await click('[data-a="ncgo"]');await page.waitForTimeout(400);
  return await page.evaluate(()=>!document.querySelector('.nc-pick')&&s.team==='paiN Gaming'&&!!localStorage.getItem(store));
 });
}
async function resetCareer(){
 // Settings "Nova carreira": confirmed backup, selector, cancel keeps the career byte-for-byte; choosing another club
 // starts there; then back to paiN so the following steps keep their expectations.
 await feature('Nova carreira pelas Configurações: cancelar preserva, confirmar troca de clube',async()=>{
  await nav('settings');const before=await page.evaluate(()=>localStorage.getItem(store));
  await click('[data-a="reset"]');await page.waitForSelector('.nc-pick',{timeout:6000});
  const mid=await page.evaluate(()=>localStorage.getItem(store));if(mid!==before){console.log('  reset: save alterado antes da escolha');return false}
  await click('[data-a="nccancel"]');await page.waitForTimeout(300);
  const back=await page.evaluate(()=>({sel:!!document.querySelector('.nc-pick'),same:true}));if(back.sel){console.log('  reset: cancelar não voltou');return false}
  if(await page.evaluate(()=>localStorage.getItem(store))!==before){console.log('  reset: cancelar mudou o save');return false}
  const labels=await page.evaluate(async()=>(await NexusStore.backups(store)).map(b=>b.label));if(!labels.some(l=>/reiniciar/.test(l))){console.log('  reset: sem cópia antes de reiniciar',labels);return false}
  await nav('settings');await click('[data-a="reset"]');await page.waitForSelector('.nc-pick',{timeout:6000});
  await click('[data-a="ncteam"][data-id="LOUD"]');await click('[data-a="ncgo"]');await page.waitForTimeout(300);
  const t1=await page.evaluate(()=>s.team);
  await nav('settings');await click('[data-a="reset"]');await page.waitForSelector('.nc-pick',{timeout:6000});
  await page.selectOption('#ncregion','Brazil');await click('[data-a="ncteam"][data-id="paiN Gaming"]');await click('[data-a="ncgo"]');await page.waitForTimeout(300);
  return t1==='LOUD'&&await page.evaluate(()=>s.team==='paiN Gaming'&&!document.querySelector('.nc-pick'));
 });
}
async function growthStory(){
 // 7389284267: the Central highlight uses potential - intrinsic rating over the whole roster and shows the margin
 await feature('Central: destaque de evolução coerente com o elenco inteiro',async()=>{
  await nav('home');
  const v=await page.evaluate(()=>{const room=s.roster.map(id=>E.player(s,id)).filter(Boolean).map(p=>p.potential-p.rating);const max=Math.max(...room);
   const h=document.querySelector('.v4-story.feat h3')?.textContent||'';return {max,h}});
  const ok=v.max>=3?v.h.includes('(+'+v.max+')'):v.h.includes('+'+v.max)&&/perto do teto/.test(v.h);
  if(!ok)console.log('  destaque:',JSON.stringify(v));return ok;
 });
}
async function shell(){
 await feature('Menu inicial: três modos ao abrir, pela marca DOM, Esc fecha, sem reabrir na mesma sessão',async()=>{
  await page.evaluate(()=>{save();sessionStorage.setItem('dom-menu-test','1');sessionStorage.removeItem('dom-menu-seen')});
  await page.reload({waitUntil:'load'});await page.waitForSelector('#nav button[data-id]');
  const auto=await page.waitForSelector('.dsm-veil .dsm-mode',{timeout:5000}).then(()=>true).catch(()=>false);
  const modes=await page.$$eval('.dsm-veil .dsm-mode b',b=>b.map(x=>x.textContent));
  await click('.dsm-veil [data-a="dsmcards"]');await pace(400);
  const cards=await page.evaluate(()=>!document.querySelector('.dsm-veil')&&document.querySelector('#nav button[data-id="cards"]')?.classList.contains('active'));
  await click('.dm-brand');await page.waitForSelector('.dsm-veil',{timeout:3000});
  await click('.dsm-veil [data-a="dsmrooms"]');await pace(400);
  const rooms=await page.evaluate(()=>document.querySelector('#nav button[data-id="rooms"]')?.classList.contains('active'));
  await click('.dm-brand');await page.waitForSelector('.dsm-veil',{timeout:3000});await page.keyboard.press('Escape');
  const esc=await page.evaluate(()=>!document.querySelector('.dsm-veil'));
  await page.reload({waitUntil:'load'});await page.waitForSelector('#nav button[data-id]');await pace(500);
  const again=await page.evaluate(()=>!!document.querySelector('.dsm-veil'));
  await page.evaluate(()=>sessionStorage.removeItem('dom-menu-test'));
  await click('.dm-brand');await page.waitForSelector('.dsm-veil',{timeout:3000});await click('.dsm-veil [data-a="dsmcareer"]');await pace(300);
  const ok=auto&&modes.length===3&&/Carreira/i.test(modes[0])&&/Salas/i.test(modes[2])&&cards&&rooms&&esc&&!again;
  if(!ok)console.log('  menu inicial: '+JSON.stringify({auto,modes,cards,rooms,esc,again}));
  return ok;
 });
 await feature('Shell DOM: marca, menu agrupado e atalhos',async()=>{
  await nav('home');
  const info=await page.evaluate(()=>({title:document.title,groups:document.querySelectorAll('.dm-group-title').length,ded:document.querySelector('.dm-dedication')?.textContent,cta:!!document.querySelector('#dmContext .dm-cta'),dup:!!document.querySelector('#topnav:not([hidden])')}));
  if(info.title!=='DOM Esports Manager'||info.groups<3||!/DOM/.test(info.ded||'')||!info.cta||info.dup)return false;
  await page.keyboard.press('2');await pace(300);
  const second=await page.evaluate(()=>document.querySelector('#nav .dm-nav.active')?.dataset.id);
  await page.keyboard.press('?');await pace(300);const help=await page.evaluate(()=>document.getElementById('modal').open);
  await page.keyboard.press('Escape');await pace(200);
  return second==='complex'&&help;
 });
}
async function squad(){
 await feature('Elenco: montar escalação',async()=>{
  await nav('roster');
  if(await game(()=>E.lineup(s).length)<5)await click('[data-a="autoline"]');
  // V4 layout: five filled lane cards and one card per contracted player.
  const lay=await page.evaluate(()=>[document.querySelectorAll('.er-board .er-lane:not(.ghost)').length,document.querySelectorAll('.er-grid .er-card').length,s.roster.length]);
  if(lay[0]!==5||lay[1]!==lay[2])return false;
  return await game(()=>E.lineup(s).length)===5;
 });
 await feature('Elenco: treino de mecânica',async()=>{
  await nav('roster');await gate();
  await moveTo(...await page.locator('#training').boundingBox().then(b=>[b.x+b.width/2,b.y+b.height/2]));
  await page.selectOption('#training','mechanics');await pace(300);
  const d0=await game(()=>s.day);
  for(let i=0;i<3;i++)await click('[data-a="train"]');
  return await game(()=>s.day)===d0+3&&await game(()=>s.training)==='mechanics';
 });
}
async function marketSearch(){
 // 7389087781: the list follows the input as you type (no button), accent-insensitive, focus kept; situation filter.
 await feature('Mercado: busca instantânea e filtro de agentes livres',async()=>{
  await nav('market');
  await page.click('#search');await page.keyboard.type('tátu',{delay:60});await page.waitForTimeout(200);
  const r=await page.evaluate(()=>({focus:document.activeElement?.id,names:[...document.querySelectorAll('.mk-row .mk-id b')].map(b=>b.textContent),count:document.querySelector('[data-mk-count]')?.textContent}));
  if(r.focus!=='search'||!r.names.some(n=>/^tatu$/i.test(n))||Number(r.count)!==r.names.length&&r.names.length<50){console.log('  mercado:',JSON.stringify(r));return false}
  await page.fill('#search','');await page.dispatchEvent('#search','input');await page.selectOption('#mkstatus','livre');await page.waitForTimeout(200);
  const free=await page.evaluate(()=>[...document.querySelectorAll('.mk-row .mk-id small')].map(x=>x.textContent));
  if(!free.length||!free.every(t=>/Agente livre/.test(t))){console.log('  mercado livres:',free.slice(0,3));return false}
  await page.evaluate(()=>document.querySelector('[data-a="mkclear"]')?.click());await page.waitForTimeout(200);
  return await page.evaluate(()=>!document.querySelector('#search').value&&!document.querySelector('#mkstatus').value);
 });
}
async function market(){
 await feature('Mercado: negociar agente livre',async()=>{
  await nav('market');
  await click('#filter');await page.selectOption('#filter','sup');await page.waitForTimeout(150);
  // V4 layout: filtered rows are all supports; the real-data radar, when present, is labelled as unverified.
  const mk=await page.evaluate(()=>({rows:document.querySelectorAll('.mk-row').length,radar:document.querySelectorAll('.mk-radar li').length,label:!!document.querySelector('.mk-badge.nv')}));
  if(!mk.rows||(mk.radar&&!mk.label))return false;
  await click('[data-a="sign"]');
  await page.waitForSelector('dialog#modal[open]',{timeout:4000});
  const n0=await game(()=>s.roster.length);
  if(await page.locator('#offerFee').count())await click('[data-a="negotiate"],[data-a="confirmrenew"]');
  const msg=await toastText();
  if(await page.locator('dialog#modal[open]').count())await click('dialog#modal [data-a="close"]');
  return msg.length>0||await game(()=>s.roster.length)>n0;
 });
}
async function sponsors(){
 await feature('Patrocínios: avaliar e assinar',async()=>{
  await nav('sponsors');
  // V4 stage: the open-offers counter matches the engine.
  const st=await page.evaluate(()=>[document.querySelectorAll('.sp-kvs b')[2]?.textContent,String(E.sponsorInfo(s).offers.length)]);
  if(st[0]!==st[1])return false;
  const offers=await page.locator('[data-a="spaccept"]').count();
  if(offers){const a0=await game(()=>s.sponsors.active.length);await click('[data-a="spaccept"]');return await game(()=>s.sponsors.active.length)===a0+1}
  return await page.locator('.nx-deals').count()>0;
 });
}
let sideFlip=0;
async function playMatch(){
 let played=false;
 await feature('Draft alternado: bans e picks',async()=>{
  await nav('pickban');
  if(await page.locator('[data-a="pbcancel"]').count())await click('[data-a="pbcancel"]');
  const side=sideFlip++%2?'red':'blue';
  await click(`[data-a="pbstart"][data-id="${side}"]`);
  let waited=false,sawComp=false;
  for(let guard=0;guard<45;guard++){
   const st=await game(()=>{const i=E.phaseInfo(s);return i&&{done:i.done,you:i.yourTurn,type:i.type,step:i.step}});
   if(!st)return false;if(st.done)break;
   if(!st.you){
    // the opponent takes its time (owner, 08/12): checked once, then skipped like a person in a hurry
    if(!waited){await pace(1200);const now=await game(()=>E.phaseInfo(s).step),panel=await page.locator('#bdScout').count();
     if(now!==st.step||!panel){console.log('  draft: adversário respondeu na hora ou sem análise '+JSON.stringify({antes:st.step,depois:now,panel}));return false}waited=true}
    await click('[data-a="pbskip"]');continue}
   if(!sawComp)sawComp=await page.locator('#bdScout .bd-comp').count()>0;
   // Like a person: look at the grid, then take the analyst's highlighted suggestion.
   await click('.nx-tile.sug');
  }
  if(!sawComp){console.log('  draft: a análise de composição não apareceu');return false}
  const i=await game(()=>E.phaseInfo(s));
  const all=[...i.bans.blue,...i.bans.red,...i.picks.blue.map(p=>p.key),...i.picks.red.map(p=>p.key)];
  return i.done&&all.length===20&&new Set(all).size===20;
 });
 await feature('Adversário: só jogadores reais (vaga coberta por agente livre, nunca "Reserva IA")',async()=>{
  const st=await game(()=>{const ep=Object.values(E.draftTools.enemyPlayers(s)),o=E.next(s);return {syn:ep.filter(p=>String(p.id).startsWith('ai-')).length,own:ep.every(p=>E.clubOf(s,p)===o?.id),n:ep.length}});
  if(st.syn||!st.own||st.n!==5){console.log('  adversário: '+JSON.stringify(st));return false}
  return true;
 });
 await feature('Partida: simulação',async()=>{
  const h0=await game(()=>s.history.length),t=Date.now();
  await click('[data-a="pbarena"]');
  await page.evaluate(()=>window.NexusArena?.setCoach?.(null));// pause covered by its own step
  await page.waitForFunction(n=>s.history.length>n,h0,{timeout:15000});
  const ms=Date.now()-t;report.perf.lastMatchMs=ms;report.perf.maxMatchMs=Math.max(report.perf.maxMatchMs||0,ms);
  const r=await game(()=>s.history[0]);report.matches++;played=true;
  await status(`${r.win?'Vitória':'Derrota'} ${r.kills}×${r.enemy} contra ${r.opponent}`);
  // one live-match screen (7439052752): the match opens in the DOM Arena, live; Partida shows a pointer, not a copy
  await page.waitForSelector('.da-mode.live',{timeout:6000});
  if(await game(()=>page)!=='arena'){console.log('  partida ao vivo fora da DOM Arena');return false}
  return r.draftMode==='alternado'&&Number.isFinite(r.kills);
 });
 if(played)await feature('DOM Arena: partida visual',async()=>{
  await page.waitForSelector('#domArenaCanvas',{timeout:6000});
  // Watch like a viewer: visible runs at 2x (about a minute per game); CI jumps through the timeline.
  await click('[data-a="daspeed"][data-id="'+(CI?'8':'2')+'"]');
  const t0=Date.now();let shot=false;
  for(;;){
   await gate();
   const st=await game(()=>window.__domArena);
   if(!st)return false;
   if(!shot&&st.t>st.duration*.45){shot=true;await page.screenshot({path:join(out,'shots','arena-'+String(report.matches).padStart(3,'0')+'.png')}).catch(()=>{});await page.locator('#domArenaScore').screenshot({path:join(out,'shots','placar-'+String(report.matches).padStart(3,'0')+'.png')}).catch(()=>{});
    // V5 scoreboard: gold split bar and both objective rows come from the engine snapshot
    if(!await page.locator('#domArenaScore .da-goldbar i').count()||await page.locator('#domArenaScore .da-objs .da-o').count()!==8){console.log('  arena: placar V5 incompleto');return false}}
   if(st.done){report.perf.arenaWatchMs=Date.now()-t0;if(!(st.shownKills===st.totalKills&&st.narration>0)){console.log('  arena: abates mostrados '+st.shownKills+'/'+st.totalKills+', narração '+st.narration);return false}
     // LIVE BATTLE step 1: one ability effect per real engine kill, never more, never decorative
     if(st.abilities!==st.shownKills){console.log('  arena: efeitos de habilidade '+st.abilities+' para '+st.shownKills+' abates');return false}
     // DOM ANIMATION ENGINE (prototype): the 3D view of the same match opens, uses the original figure for every champion
     // without the private model cache (CI, Live Demo) or says WebGL is unavailable, and closes leaving the 2D map
     if(await page.locator('[data-a="da3d"]').count()){
      const auto=await page.waitForFunction(()=>window.NexusAnim3D?.active(),null,{timeout:8000}).then(()=>true,()=>false);
      if(auto){await click('[data-a="da3d"]');await pace(300);if(await page.evaluate(()=>localStorage.getItem('nexus-3d'))!=='off'){console.log('  arena 3D: preferência desligada não foi guardada');return false}}
      else if(await page.evaluate(()=>!window.__a3dAuto&&localStorage.getItem('nexus-3d')!=='off')){console.log('  arena 3D: não abriu sozinha');return false}
      await click('[data-a="da3d"]');
      await page.waitForFunction(()=>window.__anim3d&&window.__anim3d()&&window.__anim3d().loadMs!=null,null,{timeout:30000}).catch(()=>{});
      const v=await page.evaluate(()=>({a:window.__anim3d?.()||null,tag:document.querySelector('.an3d-tag')?.textContent||'',msg:document.querySelector('.an3d-msg')?.textContent||''}));
      const ok3d=v.a&&(v.a.unavailable==='webgl'?/WebGL/.test(v.msg):(v.a.scenery&&v.a.models+v.a.original===10&&/PROTÓTIPO/.test(v.tag)&&/ilustrativa/.test(v.tag)));
      // picture of the 3D map late in the match (fallen towers visible), then back to where the clock was
      if(!v.a.unavailable){const at=await page.evaluate(()=>{const t=window.__domArena.t;NexusArena.seek(window.__domArena.duration*.75);return t});await pace(900);
       await page.locator('.an3d').screenshot({path:join(out,'arena-3d.png')}).catch(()=>{});await page.evaluate(t=>NexusArena.seek(t),at)}
      await click('[data-a="da3d"]');await pace(300);
      if(!ok3d||await page.locator('.an3d').count()){console.log('  arena 3D: '+JSON.stringify(v));return false}
      report.perf.anim3d=v.a.unavailable?'sem WebGL':v.a.models+' modelos, '+v.a.original+' figuras originais, '+v.a.loadMs+' ms'}
     // graphics presets (presentation only): Econômico removes the 3D view; Baixo opens it at 30 FPS and 1x resolution;
     // the match clock and kills shown are the same before and after; back to Auto
     if(await page.locator('#domArenaGfx').count()){const k0=await page.evaluate(()=>window.__domArena?.shownKills);
      await page.selectOption('#domArenaGfx','economico');await pace(400);
      const eco=await page.evaluate(()=>({btn:!!document.querySelector('[data-a="da3d"]:not([hidden])'),open:!!document.querySelector('.an3d'),gfx:JSON.parse(localStorage.getItem('nexus.gfx')||'{}').preset}));
      if(eco.btn||eco.open||eco.gfx!=='economico'){console.log('  gráficos Econômico: '+JSON.stringify(eco));return false}
      await page.selectOption('#domArenaGfx','baixo');await pace(400);
      if(await page.locator('[data-a="da3d"]:not([hidden])').count()){await click('[data-a="da3d"]');
       await page.waitForFunction(()=>window.__anim3d&&window.__anim3d()&&(window.__anim3d().loadMs!=null||window.__anim3d().unavailable),null,{timeout:30000}).catch(()=>{});
       const lo=await page.evaluate(()=>window.__anim3d?.()||null);await click('[data-a="da3d"]');await pace(300);
       if(lo&&!lo.unavailable&&(lo.preset!=='baixo'||lo.fpsCap!==30||lo.dpr>1||lo.models!==0)){console.log('  gráficos Baixo: '+JSON.stringify(lo));return false}
       report.perf.gfxBaixo=lo?.unavailable?'sem WebGL':'baixo: '+lo.original+' figuras, '+lo.fpsCap+' FPS máx., resolução '+lo.dpr+'x'}
      await page.selectOption('#domArenaGfx','auto');await pace(300);
      const k1=await page.evaluate(()=>window.__domArena?.shownKills);if(k1<k0){console.log('  gráficos: abates exibidos mudaram '+k0+' → '+k1);return false}}
    // V5 timeline: markers exist, all inside the bar, and a click on one jumps the replay to just before that moment
    const mk=await page.$$eval('.da-tl .da-mk',b=>b.map(x=>({t:+x.dataset.id,l:parseFloat(x.style.left)})));if(!mk.length||mk.some(x=>!(x.l>=0&&x.l<=100))){console.log('  arena: marcadores ausentes ou fora da barra ('+mk.length+')');return false}
    await page.evaluate(()=>document.querySelector('.da-tl')?.scrollIntoView({block:'center'}));// elementFromPoint is null off-screen
    const free=await page.evaluate(()=>[...document.querySelectorAll('.da-tl .da-mk')].filter(b=>{const r=b.getBoundingClientRect(),cx=r.x+r.width/2,cy=r.y+r.height/2,dx=Math.min(2,r.width/4),dy=Math.min(1,r.height/4);/* centre and the click helper's jitter extremes: markers can overlap on narrow viewports *//* and the click goes through the selector [data-id] + first(): two events in the same second share an id, so only a marker that IS the first with its id may be chosen (arena-mk-flaky, 2 failures in ~100 runs) */return document.querySelector('.da-tl .da-mk[data-id="'+b.dataset.id+'"]')===b&&[[0,0],[dx,0],[-dx,0],[0,dy],[0,-dy]].every(([x,y])=>document.elementFromPoint(cx+x,cy+y)===b)}).map(b=>+b.dataset.id));if(!free.length){console.log('  arena: nenhum marcador livre de '+mk.length);return false}
    const tgt=free[Math.floor(free.length/2)];await page.evaluate(()=>{window.__nxClicks=[];if(!window.__nxRec){window.__nxRec=1;for(const t of ['pointerdown','click'])document.addEventListener(t,e=>{const h=e.target,b=h.closest?.('[data-a]');(window.__nxClicks||[]).push({t,x:Math.round(e.clientX),y:Math.round(e.clientY),tag:h.tagName,cls:String(h.className||'').slice(0,40),a:b?.dataset.a||null,id:b?.dataset.id||null,clock:window.__domArena?.t})},true)}});await click('.da-tl .da-mk[data-id="'+tgt+'"]');let st2=await game(()=>({...window.__domArena}));const clicks=await page.evaluate(()=>window.__nxClicks||[]);if(st2.t!==Math.max(0,tgt-4))console.log('  arena: evidência do clique '+JSON.stringify({tgt,clicks,dup:mk.filter(x=>x.t===tgt).length}));await page.evaluate(()=>{const A=window.NexusArena;A.seek(A.state().duration)});const ok=Number.isFinite(tgt)&&st2.t===Math.max(0,tgt-4)&&st2.playing===false&&st2.done===false;if(ok){// a click 2 px beside a dot (on the strip, not on another marker) also jumps to that marker
     const near=await page.evaluate(()=>{for(const b of document.querySelectorAll('.da-tl .da-mk')){const r=b.getBoundingClientRect(),x=r.x+r.width+2,y=r.y+r.height/2,h=document.elementFromPoint(x,y);if(h&&!h.closest('.da-mk')&&h.closest('.da-tlw')&&h.id!=='domArenaSeek'){let best=null,bd=1e9;for(const m of document.querySelectorAll('.da-tl .da-mk')){const q=m.getBoundingClientRect(),d=Math.hypot(x-(q.x+q.width/2),y-(q.y+q.height/2));if(d<bd){bd=d;best=m}}if(best===b)return {x,y,t:+b.dataset.id}}}return null});
     if(near){await page.mouse.click(near.x,near.y);const st3=await game(()=>({...window.__domArena}));if(st3.t!==Math.max(0,near.t-4)){console.log('  arena: clique ao lado do marcador sem efeito '+JSON.stringify({near,st3}));await page.evaluate(()=>{const A=window.NexusArena;A.seek(A.state().duration)});return false}await page.evaluate(()=>{const A=window.NexusArena;A.seek(A.state().duration)})}}if(!ok)console.log('  arena: salto esperado '+(tgt-4)+', obtido '+JSON.stringify({t:st2.t,playing:st2.playing,done:st2.done}));return ok}// finished replay: paused exactly 4 s before the moment
   const limit=st.duration/((st.speed||1)*20)*1000*2+20000; // twice the expected watch time
   if(Date.now()-t0>limit*(st.playing?1:3))throw Error('a partida visual não terminou a tempo: '+JSON.stringify(st));
   await sleep(400);
  }
 });
 if(played)await feature('Partida: notas e MVP',async()=>{
  await nav('pickban');
  await page.waitForSelector('.nx-last',{timeout:5000});
  const box=await page.locator('.nx-last').boundingBox();if(box)await moveTo(box.x+box.width*.7,box.y+40);
  await pace(1600); // time to read the grades
  const n=await page.locator('.nx-last .nx-grade').count(),mvp=await page.textContent('.nx-last .tag');
  return n===10&&/MVP/.test(mvp||'');
 });
 if(played)await feature('Fluxo da partida: pós-jogo, próxima partida e replay pausado',async()=>{
  // Same screen: post-game step is active, "Próxima partida" returns to the pre-game lobby.
  const post=await page.textContent('.mf-steps li.on').catch(()=>'');
  if(!/Pós-jogo/.test(post||''))return false;
  // Reloading the page keeps the post-game step (s.matchFlow) and never duplicates the result.
  const n1=await game(()=>s.history.length);await page.evaluate(()=>save());await page.reload({waitUntil:'load'});await page.waitForSelector('#nav button[data-id]');
  await nav('pickban');if(!/Pós-jogo/.test(await page.textContent('.mf-steps li.on').catch(()=>'')||'')||await game(()=>s.history.length)!==n1)return false;
  const n0=await game(()=>s.history.length);
  await click('[data-a="mfnext"]');
  if(!/Pré-jogo/.test(await page.textContent('.mf-steps li.on')||''))return false;
  // A match cannot start without a completed draft.
  await page.evaluate(()=>{const b=document.createElement('button');b.dataset.a='pbarena';document.body.append(b);b.click();b.remove()});
  await page.evaluate(()=>window.NexusArena?.setCoach?.(null));// pause covered by its own step
  if(await game(()=>s.history.length)!==n0)return false;
  // The menu entry is a replay: labelled and paused.
  await nav('arena');await page.waitForSelector('#domArenaCanvas',{timeout:6000});await pace(400);
  const tag=await page.textContent('.da-mode').catch(()=>'');
  return /REPLAY/.test(tag||'')&&await game(()=>window.__domArena&&!window.__domArena.playing);
 });
 // desafios-semanais: play the week's challenge, reproduce it by its code (identical result), watch it in the Arena;
 // the career save is never touched (separate save)
 await feature('Desafio semanal: jogar, reproduzir pelo código e assistir na DOM Arena',async()=>{
  const h0=await game(()=>s.history.length);await nav('challenges');await page.waitForSelector('.ch-board');
  // fight first: playing opens the arena with the challenge's own teams; the result is hidden until asked or the end
  const playThenReveal=async()=>{await click('[data-a="chplay"]');await page.waitForSelector('.da-mode.ext',{timeout:8000});await pace(600);
   const teams=await page.evaluate(()=>{const C=window.NexusChallenges,scn=C.scenario(C.weekId(new Date())),t=document.body.textContent;return t.includes(scn.own)&&t.includes(scn.opp)});
   await click('[data-a="daextclose"]');await page.waitForSelector('.ch-pending');if(await page.locator('.ch-result').count()||!teams)throw new Error('desafio: spoiler ou time errado');
   await click('[data-a="chreveal"]');await page.waitForSelector('.ch-result h3')};
  await page.selectOption('#chTactic','aggressive');await playThenReveal();
  const r1=await page.textContent('.ch-result h3'),code=(await page.textContent('#chCode')||'').trim();
  await page.fill('#chInput',code);await click('[data-a="chparse"]');await playThenReveal();
  const r2=await page.textContent('.ch-result h3');
  await click('[data-a="chwatch"]');await page.waitForSelector('.da-mode.ext',{timeout:6000});await pace(600);await click('[data-a="daextclose"]');await page.waitForSelector('.ch-board');
  const ok=/^\d+\.\d{4}-W\d{2}\.aggressive$/.test(code)&&r1===r2&&await game(()=>s.history.length)===h0;if(!ok)console.log('  desafio: '+JSON.stringify({code,r1,r2}));return ok;
 });
 if(played)await feature('Temporada: tabela e calendário',async()=>{
  await nav('league');await pace(900);
  // P1 integrity: a Tier 1 season lists only documented participants and labels its basis.
  if(await game(()=>{const L=window.NexusLeagues,q=s.season;if(!q.league||q.league.tier!==1)return true;const set=new Set(L.tier1('Brazil').teams);return q.teams.every(id=>set.has(id))&&/participantes documentados/.test(document.querySelector('.lg-eyebrow')?.textContent||'')})!==true)return false;
  // International line only when the team has documented appearances.
  if(await game(()=>(window.NexusLeagues.appearances(s.team).length>0)===!!document.querySelector('.lg-intl'))!==true)return false;
  const q=await game(()=>{const q=E.seasonInfo(s);return {finished:q.finished,phase:q.phase,w:q.standings.reduce((n,x)=>n+x.wins,0),l:q.standings.reduce((n,x)=>n+x.losses,0)}});
  // V4 view: one row per team, our row highlighted, results listed after a played match.
  const v=await page.evaluate(()=>({rows:document.querySelectorAll('.lg-table tbody tr').length,me:document.querySelectorAll('.lg-table tr.me').length,res:document.querySelectorAll('.lg-res li').length,n:E.seasonInfo(s).standings.length}));
  // clube-ficha: another club's name opens its read-only sheet; the career's club never changes
  const t0=await game(()=>s.team);await page.click('.lg-table tr:not(.me) [data-a="clubsheet"]');await page.waitForSelector('#modal .nc-sheet .nc-roster');
  const ro=await page.evaluate(()=>({go:document.querySelectorAll('#modal [data-a="ncgo"]').length,name:document.querySelector('#modal .nc-sh h2')?.textContent||''}));
  await page.click('#modal [data-a="close"]');if(ro.go||!ro.name||await game(()=>s.team)!==t0){console.log('  ficha do clube: '+JSON.stringify(ro));return false}
  return q.w===q.l&&v.rows===v.n&&v.me===1&&v.res>0;
 });
 const fin=await game(()=>E.seasonInfo(s).finished).catch(()=>false);
 if(fin)await feature('Temporada: concluir e iniciar a próxima',async()=>{
  const n=await game(()=>E.seasonInfo(s).number);
  await click('[data-a="newseason"]');report.seasons++;
  return await game(()=>E.seasonInfo(s).number)===n+1;
 });
 await feature('Inicialização: interface única, sem flash da UI legada',async()=>{
  // reload with a frame probe: no legacy frame, one bootstrap, no duplicated nav; the test save is kept
  await page.evaluate(()=>save());await page.addInitScript(()=>{window.__bootBad=0;const t0=performance.now(),tick=()=>{const b=document.body;if(b&&(!b.classList.contains('dm-h')||document.querySelector('.wordmark,aside .brand,.sidefoot')))window.__bootBad++;if(performance.now()-t0<4000)requestAnimationFrame(tick)};requestAnimationFrame(tick)});
  await page.reload({waitUntil:'load'});await page.waitForSelector('#nav button[data-id]',{state:'attached'});await sleep(600);
  const r=await page.evaluate(()=>({bad:window.__bootBad,booted:!!window.NEXUS_BOOTED,flag:document.documentElement.hasAttribute('data-boot'),nav:document.querySelectorAll('#nav button[data-id]').length,ids:new Set([...document.querySelectorAll('#nav button[data-id]')].map(b=>b.dataset.id)).size}));
  return r.bad===0&&r.booted&&!r.flag&&r.nav>0&&r.nav===r.ids;
 });
 await feature('Desempenho: memória e DOM',async()=>{
  const m=await game(()=>({heapMB:performance.memory?Math.round(performance.memory.usedJSHeapSize/1048576):null,dom:document.getElementsByTagName('*').length,saveKB:Math.round(JSON.stringify(s).length/1024)}));
  report.perf.heapMB=m.heapMB;report.perf.domNodes=m.dom;report.perf.saveKB=m.saveKB;report.perf.maxHeapMB=Math.max(report.perf.maxHeapMB||0,m.heapMB||0);
  return m.saveKB<4096;
 });
}
async function cycle(){
 ctl.cycle++;report.cycles++;
 if(ctl.cycle===1){await newCareer();await resetCareer();await growthStory()}
 await feature('Abertura: telas principais',async()=>{
  for(const id of ['home','roster','market','pickban','arena','league','sponsors','cards','settings']){await nav(id);await pace(250)}
  return true;
 });
 await shell();await complex();await inbox();await inboxLevels();await phoneMenu();await riotArtSwitch();await clubShirts();await squad();await sponsors();await marketSearch();await market();
 for(let m=0;m<Math.min(MATCHES,8);m++){await playMatch();if(m%3===2){await squad()}}
 await inboxChoice();
 await simulation();
 await staffHire();
 await transferTalks();
 await ultimateTeam();
 await careerHome();
 await lotesBeta();
 await storage();
 await sidebar();
 await matchEntries();
 await saveReport();
}

/* ---------- Lotes 1B/2 do beta: novos fluxos (CLAUDE.md: todo fluxo novo ganha passo) ---------- */
async function lotesBeta(){
 await feature('Carreira: pausa para falar com o coach no minuto 10 e a ordem entra na partida',async()=>{
  await nav('pickban');if(await page.locator('[data-a="pbcancel"]').count())await click('[data-a="pbcancel"]');
  await page.evaluate(()=>{E.autoLine(s);E.phaseStart(s,'blue');E.phaseAuto(s);render()});await nav('home');await nav('pickban');
  if(!await page.locator('[data-a="pbarena"]').count()){console.log('  coach carreira: draft não ficou pronto');return false}
  const n=await page.evaluate(()=>s.history.length);await click('[data-a="pbarena"]');await page.waitForSelector('#domArenaScore',{timeout:15000});
  if(await page.locator('[data-a="daspeed"][data-id="8"]').count())await click('[data-a="daspeed"][data-id="8"]');
  const open=await page.waitForSelector('#domArenaCoach',{timeout:90000}).then(()=>true,()=>false);if(!open){console.log('  coach carreira: sem pausa');return false}
  await click('[data-a="dacoach"][data-id="scaling"]');await pace(600);
  const r=await page.evaluate(()=>({h:s.history.length,c:s.history[0]?.report?.coach?.length||0}));await page.evaluate(()=>{window.NexusArena.setCoach(null);window.NexusArena.seek(window.__domArena.duration)});await nav('home');
  return r.h===n+1&&r.c===1;
 });
 await feature('Vendas e propostas: colocar um jogador à venda e retirar da venda',async()=>{
  await nav('sales');await page.waitForSelector('#salesRoster',{timeout:8000});
  if(!await page.locator('[data-sale="list"]').count()){console.log('  vendas: elenco sem jogador para listar');return false}
  const id=await page.locator('[data-sale="list"]').first().getAttribute('data-id');
  await click('[data-sale="list"][data-id="'+id+'"]');
  const on=await page.evaluate(i=>E.saleListed(s).some(l=>l.id===i),id);
  await click('[data-sale="unlist"][data-id="'+id+'"]');
  const off=await page.evaluate(i=>!E.saleListed(s).some(l=>l.id===i),id);
  await nav('home');return on&&off;
 });
 await feature('Tema da carreira: o clube com paleta medida pinta o acento; Configurações volta ao vermelho DOM e religa',async()=>{
  await nav('home');
  const state=()=>page.evaluate(()=>({theme:document.documentElement.dataset.teamTheme||'',br:getComputedStyle(document.documentElement).getPropertyValue('--br-1').trim(),themed:!!window.NexusTeamTheme?.vars(s.team),team:s.team}));
  const a=await state();if(a.themed?a.theme!==a.team:a.theme!==''){console.log('  tema: '+JSON.stringify(a));return false}
  await nav('settings');await page.waitForSelector('#teamTheme',{state:'attached',timeout:8000});
  if(!await page.isVisible('#teamTheme [data-tt]'))await click('#teamTheme h3');
  await click('[data-tt="off"]');const off=await state();
  if(!await page.isVisible('#teamTheme [data-tt]'))await click('#teamTheme h3');
  await click('[data-tt="on"]');const on=await state();
  await nav('home');
  return off.theme===''&&off.br==='#f25a6f'&&on.theme===a.theme;
 });
 await feature('Paleta do clube: degradê e escudo em ladrilho na Central, contraste do texto >= 4,5',async()=>{
  await nav('home');
  const r=await page.evaluate(()=>{const cs=getComputedStyle(document.documentElement),P=window.NexusTeamPalette,mid=cs.getPropertyValue('--team-mid').trim(),us=document.querySelector('.v4-bug .us');
   return{mid,ratio:P&&mid?P.ratio('#ffffff',mid):0,tile:!!(us&&us.querySelector('.tc')),grad:us?/linear-gradient/.test(getComputedStyle(us).backgroundImage):false,gold:P&&mid?P.isGold(mid):true}});
  if(!/^#[0-9a-f]{6}$/i.test(r.mid)||r.ratio<4.5||!r.tile||!r.grad||r.gold){console.log('  paleta: '+JSON.stringify(r));return false}
  return true;
 });
 await feature('Copa UT: pausa para falar com o coach (painel com 5 posturas, texto sem porcentagem, decisão guardada, pular até o fim)',async()=>{
  await nav('cards');await click('[data-a="utab"][data-id="lobby"]');
  if(await page.locator('[data-a="dcupnew"]').count())await click('[data-a="dcupnew"]');
  if(await page.locator('[data-a="dcup"]').count())await click('[data-a="dcup"]');else if(await page.locator('[data-a="dcupwatch"]').count())await click('[data-a="dcupwatch"]');else{console.log('  coach: sem partida da copa para abrir');return false}
  await page.waitForSelector('.da-shell .da-mode.ext',{timeout:8000});
  if(await page.locator('[data-a="daplay"]').count())await click('[data-a="daplay"]');
  await click('[data-a="daspeed"][data-id="8"]');
  const shown=await page.waitForSelector('#domArenaCoach',{timeout:60000}).then(()=>true).catch(()=>false);
  if(!shown){console.log('  coach: o painel de pausa não apareceu');return false}
  const p=await page.evaluate(()=>({t:window.__domArena.t,playing:window.__domArena.playing,txt:document.getElementById('domArenaCoach').innerText,n:document.querySelectorAll('#domArenaCoach button[data-a="dacoach"]').length}));
  if(p.n!==5||p.playing||p.t<600||/\d\s*%/.test(p.txt)||!/Sugestão do analista/.test(p.txt)){console.log('  coach: '+JSON.stringify(p));return false}
  await pace(600);await click('#domArenaCoach button[data-id="aggressive"]');await page.waitForSelector('#domArenaCoach',{state:'detached',timeout:8000});
  const d=await game(()=>({used:DomUtCup.coachState(s)?.used,tactic:DomUtCup.coachState(s)?.tactic,pending:!!DomUtCup.migrate(s).pending}));
  if(d.used<1||d.tactic!=='aggressive'||!d.pending){console.log('  coach: '+JSON.stringify(d));return false}
  // 'pular' to the end: the match ends with no further pause and the result is revealed once
  await page.evaluate(()=>{const A=window.NexusArena;A.seek(A.state().duration)});await pace(900);
  const e=await game(()=>({pending:!!DomUtCup.migrate(s).pending}));
  if(e.pending||await page.locator('#domArenaCoach').count()){console.log('  coach: o fim não revelou ou o painel ficou aberto '+JSON.stringify(e));return false}
  return true;
 });
 await feature('Aviso de save reiniciado: diálogo com "Entendi", aparece uma vez e some',async()=>{
  const r=await page.evaluate(()=>{const R=window.NexusSaveReset;if(!R)return{err:'sem módulo'};const k='live-demo-aviso';localStorage.setItem(R.FLAG(k),'1');const d=R.show(k);
   const dlg=document.getElementById('saveResetNotice');return{shown:!!dlg,title:dlg&&/reinicia as carreiras salvas/.test(dlg.innerText),btn:!!(dlg&&dlg.querySelector('[data-reset-ok]'))}});
  if(r.err||!r.shown||!r.title||!r.btn){console.log('  aviso: '+JSON.stringify(r));return false}
  await pace(500);await click('#saveResetNotice [data-reset-ok]');
  const g2=await page.evaluate(()=>({gone:!document.getElementById('saveResetNotice'),flag:localStorage.getItem(window.NexusSaveReset.FLAG('live-demo-aviso'))}));
  if(!g2.gone||g2.flag==='1'){console.log('  aviso: '+JSON.stringify(g2));return false}
  return true;
 });
 await feature('Painel de remoção: ocultar um jogador troca o nome por "Atleta oculto" na tela e restaurar devolve',async()=>{
  const r=await page.evaluate(()=>{const X=window.NexusTakedown,E=window.NexusEngine;if(!X||!E)return{err:'sem módulo'};const id=s.roster[0],nm=E.P[id].name;
   const before=nm;
   X.apply(E.D,[{kind:'player',id,reason:'demo',at:1}]);render();
   const hidden=E.P[id].name;const txt=document.getElementById('view').innerText;const shown=/Atleta oculto/.test(txt)||hidden==='Atleta oculto';
   X.apply(E.D,[]);render();return{before,hidden,shown,after:E.P[id].name}});
  if(r.err||r.hidden!=='Atleta oculto'||r.after!==r.before){console.log('  remoção: '+JSON.stringify(r));return false}
  return true;
 });
 await feature('Copa UT: o rival é um clube fictício e o nome não colide com nenhum jogador real',async()=>{
  const r=await page.evaluate(()=>{const N=window.NexusUtRivals;if(!N)return{err:'sem módulo'};const T=N.taken();const bad=[];for(let i=0;i<20;i++){const c=N.club('live|'+i,i%3);if(!c.fictional||c.nicks.length!==5||T.has(N.norm(c.name))||c.nicks.some(n=>T.has(N.norm(n))))bad.push(c.name)}return{bad,size:T.size}});
  if(r.err||r.bad.length){console.log('  rivais: '+JSON.stringify(r));return false}
  return true;
 });
 await feature('Temporada: a nota de folga só aparece quando a liga tem número ímpar de times',async()=>{
  await nav('league');
  const r=await page.evaluate(()=>{const q=NexusEngine.seasonInfo(s),note=window.NexusRoundNote?window.NexusRoundNote.text(q):null,shown=[...document.querySelectorAll('#view p[role=note]')].some(p=>/Folga/.test(p.textContent));return{byes:q.byes,note:!!note,shown}});
  if(r.note!==r.shown||(r.byes&&r.byes.length>0)!==r.note){console.log('  folga: '+JSON.stringify(r));return false}
  return true;
 });
 await feature('Salas: a tela diz o estado real do servidor (nunca finge estar online)',async()=>{
  await page.evaluate(()=>{try{sessionStorage.setItem('dom-menu-more','1');localStorage.setItem('dom-menu-all','1')}catch(e){}render()});
  const id=await page.evaluate(()=>{const b=[...document.querySelectorAll('#nav button')].find(x=>/salas/i.test(x.getAttribute('aria-label')||x.textContent));return b?b.dataset.id:null});
  if(!id){console.log('  sem botão de Salas');return false}
  await nav(id);const txt=await page.evaluate(()=>document.querySelector('#view')?.textContent||'');
  return /não configurad|verificando|desligado|inacessível|responde|online|salas/i.test(txt)&&!/conectado ao servidor oficial/i.test(txt);
 });
 await feature('Contato: página com 4 assuntos prontos, e-mail do projeto montado por script, Copiar e-mail e créditos',async()=>{
  const p2=await page.context().newPage();
  try{
   await p2.goto(new URL('contato.html',page.url()).href,{waitUntil:'load'});
   const hrefs=await p2.$$eval('#ct a[data-s]',as=>as.map(a=>decodeURIComponent(a.getAttribute('href'))));
   const ok4=hrefs.length===4&&hrefs.every(h=>h.startsWith('mailto:dombeyel@gmail.com?subject=[DOM Esports Manager] '))&&['Feedback','Bug','Denúncia/Remoção','URGENTE'].every(s=>hrefs.some(h=>h.includes('] '+s+'&')));
   const copy=await p2.locator('#cp').count(),cred=await p2.evaluate(()=>/Leaguepedia/.test(document.body.innerText)&&/Soundridemusic/.test(document.body.innerText));
   await p2.screenshot({path:join(out,'contato.png')});
   console.log('  contato: '+hrefs.length+' assuntos, copiar='+copy+', créditos='+cred);return ok4&&copy===1&&cred;
  }finally{await p2.close()}
 });
}

/* ---------- Reload the same tab when dist/ changes ---------- */
let reloadPending=false,lastBuild=0;
async function buildTime(){let t=0;for(const f of await readdir(dist))if(/\.(js|css|html)$/.test(f))t=Math.max(t,(await stat(join(dist,f))).mtimeMs);return t}
async function applyReload(){
 reloadPending=false;stepName='recarregando novo build';
 try{commit=execSync('git rev-parse --short HEAD',{cwd:root}).toString().trim()}catch{}
 report.builds.push({at:new Date().toISOString(),commit});
 await feature('Novo build: recarregar e manter save',async()=>{
  const before=await game(()=>JSON.stringify({team:s.team,day:s.day,history:s.history.length}));
  await page.reload({waitUntil:'load'});await page.waitForSelector('#nav button[data-id]');
  const after=await game(()=>JSON.stringify({team:s.team,day:s.day,history:s.history.length}));
  return before===after;
 });
 console.log('↻ novo build carregado na mesma aba ('+commit+')');
}
if(WATCH){lastBuild=await buildTime();setInterval(async()=>{try{const t=await buildTime();if(t>lastBuild+500){lastBuild=t;await sleep(1500);reloadPending=true}}catch{}},3000)}

/* ---------- Main loop ---------- */
process.on('SIGINT',async()=>{await saveReport();await liveFinal();await browser.close().catch(()=>{});process.exit(0)});
await openSession();
console.log(`NEXUS Live Demo em ${URL_} · relatório: ${out}`);
if(!CI&&!flag('autostart'))await status();else ctl.state='running';
let exit=0;
try{
 while(report.cycles<MAX_CYCLES){
  try{await cycle()}
  catch(e){
   if(e instanceof Restart){console.log('↺ reiniciando com save novo');await openSession();continue}
   if(/Target .*closed|browser has been closed/i.test(e.message)){console.log('Navegador fechado.');break}
   logError('runner',e.message);console.log('erro do executor:',e.message);await sleep(1000);
  }
 }
}finally{
 await saveReport();
 const f=report.summary;exit=f.failing>0||f.errors>0?1:0;
  DS?.progress("live-demo",{phase:f.passing===f.features?"concluída":"com falhas",done:f.features,total:f.features,detail:f.passing+"/"+f.features+" aprovadas, "+f.errors+" erros de página"});DS?.event(f.passing===f.features?"ok":"erro","Live Demo "+f.passing+"/"+f.features+" aprovadas");
 console.log(`Resumo: ${f.passing}/${f.features} funcionalidades aprovadas, ${f.errors} erros de página. ${join(out,'report.md')}`);
 if(VP){const seen=new Map();for(const o of report.overflow)if(!seen.has(o.name))seen.set(o.name,o);console.log(`Overflow horizontal em ${VP.w}x${VP.h}${VP.z!==1?'@'+VP.z:''}: ${seen.size} passo(s)`);for(const o of seen.values())console.log(`  ${o.name}: +${o.doc}px ${o.offenders.map(x=>x.sel+' +'+x.over).join(', ')}`)}
 if(MAX_CYCLES!==Infinity){await liveFinal();await browser.close().catch(()=>{});server.close();process.exit(CI?exit:0)}
}
