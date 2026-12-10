// Owner decision 2026-12-10: a save from an older version is discarded in every layer and the player reads one notice ("Entendi"); nothing else is touched.
import assert from 'node:assert/strict';import vm from 'node:vm';import {readFileSync} from 'node:fs';
const mk=()=>{const m=new Map();return {m,get length(){return m.size},key:i=>[...m.keys()][i]??null,getItem:k=>m.has(k)?m.get(k):null,setItem:(k,v)=>m.set(k,String(v)),removeItem:k=>m.delete(k)}};
const ls=mk(),ctx=vm.createContext({window:{},console});ctx.window=ctx;ctx.localStorage=ls;vm.runInContext(readFileSync('save-reset.js','utf8'),ctx);const R=ctx.NexusSaveReset,S='nexus-manager-real-v1';
// ownKeys: only this game's save keys
assert.deepEqual(R.ownKeys([S,S+':meta',S+':backup:1',S+'-backup-original',S+'-backup-invalido',S+'-versao-mais-nova','nexus-manager-v01','dom-menu-all','nexus-terms','nexus-save-v2'],S).sort(),[S,S+':backup:1',S+'-backup-invalido',S+'-backup-original',S+':meta',S+'-versao-mais-nova'].sort());
// discard removes the save and its companions, keeps everything else, leaves the notice flag
for(const k of [S,S+':meta',S+':backup:1',S+'-backup-original','nexus-manager-v01','dom-menu-all','nexus-terms'])ls.setItem(k,'x');
const r=R.discard(S,{localStorage:ls,indexedDB:null});await r.done;assert.equal(r.removed,4);
assert.equal(ls.getItem(S),null);assert.equal(ls.getItem(S+':meta'),null);assert.equal(ls.getItem(S+'-backup-original'),null);
assert.equal(ls.getItem('nexus-manager-v01'),'x','the other save key is not touched');assert.equal(ls.getItem('dom-menu-all'),'x');assert.equal(ls.getItem('nexus-terms'),'x');
assert.equal(ls.getItem(R.FLAG(S)),'1','the notice is pending');
// the notice: one dialog, focus on the button, clicking removes the flag and the dialog
const els=[];const doc={body:{appendChild:e=>els.push(e)},getElementById:id=>els.find(e=>e.id===id)||null,createElement:()=>{const btn={listeners:{},addEventListener(t,f){this.listeners[t]=f},focus(){btn.focused=true}};
 return {attrs:{},id:'',className:'',setAttribute(k,v){this.attrs[k]=v},set innerHTML(v){this.html=v},querySelector:()=>btn,remove(){els.splice(els.indexOf(this),1)},btn}}};
const o=R.notice(S,doc);assert.ok(o&&els.length===1);assert.equal(o.attrs.role,'dialog');assert.match(o.html,/Esta atualização reinicia as carreiras salvas\./);assert.match(o.html,/Entendi/);assert.ok(o.btn.focused);
assert.equal(R.notice(S,doc),null,'never two notices');
ctx.localStorage=ls;o.btn.listeners.click();assert.equal(els.length,0);assert.equal(ls.getItem(R.FLAG(S)),null,'shown once: the flag is gone after "Entendi"');
// IndexedDB layers: purge deletes only the keys of this save
const calls=[];const fakeIdb={open(){const r={};setTimeout(()=>{const st={getAllKeys(){const q={};setTimeout(()=>q.onsuccess&&q.onsuccess(),0);q.result=[S,S+':meta','outra-chave'];return q},delete(k){calls.push(k)}};
 const t={objectStore:()=>st};setTimeout(()=>t.oncomplete&&t.oncomplete(),5);r.result={objectStoreNames:{contains:()=>true},transaction:()=>t,close(){}};r.onsuccess&&r.onsuccess()},0);return r}};
assert.equal(await R.purgeIdb(fakeIdb,'nexus-store','kv',S),2);assert.deepEqual(calls.sort(),[S,S+':meta'].sort(),'other keys survive');
console.log('save-reset: ok');
