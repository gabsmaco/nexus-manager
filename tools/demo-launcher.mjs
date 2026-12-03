// DOM Esports Manager — launcher of the private offline demo (7388055807, 7388086599).
// Copied by tools/private-demo.mjs to %LOCALAPPDATA%\DOM-Demo\launcher.mjs and started by the Desktop shortcut.
// Standalone on purpose (no repo imports): it keeps working while the repo is being edited.
// - Serves ONLY on 127.0.0.1 (no public port, no internet needed) at a fixed port, so the browser origin and the
//   demo saves stay the same across versions and apart from development and production.
// - Pinned to the release that was current when it started: promoting a new build never changes an open session;
//   the new version is used at the next launch.
// - Already running? It just opens the browser. Port taken by something else? It explains and stops (kills nothing).
//   Flags: --no-open (tests). Env: NEXUS_DEMO_HOME, NEXUS_DEMO_PORT.
import http from 'node:http';
import {readFile,writeFile,rm} from 'node:fs/promises';
import {existsSync,readFileSync,appendFileSync} from 'node:fs';
import {join,normalize,extname,dirname,sep} from 'node:path';
import {fileURLToPath} from 'node:url';
import {spawn} from 'node:child_process';

const HOME=process.env.NEXUS_DEMO_HOME||dirname(fileURLToPath(import.meta.url));
const PORT=Number(process.env.NEXUS_DEMO_PORT)||47610,URL_=`http://127.0.0.1:${PORT}/`,ID='dom-demo';
const OPEN=!process.argv.includes('--no-open');
const log=m=>{try{appendFileSync(join(HOME,'launcher.log'),new Date().toISOString()+' '+m+'\n')}catch{}console.log(m)};
const open=u=>{if(!OPEN)return;if(process.platform==='win32')spawn('cmd',['/c','start','',u],{detached:true,stdio:'ignore',windowsHide:true}).unref();else spawn('xdg-open',[u],{detached:true,stdio:'ignore'}).unref()};
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
async function errorPage(title,msg){const f=join(HOME,'aviso.html');
 await writeFile(f,`<!DOCTYPE html><meta charset="utf-8"><title>DOM Demo</title><body style="font:16px system-ui;background:#090e14;color:#edf4f8;padding:40px"><h1 style="color:#c8f86a">${esc(title)}</h1><p>${esc(msg)}</p><p style="color:#96a7b5">Registro: ${esc(join(HOME,'launcher.log'))}</p></body>`);
 open(f);log('aviso: '+title+' — '+msg)}

async function whoIsThere(){try{const r=await fetch(URL_+'__dom-demo',{signal:AbortSignal.timeout(1500)});const j=await r.json();return j?.app===ID?j:'other'}catch(e){return e?.cause?.code==='ECONNREFUSED'||e?.name==='TimeoutError'?null:'other'}}

const there=await whoIsThere();
if(there&&there!=='other'){log('demo já aberta ('+there.sha+'), abrindo o navegador');open(URL_);process.exit(0)}
let cur=null;try{cur=JSON.parse(readFileSync(join(HOME,'current.json'),'utf8'))}catch{}
const dir=cur?.sha&&join(HOME,'releases',cur.sha);
if(!dir||!existsSync(join(dir,'index.html'))){await errorPage('Nenhuma versão validada','Ainda não há build aprovado nos testes para a demo privada. Nada foi alterado no seu save.');process.exit(2)}
const types={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.webp':'image/webp','.png':'image/png','.jpg':'image/jpeg','.json':'application/json','.svg':'image/svg+xml','.woff2':'font/woff2','.mp3':'audio/mpeg','.ogg':'audio/ogg','.wav':'audio/wav'};
const root=normalize(dir+sep);
const server=http.createServer(async(q,r)=>{try{let p=decodeURIComponent(new URL(q.url,'http://x').pathname);
  if(p==='/__dom-demo'){r.writeHead(200,{'content-type':'application/json','cache-control':'no-store'});return r.end(JSON.stringify({app:ID,sha:cur.sha,version:cur.version||null,pid:process.pid}))}
  if(p==='/')p='/index.html';const f=normalize(join(dir,p));if(!f.startsWith(root))throw 0;const b=await readFile(f);
  r.writeHead(200,{'content-type':types[extname(f).toLowerCase()]||'application/octet-stream','cache-control':extname(f)==='.html'?'no-cache':'max-age=3600'});r.end(b)}
 catch{if(!r.headersSent)r.writeHead(404);r.end()}});
server.on('error',async e=>{if(e.code==='EADDRINUSE')await errorPage('Porta ocupada','A porta '+PORT+' do computador está em uso por outro programa. A demo não encerra programas alheios; feche-o ou defina NEXUS_DEMO_PORT.');else log('erro: '+e.message);process.exit(3)});
server.listen(PORT,'127.0.0.1',async()=>{
 await writeFile(join(HOME,'running.json'),JSON.stringify({pid:process.pid,sha:cur.sha,port:PORT,since:new Date().toISOString()}));
 log('demo '+cur.sha+' em '+URL_+' (só este computador). Feche esta janela para encerrar.');open(URL_)});
const bye=async()=>{try{const j=JSON.parse(readFileSync(join(HOME,'running.json'),'utf8'));if(j.pid===process.pid)await rm(join(HOME,'running.json'),{force:true})}catch{}process.exit(0)};
process.on('SIGINT',bye);process.on('SIGTERM',bye);process.on('SIGBREAK',bye);
