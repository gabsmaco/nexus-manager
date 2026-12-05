// NEXUS — private Linux lab VM "DOM-HOMOLOG" (task lab-vm-homolog, CHATGPT-REVIEW 7399997911 / 7400012559).
// Uses the VirtualBox already installed on this machine; installs nothing on Windows, needs no elevation, opens no
// public port. Touches ONLY the VM named DOM-HOMOLOG. Every step is idempotent and checks free RAM first.
//   node tools/lab-vm.mjs plan            show what would be done (default; changes nothing)
//   node tools/lab-vm.mjs iso             download the official Ubuntu Server ISO and verify its SHA-256
//   node tools/lab-vm.mjs create          create + unattended install (headless), NAT with forwards on 127.0.0.1 only
//   node tools/lab-vm.mjs status|start|stop
//   node tools/lab-vm.mjs deploy          copy the server + engine files over SSH (127.0.0.1:2222) and run the tests there
//   node tools/lab-vm.mjs destroy         unregister and delete DOM-HOMOLOG (only it)
// Local secrets (SSH key, generated password) live in ~/.nexus-lab, outside the repository.
import {spawnSync} from 'node:child_process';
import {existsSync,mkdirSync,readFileSync,writeFileSync,createWriteStream,statSync,renameSync,createReadStream} from 'node:fs';
import {createHash,randomBytes} from 'node:crypto';
import {homedir} from 'node:os';
import {join,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {Readable} from 'node:stream';
import {pipeline} from 'node:stream/promises';

export const VM='DOM-HOMOLOG';
export const ISO={name:'ubuntu-24.04.3-live-server-amd64.iso',url:'https://releases.ubuntu.com/24.04/ubuntu-24.04.3-live-server-amd64.iso',
 sha256:'c3514bf0056180d09376462a7a1b4f213c1d6e8ea67fae5c25099c6fd3d8274b',sums:'https://releases.ubuntu.com/24.04/SHA256SUMS'};
export const SPEC={cpus:1,memoryMB:2048,diskMB:30*1024,ostype:'Ubuntu_64',user:'nexus',hostname:'dom-homolog.lab',
 // NAT only; forwards bound to 127.0.0.1 so nothing is reachable from the network
 forwards:[['ssh','tcp','127.0.0.1',2222,'',22],['salas','tcp','127.0.0.1',8788,'',8787]]};
const ROOT=join(dirname(fileURLToPath(import.meta.url)),'..');
const LAB=process.env.NEXUS_LAB_DIR||join(homedir(),'.nexus-lab');
const VBOX=process.env.VBOXMANAGE||'C:\\Program Files\\Oracle\\VirtualBox\\VBoxManage.exe';
export const LAB_TESTS=['tests/rooms-server.test.mjs','tests/rooms-pool.test.mjs','tests/anti-tamper.test.mjs'];
export const SERVER_FILES=['server/rooms-server.mjs','server/match-pool.mjs','tools/rooms-capacity.mjs',...LAB_TESTS,'data.js','real-base.js',...Array.from({length:7},(_,i)=>'real-players-'+i+'.js'),'leaguepedia-data.js','leaguepedia-adapter.js','ratings.js','draft-planner.js','engine.js','ut-contracts.js'];

// pure: the post-install command (runs as root inside the target); key validated, script base64-encoded
export function postInstallScript(pub){
 if(!/^ssh-ed25519 [A-Za-z0-9+/=]{40,} ?[\w.@-]*$/.test(String(pub).trim()))throw new Error('chave pública ed25519 inválida');
 return ['set -e','export DEBIAN_FRONTEND=noninteractive','apt-get install -y openssh-server',
  'install -d -m 755 /etc/ssh/nexus-keys',`echo '${String(pub).trim()}' > /etc/ssh/nexus-keys/${SPEC.user}`,`chmod 644 /etc/ssh/nexus-keys/${SPEC.user}`,
  "printf 'AuthorizedKeysFile .ssh/authorized_keys /etc/ssh/nexus-keys/%%u\\nPasswordAuthentication no\\nKbdInteractiveAuthentication no\\nPermitRootLogin no\\n' > /etc/ssh/sshd_config.d/60-nexus.conf",
  'sshd -t','systemctl enable ssh.socket ssh.service || systemctl enable ssh'].join('\n')+'\n';
}
export function postInstall(pub){return 'echo '+Buffer.from(postInstallScript(pub)).toString('base64')+' | base64 -d | sh'}
// pure: the VBoxManage argument lists for creation (tested without VirtualBox)
export function createPlan({iso,pub,passwordFile,base=join(homedir(),'VirtualBox VMs')}){
 const disk=join(base,VM,VM+'.vdi');
 // VirtualBox's vboxpostinstall.sh already runs INSIDE the installed system (curtin in-target), so no curtin here
 // (2026-12-04: 'curtin: command not found', exit 127, no key installed). The user only exists after first boot
 // (cloud-init), so the key does not go to ~/.ssh: sshd also reads /etc/ssh/nexus-keys/%u (global, no Match block).
 // The script travels base64-encoded: no quote nesting through the VirtualBox template.
 const late=postInstall(pub);
 return [
  ['createvm','--name',VM,'--ostype',SPEC.ostype,'--register','--basefolder',base],
  ['modifyvm',VM,'--cpus',String(SPEC.cpus),'--memory',String(SPEC.memoryMB),'--nic1','nat','--audio-enabled','off','--usb','off','--clipboard-mode','disabled','--drag-and-drop','disabled','--graphicscontroller','vmsvga','--vram','16'],
  ...SPEC.forwards.map(f=>['modifyvm',VM,'--natpf1',f.join(',')]),
  ['createmedium','disk','--filename',disk,'--size',String(SPEC.diskMB),'--variant','Standard'],
  ['storagectl',VM,'--name','SATA','--add','sata','--controller','IntelAhci','--portcount','2'],
  ['storageattach',VM,'--storagectl','SATA','--port','0','--device','0','--type','hdd','--medium',disk],
  ['storageattach',VM,'--storagectl','SATA','--port','1','--device','0','--type','dvddrive','--medium','emptydrive'],
  ['unattended','install',VM,'--iso='+iso,'--user='+SPEC.user,'--password-file='+passwordFile,'--full-user-name=NEXUS lab','--hostname='+SPEC.hostname,'--locale=en_US','--time-zone=UTC','--post-install-command='+late],
  ['startvm',VM,'--type','headless'],
 ];
}
// a plan never names another VM, never bridges, never binds outside 127.0.0.1
export function checkPlan(plan){
 const out=[];
 for(const a of plan){
  const s=a.join(' ');
  if(/bridged|hostonly|--nic\d+\s+(?!nat)/.test(s))out.push('rede não-NAT: '+s);
  if(a.includes('--natpf1')){const f=a[a.indexOf('--natpf1')+1].split(',');if(f[2]!=='127.0.0.1')out.push('encaminhamento fora de 127.0.0.1: '+f.join(','))}
  const target=['modifyvm','storagectl','storageattach','startvm','controlvm','unregistervm'].includes(a[0])?a[1]:a[0]==='unattended'?a[2]:a[0]==='createvm'?a[a.indexOf('--name')+1]:VM;
  if(target!==VM)out.push('alvo diferente de '+VM+': '+s);
 }
 return out;
}

const vbox=(args,{quiet=false}={})=>{const r=spawnSync(VBOX,args,{encoding:'utf8'});if(!quiet&&r.status!==0)throw new Error('VBoxManage '+args[0]+': '+(r.stderr||r.stdout).trim().split('\n').slice(-2).join(' '));return r};
const exists=()=>vbox(['showvminfo',VM,'--machinereadable'],{quiet:true}).status===0;
const running=()=>/^"DOM-HOMOLOG"/m.test(vbox(['list','runningvms'],{quiet:true}).stdout||'');
function memGuard(){const r=spawnSync(process.execPath,[join(ROOT,'tools','mem-guard.mjs'),'--wait'],{stdio:'inherit'});if(r.status!==0){console.error('memória insuficiente (mem-guard saiu com '+r.status+'); etapa adiada');process.exit(3)}}
function secrets(){
 mkdirSync(LAB,{recursive:true});const key=join(LAB,'id_ed25519'),pw=join(LAB,'vm-password.txt');
 if(!existsSync(key)){const r=spawnSync('ssh-keygen',['-q','-t','ed25519','-N','','-C','nexus-lab','-f',key],{encoding:'utf8'});if(r.status!==0)throw new Error('ssh-keygen falhou: '+r.stderr)}
 if(!existsSync(pw))writeFileSync(pw,randomBytes(18).toString('base64url'),{mode:0o600});
 return {key,pub:readFileSync(key+'.pub','utf8').trim(),passwordFile:pw};
}
const isoPath=()=>join(LAB,'iso',ISO.name);
async function sha256(file){const h=createHash('sha256');await pipeline(createReadStream(file),h);return h.digest('hex')}
async function getIso(){
 const f=isoPath();mkdirSync(dirname(f),{recursive:true});
 if(existsSync(f)&&await sha256(f)===ISO.sha256){console.log('ISO já presente e verificada');return f}
 // the expected hash is pinned here AND cross-checked against the official SHA256SUMS
 const sums=await (await fetch(ISO.sums)).text();if(!sums.includes(ISO.sha256+' *'+ISO.name))throw new Error('SHA256SUMS oficial não confirma o hash fixado; abortado');
 const res=await fetch(ISO.url);if(!res.ok)throw new Error('download: HTTP '+res.status);
 const tmp=f+'.part';await pipeline(Readable.fromWeb(res.body),createWriteStream(tmp));
 const got=await sha256(tmp);if(got!==ISO.sha256)throw new Error('hash da ISO não confere ('+got+'); arquivo descartado');
 renameSync(tmp,f);console.log('ISO verificada:',ISO.sha256);return f;
}
const ssh=(key,cmd,opts={})=>spawnSync('ssh',['-i',key,'-p','2222','-o','StrictHostKeyChecking=accept-new','-o','UserKnownHostsFile='+join(LAB,'known_hosts'),'-o','ConnectTimeout=10','-o','BatchMode=yes',SPEC.user+'@127.0.0.1',cmd],{encoding:'utf8',...opts});

if(process.argv[1]===fileURLToPath(import.meta.url)){
 const cmd=process.argv[2]||'plan';
 try{
  if(cmd==='plan'){const plan=createPlan({iso:isoPath(),pub:'<chave pública em ~/.nexus-lab>',passwordFile:join(LAB,'vm-password.txt')});
   const bad=checkPlan(plan);for(const a of plan)console.log('VBoxManage',a.map(x=>/\s/.test(x)?JSON.stringify(x):x).join(' ').slice(0,220));
   console.log(bad.length?'PLANO RECUSADO:\n'+bad.join('\n'):'plano ok: só '+VM+', NAT, encaminhamentos em 127.0.0.1');process.exit(bad.length?1:0)}
  if(cmd==='iso'){await getIso();}
  else if(cmd==='create'){if(exists()){console.log(VM+' já existe; nada a criar');process.exit(0)}
   const iso=isoPath();if(!existsSync(iso))throw new Error('rode antes: node tools/lab-vm.mjs iso');
   memGuard();const s=secrets(),plan=createPlan({iso,pub:s.pub,passwordFile:s.passwordFile}),bad=checkPlan(plan);if(bad.length)throw new Error(bad.join('; '));
   for(const a of plan){console.log('→',a[0],a[1]||'');vbox(a)}console.log(VM+' criada; instalação desassistida em andamento (headless). Acompanhe com: node tools/lab-vm.mjs status')}
  else if(cmd==='status'){if(!exists()){console.log(VM+': não existe');process.exit(0)}
   const info=vbox(['showvminfo',VM,'--machinereadable']).stdout;console.log(VM+':',(/^VMState="(\w+)"/m.exec(info)||[])[1],'· memória',(/^memory=(\d+)/m.exec(info)||[])[1],'MB');
   for(const l of info.split('\n').filter(l=>l.startsWith('Forwarding')))console.log(' ',l.trim());
   if(running()&&existsSync(join(LAB,'id_ed25519'))){const r=ssh(join(LAB,'id_ed25519'),'uname -sr; (node --version 2>/dev/null||echo node ausente); free -m | sed -n 2p');console.log(r.status===0?r.stdout.trim():'SSH ainda indisponível (instalação em andamento?)')}}
  else if(cmd==='start'){if(running())console.log('já em execução');else{memGuard();vbox(['startvm',VM,'--type','headless']);console.log('iniciada (headless)')}}
  else if(cmd==='stop'){if(!running())console.log('já parada');else{vbox(['controlvm',VM,'acpipowerbutton']);console.log('desligamento solicitado (ACPI)')}}
  else if(cmd==='destroy'){if(!exists()){console.log('não existe');process.exit(0)}if(running())vbox(['controlvm',VM,'poweroff']);vbox(['unregistervm',VM,'--delete']);console.log(VM+' removida (só ela)')}
  else if(cmd==='deploy'){const key=join(LAB,'id_ed25519');if(!running())throw new Error('VM parada');
   const ok=ssh(key,'test -x ~/node/bin/node && ~/node/bin/node -e "require(\'node:sqlite\')" && echo ok');if(ok.stdout.trim()!=='ok')throw new Error('Node 24 com node:sqlite ausente na VM; rode: node tools/lab-vm.mjs node');
   ssh(key,'rm -rf ~/nexus && mkdir -p ~/nexus');
   // keep relative paths (server/, tests/, tools/): tar over SSH, no per-file moves
   const sshCmd=['ssh','-i',key,'-p','2222','-o','UserKnownHostsFile='+join(LAB,'known_hosts'),'-o','BatchMode=yes',SPEC.user+'@127.0.0.1','tar -C ~/nexus -xf -'].map(x=>"'"+x.replace(/'/g,"'\\''")+"'").join(' ');
   const r=spawnSync('bash',['-c','tar -C "$0" -cf - '+SERVER_FILES.map(x=>"'"+x+"'").join(' ')+' | '+sshCmd,ROOT.replace(/\\/g,'/')],{encoding:'utf8'});if(r.status!==0)throw new Error('envio: '+r.stderr);
   const t=ssh(key,'cd ~/nexus && rc=0; for t in '+LAB_TESTS.join(' ')+'; do ~/node/bin/node $t 2>&1 | grep -v ExperimentalWarning; [ ${PIPESTATUS[0]} -eq 0 ] || rc=1; done; echo exit=$rc',{stdio:['ignore','pipe','pipe']});console.log(t.stdout.trim());if(!/exit=0$/.test(t.stdout.trim()))process.exit(1)}
  else if(cmd==='node'){const key=join(LAB,'id_ed25519');
   // official Node 24 tarball, verified against nodejs.org SHASUMS256 inside the VM; installed under the user's home (no sudo)
   const script='set -e; cd /tmp; V=$(curl -fsSL https://nodejs.org/dist/latest-v24.x/SHASUMS256.txt | grep -o "node-v24[0-9.]*-linux-x64.tar.xz" | head -1); curl -fsSLO https://nodejs.org/dist/latest-v24.x/$V; curl -fsSL https://nodejs.org/dist/latest-v24.x/SHASUMS256.txt | grep " $V$" | sha256sum -c -; mkdir -p ~/node && tar -xJf $V -C ~/node --strip-components=1; grep -q "node/bin" ~/.profile || echo \'PATH="$HOME/node/bin:$PATH"\' >> ~/.profile; ~/node/bin/node --version';
   const r=ssh(key,script);console.log(r.stdout.trim(),r.stderr.trim().split('\n').slice(-2).join(' '));if(r.status!==0)process.exit(1)}
  else{console.error('comando desconhecido: '+cmd);process.exit(2)}
 }catch(e){console.error('erro:',e.message);process.exit(1)}
}
