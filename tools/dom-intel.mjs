// DOM MONITOR 3.6 — INTELLIGENCE VIEW (owner order 2026-12-04 after CHATGPT-REVIEW 7429540827).
// Pure, deterministic projections over sources that already exist; no AI call, no new service, no invented number:
//   queue.json (tasks and their state), agent-missions.json (missions, projects and stages, kept by the Claude),
//   incidents.json, GitHub (CI and agent comments, via dom-remote), git log, the private model manifest (counts only),
//   the regression record and the 3D benchmark record. Each item carries its source and time; when a source is missing
//   the item is absent, never estimated. Progress is a COUNT of stages/tasks, never an effort estimate.
const T=s=>String(s??'').replace(/\s+/g,' ').trim();
const at=x=>{const t=Date.parse(x||'');return Number.isFinite(t)?t:null};
const QSTATE={feito:'feito','em-andamento':'atual',bloqueado:'bloqueado',pendente:'pendente',substituido:'feito'};
const ESTADOS=['feito','atual','pendente','bloqueado'];

// projects: a stage may name a queue task ('fila'); then its state comes from the queue, so they cannot disagree
export function projectsIntel(raw,queue=[]){
 const byId=new Map((queue||[]).map(t=>[t.id,t]));
 return (Array.isArray(raw?.projetos)?raw.projetos:[]).map(p=>{
  const etapas=(Array.isArray(p.etapas)?p.etapas:[]).map(e=>{const q=e.fila?byId.get(e.fila):null;
   const estado=q?QSTATE[q.state]||'pendente':ESTADOS.includes(e.estado)?e.estado:'pendente';
   return {nome:T(e.nome),estado,fila:e.fila||null,fonte:q?'fila ('+e.fila+')':'registro do Claude',at:e.at||q?.changedAt||null,evidencia:T(e.evidencia)||null,quem:T(e.quem)||null}});
  const n=Object.fromEntries(ESTADOS.map(s=>[s,etapas.filter(e=>e.estado===s).length]));
  return {id:T(p.id)||T(p.nome).toLowerCase().replace(/[^a-z0-9]+/g,'-'),nome:T(p.nome),porque:T(p.porque),etapas,n,total:etapas.length,
   pct:etapas.length?Math.round(100*n.feito/etapas.length):null,base:'etapas concluídas ÷ etapas registradas (contagem, não esforço)'}});
}
// BETA overall: the queue's priority 1-2 tasks, by state (same basis the panel already uses)
export function betaIntel(queue=[]){const b=(queue||[]).filter(t=>t.prio<=2&&t.state!=='substituido');
 const n={feito:0,atual:0,pendente:0,bloqueado:0};for(const t of b)n[QSTATE[t.state]||'pendente']++;
 return {id:'beta',nome:'BETA geral',porque:'tarefas de prioridade 1 e 2 da fila (docs/dev/queue.json)',n,total:b.length,pct:b.length?Math.round(100*n.feito/b.length):null,
  base:'tarefas concluídas ÷ tarefas do BETA (contagem, não esforço)',etapas:b.filter(t=>t.state!=='feito').map(t=>({nome:T(t.title).slice(0,140),estado:QSTATE[t.state]||'pendente',fila:t.id,fonte:'fila',at:t.changedAt||null}))}}

// what changed: newest verifiable facts, each with source and time (the panel marks those after the owner's last visit)
export function changesIntel({queue=[],projects=[],remote={},commits=[],models=null,bench=null,reg=null,incidents=null,now=Date.now(),hours=24}){
 const out=[],since=now-hours*3600e3,push=(t,o)=>{const x=at(t);if(x&&x>=since&&x<=now+60e3)out.push({at:new Date(x).toISOString(),...o})};
 for(const t of queue||[])if(['feito','em-andamento','bloqueado'].includes(t.state))push(t.changedAt,{tipo:'fila',texto:(t.state==='feito'?'Concluído: ':t.state==='bloqueado'?'Bloqueado: ':'Em andamento: ')+T(t.title).slice(0,150),fonte:'fila · '+t.id});
 for(const p of projects)for(const e of p.etapas)if(!e.fila&&e.at)push(e.at,{tipo:'etapa',texto:p.nome+': '+e.nome+' ('+({feito:'concluída',atual:'em andamento',pendente:'pendente',bloqueado:'bloqueada'}[e.estado])+')',fonte:e.evidencia||'agent-missions.json'});
 const ci=remote?.ci;if(ci&&!ci.running&&ci.updatedAt)push(ci.updatedAt,{tipo:'ci',texto:(ci.conclusion==='success'?'Testes no GitHub aprovados':'Testes no GitHub falharam ('+ci.conclusion+')')+' no commit '+ci.sha+(ci.otherCommit?' (não é o commit local)':''),fonte:'GitHub Actions',url:ci.url,problema:ci.conclusion!=='success'});
 for(const [k,a] of Object.entries(remote?.agents||{}))if(k!=='CLAUDE')push(a.at,{tipo:'ia',texto:({CHATGPT:'ChatGPT',GEMINI:'Gemini',MUSE:'Muse'}[k]||k)+' publicou: '+T(a.title).slice(0,140),fonte:'PR #1 · comentário '+a.id,url:a.url});
 for(const c of commits||[])push(c.at,{tipo:'commit',texto:'Entrega no GitHub: '+T(c.subject).slice(0,140),fonte:'commit '+c.hash,tecnico:true});
 if(reg?.at)push(reg.at,{tipo:'testes',texto:`Regressão local: ${reg.passed??'?'} de ${reg.total??'?'} arquivos de teste ${reg.ok?'aprovados':'com falha'}`,fonte:'tools/regress.mjs',problema:!reg.ok});
 if(bench?.at)for(const r of bench.results||[])push(bench.at,{tipo:'medicao',texto:`Medição real · ${r.name}: ${r.fps} FPS, navegador ${r.browserMB??'?'} MB`,fonte:'tests/browser/anim3d-bench.mjs'});
 for(const i of [...(incidents?.atuais||[]),...(incidents?.anteriores||[])])push(i.at,{tipo:'problema',texto:(i.estado==='resolvido'?'Problema resolvido: ':'Problema '+(i.estado==='em-validacao'?'em validação':'aberto')+': ')+T(i.erro).slice(0,140),fonte:'incidents.json · '+i.id,problema:i.estado!=='resolvido'});
 out.sort((a,b)=>Date.parse(b.at)-Date.parse(a.at));
 // facts without a clean time (counts from files) go after, labelled as inventory
 const inv=[];if(models){const m=Object.values(models.models||{});if(m.length){for(const x of m)inv.push({tipo:'inventario',texto:`${x.name}: ${x.animations} animações identificadas no arquivo do modelo`,fonte:'manifesto local de modelos (uso privado)'});
  inv.push({tipo:'inventario',texto:`Total: ${m.reduce((s,x)=>s+(x.animations||0),0)} animações inventariadas em ${m.length} modelo(s) (inventariadas, não validadas uma a uma na tela)`,fonte:'manifesto local de modelos (uso privado)'})}}
 return {itens:out.slice(0,30),inventario:inv,janelaHoras:hours};
}

// an agent card: planned mission, last proven delivery, observed execution and next step, each with its own source/time
export function agentIntel({name,mission=null,missionsAt=null,evidence=null,live=false,now=Date.now()}){
 const eAt=at(evidence?.at),mAt=at(missionsAt),age=eAt?now-eAt:null;
 const stale=!!(mission&&eAt&&mAt&&eAt>mAt);
 const situacao=live?'em execução comprovada':mission?.bloqueio?'bloqueado':age!=null&&age<2*3600e3?'entregou recentemente':mission?'aguardando':'sem evidência atual';
 return {name,situacao,trabalhando:live,missaoDesatualizada:stale,
  missao:mission?{texto:mission.missao,agora:mission.agora,objetivo:mission.objetivo,porque:mission.porque,proximo:mission.proximo||null,dependencias:mission.dependencias||null,dependeDoTitular:!!mission.dependeDoTitular,at:missionsAt,fonte:'agent-missions.json'}:null,
  entrega:evidence?{texto:T(evidence.title),at:evidence.at,url:evidence.url||null,fonte:evidence.fonte||'PR #1'}:null};
}

// the 10-second summary, in plain Portuguese, built only from the projections above
export function summaryIntel({status,task,next,delivery,projects=[],owner=[],changes,ci=null}){
 // focus: the real projects (not the BETA aggregate), the in-progress stage with the most recent activity first
 const cur=projects.filter(p=>p.id!=='beta').flatMap(p=>p.etapas.filter(e=>e.estado==='atual').map(e=>({p,e}))).sort((x,y)=>(Date.parse(y.e.at||0)||0)-(Date.parse(x.e.at||0)||0));
 const focus=cur.find(x=>task&&T(task).toLowerCase().includes(x.p.nome.split(' ')[0].toLowerCase()))||cur[0]||null;
 const prod=(changes?.itens||[]).find(i=>i.tipo==='etapa'&&/concluída/.test(i.texto))||(changes?.itens||[]).find(i=>i.tipo==='fila'&&/^Concluído/.test(i.texto));
 const linhas=[
  {k:'Produzido',v:prod?prod.texto:delivery?'Último commit: '+delivery.subject:'nada registrado nas últimas 24 h',fonte:prod?prod.fonte:delivery?'commit '+delivery.hash:null},
  {k:'Agora',v:(status?.label?status.label+': ':'')+(task||status?.why||'sem tarefa declarada'),fonte:'estado da máquina e jobs declarados'},
  {k:'Quem',v:status?.key==='github'?'GitHub Actions (testes automáticos), coordenado pelo Claude':'Claude (desenvolvedor e integrador)',fonte:'processos observados'},
  {k:'Problema que resolve',v:focus?focus.p.nome+': '+focus.e.nome:'—',fonte:focus?focus.e.fonte:null},
  {k:'Por que importa',v:focus?.p.porque||'—',fonte:focus?'agent-missions.json':null},
  {k:'Falta',v:focus?`${focus.p.n.pendente} etapa(s) pendente(s), ${focus.p.n.atual} em andamento e ${focus.p.n.bloqueado} bloqueada(s) em "${focus.p.nome}"`:'—',fonte:focus?'contagem de etapas':null},
  {k:'Próxima atividade',v:next||(focus&&focus.p.etapas.find(e=>e.estado==='pendente')?.nome)||'—',fonte:next?'heartbeat do Claude':'próxima etapa pendente'},
  {k:'Precisa de você?',v:owner.length?'Sim: '+owner.map(o=>o.ask).join(' · '):'Não. Pode só acompanhar.',fonte:'fila (campo needsOwner)',alerta:owner.length>0}];
 if(ci&&!ci.running&&ci.conclusion&&ci.conclusion!=='success')linhas.splice(1,0,{k:'Atenção',v:'Os testes no GitHub falharam no commit '+ci.sha+': o Claude corrige antes de seguir',fonte:'GitHub Actions',alerta:true});
 return linhas;
}

// DOM AI Performance Tuning (CHATGPT-REVIEW 7431964477, approved by the owner): indicators measured ONLY from evidence
// that exists (PR comments with an agent header, commits, CI runs, queue, incidents, missions, checkpoint). Every value
// carries its numerator, denominator and window; missing data is N/D, never a guess, and no composite index or
// percentage of "capability" is computed (the old 85/80/55/45 were subjective estimates, not a baseline).
// Acceptance, rework and duplication need a structured review record that does not exist yet: they stay N/D.
const AGK={Claude:'CLAUDE',ChatGPT:'CHATGPT',Gemini:'GEMINI',Muse:'MUSE'};
const ratio=(n,d)=>d?{n,d,txt:n+' de '+d}:{n:0,d:0,txt:'N/D'};
const EVID=/\b[0-9a-f]{7,40}\b|\b\d{10}\b|\.(json|md|mjs|js)\b/i;
export function kpiIntel({log=[],queue=[],incidents=null,ciRuns=[],commits=[],missions={},checkpoint='',reg=null,now=Date.now(),days=7}){
 const from=now-days*864e5,inWin=x=>{const t=at(x);return t!=null&&t>=from&&t<=now+6e4};
 const logStart=log.length?log[0].at:null,cover=logStart?Math.min(days,Math.max(0,(now-at(logStart))/864e5)):0;
 const janela={dias:days,desde:new Date(Math.max(from,at(logStart)??now)).toISOString(),registroDesde:logStart,
  nota:logStart&&at(logStart)>from?'o registro de comentários começou depois do início da janela: contagens cobrem '+cover.toFixed(1)+' de '+days+' dia(s)':null};
 const MA=missions?.agents||{},updated=at(missions?.updatedAt);
 const agentes=Object.entries(AGK).map(([name,k])=>{
  const mine=log.filter(e=>e.agent===k),win=mine.filter(e=>inWin(e.at)),last=mine[mine.length-1]||null;
  const gaps=win.slice(1).map((e,i)=>(at(e.at)-at(win[i].at))/36e5).sort((a,b)=>a-b);
  const mid=gaps.length>>1,med=gaps.length?Math.round((gaps.length%2?gaps[mid]:(gaps[mid-1]+gaps[mid])/2)*10)/10:null;
  const tasks=(queue||[]).filter(t=>new RegExp('\\b'+name+'\\b','i').test(String(t.aiWorking||'')));
  const cnt=st=>tasks.filter(t=>t.state===st).length;
  // the mission record is in sync when it cites the agent's latest PR comment or was updated after it
  const m=MA[name],txt=JSON.stringify(m||{});
  const sync=!last?null:txt.includes(String(last.id))||(updated!=null&&updated>=at(last.at));
  const row={name,entregas:{n:win.length,txt:win.length+' comentário(s) com cabeçalho '+k+'-REVIEW'},ultima:last?{id:last.id,at:last.at}:null,
   intervaloMedianoH:med,fila:{atribuidas:tasks.length,feitas:cnt('feito'),andamento:cnt('em-andamento'),bloqueadas:cnt('bloqueado'),pendentes:cnt('pendente')},
   missaoSincronizada:sync,aceite:'N/D',retrabalho:'N/D',duplicacao:'N/D'};
  if(name==='Claude'){const c=(commits||[]).filter(x=>inWin(x.at));row.commits={n:c.length,txt:c.length+' commit(s)'+((commits||[]).length>=60&&c.length>=60?' (ou mais)':'')};
   const done=(ciRuns||[]).filter(r=>r.status==='completed'&&r.conclusion);row.ci=ratio(done.filter(r=>r.conclusion==='success').length,done.length);row.ci.base='últimas execuções lidas do GitHub (até 10)'}
  return row});
 // records: one mission per agent plus the checkpoint citing one of the last 5 commits
 const recent=(commits||[]).slice(0,5).map(c=>c.hash).filter(Boolean);
 const cpOk=recent.length?recent.some(h=>checkpoint.includes(h)):null;
 const recs=[...agentes.map(a=>a.missaoSincronizada),cpOk].filter(v=>v!==null);
 const desatualizados=[...agentes.filter(a=>a.missaoSincronizada===false).map(a=>'missão do '+a.name),...(cpOk===false?['topo do CHECKPOINT']:[])];
 const feitos=(queue||[]).filter(t=>t.state==='feito'),comEv=feitos.filter(t=>EVID.test([t.evidence,t.note,t.accept].map(x=>typeof x==='string'?x:JSON.stringify(x||'')).join(' ')));
 const inc=Array.isArray(incidents)?incidents:Array.isArray(incidents?.incidents)?incidents.incidents:[...(incidents?.atuais||[]),...(incidents?.anteriores||[])],by=st=>inc.filter(i=>i.estado===st).length;
 const blocked=(queue||[]).filter(t=>t.state==='bloqueado'),esperas=[];
 const tit=blocked.filter(t=>t.needsOwner).length,dep=blocked.filter(t=>!t.needsOwner).length;
 if(tit)esperas.push({tipo:'decisão do titular',n:tit});if(dep)esperas.push({tipo:'dependência externa ou técnica',n:dep});
 const oldest=blocked.map(t=>at(t.changedAt||t.createdAt)).filter(x=>x!=null).sort((a,b)=>a-b)[0];
 const ciDone=(ciRuns||[]).filter(r=>r.status==='completed'&&r.conclusion),ciFail=ciDone.filter(r=>r.conclusion!=='success').length;
 return {janela,agentes,
  sincronizacao:{...ratio(recs.filter(Boolean).length,recs.length),desatualizados},
  coberturaEvidencias:{...ratio(comEv.length,feitos.length),base:'tarefas concluídas da fila com commit, comentário ou arquivo citado'},
  incidentes:{abertos:by('aberto'),emValidacao:by('em-validacao'),resolvidos:by('resolvido')},
  esperas,esperaMaisAntigaDias:oldest!=null?Math.round((now-oldest)/864e5*10)/10:null,
  regressoes:{local:reg?(reg.ok?'verde':'falhou')+(reg.total?' ('+(reg.passed??reg.total)+'/'+reg.total+')':''):'N/D',ciFalhas:ratio(ciFail,ciDone.length)},
  custo:'regra: zero (nenhum serviço pago autorizado); faturamento não é medido aqui',
  metas:{aceite:'≥ 90%',duplicacao:'0%',retrabalho:'≤ 10%',cobertura:'100%',sincronizacao:'100%',regressoesCriticas:'0'},
  pendenteDeDados:['aceite na 1ª revisão','retrabalho','duplicação']};
}
