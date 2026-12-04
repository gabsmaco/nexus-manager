// Lab VM plan (tools/lab-vm.mjs) without VirtualBox: only DOM-HOMOLOG, NAT only, forwards on 127.0.0.1, pinned ISO hash.
import assert from 'node:assert/strict';
import {createPlan,checkPlan,VM,ISO,SPEC} from '../tools/lab-vm.mjs';
const plan=createPlan({iso:'/lab/x.iso',pub:'ssh-ed25519 AAAA test',passwordFile:'/lab/pw.txt',base:'/lab/vms'});
assert.deepEqual(checkPlan(plan),[]);
assert.ok(plan.some(a=>a[0]==='unattended'&&a.includes(VM)));assert.equal(plan.at(-1).join(' '),'startvm '+VM+' --type headless');
assert.ok(plan.flat().every(x=>!/bridged|hostonly/.test(x)));assert.equal(SPEC.memoryMB,2048);
assert.ok(plan.find(a=>a[0]==='unattended').some(x=>x.includes('PasswordAuthentication no')),'SSH by key only');
assert.match(ISO.sha256,/^[0-9a-f]{64}$/);assert.match(ISO.url,/^https:\/\/releases\.ubuntu\.com\//);
// the guard refuses a forward outside loopback, a bridged NIC and another VM
assert.equal(checkPlan([['modifyvm',VM,'--natpf1','x,tcp,0.0.0.0,80,,80']]).length,1);
assert.equal(checkPlan([['modifyvm',VM,'--nic1','bridged']]).length,1);
assert.equal(checkPlan([['startvm','Outra VM','--type','headless']]).length,1);
assert.equal(checkPlan([['unregistervm','Outra','--delete']]).length,1);
console.log('lab-vm ok: plano só '+VM+', NAT, 127.0.0.1, ISO com hash fixado');
