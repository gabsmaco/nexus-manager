// BETA guest access by browser (task beta-acesso-navegador; owner's order of 2026-12-08): the rooms server listens only
// on 127.0.0.1 with invitation sign-in, and a Cloudflare Quick Tunnel carries guests to it. No port is opened on the
// router or firewall and the PC's address is not given to anyone. The page served is built from the COMMITTED tree only,
// so local-only files (crests in logos/) never reach guests. The access ends with `stop` or when the PC turns off.
//   node tools/beta-access.mjs start | stop | status | invite <apelido> | revoke <apelido>
import {spawn,execFileSync} from 'node:child_process';
import {existsSync,mkdirSync,openSync,readFileSync,writeFileSync,rmSync,cpSync} from 'node:fs';
import {join,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';

const ROOT=join(dirname(fileURLToPath(import.meta.url)),'..'),CACHE=join(ROOT,'.cache'),PORT=8787;
const STATE=join(CACHE,'beta-access.json'),DB=join(CACHE,'rooms-beta.sqlite'),SITE='.cache/beta-site';
const CLOUDFLARED=['C:/Program Files (x86)/cloudflared/cloudflared.exe','C:/Program Files/cloudflared/cloudflared.exe'];

export const tunnelUrl=log=>(/https:\/\/(?!api\.)[a-z0-9-]+\.trycloudflare\.com/.exec(String(log))||[null])[0];
// what a stranger with the address must find: invitation sign-in on, no test login, no room data without a session
export async function exposureCheck(base,get=fetch){
 const health=await get(base+'/api/health').then(r=>r.json()),rooms=(await get(base+'/api/rooms')).status;
 const test=(await get(base+'/api/test/login',{method:'POST',body:'{"user":"abc","pin":"1234"}'})).status;
 const outside=(await get(base+'/..%2f..%2fserver%2frooms-server.mjs')).status;
 const bad=[];if(health.auth!=='convite')bad.push('login: '+health.auth);if(rooms!==401)bad.push('salas sem sessão: '+rooms);
 if(test!==404)bad.push('login de teste: '+test);if(outside!==404)bad.push('arquivo fora do site: '+outside);return bad;
}

const state=()=>{try{return JSON.parse(readFileSync(STATE,'utf8'))}catch{return null}};
// only a process that is still the program we started is considered ours (a reused PID is left alone)
const ours=(pid,image)=>{try{return execFileSync('tasklist',['/FI','PID eq '+pid,'/FO','CSV','/NH'],{encoding:'utf8'}).toLowerCase().includes('"'+image+'"')}catch{return false}};
function stop(){
 const s=state();if(!s){console.log('O acesso dos convidados já está desligado.');return}
 for(const [pid,image] of [[s.tunnel,'cloudflared.exe'],[s.server,'node.exe']])if(pid&&ours(pid,image))process.kill(pid);
 rmSync(STATE,{force:true});console.log('Acesso dos convidados DESLIGADO.');
}
const background=(cmd,args,log,env)=>{const fd=openSync(log,'w');const p=spawn(cmd,args,{cwd:ROOT,env:{...process.env,...env},detached:true,windowsHide:true,stdio:['ignore',fd,fd]});p.unref();return p.pid};
async function waitFor(what,fn,seconds){const end=Date.now()+seconds*1000;for(;;){try{const v=await fn();if(v)return v}catch{}if(Date.now()>end)throw new Error('sem resposta: '+what);await new Promise(r=>setTimeout(r,1000))}}

function buildSite(){
 const sha=execFileSync('git',['rev-parse','--short','HEAD'],{cwd:ROOT,encoding:'utf8'}).trim(),tree=join(CACHE,'beta-tree');
 rmSync(tree,{recursive:true,force:true});mkdirSync(tree,{recursive:true});
 execFileSync('git',['archive','--format=tar','-o',join(CACHE,'beta-tree.tar'),'HEAD'],{cwd:ROOT});
 execFileSync('tar',['-xf','../beta-tree.tar'],{cwd:tree});
 execFileSync(process.execPath,['build.mjs'],{cwd:tree,stdio:'ignore'});
 rmSync(join(ROOT,SITE),{recursive:true,force:true});cpSync(join(tree,'dist'),join(ROOT,SITE),{recursive:true});
 rmSync(tree,{recursive:true,force:true});rmSync(join(CACHE,'beta-tree.tar'),{force:true});return sha;
}
async function start(){
 const cloudflared=CLOUDFLARED.find(existsSync);if(!cloudflared)throw new Error('cloudflared não encontrado');
 const s=state();if(s&&ours(s.tunnel,'cloudflared.exe')&&ours(s.server,'node.exe')){console.log('Já está ligado: '+s.url);return}
 if(s)stop();
 mkdirSync(join(CACHE,'logs'),{recursive:true});
 if(await fetch(`http://127.0.0.1:${PORT}/api/health`).then(()=>true,()=>false))throw new Error('a porta local '+PORT+' já está em uso');
 const build=buildSite(),next={build,at:new Date().toISOString()};
 next.server=background(process.execPath,['server/rooms-server.mjs','--port',String(PORT),'--db',DB,'--static',SITE],join(CACHE,'logs','beta-server.log'),
  {NEXUS_INVITE_AUTH:'1',NEXUS_TEST_AUTH:'',NEXUS_PROXY_IP_HEADER:'cf-connecting-ip',NEXUS_BUILD:build});
 writeFileSync(STATE,JSON.stringify(next));
 try{
  await waitFor('servidor local',()=>fetch(`http://127.0.0.1:${PORT}/api/health`).then(r=>r.ok),90);
  const local=await exposureCheck(`http://127.0.0.1:${PORT}`);if(local.length)throw new Error('verificação local falhou: '+local.join('; '));
  const log=join(CACHE,'logs','beta-tunnel.log');
  next.tunnel=background(cloudflared,['tunnel','--no-autoupdate','--url',`http://127.0.0.1:${PORT}`],log,{});writeFileSync(STATE,JSON.stringify(next));
  next.url=await waitFor('endereço do túnel',()=>tunnelUrl(readFileSync(log,'utf8')),60);writeFileSync(STATE,JSON.stringify(next));
  await waitFor('endereço público',()=>fetch(next.url+'/api/health').then(r=>r.ok),90);
  const outside=await exposureCheck(next.url);if(outside.length)throw new Error('verificação pública falhou: '+outside.join('; '));
 }catch(e){stop();throw e}
 console.log(`Acesso dos convidados LIGADO (versão ${build}).\n\n  Endereço: ${next.url}\n\nCada convidado precisa de um código: node tools/beta-access.mjs invite <apelido>`);
}

if(process.argv[1]===fileURLToPath(import.meta.url)){
 const [cmd,who]=process.argv.slice(2);
 try{
  if(cmd==='start')await start();
  else if(cmd==='stop')stop();
  else if(cmd==='status'){const s=state(),on=s&&ours(s.tunnel,'cloudflared.exe')&&ours(s.server,'node.exe');console.log(on?`LIGADO (versão ${s.build}): ${s.url}`:'DESLIGADO')}
  else if((cmd==='invite'||cmd==='revoke')&&who){
   const {openStore,createInvite,revokeInvites}=await import('../server/rooms-server.mjs');mkdirSync(CACHE,{recursive:true});const db=openStore(DB);
   try{console.log(cmd==='invite'?`Código de ${who}: ${createInvite(db,who)}\nEntregue só a essa pessoa; ele não fica guardado em lugar nenhum. Vale 30 dias.`:`Convites revogados de ${who}: ${revokeInvites(db,who)}`)}finally{db.close()}}
  else{console.error('uso: node tools/beta-access.mjs start | stop | status | invite <apelido> | revoke <apelido>');process.exit(2)}
 }catch(e){console.error('Falhou: '+e.message);process.exit(1)}
}
