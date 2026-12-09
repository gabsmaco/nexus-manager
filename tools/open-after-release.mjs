// After a homologated update (regression, CI and Live Demo green, private demo promoted), open the updated private demo
// (owner request 2026-12-05). The DOM Monitor was removed on 2026-12-09 (owner order): this tool no longer opens or closes any monitor.
// Rules: never a duplicate window; the game demo is never closed (a match in progress is kept, saves untouched); never below the memory floor.
//   node tools/open-after-release.mjs            (open what is missing)
//   node tools/open-after-release.mjs --dry-run  (only say what it would do)
import {execFileSync,spawn} from 'node:child_process';
import {existsSync} from 'node:fs';
import {join,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {home,readCurrent,runningSha} from './private-demo.mjs';
const ROOT=join(dirname(fileURLToPath(import.meta.url)),'..');

// pure decision, tested: what to open given what is already there
export function decide({memOk,demoCurrent,demoRunning,launcher}){
 const out={demo:null,notes:[]};
 if(!memOk){out.notes.push('memória abaixo do piso: nada aberto agora (o mem-guard adia a etapa)');return out}
 if(!demoCurrent||!launcher)out.demo='nenhuma versão promovida da demo: nada aberto';
 else if(!demoRunning)out.demo='abrir versão '+demoCurrent;
 else if(demoRunning===demoCurrent)out.demo='já aberta na versão '+demoCurrent+' (nenhuma janela nova)';
 else{out.demo='aberta na versão anterior '+demoRunning+': mantida para não interromper a partida';out.notes.push('a versão '+demoCurrent+' abre ao fechar a demo e reabrir pelo atalho da Área de Trabalho')}
 return out;
}
function facts(){
 let memOk=false;try{execFileSync(process.execPath,[join(ROOT,'tools','mem-guard.mjs')],{stdio:'ignore',timeout:30000});memOk=true}catch{}
 const h=home(),cur=readCurrent(h);
 return {memOk,demoCurrent:cur?.sha||null,demoRunning:runningSha(h),launcher:existsSync(join(h,'launcher.mjs'))?join(h,'launcher.mjs'):null};
}
if(process.argv[1]===fileURLToPath(import.meta.url)){
 const f=facts(),d=decide(f),dry=process.argv.includes('--dry-run');
 if(!dry&&/^abrir versão/.test(d.demo||''))spawn(process.execPath,[f.launcher],{cwd:dirname(f.launcher),detached:true,stdio:'ignore',windowsHide:true}).unref();
 console.log(`demo privada: ${d.demo??'—'}${d.notes.length?' · '+d.notes.join(' · '):''}${dry?' (simulação)':''}`);
}
