// STORE-V2 wiring: first run copies the save; a record ahead of the current one is recovered after a backup; not when
// the backup fails, when it is behind, or when switched off; a full storage leaves the record ahead.
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
const src=f=>readFileSync(new URL('../'+f,import.meta.url),'utf8');
function memory(){const m=new Map();let queue=Promise.resolve();return {m,get:async k=>m.has(k)?structuredClone(m.get(k)):null,
 update(k,fn){const p=queue.then(()=>{const v=fn(m.has(k)?structuredClone(m.get(k)):null);if(v!==undefined)m.set(k,v)});queue=p.catch(()=>{});return p}}}
const career=day=>({v:1,team:'A',roster:[],day});
// one "page load": the same disk (localStorage map + record db) can be opened again
async function open(disk,{full=false,backupFails=false}={}){
 const ls=disk.ls,backups=[];
 const meta=()=>JSON.parse(ls.get('k:meta')||'{"seq":0}').seq;
 const ctx=vm.createContext({console,T:{A:1},store:'k',page:'home',h:x=>x,toast:()=>{},render:()=>{},document:{addEventListener(){},getElementById:()=>null},
  localStorage:{getItem:k=>ls.has(k)?ls.get(k):null,setItem:(k,v)=>ls.set(k,v),removeItem:k=>ls.delete(k)}});
 vm.runInContext('var window=globalThis;var indexedDB={};var s='+(ls.get('k')||JSON.stringify(career(0))),ctx);
 let where='primary';
 ctx.save=()=>{if(full){where='none';return false}where='primary';const text=JSON.stringify(ctx.s);if(ls.get('k')!==text){ls.set('k',text);ls.set('k:meta',JSON.stringify({seq:meta()+1}))}return true};
 ctx.NexusStore={status:()=>({where}),adopt(){},backup:async(k,label,text)=>{if(backupFails)throw new Error('sem espaço');backups.push([label,text])}};
 vm.runInContext(src('nexus-store-v2.js'),ctx);ctx.NexusStoreV2.idbDb=()=>disk.db;
 vm.runInContext(src('ui-store-v2.js'),ctx);
 const settle=async()=>{await ctx.NexusSaveV2.idle();await new Promise(r=>setTimeout(r,0));await ctx.NexusSaveV2.idle()};
 await settle();return {ctx,backups,settle,play:async day=>{ctx.s=JSON.parse(JSON.stringify(career(day)));ctx.save();await settle()}};
}
const disk={ls:new Map([['k',JSON.stringify(career(1))],['k:meta','{"seq":1}']]),db:memory()};
const record=()=>JSON.parse(disk.db.m.get('k').text);

let p=await open(disk);assert.equal(record().save.day,1,'first run copies the current save');
await p.play(2);assert.equal(record().save.day,2);assert.equal(record().seq,2);
p=await open(disk);assert.equal(p.ctx.NexusSaveV2.check(),'igual ao atual na abertura');assert.equal(p.backups.length,0);

// full storage: the current save stays at day 2, the record moves ahead and is recovered on the next opening
p=await open(disk,{full:true});await p.play(5);assert.equal(JSON.parse(disk.ls.get('k')).day,2);assert.equal(record().save.day,5);assert.equal(record().seq,3);
p=await open(disk,{backupFails:true});assert.equal(p.ctx.s.day,2,'no backup, nothing replaced');assert.match(p.ctx.NexusSaveV2.status(),/adiada/);
p=await open(disk);assert.equal(p.ctx.s.day,5);assert.equal(p.backups.length,1);assert.equal(JSON.parse(p.backups[0][1]).day,2);assert.equal(JSON.parse(disk.ls.get('k')).day,5);

// the save lost altogether: recovered from the record
disk.ls.delete('k');disk.ls.delete('k:meta');p=await open(disk);assert.equal(p.ctx.s.day,5);

// switched off: nothing written, nothing recovered
disk.ls.set('nexus-save-v2','0');const kept=record().save.day;disk.ls.delete('k');disk.ls.delete('k:meta');
p=await open(disk);assert.equal(p.ctx.s.day,0);await p.play(9);assert.equal(record().save.day,kept);assert.equal(p.ctx.NexusSaveV2.status(),'desligado');
console.log('store-v2-ui: ok');
