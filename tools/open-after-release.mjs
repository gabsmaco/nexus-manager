// After a homologated update (regression, CI and Live Demo green, private demo promoted), leave the two apps ready
// for the owner (owner request 2026-12-05): the DOM Monitor window and the updated private demo.
// Rules: never a duplicate window, never close or restart anything (a match in progress is kept, saves untouched),
// never below the memory floor. Run it only after a successful promote:
//   node tools/open-after-release.mjs            (open what is missing)
//   node tools/open-after-release.mjs --dry-run  (only say what it would do)
import {execFileSync,spawn} from 'node:child_process';
import {existsSync} from 'node:fs';
import {join,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {home,readCurrent,runningSha} from './private-demo.mjs';
const ROOT=join(dirname(fileURLToPath(import.meta.url)),'..'),PANEL='http://127.0.0.1:47620/';

// pure decision, tested: what to open given what is already there
export function decide({memOk,panelUp,panelWindow,demoCurrent,demoRunning,launcher}){
 const out={monitor:null,demo:null,notes:[]};
 if(!memOk){out.notes.push('memória abaixo do piso: nada aberto agora (o mem-guard adia a etapa)');return out}
 out.monitor=panelWindow?'já aberto (nenhuma janela nova)':panelUp?'abrir janela':'servidor do painel fora do ar: o guardião religa; abrir janela depois';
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
 const h=home(),cur=readCurrent(h);
 return {memOk,panelUp,panelWindow,demoCurrent:cur?.sha||null,demoRunning:runningSha(h),launcher:existsSync(join(h,'launcher.mjs'))?join(h,'launcher.mjs'):null};
}
if(process.argv[1]===fileURLToPath(import.meta.url)){
 const f=await facts(),d=decide(f),dry=process.argv.includes('--dry-run');
 if(!dry&&d.monitor==='abrir janela')spawn(process.execPath,[join(ROOT,'tools','dom-panel.mjs')],{cwd:ROOT,detached:true,stdio:'ignore',windowsHide:true}).unref();// alive server -> opens one window and exits
 if(!dry&&/^abrir versão/.test(d.demo||''))spawn(process.execPath,[f.launcher],{cwd:dirname(f.launcher),detached:true,stdio:'ignore',windowsHide:true}).unref();
 console.log(`DOM Monitor: ${d.monitor??'—'} · demo privada: ${d.demo??'—'}${d.notes.length?' · '+d.notes.join(' · '):''}${dry?' (simulação)':''}`);
}
