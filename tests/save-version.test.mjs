// Save version check (plan 100 / 1.1): classifies, never rewrites; a newer version is never imported or overwritten; reasons are specific.
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
const c=vm.createContext({window:{}});vm.runInContext(readFileSync('save-version.js','utf8'),c);const V=c.window.NexusSaveVersion;
const T={LOUD:{},T1:{}},good=()=>({v:2,team:'LOUD',roster:[],cards:[],lineup:{},edits:{},roles:{}});
assert.equal(V.CURRENT,2);
assert.equal(V.check(good(),T).status,'ok');
// owner decision 2026-12-10: a save from an older version is not migrated; it is classified 'old' (the app discards it)
{const x=good();delete x.v;assert.equal(V.check(x,T).status,'old','no v but v1 shape')}
{const r=V.check({...good(),v:1},T);assert.equal(r.status,'old');assert.equal(r.v,1);assert.match(r.message,/versão anterior/);assert.match(r.message,/reinicia as carreiras salvas/)}
{const r=V.check({v:1,team:'XXX'},T);assert.equal(r.status,'invalid','an old AND tampered save stays invalid (keeps the -backup-invalido path)')}
{const r=V.check({...good(),v:3},T);assert.equal(r.status,'future');assert.equal(r.v,3);assert.match(r.message,/versão mais nova/);assert.match(r.message,/nada foi alterado/);assert.match(r.message,/cópia/)}
for(const bad of [0,-1,1.5,'2',NaN,Infinity,{}])assert.equal(V.check({...good(),v:bad},T).status,'invalid','v='+String(bad));
assert.match(V.check({...good(),team:'XXX'},T).message,/clube/);assert.match(V.check({...good(),roster:5},T).message,/elenco/);assert.match(V.check({...good(),cards:null},T).message,/cartas/);
assert.match(V.check({...good(),lineup:null},T).message,/escalação/);assert.match(V.check({...good(),edits:null},T).message,/edições/);assert.match(V.check({...good(),roles:null},T).message,/posições/);
for(const junk of [null,undefined,5,'x',[],[1,2]])assert.equal(V.check(junk,T).status,'invalid');
{const x=good(),snap=JSON.stringify(x);V.check(x,T);assert.equal(JSON.stringify(x),snap,'never rewrites the save')}
console.log('save-version: ok');
