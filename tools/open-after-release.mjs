// After a homologated update (regression, CI and Live Demo green, private demo promoted), leave the two apps ready
// for the owner (owner request 2026-12-05): the DOM Monitor window and the updated private demo.
// Rules: never a duplicate window; the game demo is never closed (a match in progress is kept, saves untouched); never
// below the memory floor. The MONITOR is the exception the owner asked for (2026-12-05: "sempre que o monitor ficar
// pronto, fecha o atual e abre atualizado"): it is read-only, so when its code is newer than the running panel server,
// only that server (the keeper brings it back with the new code) and only the monitor's own Edge app window are closed,
// and one updated window is opened. Run it only after a successful promote:
//   node tools/open-after-release.mjs            (open what is missing)
//   node tools/open-after-release.mjs --dry-run  (only say what it would do)
import {execFileSync,spawn} from 'node:child_process';
import {existsSync,statSync,readdirSync,rmSync} from 'node:fs';
import {join,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {home,readCurrent,runningSha} from './private-demo.mjs';
const ROOT=join(dirname(fileURLToPath(import.meta.url)),'..'),PANEL='http://127.0.0.1:47620/';
const MONITOR_FILES=['tools/dom-panel.mjs','tools/dom-panel.html','tools/dom-intel.mjs','tools/dom-remote.mjs','tools/dom-monitor.mjs','tools/dom-panel-keeper.mjs'];
const wait=ms=>new Promise(r=>setTimeout(r,ms));

// pure decision, tested: what to open given what is already there
export function decide({memOk,panelUp,panelWindow,panelStale=false,demoCurrent,demoRunning,launcher}){
 const out={monitor:null,demo:null,notes:[]};
 if(!memOk){out.notes.push('memória abaixo do piso: nada aberto agora (o mem-guard adia a etapa)');return out}
 out.monitor=!panelUp?'servidor do painel fora do ar: o guardião religa; abrir janela depois':panelStale?'versão nova: fechar o monitor atual e abrir o atualizado':panelWindow?'já aberto (nenhuma janela nova)':'abrir janela';
 if(!demoCurrent||!launcher)out.demo='nenhuma versão promovida da demo: nada aberto';
 else if(!demoRunning)out.demo='abrir versão '+demoCurrent;
 else if(demoRunning===demoCurrent)out.demo='já aberta na versão '+demoCurrent+' (nenhuma janela nova)';
 else{out.demo='aberta na versão anterior '+demoRunning+': mantida para não interromper a partida';out.notes.push('a versão '+demoCurrent+' abre ao fechar a demo e reabrir pelo atalho da Área de Trabalho')}
 return out;
}
const ps=c=>{try{return execFileSync('powershell.exe',['-NoProfile','-NonInteractive','-Command',c],{encoding:'utf8',windowsHide:true,timeout:15000}).trim()}catch{return ''}};
async function facts(){
 let memOk=false;try{execFileSync(process.execPath,[join(ROOT,'tools','mem-guard.mjs')],{stdio:'ignore',timeout:30000});memOk=true}catch{}
 const panelUp=await fetch(PANEL+'api/state',{signal:AbortSignal.timeout(4000)}).then(r=>r.ok,()=>false);
 // the monitor window is an Edge app window with its own profile: detectable by its command line
 const panelWindow=/\d/.test(ps("(Get-CimInstance Win32_Process -Filter \"Name='msedge.exe'\" | Where-Object { $_.CommandLine -match '--app=http://127.0.0.1:47620' } | Measure-Object).Count").replace(/^0$/,''));
 // stale = the monitor's code changed (last commit) after the running panel server started
 const started=Date.parse(ps("$p=Get-CimInstance Win32_Process -Filter \"Name='node.exe'\" | Where-Object { $_.CommandLine -match 'dom-panel\\.mjs' -and $_.CommandLine -notmatch 'keeper' } | Select-Object -First 1; if($p){$p.CreationDate.ToUniversalTime().ToString('o')}"));
 let changed=NaN;try{changed=Date.parse(execFileSync('git',['log','-1','--format=%cI','--',...MONITOR_FILES],{cwd:ROOT,encoding:'utf8',windowsHide:true,timeout:10000}).trim())}catch{}
 // a fast-forward merge keeps old commit dates: the files' own modification time also counts
 for(const f of MONITOR_FILES){try{const m=statSync(join(ROOT,f)).mtimeMs;if(!(changed>=m))changed=m}catch{}}
 const panelStale=panelUp&&Number.isFinite(started)&&Number.isFinite(changed)&&changed>started;
 const h=home(),cur=readCurrent(h);
 return {memOk,panelUp,panelWindow,panelStale,demoCurrent:cur?.sha||null,demoRunning:runningSha(h),launcher:existsSync(join(h,'launcher.mjs'))?join(h,'launcher.mjs'):null};
}
// retention of the monitor's OWN Edge profile (.cache/dom-panel-edge): only folders the browser rebuilds by itself
// (component downloads, provenance data, shader and HTTP caches); run while the monitor window is closed. Cookies,
// local storage (the panel's 'seen' marks) and preferences stay. Never touches any other profile or folder.
export const PRUNE=['component_crx_cache','ProvenanceData','GrShaderCache','ShaderCache','Edge Entity Extraction','Edge Shopping','Default/Cache','Default/Code Cache','Default/GPUCache'];
export function pruneProfile(prof){let freed=0;if(!/dom-panel-edge$/.test(prof.replace(/[\\/]+$/,'')))return {freed:0,skipped:'perfil inesperado'};
 const size=p=>{try{const st=statSync(p);if(!st.isDirectory())return st.size;return readdirSync(p).reduce((a,n)=>a+size(join(p,n)),0)}catch{return 0}};
 for(const d of PRUNE){const p=join(prof,d);if(!existsSync(p))continue;const n=size(p);try{rmSync(p,{recursive:true,force:true});freed+=n}catch{}}
 return {freed}}
if(process.argv[1]===fileURLToPath(import.meta.url)){
 const f=await facts(),d=decide(f),dry=process.argv.includes('--dry-run');
 if(!dry&&/^versão nova/.test(d.monitor||'')){
  // only the panel server and only the monitor's own app windows (its --app URL); nothing else is touched
  ps("Get-CimInstance Win32_Process -Filter \"Name='node.exe'\" | Where-Object { $_.CommandLine -match 'dom-panel\\.mjs' -and $_.CommandLine -notmatch 'keeper' } | ForEach-Object { Stop-Process -Id $_.ProcessId -Force }");
  ps("Get-CimInstance Win32_Process -Filter \"Name='msedge.exe'\" | Where-Object { $_.CommandLine -match '--app=http://127.0.0.1:47620' -and $_.CommandLine -notmatch '--type=' } | ForEach-Object { Stop-Process -Id $_.ProcessId -Force }");
  await wait(1500);const pr=pruneProfile(join(ROOT,'.cache','dom-panel-edge'));if(pr.freed)console.log('perfil do monitor: '+Math.round(pr.freed/1048576)+' MB de cache recriável liberados');
  let up=false;for(let i=0;i<30&&!up;i++){await wait(2000);up=await fetch(PANEL+'api/state',{signal:AbortSignal.timeout(3000)}).then(r=>r.ok,()=>false)}
  d.monitor=up?'versão nova: monitor atual fechado e atualizado aberto':'versão nova: servidor ainda voltando (o guardião religa); janela não aberta';
  if(up)spawn(process.execPath,[join(ROOT,'tools','dom-panel.mjs')],{cwd:ROOT,detached:true,stdio:'ignore',windowsHide:true}).unref()}
 if(!dry&&d.monitor==='abrir janela')spawn(process.execPath,[join(ROOT,'tools','dom-panel.mjs')],{cwd:ROOT,detached:true,stdio:'ignore',windowsHide:true}).unref();// alive server -> opens one window and exits
 if(!dry&&/^abrir versão/.test(d.demo||''))spawn(process.execPath,[f.launcher],{cwd:dirname(f.launcher),detached:true,stdio:'ignore',windowsHide:true}).unref();
 console.log(`DOM Monitor: ${d.monitor??'—'} · demo privada: ${d.demo??'—'}${d.notes.length?' · '+d.notes.join(' · '):''}${dry?' (simulação)':''}`);
}
