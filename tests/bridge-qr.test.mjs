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
console.log('bridge-qr ok');
