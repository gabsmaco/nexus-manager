// WhatsApp pilot bridge (CHATGPT-REVIEW 7365501076, 7365581151, 7365659811). Separate process, no admin rights.
// UNOFFICIAL integration (Baileys): the owner accepted the risk of the number being blocked; nothing here prevents it.
// Connection pattern (multi-file auth state, reconnect on DisconnectReason, @lid addresses) studied in ZapFlow
// (github.com/matheusmongarde/zapflow, MIT); this file is an original, minimal implementation.
//   node tools/bridge/bridge.mjs --selftest | --status | --list | --reply <id> "<texto>" | --kill | --unkill | --revoke | --run
// Config: .cache/bridge.env with OWNER=<número do titular> (git-ignored; never printed in full). Kill switch:
// .cache/bridge.kill stops the bridge at the next tick and blocks --run. Messages are data: nothing is ever executed.
import {readFileSync,existsSync,writeFileSync,rmSync,mkdirSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {normalizeE164,mask,validate,rateLimiter,assignable,reply} from './core.mjs';
import * as Q from './queue.mjs';
const ROOT=fileURLToPath(new URL('../..',import.meta.url)),C=ROOT+'.cache/',AUTH=C+'bridge-auth',KILL=C+'bridge.kill';
mkdirSync(C,{recursive:true});
export function owner(file=C+'bridge.env'){if(!existsSync(file))return null;const m=readFileSync(file,'utf8').match(/^\s*OWNER\s*=\s*(.+)$/m);return m?normalizeE164(m[1].trim()):null}
const db=Q.open(C+'bridge.sqlite'),arg=process.argv.slice(2),cmd=arg[0],log=(...a)=>console.log(new Date().toISOString().slice(11,19),...a);
if(cmd==='--status'){const c=db.prepare('SELECT state,COUNT(*) n FROM items GROUP BY state').all();const r=db.prepare('SELECT reason,COUNT(*) n FROM rejected GROUP BY reason').all();
 console.log(JSON.stringify({titular:mask(owner()),killSwitch:existsSync(KILL),pareado:existsSync(AUTH+'/creds.json'),fila:Object.fromEntries(c.map(x=>[x.state,x.n])),recusadas:Object.fromEntries(r.map(x=>[x.reason,x.n]))},null,1));process.exit(0)}
if(cmd==='--list'){for(const i of Q.pending(db))console.log(`${i.id} [${i.state}${i.to==='claude'?', para Claude':''}] ${i.at}\n  ${i.text.replace(/\n/g,'\n  ')}`);process.exit(0)}
if(cmd==='--reply'){const [id,...t]=arg.slice(1),text=t.join(' ').trim();const it=Q.pending(db).find(x=>x.id===id);
 if(!it||!text){console.error('Uso: --reply <id> "<texto>" (item pendente)');process.exit(2)}
 if(!assignable(it,'claude')){console.error('Ainda na janela do ChatGPT (65 min) e não endereçada ao Claude.');process.exit(3)}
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
if(cmd==='--revoke'){rmSync(AUTH,{recursive:true,force:true});console.log('Sessão local apagada. No celular: WhatsApp → Aparelhos conectados → remova "DOM Bridge".');process.exit(0)}
if(cmd==='--run'){
 const me=owner();if(!me){console.error('Configure OWNER em .cache/bridge.env (não envie o número por chat).');process.exit(2)}
 if(existsSync(KILL)){console.error('Kill switch ativo (.cache/bridge.kill).');process.exit(3)}
 let B,pino,QR;try{B=await import('@whiskeysockets/baileys');pino=(await import('pino')).default;QR=await import('qrcode')}catch{console.error('Dependências não instaladas: veja docs/ops/WHATSAPP-PILOT.md.');process.exit(2)}
 const makeWASocket=B.default,{useMultiFileAuthState,DisconnectReason}=B,allow=rateLimiter();let sock,stopped=false;
 const stop=why=>{if(stopped)return;stopped=true;log('parando:',why);try{sock?.end?.()}catch{}setTimeout(()=>process.exit(0),500)};
 async function connect(attempt=0){
  const {state,saveCreds}=await useMultiFileAuthState(AUTH);
  sock=makeWASocket({auth:state,logger:pino({level:'silent'}),browser:['DOM Bridge','Desktop','1.0'],syncFullHistory:false,shouldSyncHistoryMessage:()=>false,markOnlineOnConnect:false,generateHighQualityLinkPreview:false});
  sock.ev.on('creds.update',saveCreds);
  sock.ev.on('connection.update',async u=>{
   if(u.qr){await QR.toFile(C+'bridge-qr.png',u.qr,{width:360});log('QR em .cache/bridge-qr.png: o titular escaneia em WhatsApp → Aparelhos conectados.')}
   if(u.connection==='open'){const acc='+'+String(sock.user?.id||'').split(':')[0].split('@')[0];
    if(acc!==me){log('conta pareada não é a do titular; sessão apagada');try{await sock.logout()}catch{}rmSync(AUTH,{recursive:true,force:true});return stop('allowlist')}
    rmSync(C+'bridge-qr.png',{force:true});log('conectado como',mask(acc))}
   if(u.connection==='close'){const code=u.lastDisconnect?.error?.output?.statusCode;
    if(code===DisconnectReason.loggedOut){rmSync(AUTH,{recursive:true,force:true});return stop('sessão revogada no celular')}
    if(attempt>=5)return stop('falhas de conexão seguidas');const wait=Math.min(60e3,2e3*2**attempt);log('reconectando em',wait/1000,'s');setTimeout(()=>!stopped&&connect(attempt+1),wait)}
  });
  sock.ev.on('messages.upsert',({messages,type})=>{if(type!=='notify')return;const sent=Q.sentIds(db);
   for(const m of messages){const v=validate(m,{owner:me,sentIds:sent,allow});if(v.ok){if(Q.enqueue(db,v.msg))log('mensagem na fila',v.msg.id)}else if(m?.key?.fromMe||String(m?.key?.remoteJid||'').endsWith('@s.whatsapp.net'))Q.reject(db,v.reason)}});
 }
 await connect();
 setInterval(async()=>{if(existsSync(KILL))return stop('kill switch');if(!sock?.user)return;
  for(const o of Q.outbox(db)){try{const r=await sock.sendMessage(me.slice(1)+'@s.whatsapp.net',{text:reply(o.agent,o.answer)});Q.delivered(db,o.id,r?.key?.id||('x'+Date.now()));log('entregue',o.id)}catch{Q.failedTry(db,o.id)}}
  Q.prune(db)},5000);
}
else if(!['--status','--list','--reply','--kill','--unkill','--revoke','--selftest'].includes(cmd)){console.log('Uso: node tools/bridge/bridge.mjs --status | --list | --reply <id> "<texto>" | --kill | --unkill | --revoke | --run');process.exit(2)}
