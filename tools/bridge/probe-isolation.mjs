// Isolation probe (own code only, no third-party package): run with the bridge's isolationArgs, it reports what the
// Permission Model allows. Network is reported from process.permission, without making any request.
import {writeFileSync,readFileSync} from 'node:fs';
const [cacheDir,outsideFile,outsideRead]=process.argv.slice(2),out={};
const T=async(k,f)=>{try{await f();out[k]='permitido'}catch(e){out[k]=e.code==='ERR_ACCESS_DENIED'?'negado':'erro:'+(e.code||String(e.message).slice(0,40))}};
await T('escreverCache',()=>writeFileSync(cacheDir+'/probe-ok.txt','x'));
await T('escreverFora',()=>writeFileSync(outsideFile,'x'));
await T('lerFora',()=>readFileSync(outsideRead));
await T('processoFilho',async()=>(await import('node:child_process')).execFileSync(process.execPath,['-v'],{stdio:'ignore'}));
await T('worker',async()=>{const {Worker}=await import('node:worker_threads');new Worker('1',{eval:true}).terminate()});
await T('sqliteCache',async()=>{const {DatabaseSync}=await import('node:sqlite');const d=new DatabaseSync(cacheDir+'/probe.sqlite');d.exec('CREATE TABLE IF NOT EXISTS t(x)');d.close()});
out.rede=process.permission?.has('net')?'permitido':'negado';out.isolado=typeof process.permission?.has==='function';
console.log(JSON.stringify(out));
