// Lab VM plan (tools/lab-vm.mjs) without VirtualBox: only DOM-HOMOLOG, NAT only, forwards on 127.0.0.1, pinned ISO hash,
// and a post-install command that works inside the target (2026-12-04 fix).
import assert from 'node:assert/strict';
import {createPlan,checkPlan,VM,ISO,SPEC,postInstall,postInstallScript} from '../tools/lab-vm.mjs';
import {execFileSync} from 'node:child_process';
import {mkdtempSync,readFileSync as rf} from 'node:fs';
import {tmpdir} from 'node:os';
const KEY='ssh-ed25519 '+'A1b2'.repeat(17)+' nexus-lab';
const plan=createPlan({iso:'/lab/x.iso',pub:KEY,passwordFile:'/lab/pw.txt',base:'/lab/vms'});
assert.deepEqual(checkPlan(plan),[]);
assert.ok(plan.some(a=>a[0]==='unattended'&&a.includes(VM)));assert.equal(plan.at(-1).join(' '),'startvm '+VM+' --type headless');
assert.ok(plan.flat().every(x=>!/bridged|hostonly/.test(x)));assert.equal(SPEC.memoryMB,2048);
assert.match(ISO.sha256,/^[0-9a-f]{64}$/);assert.match(ISO.url,/^https:\/\/releases\.ubuntu\.com\//);
// post-install: VirtualBox already runs it inside the target, so never through curtin; base64 so no quote nesting
const cmd=plan.find(a=>a[0]==='unattended').find(x=>x.startsWith('--post-install-command=')).slice(23);
assert.match(cmd,/^echo [A-Za-z0-9+/=]+ \| base64 -d \| sh$/,'single base64 pipeline');assert.ok(!/curtin/.test(cmd));
const sc=Buffer.from(cmd.split(' ')[1],'base64').toString();assert.equal(sc,postInstallScript(KEY));
assert.ok(!/curtin|\/home\//.test(sc),'no curtin, no home dir (the user only exists after first boot)');
assert.match(sc,/PasswordAuthentication no/);assert.match(sc,/PermitRootLogin no/);assert.match(sc,/^set -e/);
assert.ok(!/\bMatch\b/.test(sc),'no Match block in an included file');
assert.throws(()=>postInstall('ssh-rsa AAAA x'));assert.throws(()=>postInstall("ssh-ed25519 AAAA'; rm -rf / #"));
// run the file-writing part in a sandbox: printf writes the exact sshd config (no "%u -> 0" bug) and the key file
const dir=mkdtempSync(tmpdir()+'/labvm-').replace(/\\/g,'/');
const part=sc.split('\n').filter(l=>/^(install -d|echo|chmod|printf)/.test(l)).map(l=>l.replace(/(> |-m 755 |644 )\/etc\/ssh/g,'$1'+dir)).join(' && ');
execFileSync('bash',['-c','mkdir -p '+dir+'/sshd_config.d && '+part]);
assert.equal(rf(dir+'/sshd_config.d/60-nexus.conf','utf8'),'AuthorizedKeysFile .ssh/authorized_keys /etc/ssh/nexus-keys/%u\nPasswordAuthentication no\nKbdInteractiveAuthentication no\nPermitRootLogin no\n');
assert.equal(rf(dir+'/nexus-keys/'+SPEC.user,'utf8'),KEY+'\n');
// the guard refuses a forward outside loopback, a bridged NIC and another VM
assert.equal(checkPlan([['modifyvm',VM,'--natpf1','x,tcp,0.0.0.0,80,,80']]).length,1);
assert.equal(checkPlan([['modifyvm',VM,'--nic1','bridged']]).length,1);
assert.equal(checkPlan([['startvm','Outra VM','--type','headless']]).length,1);
assert.equal(checkPlan([['unregistervm','Outra','--delete']]).length,1);
console.log('lab-vm ok: plano só '+VM+', NAT, 127.0.0.1, ISO com hash fixado, pós-instalação sem curtin e com chave');
