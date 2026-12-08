// DOM MONITOR: read-only console dashboard of the development work (CHATGPT-REVIEW 7407917237 / 7407963996). It is the
// observation core of the proposed DOM Supervisor: it never starts, stops or retries anything, never calls an LLM or a web
// API, never reads transcripts (only the session file's modification time) or credentials. It reads only small local files (.cache/, docs/dev/queue.json, the media
// provenance, Live Demo reports, Git refs) and, every 9 s, the list of this project's own Node/Edge processes.
//   node tools/dom-monitor.mjs          (opened by DOM_MONITOR.cmd on the Desktop; closing it changes nothing)
//   node tools/dom-monitor.mjs --once   (one frame, no colours: for tests and logs)
import {readFileSync,existsSync,readdirSync,statSync,writeFileSync,unlinkSync,mkdirSync} from 'node:fs';
import {join,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {execFile} from 'node:child_process';
import os from 'node:os';
import {clean} from './dev-status.mjs';

// DOM_DATA_ROOT: read the data of another checkout (e.g. the panel run from a worktree shows the main folder's work)
const ROOT=process.env.DOM_DATA_ROOT||join(dirname(fileURLToPath(import.meta.url)),'..'),C=join(ROOT,'.cache');
const read=(f,d=null)=>{try{return JSON.parse(readFileSync(f,'utf8').replace(/^﻿/,''))}catch{return d}};
const age=(iso,now)=>{const t=Date.parse(iso||'');return Number.isFinite(t)?Math.max(0,(now-t)/1000):null};
export const fmtAge=s=>s==null?'desconhecido':s<60?Math.round(s)+' s':s<3600?Math.round(s/60)+' min':(s/3600).toFixed(1)+' h';
// Status from evidence only. Silence or low CPU is never proof of a hang: without recent evidence the state says so.
export function classify({hb,procs=[],progress=[],now=Date.now()}){
 const hbAge=hb?age(hb.at,now):null,live=progress.filter(p=>age(p.at,now)!=null&&age(p.at,now)<180&&(p.total==null||p.done==null||p.done<p.total));
 const busy=procs.filter(p=>!['monitor','outro'].includes(p.kind));
 if(!hb&&!busy.length&&!live.length)return {state:'sem telemetria',color:'gray',why:'nenhum heartbeat, processo ou progresso registrado'};
 if(hb?.state==='erro'&&hbAge<3600)return {state:'bloqueado',color:'red',why:'último heartbeat registrou erro: '+hb.task};
 if(busy.length||live.length){const what=live[0]?`${live[0].name} ${live[0].done??'?'}/${live[0].total??'?'}`:busy.map(p=>p.kind).join(', ');
  return /aguardando/.test(hb?.state||'')||busy.every(p=>['coleta','teste','live-demo','regressao'].includes(p.kind))?{state:'aguardando',color:'cyan',why:'observado: '+what}:{state:'trabalhando',color:'green',why:'observado: '+what}}
 if(hb&&['executando','testando','aguardando-ci'].includes(hb.state)){
  if(hbAge<900)return {state:'trabalhando',color:'green',why:'inferido do heartbeat de '+fmtAge(hbAge)+' atrás; nenhum processo longo observado'};
  return {state:'sem evidência recente',color:'yellow',why:`heartbeat "${hb.state}" há ${fmtAge(hbAge)} sem processo ativo (possível travamento ou sessão encerrada; não confirmado)`}}
 return {state:'ocioso',color:'blue',why:hb?`último heartbeat "${hb.state}" há ${fmtAge(hbAge)}`:'sem heartbeat'};
}
// PULSE (owner request 2026-12-04: "saber realmente que você está trabalhando"): one big at-a-glance answer, from the
// freshest real signal. Signals: the Claude session file's MODIFICATION TIME only (every tool call appends to it; the
// content is never opened), files edited in the project, heartbeat/progress/events, and running project processes.
export function pulse({now=Date.now(),session=null,edits=[],hb=null,progress=[],events=[],procs=[]}){
 const sig=[];const add=(t,what)=>{if(Number.isFinite(t))sig.push({t,what})};
 if(session)add(session,'Claude registrou uma ação na sessão');
 for(const e of edits)add(e.t,'editou '+e.f);
 if(hb)add(Date.parse(hb.at),'heartbeat: '+(hb.task||hb.state||''));
 for(const p of progress)add(Date.parse(p.at),p.name+(p.phase?' · '+p.phase:''));
 for(const e of events)add(Date.parse(e.at),e.msg||'evento');
 const last=sig.sort((a,b)=>b.t-a.t)[0]||null,ago=last?Math.max(0,(now-last.t)/1000):null;
 const run=procs.filter(p=>!['monitor','outro'].includes(p.kind));
 if(run.length){const p=run[0];return {level:'run',color:'green',title:'TRABALHANDO AGORA',line:'rodando '+run.map(x=>x.kind).join(' + ')+' (processo real, pid '+p.pid+')',ago,last}}
 if(ago!=null&&ago<120)return {level:'live',color:'green',title:'TRABALHANDO AGORA',line:last.what,ago,last};
 if(ago!=null&&ago<600)return {level:'think',color:'yellow',title:'PENSANDO / ESCREVENDO',line:'último sinal: '+last.what,ago,last};
 if(ago!=null&&ago<1800)return {level:'quiet',color:'yellow',title:'SEM SINAL HÁ ALGUNS MINUTOS',line:'último sinal: '+last.what+' (pode estar aguardando você ou o CI)',ago,last};
 return {level:'stopped',color:'red',title:'PARADO',line:last?'último sinal: '+last.what:'nenhum sinal registrado',ago,last};
}
// newest Claude session file for this project: modification time only (statSync), never its content
export function sessionMtime(){const d=join(os.homedir(),'.claude','projects','C--Users-alice-nexus-manager');if(!existsSync(d))return null;let t=null;
 for(const f of readdirSync(d)){if(!f.endsWith('.jsonl'))continue;try{const m=statSync(join(d,f)).mtimeMs;if(t==null||m>t)t=m}catch{}}return t}
// project files edited recently (top-level and main folders; bounded scan, names only)
let edits=[],editsAt=0;
export function scanEdits(){const out=[];for(const dir of ['','tools','tests','docs/dev','live-demo','.github/workflows']){const p=join(ROOT,dir);if(!existsSync(p))continue;
 for(const f of readdirSync(p)){if(!/\.(m?js|css|html|md|json|ya?ml|py)$/.test(f))continue;try{const s=statSync(join(p,f));if(s.isFile())out.push({f:(dir?dir+'/':'')+f,t:s.mtimeMs})}catch{}}}
 edits=out.sort((a,b)=>b.t-a.t).slice(0,3);editsAt=Date.now()}
// own processes only, identified by command line; no other program is listed
export const KINDS=[[/tools[\\/]lp-media(-apply)?\.mjs/,'coleta'],[/tools[\\/]regress\.mjs/,'regressao'],[/tests[\\/][^ ]+\.test\.mjs/,'teste'],[/live-demo[\\/]run\.mjs/,'live-demo'],[/tools[\\/]teaser\.mjs/,'teaser'],[/build\.mjs/,'build'],[/tools[\\/]dom-monitor\.mjs/,'monitor'],[/tools[\\/]dom-panel\.mjs/,'monitor'],[/tools[\\/]lab-vm\.mjs/,'lab-vm'],[/tools[\\/]private-demo\.mjs/,'promoção da demo'],[/tools[\\/]trailer\.mjs/,'trailer'],[/tools[\\/]rooms-capacity\.mjs/,'medição de capacidade']];
export const kindOf=cmd=>{for(const [re,k] of KINDS)if(re.test(cmd||''))return k;return null};
let procs=[],procAt=0,cpuPrev=os.cpus();
// PowerShell started under a console (the owner's cmd window) wraps long lines at the console width even when
// redirected: the command line lost its script name and a running job looked dead ('SEM PROCESSO'). The output goes
// through [Console]::Out (no host formatting) and any continuation line is glued back to its record.
export const joinWrapped=out=>{const rows=[];for(const l of String(out).split(/\r?\n/)){if(!l)continue;if(/^\d+\|/.test(l)||!rows.length)rows.push(l);else rows[rows.length-1]+=l}return rows};
export function scanProcs(){
 const ps="Get-CimInstance Win32_Process -Filter \"Name='node.exe'\" | ForEach-Object { [Console]::Out.WriteLine($_.ProcessId.ToString() + '|' + $_.CreationDate.ToString('o') + '|' + $_.CommandLine) }";
 execFile('powershell',['-NoProfile','-NonInteractive','-Command',ps],{timeout:8000,windowsHide:true},(e,out)=>{if(e)return;
  procs=joinWrapped(out).map(l=>{const [pid,at,...cmd]=l.split('|');const c=cmd.join('|');return {pid:+pid,at,kind:kindOf(c)||'outro',cmd:clean(c.replace(/"/g,'').replace(/^(.*?[\\/])?node(\.exe)?\s+/i,'').replace(/[A-Za-z]:[\\/]\S*[\\/]/g,''),140)}}).filter(p=>p.pid!==process.pid);procAt=Date.now()});
}
function cpuPct(){const now=os.cpus();let idle=0,tot=0;now.forEach((c,i)=>{const p=cpuPrev[i]?.times||c.times;for(const k in c.times){const d=c.times[k]-p[k];tot+=d;if(k==='idle')idle+=d}});cpuPrev=now;return tot?Math.round(100*(1-idle/tot)):null}
let git={},gitAt=0;
function scanGitExtra(){execFile('git',['--no-optional-locks','status','--porcelain'],{cwd:ROOT,timeout:5000,windowsHide:true},(e,out)=>{if(!e)git.dirty=String(out).split('\n').filter(Boolean).length});
 execFile('git',['rev-list','--count','@{u}..HEAD'],{cwd:ROOT,timeout:5000,windowsHide:true},(e,out)=>{git.ahead=e?null:Number(String(out).trim())});
 // last commits for the INTELLIGENCE VIEW (what changed), subject only
 execFile('git',['log','-60','--format=%h|%cI|%s'],{cwd:ROOT,timeout:5000,windowsHide:true},(e,out)=>{if(!e)git.log=String(out).trim().split(/\r?\n/).filter(Boolean).map(l=>{const [hash,at,...x]=l.split('|');return {hash,at,subject:clean(x.join('|'),140)}});git.recent=git.log.slice(0,12)})}
export function scanGit(){scanGitExtra();execFile('git',['log','-1','--format=%h|%cI|%s'],{cwd:ROOT,timeout:5000,windowsHide:true},(e,out)=>{if(e)return;const [h,at,...s]=String(out).trim().split('|');
 let pushed=null;try{const br=readFileSync(join(ROOT,'.git','HEAD'),'utf8').trim().replace('ref: refs/heads/','');const r=join(ROOT,'.git','refs','remotes','origin',br);
  const remote=existsSync(r)?readFileSync(r,'utf8').trim():(readFileSync(join(ROOT,'.git','packed-refs'),'utf8').split('\n').find(l=>l.endsWith('refs/remotes/origin/'+br))||'').split(' ')[0];pushed=!!remote&&remote.startsWith(h);git.branch=br}catch{}
 git={...git,hash:h,at,subject:clean(s.join('|'),90),pushed:pushed&&!(git.ahead>0)};gitAt=Date.now()})}
function latestReport(){const d=join(ROOT,'live-demo','reports');if(!existsSync(d))return null;const last=readdirSync(d).filter(x=>/^\d{4}-/.test(x)).sort().pop();if(!last)return null;
 const md=join(d,last,'report.md'),shots=existsSync(join(d,last,'shots'))?readdirSync(join(d,last,'shots')).length:0;
 let summary=null;if(existsSync(md)){const rows=readFileSync(md,'utf8').split('\n').filter(l=>/^\| /.test(l)&&!/^\| Funcionalidade/.test(l)).map(l=>l.split('|').map(x=>x.trim()));if(rows.length)summary=rows.filter(x=>x[3]==='0').length+'/'+rows.length}return {id:last,shots,summary,done:existsSync(md)}}
function research(){const d=join(os.homedir(),'DOM-Research');if(!existsSync(d))return null;let best=null;for(const f of readdirSync(d)){try{const s=statSync(join(d,f));if(s.isFile()&&(!best||s.mtimeMs>best.t))best={f,t:s.mtimeMs}}catch{}}return best}
export function gather(now=Date.now()){
 const hb=read(join(C,'heartbeat.json')),goal=read(join(C,'goal.json')),reviews=read(join(C,'reviews-summary.json'));
 const progress=existsSync(join(C,'status'))?readdirSync(join(C,'status')).filter(f=>f.endsWith('.json')).map(f=>read(join(C,'status',f))).filter(Boolean):[];
 const events=existsSync(join(C,'dev-events.jsonl'))?readFileSync(join(C,'dev-events.jsonl'),'utf8').split('\n').filter(Boolean).slice(-10).map(l=>{try{return JSON.parse(l)}catch{return null}}).filter(Boolean):[];
 const reg=(existsSync(join(C,'regress-history.jsonl'))?readFileSync(join(C,'regress-history.jsonl'),'utf8').split('\n').filter(Boolean):[]).slice(-1).map(l=>read0(l))[0]||null;
 const q=read(join(ROOT,'docs','dev','queue.json'),{tasks:[]}).tasks||[];
 const prov=read(join(ROOT,'docs','business','media-provenance.json'),{items:{}}).items||{};
 const pv=Object.values(prov),media={crest:pv.filter(x=>x.kind==='crest'),staff:pv.filter(x=>x.kind==='staff')};
 return {now,hb,goal,reviews,progress,events,reg,q,media,report:latestReport(),research:research(),procs,git,cpu:cpuPct(),free:os.freemem(),total:os.totalmem(),session:sessionMtime(),edits};
}
const read0=l=>{try{return JSON.parse(l)}catch{return null}};
const COL={green:32,cyan:36,yellow:33,red:31,blue:34,gray:90,white:97,mag:35};
export function render(d,color=true){
 const c=(k,s)=>color?`\x1b[${COL[k]}m${s}\x1b[0m`:String(s),b=s=>color?`\x1b[1m${s}\x1b[22m`:s,L=[],now=d.now;
 const st=classify({hb:d.hb,procs:d.procs,progress:d.progress,now});const hm=t=>new Date(t).toLocaleTimeString('pt-BR');
 const bar=(done,total,w=28)=>{if(done==null||!total)return c('gray','progresso não instrumentado');const p=Math.min(1,done/total);return '['+'█'.repeat(Math.round(p*w))+'░'.repeat(w-Math.round(p*w))+'] '+Math.round(p*100)+'% ('+done+'/'+total+')'};
 // big banner first: the one thing to look at
 const pu=pulse({now,session:d.session,edits:d.edits||[],hb:d.hb,progress:d.progress,events:d.events,procs:d.procs});
 const BG={green:42,yellow:43,red:41},spin='◐◓◑◒'[Math.floor(now/3000)%4],W=78;
 const band=s=>color?`\x1b[${BG[pu.color]};30;1m${(' '+s).padEnd(W).slice(0,W)}\x1b[0m`:'| '+s;
 L.push(band(''));
 L.push(band(`${pu.level==='stopped'?'○':'●'}  CLAUDE: ${pu.title}`));
 L.push(band(`   ${clean(pu.line,W-6)}`));
 L.push(band(`   último sinal há ${fmtAge(pu.ago)}${d.hb?.next?.length?'   ·   depois: '+clean(d.hb.next[0],34):''}`));
 L.push(band(''));
 // what only the owner can unblock (queue field needsOwner, open tasks only): shown right under the band
 const need=(d.q||[]).filter(t=>t.needsOwner&&!['feito','substituido'].includes(t.state));
 if(need.length){L.push(b(c('yellow',` ⚠ PRECISA DE VOCÊ (${need.length}) — o resto continua andando sem você`)));for(const t of need.slice(0,5))L.push(c('yellow','   • ')+clean(t.needsOwner,100)+c('gray',' ['+t.id+']'))}
 else L.push(c('green',' ✓ Nada depende de você agora.'));
 if(d.edits?.length)L.push(c('gray',' arquivos mexidos agora: ')+d.edits.map(e=>c('white',e.f)+c('gray',' ('+fmtAge((now-e.t)/1000)+')')).join(c('gray',' · ')));
 L.push('');
 L.push(b(c('white',' DOM MONITOR '))+c('gray',` ${spin} monitor vivo · atualiza a cada 3 s · `+new Date(now).toLocaleString('pt-BR')));
 if(st.state==='bloqueado')L.push(' '+b(c('red','BLOQUEIO: '))+c('red',st.why));
 const hbAge=d.hb?age(d.hb.at,now):null;
 L.push(' Tarefa: '+(d.hb?clean(d.hb.task,110):c('gray','sem heartbeat'))+c('gray',d.hb?`  [${d.hb.state}] · última atividade há ${fmtAge(hbAge)}`:''));
 L.push(' /goal:  '+(d.goal?(d.goal.state==='ativo'?c('green','ATIVO'):c('gray','ENCERRADO'))+c('gray',' (declarado pelo Claude há '+fmtAge(age(d.goal.at,now))+') ')+clean(d.goal.text,90):c('gray','não registrado no monitor')));
 L.push('');L.push(b(' PROGRESSO REAL'));
 const prog=d.progress.filter(p=>age(p.at,now)<6*3600).sort((a,x)=>String(x.at).localeCompare(String(a.at)));
 if(!prog.length)L.push(c('gray','  nenhuma etapa longa instrumentada nas últimas 6 h'));
 for(const p of prog.slice(0,4)){const a=age(p.at,now),fin=p.total!=null&&p.done>=p.total;L.push(`  ${p.name.padEnd(11)} ${(p.phase||'').padEnd(18).slice(0,18)} ${p.total==null&&p.done!=null?p.done+' etapas concluídas (total conhecido só no fim)':bar(p.done,p.total)} `+c(fin?'green':a>300?'yellow':'cyan',fin?'concluído':'há '+fmtAge(a))+(p.detail?c('gray',' · '+p.detail):''))}
 const m=d.media,cf=m.crest.filter(x=>x.file).length,sf=m.staff.filter(x=>x.file).length;
 const blk=a=>a.filter(x=>/^HTTP 4/.test(x.none||'')).length,loc=a=>a.filter(x=>x.image).length,noimg=a=>a.filter(x=>x.none==='sem imagem na Leaguepedia').length;
 L.push(`  Leaguepedia  escudos: ${loc(m.crest)} localizados · ${c(cf?'green':'white',cf)} baixados · ${blk(m.crest)?c('red',blk(m.crest)+' recusados pela CDN'):'0 recusados'} · ${noimg(m.crest)} sem imagem (de ${m.crest.length})`);
 L.push(`               comissão: ${loc(m.staff)} localizadas · ${c(sf?'green':'white',sf)} baixadas · ${blk(m.staff)?c('red',blk(m.staff)+' recusadas pela CDN'):'0 recusadas'} · ${noimg(m.staff)} sem imagem (de ${m.staff.length})`);
 L.push('');L.push(b(' TESTES'));
 const busy=d.procs.filter(p=>!['monitor','outro'].includes(p.kind));
 L.push('  em execução: '+(busy.length?busy.map(p=>c('cyan',p.kind)+c('gray',' pid '+p.pid+' há '+fmtAge(age(p.at,now)))).join(', '):c('gray','nenhum processo do projeto')));
 if(d.reg)L.push('  regressão:   '+(d.reg.ok?c('green',`${d.reg.passed??d.reg.tests}/${d.reg.tests} ok`):c('red',`FALHOU ${d.reg.passed}/${d.reg.tests}`))+c('gray',` · ${(d.reg.ms/1000|0)} s · ${hm(d.reg.at)} (há ${fmtAge(age(d.reg.at,now))}) · fonte: regress-history`));
 if(d.report)L.push('  live demo:   '+(d.report.done?(d.report.summary&&d.report.summary.split('/')[0]===d.report.summary.split('/')[1]?c('green',d.report.summary+' aprovadas'):c('red',(d.report.summary||'?')+' aprovadas')):c('cyan','em andamento · '+d.report.shots+' capturas'))+c('gray',' · '+d.report.id));
 L.push('');L.push(b(' AGENTES (PR #1, última leitura local)'));
 if(d.reviews){L.push(`  pendentes: ${d.reviews.pending?c('yellow',d.reviews.pending):c('green',0)} · lido às ${hm(d.reviews.at)}`);for(const r of (d.reviews.last||[]).slice(-3))L.push(c('gray','  '+hm(r.at)+' ')+c('mag',r.agent.padEnd(7))+' '+clean(r.title,92))}
 else L.push(c('gray','  sem leitura registrada (gerada por tools/pr-reviews.mjs)'));
 L.push('  Gemini (~/DOM-Research): '+(d.research?clean(d.research.f,60)+c('gray',' · modificado há '+fmtAge((now-d.research.t)/1000)):c('gray','pasta sem arquivos')));
 L.push('');L.push(b(' GITHUB'));
 L.push(d.git.hash?`  ${c('white',d.git.hash)} ${d.git.subject} `+c('gray',`· ${d.git.branch||''} · ${hm(d.git.at)} · `)+(d.git.pushed?c('green','enviado'):d.git.pushed===false?c('yellow','não enviado'):''):c('gray','  lendo...'));
 L.push('');L.push(b(' MÁQUINA'));
 const freeGB=d.free/2**30,ramCol=freeGB<1?'red':freeGB<2?'yellow':'green';
 L.push(`  CPU ${d.cpu==null?'?':d.cpu+'%'} · RAM livre ${c(ramCol,freeGB.toFixed(2)+' GB')} de ${(d.total/2**30).toFixed(1)} GB (piso 1 GB)`);
 L.push('');L.push(b(' LOG (eventos registrados, horário local)'));
 if(!d.events.length)L.push(c('gray','  nenhum evento ainda'));
 for(const e of d.events)L.push('  '+c('gray',hm(e.at))+' '+c({ok:'green',warn:'yellow',erro:'red',info:'white'}[e.level]||'white',(e.level||'').padEnd(4))+' '+clean(e.msg,120));
 L.push('');L.push(b(' FILA'));
 const blocked=d.q.filter(t=>t.state==='bloqueado'),next=(d.hb?.next||[]);
 L.push('  bloqueios: '+(blocked.length?c('red',blocked.length):c('green','nenhum')));
 for(const t of blocked.slice(0,5))L.push(c('gray','   - ')+t.id+c('gray',' · motivo: '+clean(t.blockedBy||'não informado',70)));
 L.push('  próximas:  '+(next.length?next.join(' · '):c('gray','não declaradas no heartbeat')));
 const beta=d.q.filter(t=>t.prio<=2&&!['substituido'].includes(t.state)),done=beta.filter(t=>t.state==='feito').length;
 L.push('  BETA (estimativa: tarefas prio 1–2 da fila concluídas): '+bar(done,beta.length,20));
 L.push(c('gray',' Fechar esta janela não interrompe nada. Dados: .cache/ e docs/dev/queue.json; sem rede, sem LLM, sem credenciais.'));
 return L.join('\n');
}
if(process.argv[1]===fileURLToPath(import.meta.url)){
 if(process.argv.includes('--once')){scanProcs();scanGit();scanEdits();await new Promise(r=>setTimeout(r,2500));cpuPct();console.log(render(gather(),false));process.exit(0)}
 // single instance: a second window says so and exits (never two monitors)
 const LOCK=join(C,'dom-monitor.lock');mkdirSync(C,{recursive:true});
 const other=read(LOCK);if(other?.pid&&other.pid!==process.pid){let alive=false;try{process.kill(other.pid,0);alive=true}catch{}if(alive){console.log('O DOM MONITOR já está aberto em outra janela (pid '+other.pid+'). Feche-a ou use aquela.');process.exit(0)}}
 writeFileSync(LOCK,JSON.stringify({pid:process.pid,at:new Date().toISOString()}));const bye=()=>{try{if(read(LOCK)?.pid===process.pid)unlinkSync(LOCK)}catch{}process.exit(0)};process.on('SIGINT',bye);process.on('SIGTERM',bye);process.on('SIGHUP',bye);
 process.stdout.write('\x1b[?25l');let n=0;
 const tick=()=>{if(n%3===0)scanProcs();if(n%5===0)scanGit();scanEdits();n++;let out;try{out=render(gather())}catch(e){out='DOM MONITOR: erro ao ler os dados locais ('+clean(e.message,80)+'); nova tentativa em 3 s.'}
  process.stdout.write('\x1b[H\x1b[2J'+out+'\n')};
 tick();setInterval(tick,3000);
}
