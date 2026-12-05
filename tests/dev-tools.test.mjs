// Development tools: the regression cache is invalidated by any code/data change and never reuses a failed run;
// the index extracts header and public symbols.
import assert from 'node:assert/strict';
import {treeKey,reusable} from '../tools/regress.mjs';
import {describe} from '../tools/dev-index.mjs';
const files={'a.js':'x=1','tests/b.test.mjs':'ok','README.md':'doc'},read=f=>files[f];
const k=treeKey(Object.keys(files),read);
files['README.md']='doc changed';assert.equal(treeKey(Object.keys(files),read),k,'docs-only change keeps the cache');
files['a.js']='x=2';const k2=treeKey(Object.keys(files),read);assert.notEqual(k2,k,'code change invalidates');
files['tests/b.test.mjs']='ok2';assert.notEqual(treeKey(Object.keys(files),read),k2,'test change invalidates');
assert.notEqual(treeKey(['a.js','c.json'],f=>f==='c.json'?'{}':'x=2'),treeKey(['a.js'],()=>'x=2'),'new data file invalidates');
assert.equal(treeKey(['b.js','a.js'],f=>f),treeKey(['a.js','b.js'],f=>f),'order independent');
const ok={key:'k',ok:true,tests:[{test:'t',pass:true,ms:1}]};
assert.equal(reusable(ok,'k'),true);assert.equal(reusable(ok,'other'),false);assert.equal(reusable({...ok,ok:false},'k'),false,'failed run never reused');
assert.equal(reusable({...ok,tests:[]},'k'),false);assert.equal(reusable(null,'k'),false);
const d=describe('// Header line here\n(function(){E.alpha=function(){};E.beta=(s)=>s;window.NexusThing={};})();\nexport function gamma(){}');
assert.equal(d.head,'Header line here');assert.deepEqual(d.symbols,['NexusThing','alpha','beta','gamma']);
console.log('dev-tools ok');
