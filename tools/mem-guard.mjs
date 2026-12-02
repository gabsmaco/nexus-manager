// Memory guard for the development machine (12 GB RAM; the Live Demo was once killed by memory pressure).
// Usage: node tools/mem-guard.mjs [minFreeGB] && <heavy command>
// Exits 0 when enough memory is available, 3 otherwise. Never closes or kills anything: heavy steps are postponed.
// Threshold: argument, else NEXUS_MIN_FREE_GB, else 2.5 GB.
import os from 'node:os';
import {fileURLToPath} from 'node:url';
export function memStatus(min=Number(process.env.NEXUS_MIN_FREE_GB)||2.5){
 const free=os.freemem()/2**30,total=os.totalmem()/2**30;
 return {free:+free.toFixed(2),total:+total.toFixed(2),min,ok:free>=min};
}
if(process.argv[1]&&fileURLToPath(import.meta.url)===process.argv[1]){
 const st=memStatus(Number(process.argv[2])||undefined);
 console.log(`memória: ${st.free} GB livres de ${st.total} GB (mínimo ${st.min} GB) ${st.ok?'ok':'INSUFICIENTE: adie a etapa pesada'}`);
 process.exit(st.ok?0:3);
}
