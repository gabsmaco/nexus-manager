// Owner-only Sandbox (02-MSG-074): without login the switch is untouched; with login it shows only for the owner's account and a
// non-owner's saved sandbox flag is switched off. The decision is a pure function; the page glue is exercised by the Live Demo.
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
const ctx={console,document:{readyState:'complete',getElementById:()=>null,addEventListener(){}},addEventListener(){}};
ctx.window=ctx;vm.createContext(ctx);vm.runInContext(readFileSync(new URL('../ui-owner.js',import.meta.url),'utf8'),ctx);
const O=ctx.window.NexusOwner;assert.ok(O&&typeof O.decide==='function');
const d=O.decide;
assert.deepEqual({...d({gated:false,isOwner:false,sandboxOn:true})},{show:true,resetSandbox:false},'sem login nada muda');
assert.deepEqual({...d({gated:true,isOwner:true,sandboxOn:true})},{show:true,resetSandbox:false},'o titular mantém');
assert.deepEqual({...d({gated:true,isOwner:false,sandboxOn:false})},{show:false,resetSandbox:false},'outro jogador: escondido');
assert.deepEqual({...d({gated:true,isOwner:false,sandboxOn:true})},{show:false,resetSandbox:true},'outro jogador com sandbox salvo: desliga');
assert.equal(O.is(),false,'por padrão ninguém é o dono');
// the rules and the auth wrapper carry the owner document
const rules=readFileSync(new URL('../firebase/firestore.rules',import.meta.url),'utf8');
assert.match(rules,/match \/admins\/\{uid\}[\s\S]*allow read: if request\.auth != null && request\.auth\.uid == uid;[\s\S]*allow write: if false;/);
assert.ok(rules.indexOf('/admins/')<rules.indexOf('{document=**}'),'admins before the catch-all');
const auth=readFileSync(new URL('../nexus-auth.js',import.meta.url),'utf8');assert.match(auth,/async isAdmin\(uid\)/);
// nothing personal in the repository for this feature
for(const f of ['../ui-owner.js','../firebase/firestore.rules','../nexus-auth.js'])assert.doesNotMatch(readFileSync(new URL(f,import.meta.url),'utf8'),/@gmail|@hotmail|@outlook/i,f+' sem e-mail');
console.log('owner: ok');
