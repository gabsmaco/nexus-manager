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
   fiction:!!m.fiction,seq:Number.isFinite(m.seq)?m.seq:0}));
  const ids=new Set();q.items=q.items.filter(m=>!ids.has(m.id)&&ids.add(m.id));
  q.seen=[...new Set(q.seen.filter(x=>typeof x==='string'))].slice(-MAX_SEEN);
  for(const m of q.items)if(!q.seen.includes(m.id))q.seen.push(m.id);
  q.welcomed=!!q.welcomed;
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
    subject:`Contrato de ${playerName(id)} termina no dia ${k.until}`,body:`Restam ${left} dias de contrato. Sem renovação, o jogador deixa o elenco ao fim do prazo. Salário atual: ${money(k.weekly)} por semana.`,action:{page:'roster',label:'Renovar contrato'}})}
  // Simulated AI market (real players, simulated moves).
  for(const m of (E.marketNews?.(s)||[]).slice(0,15))if(isObj(m)&&m.id)out.push({id:`move:${m.season}:${m.id}:${m.to}`,day,cat:'market',fiction:true,
   subject:`Mercado simulado: ${playerName(m.id)} vai para ${teamName(m.to)}`,body:`Transferência simulada na virada da temporada ${m.season}: ${playerName(m.id)} (${String(m.role||'').toUpperCase()}) sai de ${teamName(m.from)||'agente livre'} para ${teamName(m.to)}. Evento do jogo, não uma notícia real.`,action:{page:'market',label:'Abrir mercado'}});
  // Season milestones.
  try{const info=E.seasonInfo(s);
   if(info.phase==='playoffs'||info.playoffs)out.push({id:`season:${info.number}:playoffs`,day,cat:'competition',subject:`Playoffs da temporada ${info.number} definidos`,body:`A fase regular terminou. Confira o chaveamento e a posição da ${me}.`,action:{page:'league',label:'Ver chaveamento'}});
   if(info.finished){const champ=info.playoffs?.champion;out.push({id:`season:${info.number}:end`,day,cat:'board',subject:champ===s.team?`Campeões da temporada ${info.number}!`:`Temporada ${info.number} encerrada`,
    body:champ===s.team?`A diretoria parabeniza toda a equipe pelo título. Os bônus de título dos patrocinadores foram pagos automaticamente.`:`${champ?teamName(champ)+' ficou com o título. ':''}A diretoria aguarda o planejamento para a próxima temporada.`,action:{page:'league',label:'Iniciar próxima temporada'}})}
  }catch(e){}
  return out;
 }

 function sync(s){
  const q=migrateInbox(s),seen=new Set(q.seen);let added=0;
  for(const m of candidates(s)){if(seen.has(m.id))continue;seen.add(m.id);q.seen.push(m.id);
   q.items.push({read:false,archived:false,action:null,fiction:false,...m,from:FROM[m.cat],seq:++q.seq});added++}
  q.items.sort((a,b)=>b.day-a.day||b.seq-a.seq);
  // Over the limit: drop the oldest read messages first, then the oldest of any kind.
  for(let i=q.items.length-1;q.items.length>MAX_ITEMS&&i>=0;i--)if(q.items[i].read)q.items.splice(i,1);
  if(q.items.length>MAX_ITEMS)q.items.length=MAX_ITEMS;
  if(q.seen.length>MAX_SEEN)q.seen=q.seen.slice(-MAX_SEEN);
  return added;
 }

 E.migrateInbox=migrateInbox;E.inboxSync=sync;E.inboxCategories=CATS;
 E.inbox=function(s,{view='all',cat='',query=''}={}){sync(s);const t=str(query,80).toLowerCase();
  return s.inbox.items.filter(m=>(view==='archived'?m.archived:!m.archived)&&(view!=='unread'||!m.read)&&(!cat||m.cat===cat)&&(!t||(m.subject+' '+m.body+' '+m.from).toLowerCase().includes(t))).map(m=>({...m}))};
 E.inboxUnread=s=>{sync(s);return s.inbox.items.filter(m=>!m.read&&!m.archived).length};
 const find=(s,id)=>migrateInbox(s).items.find(m=>m.id===id);
 E.inboxRead=(s,id,read=true)=>{const m=find(s,id);if(!m)return false;m.read=!!read;return true};
 E.inboxArchive=(s,id,on=true)=>{const m=find(s,id);if(!m)return false;m.archived=!!on;if(on)m.read=true;return true};
 E.inboxReadAll=s=>{let n=0;for(const m of migrateInbox(s).items)if(!m.read&&!m.archived){m.read=true;n++}return n};

 // New events land in the inbox right after they happen.
 const baseSim=E.simulate;E.simulate=function(s,card=false,rng){const r=baseSim.apply(this,arguments);if(r&&!r.error&&!card)sync(s);return r};
 const baseNew=E.newSeason;E.newSeason=function(s){const err=baseNew.apply(this,arguments);if(!err)sync(s);return err};
})(typeof window==='undefined'?globalThis:window);
