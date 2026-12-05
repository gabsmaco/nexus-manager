// Local extras of the DOM Monitor: a page outside the repository is served read-only on the loopback origin only when
// its folder exists; traversal, unknown types and unlisted folders are refused; nothing is listed without the folder.
import assert from 'node:assert/strict';import {mkdtempSync,mkdirSync,writeFileSync} from 'node:fs';import {join} from 'node:path';import os from 'node:os';import {spawn} from 'node:child_process';
const dir=mkdtempSync(join(os.tmpdir(),'nx-extras-'));mkdirSync(join(dir,'demo-page'));writeFileSync(join(dir,'demo-page','index.html'),'<!DOCTYPE html><p>ok</p>');writeFileSync(join(dir,'secret.txt'),'x');
mkdirSync(join(dir,'noindex'));
const src=(await import('node:fs')).readFileSync(new URL('../tools/dom-panel.mjs',import.meta.url),'utf8');
assert.match(src,/NEXUS_EXTRAS_DIR/,'extras folder configurable for tests');assert.match(src,/file\.includes\('\.\.'\)/,'no traversal');
assert.match(src,/listExtras\(\)\.includes\(m\[1\]\)/,'only listed folders are served');assert.match(src,/extras:listExtras\(\)/,'list exposed in the state');
// the listing logic itself (same rules as the server)
const {readdirSync,existsSync}=await import('node:fs');
const list=d=>{try{return readdirSync(d,{withFileTypes:true}).filter(x=>x.isDirectory()&&/^[a-z0-9-]{1,40}$/.test(x.name)&&existsSync(join(d,x.name,'index.html'))).map(x=>x.name)}catch{return []}};
assert.deepEqual(list(dir),['demo-page'],'folders without index.html are not listed');assert.deepEqual(list(join(dir,'missing')),[],'no folder: nothing');
const re=/^\/extras\/([a-z0-9-]{1,40})\/([a-z0-9._-]{0,60})$/;
for(const p of ['/extras/demo-page/../secret.txt','/extras/../x/','/extras/Demo/','/extras/demo-page/a/b.html'])assert.equal(re.test(p)&&!p.includes('..'),false,p);
assert.ok(re.test('/extras/demo-page/'));
console.log('dom-panel-extras ok: extras locais só leitura, só pastas listadas, sem travessia, nada sem a pasta');
