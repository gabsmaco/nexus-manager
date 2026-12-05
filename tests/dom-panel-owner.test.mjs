// DOM Monitor 'Precisa de você': decision, reason, AI recommendation, options, impact, deadline only when it exists,
// and the receipt of the owner's answer; the answer route is loopback, JSON only, open items only.
import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';
const src=readFileSync(new URL('../tools/dom-panel.mjs',import.meta.url),'utf8');
// owner's attention centre: every field shown, missing ones left as null (the panel writes "não informado"), the
// answer's receipt carried, and the POST route guarded (JSON only, open items only, short option)
{const {ownerItem}=await import('../tools/dom-panel.mjs');
 const full=ownerItem({id:'pi-gate',title:'t',needsOwner:{decidir:'Publicar a produção?',porque:'direitos de imagem',recomendacao:'aguardar orientação',opcoes:['Aguardar','Publicar sem imagens'],impacto:'a produção segue fechada',prazo:'20/12'}},{option:'Aguardar',at:'2026-12-05T06:00:00Z'});
 assert.deepEqual([full.ask,full.porque,full.recomendacao,full.opcoes.length,full.impacto,full.prazo,full.answer.option],['Publicar a produção?','direitos de imagem','aguardar orientação',2,'a produção segue fechada','20/12','Aguardar']);
 const plain=ownerItem({id:'x',title:'t',needsOwner:'Escolher o provedor'});assert.equal(plain.ask,'Escolher o provedor');
 assert.equal(plain.porque,null);assert.equal(plain.prazo,null,'no deadline invented');assert.deepEqual(plain.opcoes,[]);assert.equal(plain.answer,null);
 assert.match(src,/\/api\/owner\/answer'&&req\.method==='POST'/);assert.ok(src.includes('/^application\\/json/'),'JSON body only');
 assert.match(src,/t\.needsOwner&&!\['feito','substituido'\]\.includes\(t\.state\)\);if\(!t\|\|typeof b\.option!=='string'/,'only open items, option checked');
 console.log('dom-panel-owner ok: Precisa de você com decisão, motivo, recomendação, opções, impacto, prazo só se existir e recebimento')}
