// Automatic QR opening with a fictitious QR and a simulated opener: one window per run, nothing before the QR exists,
// failure falls back to a local path message, cleanup removes the files, the page never embeds the QR or a number.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createQrOpener,PAGE} from '../tools/bridge/qr-view.mjs';
{let has=false,opens=0,page=null,removed=0;const logs=[];
 const o=createQrOpener({exists:()=>has,writePage:p=>{page=p},open:()=>{opens++},log:m=>logs.push(m),remove:()=>{removed++}});
 assert.equal(o.tick(),false);assert.equal(opens,0,'nothing opens before the QR exists');
 has=true;assert.equal(o.tick(),true);assert.equal(opens,1);for(let i=0;i<5;i++)o.tick();assert.equal(opens,1,'a refreshed QR reuses the same window');
 assert.ok(page.includes('bridge-qr.png?t=')&&page.includes('setInterval'),'the page reloads the image');o.cleanup();assert.equal(removed,1);}
{let opens=0;const logs=[];const o=createQrOpener({exists:()=>true,writePage:()=>{},open:()=>{opens++;throw new Error('sem visualizador')},log:m=>logs.push(m)});
 assert.equal(o.tick(),false);assert.equal(o.tick(),false);assert.equal(opens,1,'no retry storm after a failure');assert.match(logs[0],/abra \.cache\/bridge-qr\.png manualmente/);}
assert.ok(!/\d{10,}|data:image|https?:/.test(PAGE),'no embedded QR data, number or remote resource');
// the parent opens only the fixed local page, without a shell; the isolated child still has no child_process
{const src=readFileSync('tools/bridge/bridge.mjs','utf8');assert.match(src,/spawn\('explorer\.exe',\[QRHTML/);assert.ok(!/shell:\s*true|cmd(\.exe)?['"],\s*\[['"]\/c/.test(src),'no shell');
 const child=src.slice(src.indexOf("cmd==='--run-child'"));assert.ok(!/explorer\.exe|qr-view/.test(child),'the child never opens anything');}
// single-instance lock (7368164796): live PID refuses, dead PID is taken over, a read failure never grants the lock
{const {acquireLock}=await import('../tools/bridge/core.mjs');const mk=(content,alivePids)=>{let file=content;return {fs:{create:v=>{if(file!==null){const e=new Error();e.code='EEXIST';throw e}file=v},read:()=>file,remove:()=>{file=null}},alive:p=>alivePids.includes(p),get file(){return file}}};
 let x=mk(null,[]);assert.deepEqual(acquireLock({...x.fs,pid:10,alive:x.alive}),{ok:true});assert.equal(x.file,'10');
 x=mk('20',[20]);const r=acquireLock({...x.fs,pid:10,alive:x.alive});assert.equal(r.ok,false);assert.match(r.reason,/já está rodando/);assert.equal(x.file,'20');
 x=mk('30',[]);assert.equal(acquireLock({...x.fs,pid:10,alive:x.alive}).ok,true,'stale lock taken over');assert.equal(x.file,'10');
 assert.equal(acquireLock({create:()=>{const e=new Error();e.code='EACCES';throw e},read:()=>'',remove:()=>{},pid:1,alive:()=>false}).ok,false);
 const src=readFileSync('tools/bridge/bridge.mjs','utf8');assert.ok(src.includes("acquireLock(")&&src.includes("rmSync(LOCK"));}
console.log('bridge-qr ok');
