// Memory guard for the development machine (12 GB RAM; the Live Demo was once killed by memory pressure).
// Usage: node tools/mem-guard.mjs [minFreeGB] [--wait] && <heavy command>
// Exits 0 when the machine has margin, 3 otherwise. Never closes or kills anything, never touches the pagefile:
// heavy steps are postponed.
// Floor (CHATGPT-REVIEW 7364548213, authorised by the owner): 1 GB of AVAILABLE physical RAM, overridable by argument
// or NEXUS_MIN_FREE_GB. It is a floor, not a consumption target: swap is not treated as RAM.
// Paging pressure: on Windows, 3 one-second samples of Memory\Pages Input/sec (WMI, not localised); a sustained
// average at or above NEXUS_MAX_PAGES_IN (default 300 pages/s) also postpones the step.
// --wait: pause and resume. Re-checks every 30 s, up to 10 times, then gives up with exit 3.
import os from 'node:os';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
export const DEFAULT_MIN_GB=1,DEFAULT_MAX_PAGES_IN=300;
export function memStatus(min=Number(process.env.NEXUS_MIN_FREE_GB)||DEFAULT_MIN_GB,read=()=>({free:os.freemem(),total:os.totalmem()})){
 const r=read(),free=r.free/2**30,total=r.total/2**30;
 return {free:+free.toFixed(2),total:+total.toFixed(2),min,ok:free>=min};
}
// Average hard page-ins per second over 3 samples, or null when not measurable (non-Windows or error).
export function pagingRate(){
 if(process.platform!=='win32')return null;
 try{
  const out=execFileSync('powershell',['-NoProfile','-NonInteractive','-Command','$a=@();1..3|%{$a+=(Get-CimInstance Win32_PerfFormattedData_PerfOS_Memory).PagesInputPersec;Start-Sleep -Milliseconds 1000};($a|Measure-Object -Average).Average'],{encoding:'utf8',timeout:20000,windowsHide:true});
  const n=Number(String(out).trim().replace(',','.'));return Number.isFinite(n)?Math.round(n):null;
 }catch{return null}
}
export function check({min,maxPagesIn=Number(process.env.NEXUS_MAX_PAGES_IN)||DEFAULT_MAX_PAGES_IN,readMem,readPaging=pagingRate}={}){
 const m=memStatus(min,readMem),p=m.ok?readPaging():null,paging=p!==null&&p>=maxPagesIn;
 return {...m,pagesIn:p,maxPagesIn,ok:m.ok&&!paging,reason:!m.ok?'memória disponível abaixo do piso':paging?'paginação sustentada':''};
}
// Pause and resume: waits until check() passes or the attempts run out. sleep is injectable for tests.
export async function waitForMargin({tries=10,intervalMs=30000,sleep=ms=>new Promise(r=>setTimeout(r,ms)),log=()=>{},...opts}={}){
 for(let i=1;i<=tries;i++){const st=check(opts);if(st.ok)return {...st,attempts:i};log(st,i);if(i<tries)await sleep(intervalMs)}
 return {...check(opts),ok:false,attempts:tries};
}
const line=st=>`memória: ${st.free} GB disponíveis de ${st.total} GB (piso ${st.min} GB)${st.pagesIn===null?'':`, paginação ${st.pagesIn}/s (limite ${st.maxPagesIn})`} ${st.ok?'ok':'INSUFICIENTE ('+st.reason+'): adie a etapa pesada'}`;
if(process.argv[1]&&fileURLToPath(import.meta.url)===process.argv[1]){
 const min=Number(process.argv.find(a=>/^\d+(\.\d+)?$/.test(a)))||undefined;
 const st=process.argv.includes('--wait')?await waitForMargin({min,log:(s,i)=>console.log(`tentativa ${i}: ${line(s)}; nova verificação em 30 s`)}):check({min});
 console.log(line(st));process.exit(st.ok?0:3);
}
