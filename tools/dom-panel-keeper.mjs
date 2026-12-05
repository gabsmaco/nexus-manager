// DOM MONITOR keeper (owner request 2026-12-04 ~22:20; CHATGPT-REVIEW 7428811148): keeps ONLY the panel's read-only
// server alive so the window can stay open all night. Runs outside the Claude Code session (started detached), so a
// session memory reclaim does not take the panel down with it.
// - Single instance: holds 127.0.0.1:<port+1>; a second keeper exits at once.
// - Every 20 s asks the panel's /api/state; after 2 consecutive failures starts `node tools/dom-panel.mjs --no-open`.
//   The panel itself refuses to start twice (it checks its port), so there is never a duplicate server.
// - Never stops, kills or restarts anything else; never touches tests, jobs, the VM or the browser window.
// - Backs off when memory is short (below the mem-guard floor it waits instead of starting the server).
//   node tools/dom-panel-keeper.mjs            run in the foreground
//   node tools/dom-panel-keeper.mjs --detach   start a detached copy and return (what the shortcut uses)
import net from 'node:net';
import os from 'node:os';
import {spawn} from 'node:child_process';
import {appendFileSync,mkdirSync,existsSync,statSync,readFileSync,writeFileSync} from 'node:fs';
import {join,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';

const ROOT=join(dirname(fileURLToPath(import.meta.url)),'..'),PORT=Number(process.env.DOM_PANEL_PORT)||47620,LOCK=PORT+1;
const LOG=join(ROOT,'.cache','dom-panel-keeper.log'),FLOOR=(Number(process.env.NEXUS_MIN_FREE_GB)||1)*2**30;
// bounded log: above 256 KB only the newest half is kept (the keeper runs for days, started with Windows)
export function appendCapped(file,line,max=256*1024){try{mkdirSync(dirname(file),{recursive:true});if(existsSync(file)&&statSync(file).size>max){const t=readFileSync(file,'utf8');writeFileSync(file,t.slice(t.length-Math.floor(max/2)).replace(/^[^\n]*\n/,''))}appendFileSync(file,line+'\n')}catch{}}
const log=m=>appendCapped(LOG,new Date().toISOString()+' '+m);
// decision kept pure for the tests: what to do after one health check
export function decide({ok,fails,freeBytes,floor=FLOOR,startedAgoMs=Infinity}){
 if(ok)return {fails:0,action:'nada'};
 const f=fails+1;if(f<2)return {fails:f,action:'esperar'};
 if(startedAgoMs<60e3)return {fails:f,action:'esperar'};// a server just started may still be loading
 if(freeBytes<floor)return {fails:f,action:'sem-memoria'};
 return {fails:0,action:'religar'};
}
async function healthy(){try{const r=await fetch(`http://127.0.0.1:${PORT}/api/state`,{signal:AbortSignal.timeout(8000)});return r.ok}catch{return false}}
function startPanel(){const c=spawn(process.execPath,[join(ROOT,'tools','dom-panel.mjs'),'--no-open'],{cwd:ROOT,detached:true,stdio:'ignore',windowsHide:true});c.unref();return c.pid}
if(process.argv[1]===fileURLToPath(import.meta.url)){
 if(process.argv.includes('--detach')){const c=spawn(process.execPath,[fileURLToPath(import.meta.url)],{cwd:ROOT,detached:true,stdio:'ignore',windowsHide:true});c.unref();console.log('guardião do DOM MONITOR iniciado em segundo plano (pid '+c.pid+')');process.exit(0)}
 const lock=net.createServer();
 lock.once('error',()=>{log('segunda instância ignorada (o guardião já está rodando)');console.log('guardião já está rodando');process.exit(0)});
 lock.listen(LOCK,'127.0.0.1',()=>{log('guardião iniciado (pid '+process.pid+')');let fails=0,startedAt=0;
  const loop=async()=>{const ok=await healthy();const d=decide({ok,fails,freeBytes:os.freemem(),startedAgoMs:Date.now()-startedAt});fails=d.fails;
   if(d.action==='religar'){startedAt=Date.now();log('servidor do painel fora do ar: religado (pid '+startPanel()+')')}
   else if(d.action==='sem-memoria')log('servidor fora do ar, mas memória abaixo do piso: aguardando');};
  loop();setInterval(loop,20e3);
  // token-free Notion mirror (decision 7440028996): started here and re-checked every 5 min; it is single-instance
  // (lock port), so a second start just exits. Runs dry until .cache/notion-token exists.
  const mirror=()=>{try{const c=spawn(process.execPath,[join(ROOT,'tools','notion-sync.mjs')],{cwd:ROOT,detached:true,stdio:'ignore',windowsHide:true});c.unref()}catch{}};
  mirror();setInterval(mirror,5*60e3)});
}
