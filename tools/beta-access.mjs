// BETA guest access by browser (task beta-acesso-navegador; owner's order of 2026-12-08): the rooms server listens only
// on 127.0.0.1 with invitation sign-in, and a Cloudflare Quick Tunnel carries guests to it. No port is opened on the
// router or firewall and the PC's address is not given to anyone. The page served is built from the COMMITTED tree only,
// so local-only files (crests in logos/) do not reach guests unless the owner turned that on (order of 2026-12-08):
// `refresh --escudos` adds them and `refresh --sem-escudos` takes them out. The access ends with `stop` or when the PC turns off.
//   node tools/beta-access.mjs start | stop | status | invite <apelido> | revoke <apelido>
import {spawn,execFileSync} from 'node:child_process';
import {existsSync,mkdirSync,openSync,readFileSync,writeFileSync,rmSync,cpSync} from 'node:fs';
import {join,dirname,basename} from 'node:path';
import {fileURLToPath} from 'node:url';
import https from 'node:https';

const ROOT=join(dirname(fileURLToPath(import.meta.url)),'..'),CACHE=join(ROOT,'.cache'),PORT=8787;
const STATE=join(CACHE,'beta-access.json'),DB=join(CACHE,'rooms-beta.sqlite'),SITE='.cache/beta-site',CRESTS=join(CACHE,'beta-escudos'),SHIRTS=join(CACHE,'beta-camisas');
const CLOUDFLARED=['C:/Program Files (x86)/cloudflared/cloudflared.exe','C:/Program Files/cloudflared/cloudflared.exe'];

export const tunnelUrl=log=>(/https:\/\/(?!api\.)[a-z0-9-]+\.trycloudflare\.com/.exec(String(log))||[null])[0];
// what a stranger with the address must find: invitation sign-in on, no test login, no room data without a session
export async function exposureCheck(base,get=fetch){
 const health=await get(base+'/api/health').then(r=>r.json()),rooms=(await get(base+'/api/rooms')).status;
 const test=(await get(base+'/api/test/login',{method:'POST',headers:{'content-type':'application/json'},body:'{"user":"abc","pin":"1234"}'})).status;
 const outside=(await get(base+'/..%2f..%2fserver%2frooms-server.mjs')).status;
 const bad=[];if(health.auth!=='convite')bad.push('login: '+health.auth);if(rooms!==401)bad.push('salas sem sessão: '+rooms);
 if(test!==404)bad.push('login de teste: '+test);if(outside!==404&&outside!==400)/* 400: refused by the tunnel before reaching us */bad.push('arquivo fora do site: '+outside);return bad;
}

// Some home routers do not resolve new trycloudflare.com names. The check of OUR tunnel then asks a public DNS server
// over HTTPS, for this request only; no system setting changes.
const lookup=(host,opts,cb)=>{fetch('https://cloudflare-dns.com/dns-query?type=A&name='+encodeURIComponent(host),{headers:{accept:'application/dns-json'}}).then(r=>r.json()).then(j=>{
 const a=(j.Answer||[]).filter(x=>x.type===1).map(x=>({address:x.data,family:4}));if(!a.length)throw new Error('DNS público sem registro (status '+j.Status+')');
 if(opts&&opts.all)cb(null,a);else cb(null,a[0].address,4)}).catch(cb)};
export const publicGet=(url,{method='GET',body}={})=>new Promise((ok,fail)=>{const r=https.request(url,{method,lookup,timeout:15000},res=>{const c=[];res.on('data',d=>c.push(d));
 res.on('end',()=>ok({status:res.statusCode,ok:res.statusCode<300,json:async()=>JSON.parse(Buffer.concat(c).toString('utf8'))}))});
 r.on('error',fail);r.on('timeout',()=>r.destroy(new Error('tempo esgotado')));r.end(body)});

const state=()=>{try{return JSON.parse(readFileSync(STATE,'utf8'))}catch{return null}};
// only a process that is still the program we started is considered ours (a reused PID is left alone)
const ours=(pid,image)=>{try{return execFileSync('tasklist',['/FI','PID eq '+pid,'/FO','CSV','/NH'],{encoding:'utf8'}).toLowerCase().includes('"'+image+'"')}catch{return false}};
function stop(){
 const s=state();if(!s){console.log('O acesso dos convidados já está desligado.');return}
 for(const [pid,image] of [[s.tunnel,'cloudflared.exe'],[s.server,'node.exe']])if(pid&&ours(pid,image))process.kill(pid);
 rmSync(STATE,{force:true});console.log('Acesso dos convidados DESLIGADO.');
}
const background=(cmd,args,log,env)=>{const fd=openSync(log,'w');const p=spawn(cmd,args,{cwd:ROOT,env:{...process.env,...env},detached:true,windowsHide:true,stdio:['ignore',fd,fd]});p.unref();return p.pid};
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function waitFor(what,fn,seconds){const end=Date.now()+seconds*1000;let why='';for(;;){try{const v=await fn();if(v)return v}catch(e){why=e.cause?.code||e.cause?.message||e.message}if(Date.now()>end)throw new Error('sem resposta: '+what+(why?' ('+why+')':''));await sleep(2000)}}

function buildSite(){
 const sha=execFileSync('git',['rev-parse','--short','HEAD'],{cwd:ROOT,encoding:'utf8'}).trim(),tree=join(CACHE,'beta-tree');
 rmSync(tree,{recursive:true,force:true});mkdirSync(tree,{recursive:true});
 execFileSync('git',['archive','--format=tar','-o',join(CACHE,'beta-tree.tar'),'HEAD'],{cwd:ROOT});
 execFileSync('tar',['-xf','../beta-tree.tar'],{cwd:tree});
 if(existsSync(CRESTS))cpSync(join(ROOT,'logos'),join(tree,'logos'),{recursive:true,filter:src=>existsSync(SHIRTS)||!basename(src).startsWith('kit-')});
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
  // asking for the new name before the tunnel is connected leaves a "does not exist" answer cached by Windows
  await waitFor('conexão do túnel',()=>/Registered tunnel connection/.test(readFileSync(log,'utf8')),60);await sleep(10000);
  await waitFor('endereço público',()=>publicGet(next.url+'/api/health').then(r=>r.ok),180);
  const outside=await exposureCheck(next.url,publicGet);
  next.localDns=await fetch(next.url+'/api/health').then(r=>r.ok,()=>false);writeFileSync(STATE,JSON.stringify(next));if(outside.length)throw new Error('verificação pública falhou: '+outside.join('; '));
 }catch(e){stop();throw e}
 console.log(`Acesso dos convidados LIGADO (versão ${build}).\n\n  Endereço: ${next.url}\n\nCada convidado precisa de um código: node tools/beta-access.mjs invite <apelido>`);
 if(!next.localDns)console.log('\nAviso: a rede deste computador não encontra esse endereço. Para abrir você mesmo, use o 4G do celular.');
}

if(process.argv[1]===fileURLToPath(import.meta.url)){
 const [cmd,who]=process.argv.slice(2);
 try{
  if(cmd==='start')await start();
  else if(cmd==='stop')stop();
  // new game screens for guests without changing the address (the page files are read on each request); a change in
  // the server itself still needs stop + start
  else if(cmd==='refresh'){const s=state();if(!s)throw new Error('o acesso está desligado');
   for(const [name,file] of [['escudos',CRESTS],['camisas',SHIRTS]]){if(process.argv.includes('--'+name)){mkdirSync(CACHE,{recursive:true});writeFileSync(file,new Date().toISOString())}else if(process.argv.includes('--sem-'+name))rmSync(file,{force:true})}
   s.build=buildSite();writeFileSync(STATE,JSON.stringify(s));console.log('Jogo dos convidados atualizado para '+s.build+(existsSync(CRESTS)?', COM escudos':', sem escudos')+(existsSync(CRESTS)&&existsSync(SHIRTS)?' e camisas.':', sem camisas.'))}
  else if(cmd==='status'){const s=state(),on=s&&ours(s.tunnel,'cloudflared.exe')&&ours(s.server,'node.exe');console.log(on?`LIGADO (versão ${s.build}): ${s.url}`:'DESLIGADO')}
  else if((cmd==='invite'||cmd==='revoke')&&who){
   const {openStore,createInvite,revokeInvites}=await import('../server/rooms-server.mjs');mkdirSync(CACHE,{recursive:true});const db=openStore(DB);
   try{console.log(cmd==='invite'?`Código de ${who}: ${createInvite(db,who)}\nEntregue só a essa pessoa; ele não fica guardado em lugar nenhum. Vale 30 dias.`:`Convites revogados de ${who}: ${revokeInvites(db,who)}`)}finally{db.close()}}
  else{console.error('uso: node tools/beta-access.mjs start | stop | status | invite <apelido> | revoke <apelido>');process.exit(2)}
 }catch(e){console.error('Falhou: '+e.message);process.exit(1)}
}
