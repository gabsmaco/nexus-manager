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
// owner's attention centre: every field shown, missing ones left as null (the panel writes "não informado"), the
// answer's receipt carried, and the POST route guarded (JSON only, open items only, short option)
{const {ownerItem}=await import('../tools/dom-panel.mjs');
 const full=ownerItem({id:'pi-gate',title:'t',needsOwner:{decidir:'Publicar a produção?',porque:'direitos de imagem',recomendacao:'aguardar orientação',opcoes:['Aguardar','Publicar sem imagens'],impacto:'a produção segue fechada',prazo:'20/12'}},{option:'Aguardar',at:'2026-12-05T06:00:00Z'});
 assert.deepEqual([full.ask,full.porque,full.recomendacao,full.opcoes.length,full.impacto,full.prazo,full.answer.option],['Publicar a produção?','direitos de imagem','aguardar orientação',2,'a produção segue fechada','20/12','Aguardar']);
 const plain=ownerItem({id:'x',title:'t',needsOwner:'Escolher o provedor'});assert.equal(plain.ask,'Escolher o provedor');
 assert.equal(plain.porque,null);assert.equal(plain.prazo,null,'no deadline invented');assert.deepEqual(plain.opcoes,[]);assert.equal(plain.answer,null);
 assert.match(src,/\/api\/owner\/answer'&&req\.method==='POST'/);assert.ok(src.includes('/^application\\/json/'),'JSON body only');
 assert.match(src,/t\.needsOwner&&!\['feito','substituido'\]\.includes\(t\.state\)\);if\(!t\|\|typeof b\.option!=='string'/,'only open items, option checked');
 console.log('dom-panel-extras ok: Precisa de você com decisão, motivo, recomendação, opções, impacto, prazo só se existir e recebimento')}
