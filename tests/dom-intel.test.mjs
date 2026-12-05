// DOM MONITOR 3.6 INTELLIGENCE VIEW: acceptance from CHATGPT-REVIEW 7429540827 (owner-approved), offline and pure.
import assert from 'node:assert/strict';
import {headerOf,latestByAgent,ciView,errorText,activityLog} from '../tools/dom-remote.mjs';
import {projectsIntel,betaIntel,changesIntel,agentIntel,summaryIntel,kpiIntel} from '../tools/dom-intel.mjs';
import {betaNote} from '../tools/dom-panel.mjs';

// 1. Muse's ACK starts with a preamble (7429094254): its header is still found; a header quoted inside an audit is not
const muse='Publicado por ordem direta do titular em chat.\n\n> **RASCUNHO — NÃO PUBLICADO.**\n\n## MUSE-REVIEW — MUSE-V2-ACK\nAutor: Muse';
assert.deepEqual(headerOf(muse),{agent:'MUSE',title:'MUSE-V2-ACK'});
assert.deepEqual(headerOf('## CLAUDE-REVIEW — x\n> ## MUSE-REVIEW — citado'),{agent:'CLAUDE',title:'x'},'the first real header wins, never a quoted one');
assert.equal(headerOf('texto\n> ## MUSE-REVIEW — citado em bloco'),null);
assert.equal(headerOf('```\n## GEMINI-REVIEW — dentro de código\n```'),null);
assert.equal(headerOf('linha\n'.repeat(20)+'## MUSE-REVIEW — tarde demais'),null,'only a short preamble is accepted');
const la=latestByAgent([{id:7429094254,created_at:'2026-12-05T01:14:48Z',body:muse},{id:7429160638,created_at:'2026-12-05T01:19:01Z',body:'## MUSE-REVIEW — DOM UT LIVE BATTLE ACK'},
 {id:5,created_at:'2026-12-05T02:00:00Z',body:'## CHATGPT-REVIEW — nova\ncita:\n> ## MUSE-REVIEW — falso'},{id:5,created_at:'2026-12-05T02:00:00Z',body:'## CHATGPT-REVIEW — nova'}]);
assert.equal(la.MUSE.id,7429160638,'the specific ACK 7429160638 is the newest Muse signal');assert.equal(la.CHATGPT.title,'nova');
// the last signal per agent persists when the newest pages no longer contain it
const kept=latestByAgent([{id:9,created_at:'2026-12-05T03:00:00Z',body:'## CHATGPT-REVIEW — mais nova'}],la);
assert.equal(kept.MUSE.id,7429160638);assert.equal(kept.CHATGPT.id,9);
// an older comment never replaces a newer one
assert.equal(latestByAgent([{id:1,created_at:'2026-12-01T00:00:00Z',body:'## CHATGPT-REVIEW — antiga'}],kept).CHATGPT.id,9);

// 2. CI by commit: the local commit's run is chosen; a run of another commit is labelled as such
const runs={workflow_runs:[{head_sha:'bbbbbbb1',status:'completed',conclusion:'success'},{head_sha:'aaaaaaa9',status:'completed',conclusion:'failure'}]};
assert.equal(ciView(runs,Date.now(),'aaaaaaa').conclusion,'failure');assert.equal(ciView(runs,Date.now(),'aaaaaaa').otherCommit,false);
const other=ciView(runs,Date.now(),'ccccccc');assert.equal(other.otherCommit,true);assert.equal(other.sha,'bbbbbbb');
assert.match(errorText(403),/permissão/);assert.match(errorText(429),/429/);

// 3. projects: a stage linked to the queue takes the queue's state (no contradiction); counts per state, no effort %
const queue=[{id:'a',state:'feito',prio:1,title:'A',changedAt:'2026-12-05T01:00:00Z'},{id:'b',state:'em-andamento',prio:1,title:'B'},{id:'c',state:'bloqueado',prio:2,title:'C'},{id:'d',state:'pendente',prio:3,title:'D'}];
const P=projectsIntel({projetos:[{nome:'UT',porque:'p',etapas:[{nome:'x',fila:'a',estado:'pendente'},{nome:'y',fila:'b'},{nome:'z',estado:'bloqueado'},{nome:'w',estado:'??'}]}]},queue);
assert.deepEqual(P[0].n,{feito:1,atual:1,pendente:1,bloqueado:1});assert.equal(P[0].etapas[0].estado,'feito','queue wins over the written state');
assert.match(P[0].base,/contagem, não esforço/);
const B=betaIntel(queue);assert.equal(B.total,3);assert.deepEqual(B.n,{feito:1,atual:1,pendente:0,bloqueado:1});

// 4. what changed: only facts in the window, newest first, with source; inventory only from a manifest, never invented
const now=Date.parse('2026-12-05T02:00:00Z');
const C=changesIntel({queue,projects:P,remote:{ci:{running:false,conclusion:'failure',sha:'aaaaaaa',updatedAt:'2026-12-05T01:30:00Z',url:'u'},agents:la},commits:[{hash:'h1',at:'2026-12-05T01:45:00Z',subject:'s'}],now});
assert.equal(C.itens[0].tipo,'ia');assert.equal(C.itens[1].tipo,'commit');assert.ok(C.itens.every(i=>i.fonte&&i.at));assert.ok(C.itens.some(i=>i.tipo==='ci'&&i.problema));
assert.ok(C.itens.some(i=>/Muse publicou: DOM UT LIVE BATTLE ACK/.test(i.texto)));
assert.deepEqual(C.inventario,[],'no manifest: no animation count');
const C2=changesIntel({models:{models:{diana:{name:'Diana',animations:26},zyra:{name:'Zyra',animations:21}}},now});
assert.deepEqual(C2.inventario.map(i=>i.texto.split(':')[0]),['Diana','Zyra','Total']);assert.match(C2.inventario[2].texto,/47 animações inventariadas em 2 modelo\(s\) \(inventariadas, não validadas/);
assert.equal(changesIntel({queue:[{id:'o',state:'feito',changedAt:'2026-12-01T00:00:00Z',title:'velho'}],now}).itens.length,0,'outside the window');

// 5. agent card: a GitHub delivery newer than the written mission is flagged; available is not "working"
const ag=agentIntel({name:'Muse',mission:{missao:'m',agora:'aguardando ACK'},missionsAt:'2026-12-05T01:09:00Z',evidence:{title:'ACK',at:'2026-12-05T01:19:01Z',url:'u'},now});
assert.equal(ag.missaoDesatualizada,true);assert.equal(ag.trabalhando,false);assert.equal(ag.situacao,'entregou recentemente');
assert.equal(agentIntel({name:'Gemini',mission:{missao:'m'},missionsAt:'2026-12-05T01:00:00Z',now}).situacao,'aguardando');
assert.equal(agentIntel({name:'Claude',live:true,now}).situacao,'em execução comprovada');

// 6. summary: plain lines with source; an owner decision and a failed CI are flagged
const S=summaryIntel({status:{key:'produzindo',label:'PRODUZINDO',why:'w'},task:'UT',projects:P,owner:[{id:'x',ask:'decidir o provedor'}],changes:C,ci:{running:false,conclusion:'failure',sha:'aaaaaaa'}});
assert.deepEqual(S.map(l=>l.k),['Produzido','Atenção','Agora','Quem','Problema que resolve','Por que importa','Falta','Próxima atividade','Precisa de você?']);
assert.ok(S.find(l=>l.k==='Precisa de você?').alerta);assert.match(S.find(l=>l.k==='Precisa de você?').v,/decidir o provedor/);

// 7. BETA note: a drop in done tasks is never described as "nenhuma concluída foi perdida"
const bn=betaNote({done:36,total:60},{done:35,total:62});assert.doesNotMatch(bn.note,/nenhuma tarefa concluída foi perdida/);assert.match(bn.note,/1 tarefa\(s\) deixaram de contar/);
assert.match(betaNote({done:35,total:55},{done:35,total:60}).note,/nenhuma tarefa concluída foi perdida/);
// 8. DOM AI Performance Tuning (7431964477): indicators from evidence only, N/D without data, no composite index
{const NOW=Date.parse('2026-12-05T06:00:00Z'),c=(id,h,agent,body)=>({id,created_at:'2026-12-0'+h,body:body||'## '+agent+'-REVIEW — x'});
 const log=activityLog([c(1,'4T10:00:00Z','CHATGPT'),c(2,'4T12:00:00Z','CHATGPT'),c(3,'5T05:30:00Z','CHATGPT'),c(4,'5T05:00:00Z','MUSE'),c(5,'5T05:10:00Z','X','sem cabeçalho'),c(6,'5T05:20:00Z','X','> ## GEMINI-REVIEW citado')]);
 assert.deepEqual(log.map(e=>e.id),[1,2,4,3],'only real agent headers enter the log, in time order');
 assert.equal(activityLog([c(1,'4T10:00:00Z','CHATGPT')],log).length,4,'deduplicated by id');
 const missions={updatedAt:'2026-12-05T04:30:00Z',agents:{Muse:{revisao:'4'},ChatGPT:{}}};
 const queue=[{id:'a',state:'feito',note:'commit f74f0a5'},{id:'b',state:'feito',note:'sem prova'},{id:'c',state:'bloqueado',needsOwner:true,changedAt:'2026-12-03T06:00:00Z'},{id:'d',state:'em-andamento',aiWorking:'Gemini pesquisa'}];
 const K=kpiIntel({log,queue,incidents:{incidents:[{estado:'aberto'},{estado:'resolvido'},{estado:'resolvido'}]},ciRuns:[{status:'completed',conclusion:'success'},{status:'completed',conclusion:'failure'},{status:'in_progress',conclusion:null}],
  commits:[{hash:'f74f0a5',at:'2026-12-05T04:00:00Z'},{hash:'aaaaaaa',at:'2026-11-20T00:00:00Z'}],missions,checkpoint:'… f74f0a5 …',reg:{ok:true,passed:84,total:84},now:NOW});
 const A=n=>K.agentes.find(a=>a.name===n);
 assert.equal(A('ChatGPT').entregas.n,3);assert.equal(A('ChatGPT').intervaloMedianoH,9.8,'median of the 2 h and 17.5 h gaps');
 assert.equal(A('Gemini').entregas.n,0);assert.equal(A('Gemini').ultima,null);assert.equal(A('Gemini').missaoSincronizada,null,'no delivery: N/D, not "behind"');
 assert.equal(A('Gemini').fila.andamento,1,'queue attribution by name');
 assert.equal(A('Muse').missaoSincronizada,true,'mission cites the latest comment');
 assert.equal(A('ChatGPT').missaoSincronizada,false,'a comment newer than the mission record = behind');
 assert.deepEqual(K.sincronizacao.desatualizados,['missão do ChatGPT']);
 assert.equal(A('Claude').commits.n,1,'commits counted inside the window only');
 assert.equal(A('Claude').ci.txt,'1 de 2','running CI not counted');
 assert.equal(K.coberturaEvidencias.txt,'1 de 2');assert.deepEqual(K.incidentes,{abertos:1,emValidacao:0,resolvidos:2});
 assert.deepEqual(K.esperas,[{tipo:'decisão do titular',n:1}]);assert.equal(K.esperaMaisAntigaDias,2);
 for(const a of K.agentes)for(const k of ['aceite','retrabalho','duplicacao'])assert.equal(a[k],'N/D','no review record: '+k+' stays N/D');
 assert.ok(!JSON.stringify(K).match(/indice|índice composto"|score/i),'no composite index');
 assert.equal(kpiIntel({now:NOW}).sincronizacao.txt,'N/D','empty data = N/D, never 0%');
 assert.match(kpiIntel({log:[{id:9,at:'2026-12-05T05:00:00Z',agent:'MUSE'}],now:NOW}).janela.nota,/cobrem 0\.\d de 7/,'a short log says how much of the window it covers')}
console.log('dom-intel ok: indicadores das IAs só com evidência (N/D sem dados), cabeçalho com preâmbulo, último sinal preservado, CI por commit, etapas pela fila, novidades com fonte, missão desatualizada sinalizada, BETA sem falsa garantia');
