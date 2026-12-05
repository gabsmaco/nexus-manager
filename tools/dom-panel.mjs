// DOM MONITOR 3.0: graphical local dashboard (owner request 2026-12-04, CHATGPT-REVIEW 7412078401 / 7411769036).
// Zero dependencies: a tiny HTTP server on 127.0.0.1 serves tools/dom-panel.html and /api/state (JSON from the same
// real sources as tools/dom-monitor.mjs, which stays as the console fallback). Opens a dedicated Edge window in app mode
// with its own profile (never touches the user's browser session). Read-only: never starts, stops or retries work.
// Nothing is simulated: every value says where it comes from, missing data is shown as missing.
//   node tools/dom-panel.mjs            start (or reuse) the panel server and open the window
//   node tools/dom-panel.mjs --no-open  server only     ·   node tools/dom-panel.mjs --state   print one state (tests)
import http from 'node:http';
import {readFileSync,existsSync,writeFileSync,mkdirSync,unlinkSync,statSync,readdirSync,appendFileSync} from 'node:fs';
import {join,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {execFile,spawn} from 'node:child_process';
import os from 'node:os';
import {gather,pulse,classify,scanProcs,scanGit,scanEdits} from './dom-monitor.mjs';
import * as AUD from './audit-status.mjs';
import {clean,readJobs} from './dev-status.mjs';
import * as FO from './ai-failover.mjs';
import {startRemote,remote} from './dom-remote.mjs';
import * as INT from './dom-intel.mjs';
import {tuningIntel,eta,waitClass} from './dom-tuning.mjs';

const ROOT=join(dirname(fileURLToPath(import.meta.url)),'..'),C=join(ROOT,'.cache'),PORT=Number(process.env.DOM_PANEL_PORT)||47620;
const VBOX=process.env.VBOXMANAGE||'C:\\Program Files\\Oracle\\VirtualBox\\VBoxManage.exe';
const EDGE=process.env.NEXUS_BROWSER||'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
const NAMES={regressao:'regressão completa',teste:'teste isolado','live-demo':'Live Demo',build:'build',coleta:'coleta de imagens','lab-vm':'VM de laboratório',teaser:'teaser',monitor:'DOM MONITOR (este painel)',outro:'processo Node sem descrição'};
// what each kind of process does, for the owner (plain words)
const DOES={regressao:'roda todos os testes de lógica do jogo',teste:'roda um teste isolado','live-demo':'joga o jogo sozinho e confere cada tela',build:'gera a versão publicável (dist/)',coleta:'baixa e converte imagens (escudos e fotos)','lab-vm':'opera a VM de homologação',teaser:'gera o vídeo teaser',monitor:'serve esta tela (somente leitura)',outro:'não declarado pelo Claude'};
export const nameOf=k=>NAMES[k]||k;
const ts=iso=>{const t=Date.parse(iso||'');return Number.isFinite(t)?t:null};
// VM DOM-HOMOLOG: state and memory from VBoxManage (every 15 s, light); unknown when VirtualBox is absent
let vm={state:'desconhecido',memMB:null,at:0};
export function scanVm(){if(!existsSync(VBOX)){vm={state:'VirtualBox ausente',memMB:null,at:Date.now()};return}
 execFile(VBOX,['showvminfo','DOM-HOMOLOG','--machinereadable'],{timeout:8000,windowsHide:true},(e,out)=>{if(e){vm={state:'sem VM',memMB:null,at:Date.now()};return}
  const g=k=>(String(out).match(new RegExp('^'+k+'="?([^"\\r\\n]*)','m'))||[])[1];vm={state:g('VMState')||'desconhecido',memMB:Number(g('memory'))||null,at:Date.now()}})}
// main status for the owner, from evidence only
export function mainStatus({pu,st,hb,goal,procs,now,jobs=[],fo=null,ci=null}){
 const run=procs.filter(p=>!['monitor','outro'].includes(p.kind)),testing=run.some(p=>['regressao','teste','live-demo'].includes(p.kind));
 const hbAge=hb?(now-ts(hb.at))/1000:null,waiting=jobs.filter(j=>j.alive!==false&&j.state==='aguardando');
 if(goal&&goal.state&&goal.state!=='ativo')return {key:'concluido',label:'CONCLUÍDO',why:'o /goal foi encerrado'};
 if(st.state==='bloqueado'||hb?.state==='erro')return {key:'bloqueado',label:'BLOQUEADO',why:st.why||hb?.task||'erro declarado'};
 const cont=fo&&fo.owner==='claude'&&fo.task?.by==='claude';
 if(cont&&(run.length||pu.level==='live'))return {key:'contingencia',label:'CONTINGÊNCIA',why:'Gemini indisponível: o Claude assumiu '+(fo.task.id||'a tarefa')};
 if(testing)return {key:'testando',label:'TESTANDO NESTA MÁQUINA',why:'rodando '+[...new Set(run.filter(p=>['regressao','teste','live-demo'].includes(p.kind)).map(p=>nameOf(p.kind)))].join(' + ')};
 // the CI is remote: it is never 'sem processo' just because nothing runs here (owner request 2026-12-04 ~22:20)
 if(ci?.running)return {key:'github',label:'TESTANDO NO GITHUB',why:`CI do commit ${ci.sha} em execução há ${ci.minutes??'?'} min (nenhum teste pesado nesta máquina agora)`};
 if(run.length||pu.level==='live')return {key:'produzindo',label:'PRODUZINDO',why:pu.line};
 if(waiting.length)return {key:'aguardando',label:'AGUARDANDO PROCESSO',why:'esperando: '+waiting.map(j=>j.waits||j.what).join(' · ')};
 if(hb?.state==='aguardando-ci'&&hbAge!=null&&hbAge<3600)return {key:'aguardando',label:'AGUARDANDO PROCESSO',why:'aguardando o CI no GitHub (estado do CI ainda não lido)'};
 if(hb&&['executando','testando'].includes(hb.state)&&hbAge>1800)return {key:'bloqueado',label:'BLOQUEADO',why:`heartbeat "${hb.state}" há ${Math.round(hbAge/60)} min sem nenhum sinal (possível sessão encerrada; não confirmado)`};
 if(pu.level==='think')return {key:'produzindo',label:'PRODUZINDO',why:pu.line};
 return {key:'ocioso',label:'OCIOSO',why:pu.line||'nenhum processo nem edição recente'};
}
// declared jobs cross-checked with the real process list: a record whose process is gone is shown as stale, never as running
export function jobsView({jobs,procs,progress,now}){
 return jobs.map(j=>{const alive=j.match?procs.some(p=>(p.cmd||'').includes(j.match)):null,pr=j.progress?progress.find(p=>p.name===j.progress):null;
  const pct=pr&&Number.isFinite(pr.done)&&Number.isFinite(pr.total)&&pr.total>0?Math.round(100*pr.done/pr.total):null;
  return {...j,alive,pct,progressText:pr&&pr.total?`${pr.done}/${pr.total}${pr.detail?' · '+pr.detail:''}`:null,ageS:Math.round((now-ts(j.startedAt))/1000)}});
}
// every node process, described; matched to a declared job when possible
export function processesView({procs,jobs}){
 return procs.map(p=>{const j=jobs.find(x=>x.match&&(p.cmd||'').includes(x.match));
  return {pid:p.pid,since:p.at,kind:nameOf(p.kind),does:j?j.what:DOES[p.kind]||DOES.outro,owner:j?j.owner:p.kind==='monitor'?'painel':p.kind==='outro'?'desconhecido':'Claude',job:j?.id||null}});
}
// Creative Hub on the Drive (local mirror of the Drive app; the cloud upload itself is not verifiable from here)
let hub={at:0};
export function scanHub(dir=process.env.DOM_HUB||'G:\\Meu Drive\\NEXUS — CREATIVE HUB'){
 if(Date.now()-hub.at<60000)return hub;
 try{let files=0,bytes=0,zips=0;const walk=d=>{for(const e of readdirSync(d,{withFileTypes:true})){const p=join(d,e.name);if(e.isDirectory())walk(p);else{files++;bytes+=statSync(p).size;if(/\.zip$/i.test(e.name))zips++}}};walk(dir);
  hub={at:Date.now(),drive:true,files,mb:Math.round(bytes/1048576),zips,manifest:existsSync(join(dir,'MANIFESTO.md'))}}
 catch{hub={at:Date.now(),drive:existsSync('G:\\'),files:null}}
 return hub;
}
// 3.4 (7423215550): Claude's card and "Claude:" line come from the NEWEST real evidence (a running declared job, a job
// result, a commit, the heartbeat), so an old heartbeat never keeps showing a finished validation as current
export function claudeSignal({hb=null,jobs=[],recent=[],git=null}){
 const ts=t=>t?Date.parse(t)||0:0,c=[];
 for(const j of jobs)if(j.alive!==false&&j.startedAt)c.push({at:j.startedAt,title:'agora: '+j.what,kind:'job'});
 for(const j of recent)if(j.endedAt)c.push({at:j.endedAt,title:'último resultado: '+j.what+(j.result?' · '+j.result:''),kind:'resultado'});
 if(git?.at&&git.hash)c.push({at:git.at,title:'último commit '+git.hash+(git.subject?': '+git.subject:''),kind:'commit'});
 if(hb?.at&&hb.task)c.push({at:hb.at,title:hb.task,kind:'heartbeat'});
 // a running job is the current activity even if a result or commit is newer than its start
 const live=c.filter(x=>x.kind==='job').sort((a,b)=>ts(b.at)-ts(a.at))[0];
 return live||c.sort((a,b)=>ts(b.at)-ts(a.at))[0]||null}
// 3.4: per-agent mission detail from docs/dev/agent-missions.json (one source for the four AIs). Sanitized and bounded;
// progress exists only when there are stages ("sem estimativa" otherwise); unknown states are shown as pending.
const ST_OK=new Set(['feito','atual','pendente','bloqueado']);
export function missionsView(raw){const out={};const A=raw&&typeof raw==='object'&&raw.agents&&typeof raw.agents==='object'?raw.agents:{};
 const t=(v,n=240)=>v==null?null:clean(String(v),n);
 for(const [name,m] of Object.entries(A).slice(0,8)){if(!m||typeof m!=='object')continue;
  const etapas=(Array.isArray(m.etapas)?m.etapas:[]).slice(0,12).map(e=>({nome:t(e?.nome,200)||'?',estado:ST_OK.has(e?.estado)?e.estado:'pendente'}));
  const done=etapas.filter(e=>e.estado==='feito').length;
  out[clean(name,30)]={missao:t(m.missao,60),revisao:t(m.revisao,120),agora:t(m.agora,160),objetivo:t(m.objetivo),porque:t(m.porque),etapas,
   atual:etapas.find(e=>e.estado==='atual')?.nome||null,proximo:t(m.proximo),dependencias:t(m.dependencias),dependeDoTitular:m.dependeDoTitular===true,
   progresso:etapas.length?{feitas:done,total:etapas.length,pct:Math.round(100*done/etapas.length)}:null}}
 return {agents:out,updatedAt:typeof raw?.updatedAt==='string'?raw.updatedAt:null}}
const readMissions=()=>{try{return missionsView(JSON.parse(readFileSync(join(ROOT,'docs','dev','agent-missions.json'),'utf8')))}catch{return {agents:{},updatedAt:null}}};
function agents(d,now,fo,cs=null){
 const MS=readMissions();
const R0=remote().agents||{},newer=(a,b)=>!a?b:!b?a:Date.parse(b.at)>Date.parse(a.at)?b:a;
 const by=Object.fromEntries(['CHATGPT','GEMINI','MUSE'].map(k=>[k,newer(d.reviews?.byAgent?.[k],R0[k]&&{at:R0[k].at,title:R0[k].title,id:R0[k].id,url:R0[k].url})])),card=(name,role,src,sig,extra={})=>({name,role,src,at:sig?.at||null,title:sig?.title?clean(sig.title,140):null,...extra});
 const claudeAt=Math.max(d.session||0,...(d.edits||[]).map(e=>e.t),ts(d.hb?.at)||0)||null;
 const gemSig=[by.GEMINI&&{at:by.GEMINI.at,title:by.GEMINI.title},fo?.lastSuccess&&{at:fo.lastSuccess.at,title:'resposta real da API ('+(fo.lastSuccess.model||'modelo ?')+')'}].filter(Boolean).sort((a,b)=>ts(b.at)-ts(a.at))[0];
 const gemState=!fo?null:fo.owner==='claude'?'contingência: o Claude assumiu '+(fo.task?.id||''):fo.state==='operacional'||fo.state==='recuperado'?(fo.lastSuccess?'API ativa (geração comprovada)':'API autenticada, sem geração registrada'):fo.state==='degradado'?`instável: ${fo.attempts}/${fo.max} tentativas na rodada`:fo.state==='pausado'?(fo.reason==='quota'?'pausado por cota (429) até '+hm2(fo.pausedUntil):fo.reason==='permanent'?'parado: erro permanente (chave/permissão)':'pausado: teto de '+fo.max+' tentativas'):fo.state==='sondagem'?'testando a volta (sondagem única)':fo.state;
 return [card('Claude','desenvolvedor e integrador','jobs declarados, commits, sessão local e heartbeat',claudeAt?{at:new Date(claudeAt).toISOString(),title:cs?.title||d.hb?.task||'atividade na sessão'}:null),
  card('Gemini','direção de arte, pesquisa e revisão','API (failover) e PR #1',gemSig,{status:gemState,attempts:fo?`${fo.attempts}/${fo.max}`:null,error:fo?.lastError?.msg||null}),
  card('ChatGPT','arquiteto e auditor','última CHATGPT-REVIEW no PR #1',by.CHATGPT),
  card('Muse','Drive, Notion e documentação','último MUSE-REVIEW no PR #1',by.MUSE,{status:by.MUSE?null:R0&&Object.keys(R0).length?'nenhum MUSE-REVIEW nas páginas lidas do PR':'GitHub ainda não lido nesta sessão'})]
  .map(a=>({...a,mission:MS.agents[a.name]||null,missionsAt:MS.updatedAt}));
}
// problems the owner can follow: current vs previous, each with error, fix and state (docs/dev/incidents.json, kept by
// the Claude with evidence; an unknown state counts as open, never as solved)
export function incidentsView(raw){const list=Array.isArray(raw?.incidents)?raw.incidents:[];
 const norm=i=>({id:String(i.id||''),at:i.at||null,erro:String(i.erro||''),causa:String(i.causa||''),correcao:String(i.correcao||''),evidencia:String(i.evidencia||''),
  estado:['resolvido','em-validacao','aberto'].includes(i.estado)?i.estado:'aberto'});
 const all=list.map(norm).sort((a,b)=>Date.parse(b.at||0)-Date.parse(a.at||0));
 return {atuais:all.filter(i=>i.estado!=='resolvido'),anteriores:all.filter(i=>i.estado==='resolvido').slice(0,12)}}
function readIncidents(){try{return incidentsView(JSON.parse(readFileSync(join(ROOT,'docs','dev','incidents.json'),'utf8')))}catch{return incidentsView(null)}}
// projects with individual progress (Ultimate Team, LIVE BATTLE): stages from agent-missions.json 'projetos'
export function projectsView(raw){return (Array.isArray(raw?.projetos)?raw.projetos:[]).map(p=>{const et=(Array.isArray(p.etapas)?p.etapas:[]).map(e=>({nome:String(e.nome||''),estado:['feito','atual','pendente','bloqueado'].includes(e.estado)?e.estado:'pendente'}));
 const feitas=et.filter(e=>e.estado==='feito').length;return {nome:String(p.nome||''),porque:String(p.porque||''),etapas:et,feitas,total:et.length,pct:et.length?Math.round(100*feitas/et.length):null}})}
// the BETA percentage can drop when tasks are added: remember the last count and explain the change
export function betaNote(prev,cur){if(!prev||!Number.isFinite(prev.total)||!prev.total||(prev.done===cur.done&&prev.total===cur.total))return prev?.note?prev:null;
 const p0=Math.round(100*prev.done/prev.total),p1=cur.total?Math.round(100*cur.done/cur.total):0,added=cur.total-prev.total,doneNew=cur.done-prev.done;
 const why=doneNew<0?`${-doneNew} tarefa(s) deixaram de contar como concluídas (reabertas ou reclassificadas): ${prev.done}/${prev.total} → ${cur.done}/${cur.total}, ${p0}% → ${p1}%`
  :added>0&&p1<p0?`caiu de ${p0}% para ${p1}% porque ${added} tarefa(s) nova(s) entraram no BETA (${prev.done}/${prev.total} → ${cur.done}/${cur.total}); nenhuma tarefa concluída foi perdida`
  :doneNew>0?`subiu de ${p0}% para ${p1}%: ${doneNew} tarefa(s) concluída(s)`+(added>0?` e ${added} nova(s) incluída(s)`:'')
  :added<0?`${-added} tarefa(s) saíram do BETA (substituídas ou reclassificadas): ${p0}% → ${p1}%`:`${p0}% → ${p1}%`;
 return {done:cur.done,total:cur.total,note:why,at:new Date().toISOString()}}
function betaHistory(cur){const fp=join(C,'beta-progress.json');let prev=null;try{prev=JSON.parse(readFileSync(fp,'utf8'))}catch{}
 const n=betaNote(prev,cur);if(!prev||prev.done!==cur.done||prev.total!==cur.total){try{mkdirSync(C,{recursive:true});writeFileSync(fp,JSON.stringify(n||{...cur,note:null,at:new Date().toISOString()}))}catch{}}
 return n?.note?{note:n.note,at:n.at}:null}
const hm2=t=>t?new Date(t).toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit'}):'?';
// NEXUS LIVE: what the mini screen may show, from evidence only (no animation is ever generated here)
const DATA=process.env.DOM_DATA_ROOT||ROOT,LIVE=join(DATA,'.cache','live');
// stream: the Live Demo's live stream state as last polled (null when unreachable); only it can mean "AO VIVO"
export function liveInfo({procs,progress,report,stream=null,now=Date.now(),dir=LIVE}){
 const ld=procs.some(p=>p.kind==='live-demo'),reg=procs.some(p=>p.kind==='regressao'),rp=progress.find(p=>p.name==='regressao');
 const prog=x=>x&&Number.isFinite(x.done)?{done:x.done,ok:x.ok,fail:x.fail}:null;
 if(stream&&ld){const fb=stream.mode==='fallback',pz=stream.mode==='pausado';
  return {mode:pz?'pausado':fb?'ao-vivo-fallback':'ao-vivo',label:pz?'TRANSMISSÃO PAUSADA':fb?'AO VIVO · CAPTURAS ESPAÇADAS':'AO VIVO',stream:true,feature:stream.feature||null,progress:prog(stream),
   fps:stream.fps,latencyMs:stream.latencyMs,quality:stream.quality,width:stream.width,lastFrameAt:stream.lastFrameAt,
   note:pz?'transmissão pausada: '+(stream.paused||'pressão de recursos')+'; os testes continuam':fb?'screencast indisponível neste navegador: imagens a cada 2 s':null}}
 if(ld)return {mode:'iniciando',label:'LIVE DEMO SEM TRANSMISSÃO',stream:false,feature:null,note:'a Live Demo está rodando, mas não abriu transmissão (execução iniciada antes do NEXUS LIVE, ou recurso desligado)'};
 if(reg)return {mode:'regressao',label:'REGRESSÃO EM EXECUÇÃO',stream:false,feature:rp?.detail||null,progress:rp?{done:rp.done,total:rp.total}:null,note:'testes de lógica, sem tela: não há imagem ao vivo nesta etapa'};
 let lastAt=null,lst=null;try{lastAt=statSync(join(dir,'last.jpg')).mtimeMs;lst=JSON.parse(readFileSync(join(dir,'last.json'),'utf8'))}catch{}
 if(lastAt)return {mode:'ultima',label:'ÚLTIMA EXECUÇÃO',stream:false,feature:lst?.feature||null,progress:prog(lst),lastFrameAt:lastAt,report:report?.id||null,summary:report?.summary||null,note:'imagem final da última Live Demo, não é ao vivo'};
 return {mode:'espera',label:'AGUARDANDO',stream:false,feature:null,note:'nenhuma simulação visual registrada ainda'};
}
// polls the Live Demo stream state once a second (local file with port/token + GET /state); never touches the frames
let streamCache=null;
export function streamTarget(dir=LIVE){try{const j=JSON.parse(readFileSync(join(dir,'stream.json'),'utf8'));process.kill(j.pid,0);return j}catch{return null}}
async function pollStream(){const t=streamTarget();if(!t){streamCache=null;return}
 try{const r=await fetch(`http://127.0.0.1:${t.port}/state`,{headers:{'x-nexus-token':t.token},signal:AbortSignal.timeout(800)});streamCache=r.ok?await r.json():null}catch{streamCache=null}}
export const hostOk=(req,port)=>{const h=String(req.headers.host||'');return h===`127.0.0.1:${port}`||h===`localhost:${port}`||viaTailnet(req)};
// PRIVATE PHONE ACCESS (DOM TEAM SYNC 7433680476): only through Tailscale Serve on the owner's tailnet, never Funnel or a
// public port. The server stays on 127.0.0.1; Serve forwards with the tailnet host name and the identity headers it
// sets for tailnet users. Configuration lives outside Git (.cache/tailnet.json: {"host":"<machine>.<tailnet>.ts.net",
// "owner":"<owner login>","readers":["<muse login>"]}); without it nothing but loopback is accepted.
export function tailnetConf(read=()=>JSON.parse(readFileSync(join(ROOT,'.cache','tailnet.json'),'utf8'))){try{const j=read();
 return j&&typeof j.host==='string'&&/^[a-z0-9-]+(\.[a-z0-9-]+)+\.ts\.net$/i.test(j.host)&&typeof j.owner==='string'&&j.owner?{host:j.host.toLowerCase(),owner:j.owner,readers:Array.isArray(j.readers)?j.readers.filter(x=>typeof x==='string'):[],readerIps:Array.isArray(j.readerIps)?j.readerIps.filter(x=>typeof x==='string'):[]}:null}catch{return null}}
export function tailnetWho(req,conf=tailnetConf()){if(!conf)return null;const h=String(req.headers.host||'').toLowerCase();if(h!==conf.host)return null;
 const login=String(req.headers['tailscale-user-login']||'');if(!login)return null;// Serve sets it for tailnet users; without it, refused
 // a device that shares the owner's account (the Muse machine) is recognised by its tailnet address and only reads
 const ip=String(req.headers['x-forwarded-for']||'').split(',')[0].trim();if(ip&&(conf.readerIps||[]).includes(ip))return {login,role:'reader'};
 return login===conf.owner?{login,role:'owner'}:conf.readers.includes(login)?{login,role:'reader'}:null}
const viaTailnet=req=>!!tailnetWho(req);
// access log of the private (tailnet) access: when, who by role (owner / reader) and which route; never the login or
// the address. Bounded (128 KB, then the newest 64 KB). Proves that the phone and the Muse really read the monitor.
export function accessLine(role,path,at=new Date()){return at.toISOString()+' '+(role==='owner'?'titular':'leitor (Muse)')+' '+String(path).replace(/[^\w\/.\-]/g,'').slice(0,60)}
function accessLog(role,path){try{const f=join(ROOT,'.cache','tailnet-access.log');if(existsSync(f)&&statSync(f).size>128*1024){const t=readFileSync(f,'utf8');writeFileSync(f,t.slice(t.length-65536).replace(/^[^\n]*\n/,''))}appendFileSync(f,accessLine(role,path)+'\n')}catch{}}
export function state(now=Date.now()){
 const d=gather(now),pu=pulse({now,session:d.session,edits:d.edits||[],hb:d.hb,progress:d.progress,events:d.events,procs:d.procs}),st=classify({hb:d.hb,procs:d.procs,progress:d.progress,now});
 const fo=FO.summary(FO.load(),now),J=readJobs(),jobs=jobsView({jobs:J.jobs,procs:d.procs,progress:d.progress,now});
 const RM=remote(),status=mainStatus({pu,st,hb:d.hb,goal:d.goal,procs:d.procs,now,jobs,fo,ci:RM.ci});
 const cs=claudeSignal({hb:d.hb,jobs,recent:J.recent,git:d.git});
 const beta=d.q.filter(t=>t.prio<=2&&t.state!=='substituido'),done=beta.filter(t=>t.state==='feito').length;
 // owner's attention centre: what to decide, why, the AIs' recommendation, options, impact of not answering, deadline
 // (only when one exists) and the receipt of the owner's answer; missing fields stay 'não informado', never invented
 const ans=readAnswers(),owner=d.q.filter(t=>t.needsOwner&&!['feito','substituido'].includes(t.state)).map(t=>ownerItem(t,ans[t.id]));
 const aiWork=d.q.filter(t=>t.aiWorking&&!t.needsOwner&&!['feito','substituido'].includes(t.state)).map(t=>({id:t.id,what:t.aiWorking}));
 const blocked=d.q.filter(t=>t.state==='bloqueado'&&!t.needsOwner&&!t.aiWorking).map(t=>({id:t.id,why:t.blockedBy||'não informado',title:t.title}));
 const freeGB=d.free/2**30,totalGB=d.total/2**30,vmGB=vm.state==='running'&&vm.memMB?vm.memMB/1024:0;
 return {now,status,proven:pu.level==='run'||pu.level==='live',pulse:{level:pu.level,line:pu.line,ago:pu.ago},
  task:cs?.title||d.hb?.task||null,taskState:d.hb?.state||null,next:(d.hb?.next||[])[0]||null,
  delivery:d.git?.hash?{hash:d.git.hash,subject:d.git.subject,at:d.git.at,pushed:d.git.pushed}:null,
  progress:{done,total:beta.length,basis:'tarefas prioridade 1–2 da fila concluídas (contagem, não esforço)',change:betaHistory({done,total:beta.length})},
  intel:intel(d,{status,cs,now,owner,RM}),
  remote:RM,incidents:readIncidents(),// the compact card of the live tab: UT and LIVE BATTLE only (all projects are in the summary tab), states from the queue
  explain:(()=>{try{const ex=JSON.parse(readFileSync(join(ROOT,'docs','dev','explain.json'),'utf8'));return {building:building(d.q,ex),events:Array.isArray(ex.events)?ex.events.slice(0,30):[]}}catch{return {building:building(d.q,null),events:[]}}})(),
  projects:(()=>{try{return INT.projectsIntel(JSON.parse(readFileSync(join(ROOT,'docs','dev','agent-missions.json'),'utf8')),d.q).slice(0,2).map(p=>({nome:p.nome,porque:p.porque,etapas:p.etapas,feitas:p.n.feito,total:p.total,pct:p.pct}))}catch{return []}})(),
  goal:d.goal?{state:d.goal.state,since:d.goal.at}:null,
  machine:{cpu:d.cpu,freeGB,totalGB,floorGB:Number(process.env.NEXUS_MIN_FREE_GB)||1,marginGB:2,vm:{state:vm.state,memGB:vm.memMB?vm.memMB/1024:null},
   // headroom for new heavy work: free RAM minus the mem-guard floor and a 2 GB margin; a running VM is already in "used"
   headroomGB:Math.max(0,freeGB-(Number(process.env.NEXUS_MIN_FREE_GB)||1)-2),vmCountedInUsed:vmGB>0},
  running:d.procs.filter(p=>!['monitor','outro'].includes(p.kind)).map(p=>({kind:nameOf(p.kind),pid:p.pid,since:p.at})),
  tests:{regression:d.reg?{ok:!!d.reg.ok,passed:d.reg.passed??d.reg.tests,total:d.reg.tests,at:d.reg.at}:null,
   liveDemo:d.report?{done:d.report.done,summary:d.report.summary,id:d.report.id}:null},
  live:liveInfo({procs:d.procs,progress:d.progress,report:d.report,stream:streamCache,now}),
  owner,aiWork,blocked,agents:agents(d,now,fo,cs),reviewsPending:d.reviews?.pending??null,
  you:owner.length?{need:true,line:'Há '+owner.length+' decisão(ões) que só você pode tomar (abaixo).'}:{need:false,line:'Você não precisa fazer nada: pode só acompanhar.'},
  jobs,recentJobs:J.recent.slice(0,4),processes:processesView({procs:d.procs,jobs:J.jobs}),failover:fo,
  audits:AUD.all(),
  crests:(()=>{try{return JSON.parse(readFileSync(join(ROOT,'.cache','lp-logos','status.json'),'utf8'))}catch{return null}})(),
  hub:{...scanHub(),notion:'sem conector do Notion neste ambiente; organização a cargo do Muse',sync:'cópia local do app Google Drive; o envio à nuvem é feito pelo app e não é verificável daqui'},
  git:d.git?.hash?{hash:d.git.hash,branch:d.git.branch||null,dirty:d.git.dirty??null,ahead:d.git.ahead??null,pushed:d.git.pushed}:null,
  log:d.events.slice(-12).reverse().map(e=>({at:e.at,level:e.level,msg:clean(e.msg,200)})),edits:(d.edits||[]).map(e=>({f:e.f,at:new Date(e.t).toISOString()}))};
}
// DOM MONITOR 3.6 INTELLIGENCE VIEW: summary, what changed, projects and agent cards from existing sources only
const readJson=p=>{try{return JSON.parse(readFileSync(p,'utf8'))}catch{return null}};
// the top of CHECKPOINT.md (first 3000 characters): the sync indicator checks that it cites a recent commit
function readTop(){try{return readFileSync(join(ROOT,'CHECKPOINT.md'),'utf8').slice(0,3000)}catch{return ''}}
const ANSWERS=join(ROOT,'.cache','owner-answers.json');
export function readAnswers(){try{const j=JSON.parse(readFileSync(ANSWERS,'utf8'));return j&&typeof j==='object'&&!Array.isArray(j)?j:{}}catch{return {}}}
export function ownerItem(t,answer){const n=t.needsOwner&&typeof t.needsOwner==='object'?t.needsOwner:{decidir:String(t.needsOwner)};const s=v=>typeof v==='string'&&v.trim()?clean(v,400):null;
 return {id:t.id,ask:s(n.decidir)||t.title||t.id,porque:s(n.porque),recomendacao:s(n.recomendacao),opcoes:Array.isArray(n.opcoes)?n.opcoes.map(o=>s(o)).filter(Boolean).slice(0,6):[],
  impacto:s(n.impacto),prazo:s(n.prazo),answer:answer&&typeof answer.option==='string'?{option:clean(answer.option,200),at:answer.at||null}:null}}
// plain-language layer (owner is not a programmer): explanations live in docs/dev/explain.json; state, owner of the
// work and evidence always come from the queue, never from that file. A task without an explanation shows its title.
export function building(q,ex){const T=ex&&ex.tasks||{};const ord={'em-andamento':0,bloqueado:1,pendente:2};
 return (q||[]).filter(t=>t.prio<=2&&['em-andamento','bloqueado'].includes(t.state)).sort((a,b)=>ord[a.state]-ord[b.state]||a.prio-b.prio).slice(0,8).map(t=>{const e=T[t.id]||{};
  return {id:t.id,faz:e.faz||t.title,porque:e.porque||null,melhora:e.melhora||null,quem:t.aiWorking?clean(t.aiWorking,160):'Claude',estado:t.state,
   bloqueio:t.state==='bloqueado'?clean(t.blockedBy||'não informado',160):null,precisaDeVoce:!!t.needsOwner,explicado:!!T[t.id]}})}
// alert.log: error/warning events (newest 60), open incidents and decisions waiting for the owner; nothing else
export function alertLog(jsonl,x={}){const L=[];for(const l of String(jsonl||'').split('\n').filter(Boolean).slice(-2000)){try{const e=JSON.parse(l);if(['erro','aviso','error','warn'].includes(e.level))L.push(`${e.at} [${e.level==='error'?'erro':e.level==='warn'?'aviso':e.level}] ${clean(e.msg,240)}`)}catch{}}
 const out=L.slice(-60);for(const i of x.incidents?.atuais||[])out.push(`agora [incidente] ${clean(i.erro,200)} (${clean(i.estado||'',60)})`);
 for(const o of x.owner||[])out.push(`agora [precisa do titular] ${clean(o.ask,200)}`);return (out.length?out.join('\n'):'sem alertas')+'\n'}
function intel(d,{status,cs,now,owner,RM}){
 const raw=readJson(join(ROOT,'docs','dev','agent-missions.json'))||{},projects=[INT.betaIntel(d.q),...INT.projectsIntel(raw,d.q)];
 const incidents=readIncidents(),models=readJson(join(ROOT,'.cache','models','manifest.json')),bench=readJson(join(ROOT,'docs','dev','anim3d-bench.json'));
 const reg=d.reg?{ok:!!d.reg.ok,passed:d.reg.passed??d.reg.tests,total:d.reg.tests,at:d.reg.at}:null;
 const changes=INT.changesIntel({queue:d.q,projects,remote:RM,commits:d.git?.recent||[],models,bench,reg,incidents,now});
 const MS=readMissions(),names={Claude:'CLAUDE',ChatGPT:'CHATGPT',Gemini:'GEMINI',Muse:'MUSE'};
 const agentsI=Object.entries(names).map(([n,k])=>{const r=RM.agents?.[k];const ev=n==='Claude'?(d.git?.hash?{title:'commit '+d.git.hash+': '+d.git.subject,at:d.git.at,fonte:'git'}:null):r?{title:r.title,at:r.at,url:r.url,fonte:'PR #1 · comentário '+r.id}:null;
  return INT.agentIntel({name:n,mission:MS.agents[n]||null,missionsAt:MS.updatedAt,evidence:ev,live:n==='Claude'&&['produzindo','testando','github'].includes(status.key),now})});
 return {summary:INT.summaryIntel({status,task:cs?.title||d.hb?.task||null,next:(d.hb?.at&&now-Date.parse(d.hb.at)<2*3600e3?(d.hb.next||[])[0]:null)||null,delivery:d.git?.hash?{hash:d.git.hash,subject:d.git.subject}:null,projects,owner,changes,ci:RM.ci}),
  kpi:INT.kpiIntel({log:RM.log||[],queue:d.q,incidents:readJson(join(ROOT,'docs','dev','incidents.json')),ciRuns:RM.ciRuns||[],commits:d.git?.log||d.git?.recent||[],missions:raw,checkpoint:readTop(),reg,now}),
  tuning:(()=>{try{const hist=readFileSync(join(ROOT,'.cache','regress-history.jsonl'),'utf8').split('\n').filter(Boolean).slice(-120).map(l=>{try{return JSON.parse(l)}catch{return null}}).filter(Boolean);
   // the active list holds only running jobs (the pipeline moves finished ones to recent)
   const J=readJobs(),R=J.recent,T=tuningIntel({hist,recent:R,now}),j=J.jobs.find(j=>waitClass(j));T.eta=j?eta({job:{...j,alive:true},hist,recent:R,now}):null;return T}catch{return null}})(),
  changes,projects,agents:agentsI,bench:bench?{at:bench.at,results:bench.results,nota:bench.nota||null}:null,
  fontes:{github:RM.agentsAt?new Date(RM.agentsAt).toISOString():null,ci:RM.ciAt?new Date(RM.ciAt).toISOString():null,missoes:MS.updatedAt,erroGithub:RM.agentsError||null,erroCi:RM.ciError||null}};
}
function serve(){
 const html=()=>readFileSync(join(ROOT,'tools','dom-panel.html'));
 setInterval(pollStream,1000).unref();pollStream();
 // a malformed path (e.g. '//') must be refused, never take the server down (it crashed once from the tailnet)
 return http.createServer((req,res)=>{let u;try{u=new URL(req.url,'http://x')}catch{res.writeHead(400);res.end();return}
  if(!hostOk(req,PORT)){res.writeHead(403);res.end();return}
  {const who=tailnetWho(req);if(who)accessLog(who.role,u.pathname)}
  res.setHeader('x-content-type-options','nosniff');res.setHeader('x-frame-options','DENY');
  if(u.pathname==='/'){res.writeHead(200,{'content-type':'text/html; charset=utf-8','cache-control':'no-store'});res.end(html());return}
  if(u.pathname==='/api/live/stream'){const t=streamTarget();if(!t){res.writeHead(204);res.end();return}
   // relays the Live Demo MJPEG; closing the panel/image closes the upstream, which stops the screencast
   const up=http.get({host:'127.0.0.1',port:t.port,path:'/stream.mjpg',headers:{'x-nexus-token':t.token,host:`127.0.0.1:${t.port}`}},r=>{res.writeHead(r.statusCode,{'content-type':r.headers['content-type']||'application/octet-stream','cache-control':'no-store'});res.flushHeaders();r.pipe(res)});
   up.on('error',()=>{if(!res.headersSent)res.writeHead(502);res.end()});req.on('close',()=>up.destroy());return}
  // the owner's answer to an attention item: loopback only (hostOk), JSON body (cross-site forms cannot send it), only an
  // open item, one short option; recorded with the time so the panel confirms receipt and Claude applies it next cycle
  if(u.pathname==='/api/owner/answer'&&req.method==='POST'){const who=tailnetWho(req);if(who&&who.role!=='owner'){res.writeHead(403);res.end();return}if(!/^application\/json/.test(req.headers['content-type']||'')){res.writeHead(415);res.end();return}
   let body='';req.on('data',c=>{body+=c;if(body.length>4096)req.destroy()});req.on('end',()=>{try{const b=JSON.parse(body),q=JSON.parse(readFileSync(join(ROOT,'docs','dev','queue.json'),'utf8')).tasks||[];
     const t=q.find(t=>t.id===b.id&&t.needsOwner&&!['feito','substituido'].includes(t.state));if(!t||typeof b.option!=='string'||!b.option.trim()||b.option.length>200)throw new Error('pedido inválido');
     const a=readAnswers();a[t.id]={option:b.option.trim(),at:new Date().toISOString()};mkdirSync(dirname(ANSWERS),{recursive:true});writeFileSync(ANSWERS,JSON.stringify(a,null,1));
     res.writeHead(200,{'content-type':'application/json'});res.end(JSON.stringify({ok:true,at:a[t.id].at}))}catch(e){res.writeHead(400,{'content-type':'application/json'});res.end(JSON.stringify({error:clean(e.message,120)}))}});return}
  if(u.pathname==='/manifest.webmanifest'){res.writeHead(200,{'content-type':'application/manifest+json','cache-control':'no-store'});res.end(JSON.stringify({name:'DOM Monitor',short_name:'DOM',start_url:'/',display:'standalone',background_color:'#07090a',theme_color:'#07090a'}));return}
  // plain-language brief (read-only, sanitized): what the owner and the Muse need, nothing technical or personal
  // alert.log for the Muse (MUSE-MAX 7434064641): real problems only, read-only, plain text, newest last
  if(u.pathname==='/api/alert.log'){let out='';try{out=alertLog(readFileSync(join(ROOT,'.cache','dev-events.jsonl'),'utf8'),state())}catch(e){out='alert.log indisponível: '+clean(e.message,120)+'\n'}
   res.writeHead(200,{'content-type':'text/plain; charset=utf-8','cache-control':'no-store'});res.end(out);return}
  // one request for the Muse (relayed over DERP, so fewer round trips): plain brief + alert lines, same data as the two
  // routes above; the snapshot's moment is stated so a stale copy is recognisable
  if(u.pathname==='/api/muse'){let m;try{const x=state(),I=x.intel||{},al=alertLog((()=>{try{return readFileSync(join(ROOT,'.cache','dev-events.jsonl'),'utf8')}catch{return ''}})(),x).trim()/* no event log yet (fresh clone, CI): no alerts, not an error */;
    m={at:new Date(x.now).toISOString(),precisaDeVoce:(x.owner||[]).map(o=>({pergunta:o.ask,recomendacao:o.recomendacao,opcoes:o.opcoes,impacto:o.impacto,resposta:o.answer})),
     agora:{estado:x.status?.label||null,porque:x.status?.why||null},construindo:(I.explain?.building||[]).map(({faz,porque,melhora,quem,estado})=>({faz,porque,melhora,quem,estado})),
     alertas:al==='sem alertas'?[]:al.split('\n').slice(-30),rotas:{resumo:'/api/brief',alertas:'/api/alert.log',painel:'/'}}}catch(e){m={error:clean(e.message,120)}}
   res.writeHead(200,{'content-type':'application/json; charset=utf-8','cache-control':'no-store'});res.end(JSON.stringify(m));return}
  if(u.pathname==='/api/brief'){let b;try{const x=state(),I=x.intel||{};b={at:new Date(x.now).toISOString(),precisaDeVoce:(x.owner||[]).map(o=>({pergunta:o.ask,recomendacao:o.recomendacao,opcoes:o.opcoes,impacto:o.impacto,prazo:o.prazo,resposta:o.answer})),
    agora:{estado:x.status?.label||null,porque:x.status?.why||null},progresso:x.progress?{feitas:x.progress.done,total:x.progress.total,base:x.progress.basis}:null,construindo:(I.explain?.building||[]).map(({faz,porque,melhora,quem,estado})=>({faz,porque,melhora,quem,estado})),
    problemas:(x.incidents?.atuais||[]).map(i=>({o_que:clean(i.erro,200),situacao:i.estado}))}}catch(e){b={error:clean(e.message,120)}}
   res.writeHead(200,{'content-type':'application/json; charset=utf-8','cache-control':'no-store'});res.end(JSON.stringify(b));return}
  if(u.pathname==='/api/live/last.jpg'){try{const b=readFileSync(join(LIVE,'last.jpg'));res.writeHead(200,{'content-type':'image/jpeg','cache-control':'no-store'});res.end(b)}catch{res.writeHead(404);res.end()}return}
  if(u.pathname==='/api/state'){let body;try{let pv=null;try{const st=statSync(join(ROOT,'tools','dom-panel.html'));pv=st.size+'-'+Math.round(st.mtimeMs)}catch{}body=JSON.stringify({...state(),panelVersion:pv})}catch(e){body=JSON.stringify({error:clean(e.message,120)})}res.writeHead(200,{'content-type':'application/json; charset=utf-8','cache-control':'no-store'});res.end(body);return}
  res.writeHead(404);res.end()});
}
function openWindow(){const prof=join(C,'dom-panel-edge');mkdirSync(prof,{recursive:true});
 spawn(EDGE,[`--app=http://127.0.0.1:${PORT}/`,`--user-data-dir=${prof}`,'--start-maximized','--no-first-run','--disable-features=Translate','--disable-component-update','--disk-cache-size=33554432'],{detached:true,stdio:'ignore',windowsHide:false}).unref()}
if(process.argv[1]===fileURLToPath(import.meta.url)){
 if(process.argv.includes('--state')){scanProcs();scanGit();scanEdits();scanVm();await new Promise(r=>setTimeout(r,2500));console.log(JSON.stringify(state(),null,1));process.exit(0)}
 const alive=await fetch(`http://127.0.0.1:${PORT}/api/state`).then(r=>r.ok,()=>false);
 if(alive){console.log('DOM MONITOR já está rodando; abrindo a janela.');if(!process.argv.includes('--no-open'))openWindow();process.exit(0)}
 startRemote(()=>gather(Date.now()).git?.hash||null);
 let n=0;const tick=()=>{if(n%3===0)scanProcs();if(n%5===0){scanGit();scanVm()}scanEdits();n++};tick();setInterval(tick,3000);
 serve().listen(PORT,'127.0.0.1',()=>{console.log(`DOM MONITOR 3.6 em http://127.0.0.1:${PORT}/ (somente leitura; fechar esta janela encerra o painel, não o trabalho)`);if(!process.argv.includes('--no-open'))setTimeout(openWindow,600)});
}
