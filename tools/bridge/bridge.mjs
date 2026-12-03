// WhatsApp pilot bridge (CHATGPT-REVIEW 7365501076, 7365581151, 7365659811). Separate process, no admin rights.
// UNOFFICIAL integration (Baileys): the owner accepted the risk of the number being blocked; nothing here prevents it.
// Connection pattern (multi-file auth state, reconnect on DisconnectReason, @lid addresses) studied in ZapFlow
// (github.com/matheusmongarde/zapflow, MIT); this file is an original, minimal implementation.
//   node tools/bridge/bridge.mjs --selftest | --status | --list | --reply <id> "<texto>" | --kill | --unkill | --revoke | --run
// Owner number: DPAPI-protected in .cache/bridge-owner.dpapi (--set-owner, typed without echo; never in args, env, Git or
// logs). --run decrypts it and starts the bridge in an ISOLATED child (Node Permission Model: reads only tools/bridge and
// .cache, writes only .cache, network allowed, no child processes, workers, addons or FFI), passing the number through
// stdin. No inbound port is ever opened; TLS verification is never disabled. Kill switch: .cache/bridge.kill.
import {readFileSync,existsSync,writeFileSync,rmSync,mkdirSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {normalizeE164,mask,validate,rateLimiter,assignable,reply,isolationArgs,classify,diagEntry,sameAccount,acquireLock,nextDelay,localCommand} from './core.mjs';
import * as Q from './queue.mjs';
import {saveOwner,loadOwner,migratePlain,restrictToUser,supported,saveSecret,loadSecret} from './secret.mjs';
import {spawn,execFileSync} from 'node:child_process';
const ROOT=fileURLToPath(new URL('../..',import.meta.url)),C=ROOT+'.cache/',AUTH=C+'bridge-auth',KILL=C+'bridge.kill';
mkdirSync(C,{recursive:true});
const SECRET=C+'bridge-owner.dpapi',PLAIN=C+'bridge.env',CHAN=C+'bridge-channel.dpapi';
export function owner(){return loadOwner(SECRET)}
const db=Q.open(C+'bridge.sqlite'),arg=process.argv.slice(2),cmd=arg[0],log=(...a)=>console.log(new Date().toISOString().slice(11,19),...a);
if(cmd==='--status'){const c=db.prepare('SELECT state,COUNT(*) n FROM items GROUP BY state').all();const r=db.prepare('SELECT reason,COUNT(*) n FROM rejected GROUP BY reason').all();
 console.log(JSON.stringify({titular:mask(owner()),killSwitch:existsSync(KILL),pareado:existsSync(AUTH+'/creds.json'),diagnostico:(()=>{try{return JSON.parse(readFileSync(C+'bridge-diag.json','utf8')).slice(-8)}catch{return []}})(),fila:Object.fromEntries(c.map(x=>[x.state,x.n])),recusadas:Object.fromEntries(r.map(x=>[x.reason,x.n]))},null,1));process.exit(0)}
if(cmd==='--list'){for(const i of Q.pending(db))console.log(`${i.id} [${i.state}${i.to==='claude'?', para Claude':''}] ${i.at}\n  ${i.text.replace(/\n/g,'\n  ')}`);process.exit(0)}
if(cmd==='--reply'){const [id,...t]=arg.slice(1),text=t.join(' ').trim();const it=Q.pending(db).find(x=>x.id===id);
 if(!it||!text){console.error('Uso: --reply <id> "<texto>" (item pendente)');process.exit(2)}
 if(!assignable(it,'claude')){console.error('Ainda na espera curta do ChatGPT (até 2 min perto do minuto 30) ou já assumida.');process.exit(3)}
 const ok=Q.lease(db,id,'claude')&&Q.answer(db,id,'claude',text);console.log(ok?'resposta na fila de envio':'item já atribuído');process.exit(ok?0:1)}
// Offline self-test: dependencies, pinned versions, QR generation and queue, with no connection to WhatsApp.
if(cmd==='--selftest'){const out={};let ok=true;
 const want={'@whiskeysockets/baileys':'6.7.24',pino:'9.6.0',qrcode:'1.5.4'};
 for(const [p,v] of Object.entries(want)){try{const got=JSON.parse(readFileSync(new URL('./node_modules/'+p+'/package.json',import.meta.url),'utf8')).version;out[p]=got;if(got!==v)ok=false}catch{out[p]='não instalado';ok=false}}
 try{const B=await import('@whiskeysockets/baileys');out.baileysApi=typeof B.default==='function'&&typeof B.useMultiFileAuthState==='function'?'ok':'inesperada';if(out.baileysApi!=='ok')ok=false}catch(e){out.baileysApi='falhou: '+String(e.message).slice(0,80);ok=false}
 try{const QR=await import('qrcode');out.qr=(await QR.toString('selftest',{type:'utf8'})).length>100?'ok':'falhou'}catch{out.qr='falhou';ok=false}
 try{Q.enqueue(db,{id:'selftest-'+Date.now(),text:'x',at:new Date().toISOString()});db.prepare("DELETE FROM items WHERE id LIKE 'selftest-%'").run();out.fila='ok'}catch{out.fila='falhou';ok=false}
 out.titular=mask(owner());out.pareado=existsSync(AUTH+'/creds.json');out.killSwitch=existsSync(KILL);
 console.log(JSON.stringify(out,null,1));console.log(ok?'autoteste ok (sem conexão com o WhatsApp)':'autoteste com problemas');process.exit(ok?0:1)}
if(cmd==='--kill'){writeFileSync(KILL,new Date().toISOString());console.log('kill switch ativado');process.exit(0)}
if(cmd==='--unkill'){rmSync(KILL,{force:true});console.log('kill switch removido');process.exit(0)}
if(cmd==='--revoke'){rmSync(AUTH,{recursive:true,force:true});for(const f of ['bridge-qr.png','bridge-qr.html'])rmSync(C+f,{force:true});console.log('Sessão local apagada. No celular: WhatsApp → Aparelhos conectados → remova "DOM Bridge".');process.exit(0)}
if(cmd==='--set-owner'){if(!supported()){console.error('Só no Windows (DPAPI).');process.exit(2)}
 const rl=(await import('node:readline')).createInterface({input:process.stdin,output:process.stdout,terminal:true});
 rl._writeToOutput=s=>{if(/Número/.test(s))process.stdout.write(s)};// typed digits are never echoed
 rl.question('Número do titular (formato internacional; não aparece na tela): ',v=>{rl.close();process.stdout.write('\n');try{saveOwner(SECRET,v);console.log('salvo com DPAPI (CurrentUser):',mask(owner()))}catch(e){console.error(e.message);process.exitCode=2}});
}
else if(cmd==='--migrate-owner'){console.log(migratePlain(PLAIN,SECRET));process.exit(0)}
else if(cmd==='--set-channel-token'){if(!supported()){console.error('Só no Windows (DPAPI).');process.exit(2)}
 const rl=(await import('node:readline')).createInterface({input:process.stdin,output:process.stdout,terminal:true});
 rl._writeToOutput=s=>{if(/Token/.test(s))process.stdout.write(s)};// never echoed
 rl.question('Token fine-grained do canal (só este repositório, Issues: leitura e escrita; não aparece na tela): ',v=>{rl.close();process.stdout.write('\n');
  if(!String(v).trim().startsWith('github_pat_')){console.error('Recusado: use um token fine-grained (começa com github_pat_), limitado a este repositório.');process.exitCode=2;return}
  try{saveSecret(CHAN,v);console.log('token do canal salvo com DPAPI (CurrentUser)')}catch(e){console.error(e.message);process.exitCode=2}});
}
else if(cmd==='--forget-channel-token'){rmSync(CHAN,{force:true});console.log('token do canal removido (revogue-o também no GitHub)');process.exit(0)}
else if(cmd==='--forget-owner'){rmSync(SECRET,{force:true});console.log('número removido do cache (não é apagamento forense)');process.exit(0)}
else if(cmd==='--run'){
 if(existsSync(KILL)){console.error('Kill switch ativo (.cache/bridge.kill).');process.exit(3)}
 if(process.env.NODE_TLS_REJECT_UNAUTHORIZED==='0'){console.error('TLS sem verificação é proibido: remova NODE_TLS_REJECT_UNAUTHORIZED.');process.exit(3)}
 if(existsSync(PLAIN)){console.error('Há um número em texto claro (.cache/bridge.env): rode --migrate-owner antes.');process.exit(3)}
 // Never as administrator (CHATGPT-REVIEW 7366658454): an elevated token would defeat the least-privilege design.
 if(process.platform==='win32'){let high=false;try{high=/S-1-16-12288|S-1-16-16384/.test(execFileSync('whoami',['/groups'],{encoding:'utf8',windowsHide:true}))}catch{}
  if(high){console.error('Recusado: terminal com privilégios de administrador. Abra um terminal comum (sem "Executar como administrador") e rode de novo.');process.exit(3)}}
 const me=owner();if(!me){console.error('Configure o número com --set-owner (não envie por chat).');process.exit(2)}
 const LOCK=C+'bridge.lock',lk=acquireLock({create:v=>writeFileSync(LOCK,v,{flag:'wx'}),read:()=>{try{return readFileSync(LOCK,'utf8')}catch{return ''}},remove:()=>rmSync(LOCK,{force:true}),pid:process.pid,alive:p=>{try{process.kill(p,0);return true}catch(e){return e.code==='EPERM'}}});
 if(!lk.ok){console.error('Recusado: '+lk.reason+'.');process.exit(3)}
 rmSync(C+'bridge-diag.json',{force:true});mkdirSync(AUTH,{recursive:true});for(const p of [AUTH,C+'bridge.sqlite'])restrictToUser(p);
 const R=ROOT.replace(/[\\/]$/,'');
 try{const {execFileSync}=await import('node:child_process');const commit=execFileSync('git',['rev-parse','--short','HEAD'],{cwd:R,encoding:'utf8',stdio:['ignore','pipe','ignore']}).trim();writeFileSync(C+'bridge-info.json',JSON.stringify({commit,startedAt:new Date().toISOString()}))}catch{}// for /status (local, no secret)
 const child=spawn(process.execPath,['--disable-warning=ExperimentalWarning',...isolationArgs(R),fileURLToPath(import.meta.url),'--run-child',...(arg.includes('--notify')?['--notify']:[])],{stdio:['pipe','inherit','inherit']});
 child.stdin.end(me+'\n');let syncTimer=null;
 // QR opened automatically by the parent (7367688173): fixed local page, default Windows handler, no shell, once per run.
 const {createQrOpener}=await import('./qr-view.mjs'),QRPNG=C+'bridge-qr.png',QRHTML=C+'bridge-qr.html';
 const qr=createQrOpener({exists:()=>existsSync(QRPNG),writePage:p=>writeFileSync(QRHTML,p),log,
  open:()=>{const c=spawn('explorer.exe',[QRHTML.replace(/\//g,'\\')],{stdio:'ignore',detached:true,windowsHide:false});c.on('error',()=>log('não consegui abrir o QR: abra .cache/bridge-qr.png manualmente'));c.unref()},
  remove:()=>{rmSync(QRPNG,{force:true});rmSync(QRHTML,{force:true})}});
 const qrTimer=setInterval(()=>qr.tick(),1000);
 const finish=c=>{clearInterval(syncTimer);clearInterval(qrTimer);qr.cleanup();rmSync(LOCK,{force:true});process.exit(c??0)};
 child.on('exit',finish);process.on('SIGINT',()=>{child.kill('SIGINT');setTimeout(()=>finish(0),1500)});
 // --channel: the (non-isolated) parent syncs the queue with issue #2 every 2 minutes, ONLY with the narrow token saved by
 // --set-channel-token (DPAPI). The broad Git credential is never used for the channel. Failures log a short status only.
 if(arg.includes('--channel')){const S=await import('./channel-sync.mjs');
  let busy=false,scope=null,scopeFor=null;const {createHash}=await import('node:crypto');// single-flight; scope verified once per run, fail closed
  const pass=async()=>{if(busy)return;busy=true;try{const token=loadSecret(CHAN);if(!token)return log('canal: sem token estreito (use --set-channel-token); canal desligado');
   const fp=createHash('sha256').update(token).digest('hex').slice(0,16);if(fp!==scopeFor){scope=null;scopeFor=fp}// a replaced token is verified again
   const api=S.githubApi(token);// only an approved scope is cached; a refusal is re-checked on the next pass (token edited on GitHub, same value)
   if(scope?.ok&&Date.now()-scope.at>30*60e3)scope={ok:false,reason:'revalidação periódica'};// TTL 30 min (7380486461)
   if(!scope?.ok){const prev=scope?.reason;scope={...await S.verifyScope(api),at:Date.now()};if(scope.ok)log('canal: escopo do token verificado (só este repositório)');else if(scope.reason!==prev)log('canal desligado: '+scope.reason)}if(!scope.ok)return;
   const r=await S.sync({Q,db,api,kind:S.tokenKind(token)});passHooks.ok();if(r.postados||r.retidos||Object.keys(r.aplicados).length)log('canal:',JSON.stringify(r))}catch(e){passHooks.fail(e);log('canal: falha',String(e.message).slice(0,60)+(e.retryAfterS?' (nova tentativa em '+e.retryAfterS+' s)':''))}finally{busy=false}};
  let passHooks={ok(){},fail(){}};
  // Fast (7381211340): self-scheduling cadence from nextDelay; a local 5 s check of the queue triggers a pass 3 s after a
  // new request or answer (debounce groups consecutive messages). Only local SQLite reads between passes.
  let failures=0,retryAfterS=0,due=Date.now()+15000,lastMark=null,changedAt=0;
  const run=async()=>{try{await pass()}finally{const m=Q.channelMark(db);lastMark=m.mark;due=Date.now()+nextDelay({pending:m.pending,failures,retryAfterS});retryAfterS=0}};
  passHooks={ok:()=>{failures=0},fail:e=>{failures++;retryAfterS=e?.retryAfterS||0}};
  syncTimer=setInterval(()=>{if(busy)return;let m;try{m=Q.channelMark(db)}catch{return}
   if(lastMark!==null&&m.mark!==lastMark&&!changedAt)changedAt=Date.now();
   if(changedAt&&Date.now()-changedAt>=3000&&!retryAfterS&&!failures){changedAt=0;due=0}
   if(Date.now()>=due){changedAt=0;due=Infinity;run()}},5000)}
}
else if(cmd==='--milestone'){// records a proven milestone for the next notice (dedup by module+SHA+status); never sends by itself
 const {compose}=await import('./milestones.mjs'),kv=Object.fromEntries(arg.slice(1).map(a=>a.split('=')).filter(p=>p.length>=2).map(([k,...v])=>[k,v.join('=')]));
 const c=compose(kv);if(!c.ok){console.error('marco recusado: '+c.reason);process.exit(2)}console.log(Q.addMilestone(db,c.key,c.line)?'marco registrado: '+c.key:'marco já registrado: '+c.key);db.close();process.exit(0)}
else if(cmd==='--run-child'){
 if(typeof process.permission?.has!=='function'||process.permission.has('child')){console.error('Recusado: --run-child só roda isolado (use --run).');process.exit(3)}
 let input='';for await(const ch of process.stdin)input+=ch;const me=normalizeE164(input.trim());input='';
 if(!me){console.error('número ausente');process.exit(2)}
 if(existsSync(KILL)){console.error('Kill switch ativo (.cache/bridge.kill).');process.exit(3)}
 let B,pino,QR;try{B=await import('@whiskeysockets/baileys');pino=(await import('pino')).default;QR=await import('qrcode')}catch{console.error('Dependências não instaladas: veja docs/ops/WHATSAPP-PILOT.md.');process.exit(2)}
 // Sanitised diagnostics (.cache/bridge-diag.json, last 30 events): phase, code, class, action, time. Nothing else.
 const DIAG=C+'bridge-diag.json',diag=(phase,cls)=>{let d=[];try{d=JSON.parse(readFileSync(DIAG,'utf8'))}catch{}d.push(diagEntry(phase,cls));try{writeFileSync(DIAG,JSON.stringify(d.slice(-30),null,1))}catch{}if(cls)log('fase',phase+':',cls.kind,'('+cls.code+')','→',cls.action,'·',cls.hint);else log('fase',phase)};
 // The bundled WhatsApp Web version ages; an outdated one is refused before any QR (close 405). Ask web.whatsapp.com for
 // the current revision over verified TLS; on failure keep the bundled one and say so.
 let version;try{const v=await B.fetchLatestWaWebVersion({timeout:15000});version=v.version;diag(v.isLatest?'versao-web-atual':'versao-embutida',v.isLatest?null:classify(null,v.error?.code||v.error?.cause?.code));log('versão do WhatsApp Web:',version.join('.'),v.isLatest?'(atual)':'(embutida)')}
 catch(e){diag('versao-web',classify(null,e?.code));version=undefined}
 const {createSession}=await import('./session.mjs');let tick=null;
 const S=createSession({notify:arg.includes('--notify'),B:{makeWASocket:B.default,useMultiFileAuthState:()=>B.useMultiFileAuthState(AUTH)},writeQR:qr=>QR.toFile(C+'bridge-qr.png',qr,{width:360}),
  wipeAuth:()=>rmSync(AUTH,{recursive:true,force:true}),removeQR:()=>rmSync(C+'bridge-qr.png',{force:true}),Q,db,me,version,diag,log,logger:pino({level:'silent'}),
  onStop:()=>{clearInterval(tick);setTimeout(()=>process.exit(0),500)},
  localAnswer:t=>{const rd=f=>{try{return JSON.parse(readFileSync(C+f,'utf8'))}catch{return null}};return localCommand(t,{counts:Q.counts(db),info:rd('bridge-info.json')||{},heartbeat:rd('heartbeat.json'),regress:rd('regress.json'),receipt:Q.lastReceipt(db)})}});
 process.on('uncaughtException',e=>{diag('excecao',classify(null,e?.code));S.stop('erro interno classificado')});
 await S.connect();
 tick=setInterval(async()=>{if(existsSync(KILL))return S.stop('kill switch');await S.deliver();Q.prune(db)},5000);
}
else if(!['--status','--list','--reply','--kill','--unkill','--revoke','--selftest','--set-owner','--set-channel-token'].includes(cmd)){console.log('Uso: node tools/bridge/bridge.mjs --set-owner | --set-channel-token | --forget-channel-token | --migrate-owner | --forget-owner | --selftest | --status | --list | --reply <id> "<texto>" | --kill | --unkill | --revoke | --run [--channel]');process.exit(2)}
