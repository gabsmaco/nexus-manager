// DOM MONITOR 3.0: graphical local dashboard (owner request 2026-12-04, CHATGPT-REVIEW 7412078401 / 7411769036).
// Zero dependencies: a tiny HTTP server on 127.0.0.1 serves tools/dom-panel.html and /api/state (JSON from the same
// real sources as tools/dom-monitor.mjs, which stays as the console fallback). Opens a dedicated Edge window in app mode
// with its own profile (never touches the user's browser session). Read-only: never starts, stops or retries work.
// Nothing is simulated: every value says where it comes from, missing data is shown as missing.
//   node tools/dom-panel.mjs            start (or reuse) the panel server and open the window
//   node tools/dom-panel.mjs --no-open  server only     ·   node tools/dom-panel.mjs --state   print one state (tests)
import http from 'node:http';
import {readFileSync,existsSync,writeFileSync,mkdirSync,unlinkSync,statSync} from 'node:fs';
import {join,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {execFile,spawn} from 'node:child_process';
import os from 'node:os';
import {gather,pulse,classify,scanProcs,scanGit,scanEdits} from './dom-monitor.mjs';
import {clean} from './dev-status.mjs';

const ROOT=join(dirname(fileURLToPath(import.meta.url)),'..'),C=join(ROOT,'.cache'),PORT=Number(process.env.DOM_PANEL_PORT)||47620;
const VBOX=process.env.VBOXMANAGE||'C:\\Program Files\\Oracle\\VirtualBox\\VBoxManage.exe';
const EDGE=process.env.NEXUS_BROWSER||'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
const NAMES={regressao:'regressão completa',teste:'teste isolado','live-demo':'Live Demo',build:'build',coleta:'coleta de imagens','lab-vm':'VM de laboratório',teaser:'teaser'};
export const nameOf=k=>NAMES[k]||k;
const ts=iso=>{const t=Date.parse(iso||'');return Number.isFinite(t)?t:null};
// VM DOM-HOMOLOG: state and memory from VBoxManage (every 15 s, light); unknown when VirtualBox is absent
let vm={state:'desconhecido',memMB:null,at:0};
export function scanVm(){if(!existsSync(VBOX)){vm={state:'VirtualBox ausente',memMB:null,at:Date.now()};return}
 execFile(VBOX,['showvminfo','DOM-HOMOLOG','--machinereadable'],{timeout:8000,windowsHide:true},(e,out)=>{if(e){vm={state:'sem VM',memMB:null,at:Date.now()};return}
  const g=k=>(String(out).match(new RegExp('^'+k+'="?([^"\\r\\n]*)','m'))||[])[1];vm={state:g('VMState')||'desconhecido',memMB:Number(g('memory'))||null,at:Date.now()}})}
// main status for the owner, from evidence only
export function mainStatus({pu,st,hb,goal,procs,now}){
 const run=procs.filter(p=>p.kind!=='monitor'),testing=run.some(p=>['regressao','teste','live-demo'].includes(p.kind));
 const hbAge=hb?(now-ts(hb.at))/1000:null;
 if(goal&&goal.state&&goal.state!=='ativo')return {key:'concluido',label:'CONCLUÍDO',why:'o /goal foi encerrado'};
 if(st.state==='bloqueado')return {key:'travado',label:'TRAVADO',why:st.why};
 if(testing)return {key:'testando',label:'TESTANDO',why:'rodando '+[...new Set(run.map(p=>nameOf(p.kind)))].join(' + ')};
 if(run.length||pu.level==='live')return {key:'produzindo',label:'PRODUZINDO',why:pu.line};
 if(hb?.state==='aguardando-ci'&&hbAge!=null&&hbAge<3600)return {key:'aguardando',label:'AGUARDANDO',why:'aguardando o CI no GitHub'};
 if(pu.level==='think'||pu.level==='quiet')return {key:'aguardando',label:'AGUARDANDO',why:pu.line};
 if(hb&&['executando','testando'].includes(hb.state)&&hbAge>1800)return {key:'travado',label:'TRAVADO',why:`heartbeat "${hb.state}" há ${Math.round(hbAge/60)} min sem nenhum sinal (possível sessão encerrada; não confirmado)`};
 return {key:'aguardando',label:'AGUARDANDO',why:pu.line};
}
function agents(d,now){
 const by=d.reviews?.byAgent||{},card=(name,role,src,sig)=>({name,role,src,at:sig?.at||null,title:sig?.title?clean(sig.title,140):null});
 const research=d.research?{at:new Date(d.research.t).toISOString(),title:'arquivo '+clean(d.research.f,60)+' em ~/DOM-Research'}:null;
 const gem=[by.GEMINI&&{at:by.GEMINI.at,title:by.GEMINI.title},research].filter(Boolean).sort((a,b)=>ts(b.at)-ts(a.at))[0];
 const claudeAt=Math.max(d.session||0,...(d.edits||[]).map(e=>e.t),ts(d.hb?.at)||0)||null;
 return [card('Claude','desenvolvedor e integrador','sessão local, arquivos e heartbeat',claudeAt?{at:new Date(claudeAt).toISOString(),title:d.hb?.task||'atividade na sessão'}:null),
  card('ChatGPT','arquiteto e auditor','última CHATGPT-REVIEW no PR #1',by.CHATGPT),card('Gemini','design e revisão consultiva','PR #1 e ~/DOM-Research',gem),card('Muse','pesquisa, requisitos e Notion','último MUSE-REVIEW no PR #1',by.MUSE)];
}
// NEXUS LIVE: what the mini screen may show, from evidence only (no animation is ever generated here)
const DATA=process.env.DOM_DATA_ROOT||ROOT,LIVE=join(DATA,'.cache','live');
export function liveInfo({procs,progress,report,now=Date.now(),dir=LIVE}){
 const st=(()=>{try{return JSON.parse(readFileSync(join(dir,'state.json'),'utf8'))}catch{return null}})();
 let frameAt=null;try{frameAt=statSync(join(dir,'frame.jpg')).mtimeMs}catch{}
 const ld=procs.some(p=>p.kind==='live-demo'),reg=procs.some(p=>p.kind==='regressao'),age=frameAt?(now-frameAt)/1000:null;
 const rp=progress.find(p=>p.name==='regressao');
 if(ld&&age!=null&&age<10)return {mode:'ao-vivo',label:'AO VIVO',feature:st?.feature||null,frameAt,progress:st&&Number.isFinite(st.done)?{done:st.done,ok:st.ok,fail:st.fail}:null};
 if(ld)return {mode:'iniciando',label:'LIVE DEMO INICIANDO',feature:st?.feature||null,frameAt,note:'a Live Demo está rodando, mas ainda não enviou imagem (execuções iniciadas antes do NEXUS LIVE não enviam)'};
 if(reg)return {mode:'regressao',label:'REGRESSÃO EM EXECUÇÃO',feature:rp?.detail||null,frameAt,progress:rp?{done:rp.done,total:rp.total}:null,note:'testes de lógica, sem tela: não há imagem ao vivo nesta etapa'};
 if(frameAt)return {mode:'ultima',label:'ÚLTIMA EXECUÇÃO',feature:st?.feature||null,frameAt,report:report?.id||null,summary:report?.summary||null,note:'imagem final da última Live Demo, não é ao vivo'};
 return {mode:'espera',label:'AGUARDANDO',feature:null,frameAt:null,note:'nenhuma simulação visual registrada ainda'};
}
export function state(now=Date.now()){
 const d=gather(now),pu=pulse({now,session:d.session,edits:d.edits||[],hb:d.hb,progress:d.progress,events:d.events,procs:d.procs}),st=classify({hb:d.hb,procs:d.procs,progress:d.progress,now});
 const status=mainStatus({pu,st,hb:d.hb,goal:d.goal,procs:d.procs,now});
 const beta=d.q.filter(t=>t.prio<=2&&t.state!=='substituido'),done=beta.filter(t=>t.state==='feito').length;
 const owner=d.q.filter(t=>t.needsOwner&&!['feito','substituido'].includes(t.state)).map(t=>({id:t.id,ask:t.needsOwner}));
 const blocked=d.q.filter(t=>t.state==='bloqueado'&&!t.needsOwner).map(t=>({id:t.id,why:t.blockedBy||'não informado',title:t.title}));
 const freeGB=d.free/2**30,totalGB=d.total/2**30,vmGB=vm.state==='running'&&vm.memMB?vm.memMB/1024:0;
 return {now,status,proven:pu.level==='run'||pu.level==='live',pulse:{level:pu.level,line:pu.line,ago:pu.ago},
  task:d.hb?.task||null,taskState:d.hb?.state||null,next:(d.hb?.next||[])[0]||null,
  delivery:d.git?.hash?{hash:d.git.hash,subject:d.git.subject,at:d.git.at,pushed:d.git.pushed}:null,
  progress:{done,total:beta.length,basis:'tarefas prioridade 1–2 da fila concluídas (contagem, não esforço)'},
  goal:d.goal?{state:d.goal.state,since:d.goal.at}:null,
  machine:{cpu:d.cpu,freeGB,totalGB,floorGB:Number(process.env.NEXUS_MIN_FREE_GB)||1,marginGB:2,vm:{state:vm.state,memGB:vm.memMB?vm.memMB/1024:null},
   // headroom for new heavy work: free RAM minus the mem-guard floor and a 2 GB margin; a running VM is already in "used"
   headroomGB:Math.max(0,freeGB-(Number(process.env.NEXUS_MIN_FREE_GB)||1)-2),vmCountedInUsed:vmGB>0},
  running:d.procs.filter(p=>p.kind!=='monitor').map(p=>({kind:nameOf(p.kind),pid:p.pid,since:p.at})),
  tests:{regression:d.reg?{ok:!!d.reg.ok,passed:d.reg.passed??d.reg.tests,total:d.reg.tests,at:d.reg.at}:null,
   liveDemo:d.report?{done:d.report.done,summary:d.report.summary,id:d.report.id}:null},
  live:liveInfo({procs:d.procs,progress:d.progress,report:d.report,now}),
  owner,blocked,agents:agents(d,now),reviewsPending:d.reviews?.pending??null,
  log:d.events.slice(-12).reverse().map(e=>({at:e.at,level:e.level,msg:clean(e.msg,200)})),edits:(d.edits||[]).map(e=>({f:e.f,at:new Date(e.t).toISOString()}))};
}
function serve(){
 const html=()=>readFileSync(join(ROOT,'tools','dom-panel.html'));
 return http.createServer((req,res)=>{const u=new URL(req.url,'http://x');
  if(u.pathname==='/'){res.writeHead(200,{'content-type':'text/html; charset=utf-8','cache-control':'no-store'});res.end(html());return}
  if(u.pathname==='/api/live/frame.jpg'){try{const b=readFileSync(join(LIVE,'frame.jpg'));res.writeHead(200,{'content-type':'image/jpeg','cache-control':'no-store'});res.end(b)}catch{res.writeHead(404);res.end()}return}
  if(u.pathname==='/api/state'){let body;try{body=JSON.stringify(state())}catch(e){body=JSON.stringify({error:clean(e.message,120)})}res.writeHead(200,{'content-type':'application/json; charset=utf-8','cache-control':'no-store'});res.end(body);return}
  res.writeHead(404);res.end()});
}
function openWindow(){const prof=join(C,'dom-panel-edge');mkdirSync(prof,{recursive:true});
 spawn(EDGE,[`--app=http://127.0.0.1:${PORT}/`,`--user-data-dir=${prof}`,'--window-size=1600,960','--no-first-run','--disable-features=Translate'],{detached:true,stdio:'ignore',windowsHide:false}).unref()}
if(process.argv[1]===fileURLToPath(import.meta.url)){
 if(process.argv.includes('--state')){scanProcs();scanGit();scanEdits();scanVm();await new Promise(r=>setTimeout(r,2500));console.log(JSON.stringify(state(),null,1));process.exit(0)}
 const alive=await fetch(`http://127.0.0.1:${PORT}/api/state`).then(r=>r.ok,()=>false);
 if(alive){console.log('DOM MONITOR 3.0 já está rodando; abrindo a janela.');if(!process.argv.includes('--no-open'))openWindow();process.exit(0)}
 let n=0;const tick=()=>{if(n%3===0)scanProcs();if(n%5===0){scanGit();scanVm()}scanEdits();n++};tick();setInterval(tick,3000);
 serve().listen(PORT,'127.0.0.1',()=>{console.log(`DOM MONITOR 3.0 em http://127.0.0.1:${PORT}/ (somente leitura; fechar esta janela encerra o painel, não o trabalho)`);if(!process.argv.includes('--no-open'))setTimeout(openWindow,600)});
}
