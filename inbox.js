/* NEXUS Inbox — phase 1: persistent per-save messages derived from real career events.
   Every message has a stable id built from its source (match, offer, contract, transfer, season), so
   syncing any number of times, reloading or round-tripping the save never duplicates a message.
   Senders are departments of the user's own club (fictional roles, no real people quoted).
   Phase 1 actions only navigate; actions with consequences in the engine come in phase 2. */
(function(g){
 'use strict';
 const E=g.NexusEngine;if(!E)return;
 const MAX_ITEMS=150,MAX_SEEN=1500,CONTRACT_WARN=21;
 const CATS={staff:'Comissão técnica',board:'Diretoria',commercial:'Comercial',legal:'Jurídico',market:'Mercado',competition:'Competição'};
 const FROM={staff:'Analista de desempenho',board:'Diretoria do clube',commercial:'Departamento comercial',legal:'Departamento jurídico',market:'Observatório de mercado',competition:'Organização da liga'};
 const isObj=x=>x&&typeof x==='object'&&!Array.isArray(x);
 const str=(x,n=600)=>typeof x==='string'?x.slice(0,n):'';
 const teamName=id=>E.T?.[id]?.name||id||'—';
 const playerName=id=>E.D?.players?.find?.(p=>p.id===id)?.name||id;
 const money=n=>'R$ '+Math.round(n||0).toLocaleString('pt-BR');

 function migrateInbox(s){
  if(!isObj(s.inbox)||s.inbox.version!==1)s.inbox={version:1,items:[],seen:[],welcomed:false};
  const q=s.inbox;
  if(!Array.isArray(q.items))q.items=[];
  if(!Array.isArray(q.seen))q.seen=[];
  q.items=q.items.filter(m=>isObj(m)&&typeof m.id==='string'&&m.id).map(m=>({
   id:m.id.slice(0,160),day:Number.isFinite(m.day)?m.day:0,cat:CATS[m.cat]?m.cat:'board',from:str(m.from,80)||FROM.board,
   subject:str(m.subject,140),body:str(m.body,1200),read:!!m.read,archived:!!m.archived,
   action:isObj(m.action)&&typeof m.action.page==='string'?{page:m.action.page.slice(0,40),label:str(m.action.label,40)||'Abrir'}:null,
   fiction:!!m.fiction,seq:Number.isFinite(m.seq)?m.seq:0,
   choices:Array.isArray(m.choices)?m.choices.filter(c=>isObj(c)&&typeof c.id==='string').slice(0,4).map(c=>({id:c.id.slice(0,30),label:str(c.label,60),hint:str(c.hint,140)})):[],
   resolved:typeof m.resolved==='string'?m.resolved.slice(0,30):null}));
  const ids=new Set();q.items=q.items.filter(m=>!ids.has(m.id)&&ids.add(m.id));
  q.seen=[...new Set(q.seen.filter(x=>typeof x==='string'))].slice(-MAX_SEEN);
  for(const m of q.items)if(!q.seen.includes(m.id))q.seen.push(m.id);
  q.welcomed=!!q.welcomed;
  if(!Array.isArray(q.promises))q.promises=[];
  q.promises=q.promises.filter(p=>isObj(p)&&typeof p.id==='string'&&typeof p.player==='string'&&['start','renew'].includes(p.kind)).map(p=>({id:p.id.slice(0,120),kind:p.kind,player:p.player.slice(0,80),
   made:Number.isFinite(p.made)?p.made:0,untilMatch:Number.isFinite(p.untilMatch)?p.untilMatch:0,untilDay:Number.isFinite(p.untilDay)?p.untilDay:0,baseUntil:Number.isFinite(p.baseUntil)?p.baseUntil:0,
   status:['open','kept','broken','void'].includes(p.status)?p.status:'void'})).slice(-60);
  if(!Array.isArray(q.applied))q.applied=[];
  q.applied=[...new Set(q.applied.filter(x=>typeof x==='string'))].slice(-MAX_SEEN);
  if(!Array.isArray(q.effects))q.effects=[];
  q.effects=q.effects.filter(e=>isObj(e)&&typeof e.key==='string').slice(-200);
  if(!Number.isFinite(q.seq))q.seq=q.items.reduce((n,m)=>Math.max(n,m.seq),0);
  return q;
 }

 // Candidate messages from the current state. Pure: same state, same candidates.
 function candidates(s){
  const out=[],day=s.day||1,me=teamName(s.team);
  out.push({id:'welcome',day:1,cat:'board',subject:`Bem-vindo ao comando da ${me}`,
   body:`A diretoria confia no seu trabalho nesta temporada simulada. Monte a escalação, prepare o draft e acompanhe os resultados por aqui. Patrocínios, contratos e o mercado também chegam a esta caixa de entrada.`,action:{page:'roster',label:'Ver elenco'}});
  // Match reports (last 12 matches in history).
  for(const r of (s.history||[]).slice(-12)){
   if(!isObj(r)||r.card)continue;
   const id=`match:${r.season||0}:${r.round||0}:${r.day||0}:${r.opponent||''}`;
   const mvp=r.report?.mvp?` MVP: ${r.report.mvp}.`:'';
   out.push({id,day:r.day||day,cat:'staff',subject:`${r.win?'Vitória':'Derrota'} contra ${teamName(r.opponent)} · ${r.kills}×${r.enemy}`,
    body:`${r.win?'Boa vitória':'Derrota'} em ${r.minutes} minutos (rodada ${r.round||'—'}).${mvp} ${r.win?'Mantenha o plano para a próxima.':'Vale revisar o draft e a escalação antes da próxima partida.'} O relatório completo está na DOM Arena.`,
    action:{page:'arena',label:'Rever na DOM Arena'}});
  }
  // Sponsor offers (simulated brands).
  try{for(const o of E.sponsorInfo?.(s)?.offers||[])out.push({id:`sponsor:${o.id}`,day,cat:'commercial',fiction:true,
   subject:`Proposta de ${o.label.toLowerCase()}: ${o.brand}`,body:`${o.brand} (marca fictícia) oferece ${money(o.weekly)} por semana durante ${o.days} dias, bônus de ${money(o.win)} por vitória e ${money(o.title)} por título. A proposta expira no dia ${o.expires}.`,
   action:{page:'sponsors',label:'Avaliar proposta'}})}catch(e){}
  // Contracts ending soon for players in the roster.
  const c=s.career?.contracts||{};
  for(const id of s.roster||[]){const k=c[id];if(!isObj(k)||!Number.isFinite(k.until))continue;const left=k.until-day;
   if(left<=CONTRACT_WARN&&left>=0)out.push({id:`contract:${id}:${k.until}`,day,cat:'legal',
    subject:`Contrato de ${playerName(id)} termina no dia ${k.until}`,body:`Restam ${left} dias de contrato. Sem renovação, o jogador deixa o elenco ao fim do prazo. Salário atual: ${money(k.weekly)} por semana. Como você quer conduzir a conversa?`,action:{page:'roster',label:'Renovar contrato'},
    choices:[{id:'promise',label:'Prometer renovação',hint:'Renovar até o fim do prazo: moral +4. Não cumprir: moral −8.'},{id:'decline',label:'Não pretendo renovar',hint:'Moral −2 agora; sem promessa.'}]})}
  // Simulated AI market (real players, simulated moves): one digest per season turnover; only moves that touch
  // the player's club become their own message (owner request 05-PROMPT-028).
  {const moves=(E.marketNews?.(s)||[]).filter(m=>isObj(m)&&m.id);const season=moves.reduce((n,m)=>Math.max(n,Number(m.season)||0),0);
   const now=moves.filter(m=>(Number(m.season)||0)===season),mine=now.filter(m=>m.to===s.team||m.from===s.team);
   const origin=m=>m.from?teamName(m.from):'agente livre',role=m=>String(m.role||'').toUpperCase();
   for(const m of mine.slice(0,15))out.push({id:`move:${m.season}:${m.id}:${m.to}`,day,cat:'market',fiction:true,
    subject:`Mercado simulado: ${playerName(m.id)} vai para ${teamName(m.to)}`,body:`Mexe no seu clube: ${playerName(m.id)} (${role(m)}) sai de ${origin(m)} para ${teamName(m.to)}. Evento do jogo na virada da temporada ${m.season}, não uma notícia real.`,action:{page:'market',label:'Abrir mercado'}});
   const others=now.filter(m=>!mine.includes(m));
   if(others.length){const lines=others.slice(0,14).map(m=>`${playerName(m.id)} (${role(m)}): ${origin(m)} → ${teamName(m.to)}`);
    if(others.length>14)lines.push(`… e mais ${others.length-14} no mercado.`);
    out.push({id:`market:${season}:digest`,day,cat:'market',fiction:true,subject:`Mercado da virada: ${others.length} ${others.length===1?'movimento':'movimentos'}`,
     body:`${mine.length?'Os movimentos do seu clube chegaram em mensagens separadas.':'Nenhum destes movimentos mexe no seu clube.'}\n${lines.join('\n')}\nTransferências simuladas pelo jogo, não são notícias reais.`,action:{page:'market',label:'Abrir mercado'}})}}
  // P1-3: a reserve clearly better than the starter of his position (hired or grown) is flagged at once, with a one-click swap. At most one at a time (the largest gap).
  {const gaps=[],onLine=new Set(Object.values(s.lineup||{}).filter(Boolean));for(const id of s.roster||[]){if(onLine.has(id))continue;const p=E.player(s,id),st=p&&E.player(s,s.lineup?.[p.role]);if(p&&st&&st.id!==p.id&&Number.isFinite(p.overall)&&Number.isFinite(st.overall)&&p.overall-st.overall>=3)gaps.push([p,st])}
   gaps.sort((a,b)=>(b[0].overall-b[1].overall)||String(a[0].id).localeCompare(String(b[0].id)));
   if(gaps.length){const [p,st]=gaps[0];out.push({id:'better:'+p.id+':'+st.id,day,cat:'staff',subject:p.name+' ('+p.overall+') é melhor que '+st.name+' ('+st.overall+')',
    body:'A comissão aponta que '+p.name+', nota '+p.overall+', está acima de '+st.name+', nota '+st.overall+', na mesma posição. Notas simuladas pelo jogo. Você decide quem joga.',
    choices:[{id:'swap',label:'Escalar '+p.name+' no lugar de '+st.name,hint:'Troca o titular agora; vale para as próximas partidas.'},{id:'keep',label:'Manter '+st.name+' por enquanto',hint:'Nada muda; o aviso não se repete para este par.'}]})}}
  // Interactive: a benched player asks for minutes every 4 matches (best reserve without an open promise).
  const played=(s.wins||0)+(s.losses||0),starters=new Set(Object.values(s.lineup||{}).filter(Boolean));
  const openFor=id=>(s.inbox?.promises||[]).some(p=>p.status==='open'&&p.player===id);
  if(played>=4&&played%4===0){
   const bench=(s.roster||[]).filter(id=>!starters.has(id)&&!openFor(id)).map(id=>E.player(s,id)).filter(Boolean).sort((a,b)=>b.overall-a.overall||String(a.id).localeCompare(String(b.id)))[0];
   if(bench)out.push({id:'bench:'+bench.id+':'+played,day,cat:'staff',subject:bench.name+' pede mais minutos',
    body:'A comissão relata que '+bench.name+' está incomodado com o tempo no banco e quer saber o que esperar das próximas partidas.',
    choices:[{id:'promise',label:'Prometer titularidade nas próximas 3 partidas',hint:'Cumprida: moral +5. Quebrada: moral −10.'},{id:'explain',label:'Explicar que a vaga é por mérito',hint:'Moral −3 agora; sem promessa.'}]});
  }
  // Interactive: press conference after three straight losses.
  const last=(s.history||[]).filter(r=>isObj(r)&&!r.card).slice(-3);
  if(last.length===3&&last.every(r=>!r.win))out.push({id:'press:'+played,day,cat:'board',subject:'Entrevista coletiva após três derrotas',
   body:'A imprensa (simulada) quer saber como a equipe vai reagir à sequência negativa. Sua resposta afeta a moral do elenco.',fiction:true,
   choices:[{id:'shield',label:'Assumir a responsabilidade',hint:'Titulares: moral +2.'},{id:'blame',label:'Apontar erros individuais',hint:'Pior nota da última partida: moral −4; demais titulares +1.'}]});
  // Season milestones.
  try{const info=E.seasonInfo(s);
   if(info.phase==='playoffs'||info.playoffs)out.push({id:`season:${info.number}:playoffs`,day,cat:'competition',subject:`Playoffs da temporada ${info.number} definidos`,body:`A fase regular terminou. Confira o chaveamento e a posição da ${me}.`,action:{page:'league',label:'Ver chaveamento'}});
   if(info.finished){const champ=info.playoffs?.champion;out.push({id:`season:${info.number}:end`,day,cat:'board',subject:champ===s.team?`Campeões da temporada ${info.number}!`:`Temporada ${info.number} encerrada`,
    body:champ===s.team?`A diretoria parabeniza toda a equipe pelo título. Os bônus de título dos patrocinadores foram pagos automaticamente.`:`${champ?teamName(champ)+' ficou com o título. ':''}A diretoria aguarda o planejamento para a próxima temporada.`,action:{page:'league',label:'Iniciar próxima temporada'}})}
  }catch(e){}
  // Other modules add messages here (stable ids, so the seen set keeps them from repeating on reload).
  for(const src of E.inboxSources||[]){try{for(const m of src(s)||[])if(isObj(m)&&typeof m.id==='string'&&FROM[m.cat])out.push({...m,subject:str(m.subject,160),body:str(m.body)})}catch(e){}}
  return out;
 }

 function sync(s){
  const q=migrateInbox(s),seen=new Set(q.seen);let added=0;
  for(const m of candidates(s)){if(seen.has(m.id))continue;seen.add(m.id);q.seen.push(m.id);
   // Older saves hold one message per transfer: when the digest first arrives they move to the archive.
   if(/^market:\d+:digest$/.test(m.id)){const season=m.id.split(':')[1];for(const old of q.items){const [kind,year,player,to]=old.id.split(':');
    if(kind!=='move'||year!==season||old.archived)continue;const mv=(E.marketNews?.(s)||[]).find(x=>x.id===player&&x.to===to&&String(x.season)===year);
    if(!mv||(mv.to!==s.team&&mv.from!==s.team)){old.archived=true;old.read=true}}}
   q.items.push({read:false,archived:false,action:null,fiction:false,choices:[],resolved:null,...m,from:FROM[m.cat],seq:++q.seq});added++}
  added+=checkRenewals(s);
  q.items.sort((a,b)=>b.day-a.day||b.seq-a.seq);
  // Over the limit: drop the oldest read messages first, then the oldest of any kind.
  for(let i=q.items.length-1;q.items.length>MAX_ITEMS&&i>=0;i--)if(q.items[i].read)q.items.splice(i,1);
  if(q.items.length>MAX_ITEMS)q.items.length=MAX_ITEMS;
  if(q.seen.length>MAX_SEEN)q.seen=q.seen.slice(-MAX_SEEN);
  return added;
 }

 // ---------- Phase 2: choices with consequences, applied exactly once ----------
 // Effects are decided by code from the message kind, never read from the save (a tampered save cannot
 // grant itself bigger effects). Every effect has a unique key; a key is applied at most once.
 const kindOf=id=>String(id).split(':')[0];
 const capM=v=>Math.max(0,Math.min(100,Math.round(v)));
 function effect(s,key,player,delta,reason){
  const q=s.inbox;if(q.applied.includes(key))return false;
  const p=E.player(s,player);if(!p||!(s.roster||[]).includes(player))return false;
  s.edits=s.edits||{};s.edits[player]={...(s.edits[player]||{}),morale:capM(p.morale+delta)};
  q.applied.push(key);q.effects.push({key,player,delta,day:s.day||1,reason});if(q.effects.length>200)q.effects.splice(0,q.effects.length-200);
  return true;
 }
 function post(s,m){const q=s.inbox;if(q.seen.includes(m.id))return 0;q.seen.push(m.id);q.items.unshift({read:false,archived:false,action:null,fiction:false,choices:[],resolved:null,...m,from:FROM[m.cat],seq:++q.seq});return 1}
 function closePromise(s,p,status){
  p.status=status;const name=playerName(p.player);
  if(status==='kept')effect(s,'kept:'+p.id,p.player,p.kind==='start'?5:4,'Promessa cumprida');
  if(status==='broken')effect(s,'broken:'+p.id,p.player,p.kind==='start'?-10:-8,'Promessa quebrada');
  if(status!=='void')post(s,{id:'promise:'+p.id+':'+status,day:s.day||1,cat:'staff',subject:(status==='kept'?'Promessa cumprida com ':'Promessa quebrada com ')+name,
   body:status==='kept'?name+' reconhece que você cumpriu o combinado. A moral do jogador subiu.':name+' esperava outra atitude depois da sua promessa. A moral do jogador caiu.'});
 }
 function checkRenewals(s){let n=0;const c=s.career?.contracts||{};
  for(const p of s.inbox.promises){if(p.status!=='open'||p.kind!=='renew')continue;const k=c[p.player];
   if(k&&Number.isFinite(k.until)&&k.until>p.baseUntil){closePromise(s,p,'kept');n++}
   else if(!(s.roster||[]).includes(p.player)||(s.day||1)>p.untilDay){closePromise(s,p,'broken');n++}}
  return n}
 function afterMatch(s,starters){const played=(s.wins||0)+(s.losses||0);
  for(const p of s.inbox.promises){if(p.status!=='open'||p.kind!=='start')continue;
   if(!(s.roster||[]).includes(p.player))closePromise(s,p,'void');
   else if(starters.has(p.player))closePromise(s,p,'kept');
   else if(played>=p.untilMatch)closePromise(s,p,'broken')}}
 E.inboxRespond=function(s,id,choice){
  const q=migrateInbox(s),m=q.items.find(x=>x.id===id);
  if(!m||m.resolved||!m.choices.some(c=>c.id===choice))return {ok:false,error:m&&m.resolved?'Mensagem já respondida.':'Opção inválida.'};
  const kind=kindOf(id),player=id.split(':')[1],played=(s.wins||0)+(s.losses||0),key='choice:'+id;
  if(kind==='better'){
   const starter=id.split(':').slice(2).join(':'),p=E.player(s,player);
   if(choice==='swap'){if(!p||!(s.roster||[]).includes(player)||s.lineup?.[p.role]!==starter)return {ok:false,error:'A escalação já mudou desde este aviso.'};s.lineup[p.role]=player}
  }else if(kind==='bench'){
   if(choice==='promise')q.promises.push({id:'start:'+player+':'+played,kind:'start',player,made:s.day||1,untilMatch:played+3,untilDay:0,baseUntil:0,status:'open'});
   else effect(s,key,player,-3,'Explicação sobre a vaga');
  }else if(kind==='contract'){
   const k=s.career&&s.career.contracts&&s.career.contracts[player];
   if(choice==='promise'&&k)q.promises.push({id:'renew:'+player+':'+k.until,kind:'renew',player,made:s.day||1,untilMatch:0,untilDay:k.until,baseUntil:k.until,status:'open'});
   else effect(s,key,player,-2,'Sem intenção de renovar');
  }else if(kind==='press'){
   const starters=Object.values(s.lineup||{}).filter(Boolean);
   if(choice==='shield')starters.forEach(pid=>effect(s,key+':'+pid,pid,2,'Treinador assumiu a responsabilidade'));
   else{const lastMatch=(s.history||[]).filter(r=>!r.card).at(-1),g=(lastMatch&&lastMatch.report&&lastMatch.report.grades&&lastMatch.report.grades[0])||[];
    const worst=[...g].sort((a,b)=>a.grade-b.grade)[0],wid=starters.find(pid=>worst&&E.player(s,pid)?.name===worst.name)||starters[0];
    starters.forEach(pid=>effect(s,key+':'+pid,pid,pid===wid?-4:1,'Crítica pública'))}
  }else return {ok:false,error:'Mensagem sem ações.'};
  m.resolved=choice;m.read=true;q.promises=q.promises.slice(-60);
  return {ok:true};
 };
 E.inboxPromises=s=>migrateInbox(s).promises.map(p=>({...p}));
 E.inboxEffects=s=>migrateInbox(s).effects.map(e=>({...e}));

 // Three reading levels: needs a choice, worth knowing, grouped noise. The summary is the first sentence.
 E.inboxPriority=m=>m.choices&&m.choices.length&&!m.resolved?'decision':/^market:\d+:digest$/.test(m.id)?'noise':'know';
 E.inboxSummary=m=>{const t=str(m.body,1200).split('\n')[0],cut=t.match(/^.*?[.!?](?=\s|$)/);const one=cut?cut[0]:t;return one.length>120?one.slice(0,117).trimEnd()+'…':one};
 E.migrateInbox=migrateInbox;E.inboxSync=sync;E.inboxCategories=CATS;
 E.inbox=function(s,{view='all',cat='',query=''}={}){sync(s);const t=str(query,80).toLowerCase();
  return s.inbox.items.filter(m=>(view==='archived'?m.archived:!m.archived)&&(view!=='unread'||!m.read)&&(!cat||m.cat===cat)&&(!t||(m.subject+' '+m.body+' '+m.from).toLowerCase().includes(t))).map(m=>({...m}))};
 E.inboxUnread=s=>{sync(s);return s.inbox.items.filter(m=>!m.read&&!m.archived).length};
 const find=(s,id)=>migrateInbox(s).items.find(m=>m.id===id);
 E.inboxRead=(s,id,read=true)=>{const m=find(s,id);if(!m)return false;m.read=!!read;return true};
 E.inboxArchive=(s,id,on=true)=>{const m=find(s,id);if(!m)return false;m.archived=!!on;if(on)m.read=true;return true};
 E.inboxReadAll=s=>{let n=0;for(const m of migrateInbox(s).items)if(!m.read&&!m.archived){m.read=true;n++}return n};

 // New events land in the inbox right after they happen.
 const baseSim=E.simulate;E.simulate=function(s,card=false,rng){const starters=new Set(Object.values(s.lineup||{}).filter(Boolean));const r=baseSim.apply(this,arguments);if(r&&!r.error&&!card){migrateInbox(s);afterMatch(s,starters);sync(s)}return r};
 // Training days also move the calendar (sponsor offers, contracts): sync then too, so a message's date never
 // depends on when the screen is opened.
 const baseTrain=E.train;E.train=function(s){const r=baseTrain.apply(this,arguments);sync(s);return r};
 const baseNew=E.newSeason;E.newSeason=function(s){const err=baseNew.apply(this,arguments);if(!err)sync(s);return err};
})(typeof window==='undefined'?globalThis:window);
