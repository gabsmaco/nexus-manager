// DOM ANIMATION ENGINE: real measurement (owner mission P1): 2D map alone vs 3D view with original figures vs 3D with
// animated GLB models, 2 and then 10 characters, on a real engine match of the UT cup. Reports FPS, JS heap, the
// browser's total working set and the WebGL renderer actually used (software rendering is reported as such).
// Needs a built dist/ and, for the GLB scenarios, .cache/models (private, never published). One browser; mem-guard first.
//   NEXUS_BROWSER="<Edge>" node tests/browser/anim3d-bench.mjs <dist> <models-dir> [out.json]
import http from 'node:http';
import {readFileSync,existsSync,statSync,writeFileSync} from 'node:fs';
import {join,extname,resolve,normalize,sep} from 'node:path';
import {execFileSync} from 'node:child_process';
import {pathToFileURL} from 'node:url';
const {chromium}=await import(pathToFileURL(process.env.NEXUS_PLAYWRIGHT||resolve('live-demo/node_modules/playwright-core/index.mjs')).href);
const [dist,models,out]=[resolve(process.argv[2]||'dist'),process.argv[3]?resolve(process.argv[3]):null,process.argv[4]];
const MIME={'.html':'text/html; charset=utf-8','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.json':'application/json','.glb':'model/gltf-binary','.wasm':'application/wasm','.webp':'image/webp','.png':'image/png','.jpg':'image/jpeg','.zip':'application/zip'};
const srv=http.createServer((q,r)=>{let p=decodeURIComponent(new URL(q.url,'http://x').pathname);if(p==='/')p='/index.html';
 const base=p.startsWith('/private-models/')&&models?models:dist,rel=p.startsWith('/private-models/')&&models?p.slice('/private-models'.length):p;
 const f=normalize(join(base,rel));if(!f.startsWith(base+sep)||!existsSync(f)||!statSync(f).isFile()){r.writeHead(404);return r.end()}
 r.writeHead(200,{'content-type':MIME[extname(f)]||'application/octet-stream'});r.end(readFileSync(f))});
await new Promise(ok=>srv.listen(0,'127.0.0.1',ok));const url=`http://127.0.0.1:${srv.address().port}/`;
const browser=await chromium.launch({executablePath:process.env.NEXUS_BROWSER||undefined,headless:true,args:['--ignore-gpu-blocklist','--enable-gpu-rasterization']});
const ws=()=>{try{return Math.round(Number(execFileSync('powershell',['-NoProfile','-NonInteractive','-Command',"(Get-CimInstance Win32_Process -Filter \"Name='msedge.exe'\" | Where-Object { $_.CommandLine -match 'playwright' } | Measure-Object WorkingSetSize -Sum).Sum"],{encoding:'utf8',windowsHide:true}).trim())/2**20)}catch{return null}};
const results=[];const errors=[];
async function scenario(name,{three=false,repeat=false,only=0}){
 const ctx=await browser.newContext({viewport:{width:1600,height:900}});const page=await ctx.newPage();page.on('pageerror',e=>errors.push(name+': '+e.message));
 await page.addInitScript(([repeat,only])=>{localStorage.setItem('nexus.anim3d.repeat',repeat?'1':'0');localStorage.setItem('nexus.anim3d.only',String(only));if(repeat)window.NEXUS_PRIVATE_MODELS=true},[repeat,only]);
 await page.goto(url);await page.waitForSelector('#nav button[data-id]',{timeout:30000});
 // a fresh browser has no career: pick a club the way a player does (same steps as the Live Demo)
 if(await page.locator('.nc-pick').count()){await page.selectOption('#ncregion','Brazil');await page.click('[data-a="ncteam"][data-id="paiN Gaming"]');
  await page.waitForSelector('[data-a="ncgo"]');await page.click('[data-a="ncgo"]');await page.waitForFunction(()=>!document.querySelector('.nc-pick'),null,{timeout:10000})}
 // a real UT cup match from the engine (same flow the player uses), opened in the DOM Arena
 await page.evaluate(()=>{const E=NexusEngine,R=['top','jungle','mid','adc','sup'];window.s=window.s||E.initial('LOUD');
  s.cards=R.map((r,i)=>({uid:'b'+i,id:E.D.players.find(p=>p.team==='T1'&&p.role===r).id,rating:80,rarity:'OURO'}));s.squad=Object.fromEntries(R.map((r,i)=>[r,'b'+i]));s.utCup=null;
  const x=DomUtCup.start(s),g=x.game;NexusArena.openExternal({day:'copa',opponent:'IA',label:'BENCH',win:g.win,kills:g.kills,enemy:g.enemy,minutes:g.minutes,report:g.report,draft:g.draft});page='arena';render()});
 await page.waitForSelector('.da-shell canvas',{timeout:15000}).catch(async e=>{
  console.log('diagnóstico: '+JSON.stringify(await page.evaluate(()=>({page:typeof page!=='undefined'?page:'?',shell:!!document.querySelector('.da-shell'),canvas:!!document.querySelector('.da-shell canvas'),ext:window.NexusArena?.external?.(),text:(document.querySelector('#app,main')||document.body).innerText.slice(0,300)}))));throw e});
 const t0=Date.now();
 if(three){await page.click('[data-a="da3d"]');await page.waitForFunction(()=>window.__anim3d&&window.__anim3d()&&window.__anim3d().loadMs!=null,null,{timeout:60000})}
 await page.evaluate(()=>{const b=document.querySelector('[data-a="daplay"]');b&&b.click()});
 await page.waitForTimeout(1500);
 // FPS measured by the page itself over 5 s of playback
 const fps=await page.evaluate(()=>new Promise(ok=>{let n=0;const t=performance.now();const f=()=>{n++;if(performance.now()-t<5000)requestAnimationFrame(f);else ok(Math.round(n/((performance.now()-t)/1000)))};requestAnimationFrame(f)}));
 const info=await page.evaluate(()=>{const c=document.createElement('canvas').getContext('webgl2');const d=c&&c.getExtension('WEBGL_debug_renderer_info');
  return {heapMB:performance.memory?Math.round(performance.memory.usedJSHeapSize/2**20):null,renderer:d?c.getParameter(d.UNMASKED_RENDERER_WEBGL):'?',a3d:window.__anim3d?.()||null,arena:window.__domArena?{t:Math.round(window.__domArena.t),shown:window.__domArena.shownKills}:null}});
 const r={name,fps,loadMs:info.a3d?.loadMs??null,openMs:Date.now()-t0,heapMB:info.heapMB,browserMB:ws(),models:info.a3d?.models??0,original:info.a3d?.original??0,renderer:info.renderer,clips:info.a3d?[...new Set(info.a3d.actors.map(a=>a.clip))]:null,arena:info.arena};
 results.push(r);console.log(JSON.stringify(r));await ctx.close();
}
try{
 await scenario('2D (modo leve)',{});
 await scenario('3D figuras originais (10)',{three:true});
 if(models&&existsSync(join(models,'manifest.json'))){
  await scenario('3D modelos GLB animados (2)',{three:true,repeat:true,only:2});
  await scenario('3D modelos GLB animados (10)',{three:true,repeat:true});
 }else console.log('sem cache de modelos: cenários GLB não executados');
}finally{await browser.close();srv.close()}
if(out)writeFileSync(out,JSON.stringify({at:new Date().toISOString(),results,errors},null,1));
if(errors.length){console.log('erros de página: '+errors.join(' | '));process.exitCode=1}
