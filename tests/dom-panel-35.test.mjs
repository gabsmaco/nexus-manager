// DOM MONITOR 3.5 (owner request 2026-12-04 ~22:20; CHATGPT-REVIEW 7428811148): clear status (this machine vs GitHub),
// no false 'sem processo', problems current vs previous, individual projects, BETA drop explained, server keeper.
import assert from 'node:assert/strict';
import {mainStatus,incidentsView,projectsView,betaNote} from '../tools/dom-panel.mjs';
import {joinWrapped} from '../tools/dom-monitor.mjs';
import {ciView,latestByAgent,lastPage} from '../tools/dom-remote.mjs';
import {decide} from '../tools/dom-panel-keeper.mjs';
const now=Date.parse('2026-12-05T01:00:00Z'),P=(level,line='x')=>({level,line,ago:5}),ok={state:'ok'};
// 1. a command line wrapped at the console width is glued back (the cause of the false 'SEM PROCESSO')
assert.deepEqual(joinWrapped('44124|2026-12-04T21:59|C:/x/scratchpad/ci-wa\r\nit.mjs fea489e\r\n33284|2026|tools\dom-panel.mjs\r\n'),['44124|2026-12-04T21:59|C:/x/scratchpad/ci-wait.mjs fea489e','33284|2026|tools\dom-panel.mjs']);
assert.deepEqual(joinWrapped(''),[]);
// 2. status: local tests first, then GitHub; GitHub never reads as 'sem processo'
const ci={running:true,sha:'fea489e',minutes:9};
assert.equal(mainStatus({pu:P('live'),st:ok,hb:null,goal:null,procs:[],now,ci}).label,'TESTANDO NO GITHUB');
assert.match(mainStatus({pu:P('live'),st:ok,hb:null,goal:null,procs:[],now,ci}).why,/fea489e.*9 min/);
assert.equal(mainStatus({pu:P('run'),st:ok,hb:null,goal:null,procs:[{kind:'regressao'}],now,ci}).label,'TESTANDO NESTA MÁQUINA','a local test wins: it is what uses this machine');
assert.equal(mainStatus({pu:P('live'),st:ok,hb:null,goal:null,procs:[],now,ci:{running:false,sha:'x'}}).key,'produzindo');
// 3. GitHub readers (public data, pure parsers)
const cv=ciView({workflow_runs:[{head_sha:'fea489ef9e',status:'in_progress',conclusion:null,run_started_at:new Date(now-9*60e3).toISOString(),html_url:'u'}]},now);
assert.deepEqual([cv.sha,cv.running,cv.label,cv.minutes],['fea489e',true,'TESTANDO NO GITHUB',9]);
assert.equal(ciView({workflow_runs:[{head_sha:'a',status:'completed',conclusion:'success'}]}).label,'CI VERDE');
assert.equal(ciView({workflow_runs:[{head_sha:'a',status:'completed',conclusion:'failure'}]}).label,'CI FALHOU (failure)');
assert.equal(ciView({workflow_runs:[]}),null);
const la=latestByAgent([{id:1,created_at:'2026-12-04T10:00:00Z',body:'## CHATGPT-REVIEW — antiga'},{id:2,created_at:'2026-12-05T00:58:35Z',body:'## CHATGPT-REVIEW — DOM Monitor sem conexão\nresto'},{id:3,created_at:'2026-12-04T18:34:08Z',body:'## MUSE-REVIEW — DOM AI SKILLS HUB'},{id:4,body:'comentário comum'}]);
assert.deepEqual([la.CHATGPT.id,la.CHATGPT.title,la.MUSE.id,la.GEMINI],[2,'DOM Monitor sem conexão',3,undefined]);
assert.equal(lastPage('<https://api.github.com/x?per_page=100&page=2>; rel="next", <https://api.github.com/x?per_page=100&page=6>; rel="last"'),6);assert.equal(lastPage(null),1);
// 4. problems: current vs previous; unknown state counts as open, never solved
const iv=incidentsView({incidents:[{id:'a',at:'2026-12-05T00:43:00Z',estado:'em-validacao',erro:'e'},{id:'b',at:'2026-12-04T20:00:00Z',estado:'resolvido'},{id:'c',estado:'??'}]});
assert.deepEqual(iv.atuais.map(i=>i.id).sort(),['a','c']);assert.deepEqual(iv.anteriores.map(i=>i.id),['b']);assert.equal(iv.atuais.find(i=>i.id==='c').estado,'aberto');
assert.deepEqual(incidentsView(null),{atuais:[],anteriores:[]});
// 5. projects: progress only from stages
const pv=projectsView({projetos:[{nome:'UT',etapas:[{nome:'a',estado:'feito'},{nome:'b',estado:'atual'},{nome:'c',estado:'x'}]},{nome:'vazio'}]});
assert.deepEqual([pv[0].feitas,pv[0].total,pv[0].pct,pv[0].etapas[2].estado,pv[1].pct],[1,3,33,'pendente',null]);
// 6. BETA: a drop caused by new tasks is explained (the case in the owner's screenshot: 35/55 -> 35/60)
const bn=betaNote({done:35,total:55},{done:35,total:60});assert.match(bn.note,/caiu de 64% para 58% porque 5 tarefa\(s\) nova\(s\)/);assert.match(bn.note,/nenhuma tarefa concluída foi perdida/);
assert.match(betaNote({done:35,total:60},{done:36,total:60}).note,/subiu de 58% para 60%: 1 tarefa/);
assert.equal(betaNote(null,{done:1,total:2}),null);
// 7. keeper: restarts only after 2 failures, never right after a start, never below the memory floor
const G=2**30;
assert.equal(decide({ok:true,fails:5,freeBytes:4*G}).action,'nada');
assert.equal(decide({ok:false,fails:0,freeBytes:4*G}).action,'esperar');
assert.equal(decide({ok:false,fails:1,freeBytes:4*G}).action,'religar');
assert.equal(decide({ok:false,fails:1,freeBytes:4*G,startedAgoMs:30e3}).action,'esperar');
assert.equal(decide({ok:false,fails:1,freeBytes:0.5*G,floor:G}).action,'sem-memoria');
console.log('dom-panel 3.5 ok: CI no GitHub, linhas quebradas, problemas, projetos, nota do BETA, guardião');
