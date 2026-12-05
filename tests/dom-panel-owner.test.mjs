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
// plain-language layer: explanations are text only; state, who and blockers come from the queue; no explanation ->
// the task title; the real explain.json covers every active P1/P2 task of the queue
{const {building}=await import('../tools/dom-panel.mjs');
 const q=[{id:'a',prio:1,state:'em-andamento',title:'Título A',aiWorking:'Gemini: pesquisa'},{id:'b',prio:2,state:'bloqueado',title:'Título B',blockedBy:'servidor'},{id:'c',prio:1,state:'feito',title:'C'},{id:'d',prio:3,state:'em-andamento',title:'D'}];
 const B=building(q,{tasks:{a:{faz:'Faz A',porque:'Porque A',melhora:'Melhora A',estado:'inventado'}}});
 assert.deepEqual(B.map(b=>b.id),['a','b'],'only active P1/P2, running first');assert.equal(B[0].faz,'Faz A');assert.equal(B[0].estado,'em-andamento','state from the queue, never from the text');
 assert.equal(B[0].quem,'Gemini: pesquisa');assert.equal(B[1].faz,'Título B');assert.equal(B[1].porque,null);assert.equal(B[1].bloqueio,'servidor');assert.equal(B[1].quem,'Claude');
 const ex=JSON.parse(readFileSync(new URL('../docs/dev/explain.json',import.meta.url),'utf8')),Q=JSON.parse(readFileSync(new URL('../docs/dev/queue.json',import.meta.url),'utf8')).tasks;
 const miss=Q.filter(t=>t.prio<=2&&t.state==='em-andamento'&&!ex.tasks[t.id]).map(t=>t.id);assert.deepEqual(miss,[],'every active P1/P2 task has a plain explanation');
 for(const [re] of ex.events)new RegExp(re);
 console.log('dom-panel-owner ok: camada em linguagem comum (texto só explica; estado, responsável e bloqueio vêm da fila)')}
