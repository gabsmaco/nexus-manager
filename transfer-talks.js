/* Realistic market, phase 1: transfers in stages — inquiry -> club -> player -> registration.
   Every answer is decided by explained rules from the save (no randomness):
   - club asking price = quote fee x role weight (starter at his club 1.25, else 1.00) x club profile (1.00-1.10, stable per club);
   - club: offer >= ask accepts; offer >= 85% of ask gets a counter at the midpoint; 3 failed offers end the talks
     and the club refuses new inquiries for that player for 28 days;
   - player: wage demand = quote weekly x 1.15 if he would join as a substitute x contract length (90d 0.97, 180d 1, 360d 1.05);
     same counter/attempt rules;
   - registration goes through E.negotiate (cash, debt and roster checks unchanged).
   Talks expire 14 days after the last answer. Free agents skip the club stage. With no talks, nothing changes. */
(function(){
 'use strict';
 const E=window.NexusEngine;if(!E||!E.negotiate||!E.quote)return;
 const EXPIRE=14,COOLDOWN=28,TRIES=3,NEAR=.85,LEN={90:.97,180:1,360:1.05};
 const fin=(n,d=0)=>Number.isFinite(Number(n))?Number(n):d,isObj=o=>o&&typeof o==='object'&&!Array.isArray(o),r100=n=>Math.round(n/100)*100;
 function unit(t){let h=2166136261;for(let i=0;i<t.length;i++){h^=t.charCodeAt(i);h=Math.imul(h,16777619)}h^=h>>>13;h=Math.imul(h,1274126177);return ((h^(h>>>16))>>>0)/4294967296}
 const STAGES=['club','player','ready','done','failed','expired','cancelled'];
 const name=id=>E.P?.[id]?.name||id,team=id=>E.T?.[id]?.name||id||'sem clube';
 function migrateTalks(s){
  if(!isObj(s.talks)||s.talks.version!==1)s.talks={version:1,list:[],cooldown:{},seq:0,events:[]};
  const q=s.talks;if(!Array.isArray(q.list))q.list=[];if(!isObj(q.cooldown))q.cooldown={};if(!Array.isArray(q.events))q.events=[];q.seq=fin(q.seq);
  q.list=q.list.filter(t=>isObj(t)&&typeof t.id==='string'&&E.P?.[t.player]&&STAGES.includes(t.stage)).slice(-40);q.events=q.events.filter(isObj).slice(-30);
  return q;
 }
 const open=t=>t.stage==='club'||t.stage==='player'||t.stage==='ready';
 function starterAtClub(s,id,club){const p=E.P[id];if(!club)return false;const own=s.career?.ownership||{};
  const mates=E.D.players.filter(x=>x.role===p.role&&(Object.prototype.hasOwnProperty.call(own,x.id)?own[x.id]:x.team)===club).sort((a,b)=>E.rating(b)-E.rating(a)||(a.id<b.id?-1:1));return mates[0]?.id===id}
 function wouldStart(s,id){const p=E.P[id],cur=s.lineup?.[p.role];return !cur||E.rating(p)>E.player(s,cur).overall}
 const profile=club=>1+Math.round(unit('club-profile:'+club)*10)/100;
 function event(q,t,subject,body){q.evSeq=fin(q.evSeq)+1;q.events.push({id:`${t.id}:${q.evSeq}`,talk:t.id,day:t.updated,subject,body});if(q.events.length>30)q.events.splice(0,q.events.length-30)}
 function close(q,t,stage,day,why){t.stage=stage;t.updated=day;t.reason=why;if(stage==='failed'&&t.club)q.cooldown[t.player]=day+COOLDOWN}
 function find(s,talkId){const q=migrateTalks(s),t=q.list.find(x=>x.id===talkId);return {q,t}}
 function tick(s){const q=s.talks;if(!isObj(q))return;const day=fin(s.day);
  for(const t of q.list)if(open(t)&&day>t.updated+EXPIRE){close(q,t,'expired',day,'Prazo de 14 dias sem resposta.');event(q,t,`Negociação expirada: ${name(t.player)}`,`A conversa por ${name(t.player)} expirou sem acordo.`)}}

 E.migrateTalks=migrateTalks;
 E.talks=function(s){return migrateTalks(s).list.map(t=>({...t,name:name(t.player),clubName:team(t.club),open:open(t)})).reverse()};
 E.talkStart=function(s,id){
  const q=migrateTalks(s),qt=E.quote(s,id),day=fin(s.day);if(!qt)return {error:'Jogador indisponível.'};
  if(q.list.some(t=>t.player===id&&open(t)))return {error:'Já existe uma negociação aberta por este jogador.'};
  if(fin(q.cooldown[id],-1)>day)return {error:`O clube não aceita nova sondagem antes do dia ${q.cooldown[id]}.`};
  if(q.list.filter(open).length>=5)return {error:'Limite de 5 negociações abertas.'};
  const starter=starterAtClub(s,id,qt.team),ask=qt.team?Math.max(qt.minFee,Math.round(qt.fee*(starter?1.25:1)*profile(qt.team)/1000)*1000):0;
  const t={id:'tk'+(++q.seq),player:id,club:qt.team||null,stage:qt.team?'club':'player',opened:day,updated:day,ask,fee:qt.team?null:0,
   clubTries:0,playerTries:0,counter:null,weekly:null,days:180,why:qt.team?`${team(qt.team)} pede ${ask.toLocaleString('pt-BR')} (${starter?'titular do clube, +25%':'reserva no clube'}; perfil do clube ×${profile(qt.team).toFixed(2)}).`:'Jogador livre: negociação direta com o atleta.'};
  q.list.push(t);event(q,t,`Sondagem: ${name(id)}`,t.why);return {talk:t};
 };
 E.talkOfferClub=function(s,talkId,fee){
  const {q,t}=find(s,talkId),day=fin(s.day);if(!t||t.stage!=='club')return {error:'Esta negociação não está na fase do clube.'};
  if(!Number.isSafeInteger(fee)||fee<0||fee>100000000)return {error:'Valor inválido.'};
  const target=t.counter??t.ask;t.updated=day;
  if(fee>=target){t.fee=fee;t.stage='player';t.counter=null;event(q,t,`Clube aceitou: ${name(t.player)}`,`${team(t.club)} aceitou ${fee.toLocaleString('pt-BR')}. Agora negocie o salário com o atleta.`);return {result:'accepted',talk:t}}
  if(++t.clubTries>=TRIES){close(q,t,'failed',day,'O clube encerrou após três propostas abaixo do pedido.');event(q,t,`Clube encerrou: ${name(t.player)}`,`${team(t.club)} encerrou a negociação. Nova sondagem só após o dia ${q.cooldown[t.player]}.`);return {result:'failed',talk:t}}
  if(fee>=target*NEAR){t.counter=Math.round((fee+target)/2/1000)*1000;event(q,t,`Contraproposta: ${name(t.player)}`,`${team(t.club)} pede ${t.counter.toLocaleString('pt-BR')}.`);return {result:'counter',counter:t.counter,talk:t}}
  return {result:'rejected',talk:t,why:`Abaixo de 85% do pedido (${Math.ceil(target*NEAR).toLocaleString('pt-BR')}).`};
 };
 E.talkDemand=function(s,talkId,days=180){const {t}=find(s,talkId);if(!t)return null;const qt=E.quote(s,t.player);if(!qt)return null;
  const bench=!wouldStart(s,t.player);return {weekly:Math.max(qt.minWeekly,r100(qt.weekly*(bench?1.15:1)*(LEN[days]||1))),bench,why:bench?'Chegaria como reserva: pede 15% a mais pelo menor tempo de jogo.':'Chegaria como titular.'}};
 E.talkOfferPlayer=function(s,talkId,weekly,days=180){
  const {q,t}=find(s,talkId),day=fin(s.day);if(!t||t.stage!=='player')return {error:'Esta negociação não está na fase do atleta.'};
  if(!Number.isSafeInteger(weekly)||weekly<100||weekly>1000000||!LEN[days])return {error:'Proposta inválida.'};
  const d=E.talkDemand(s,talkId,days),target=t.counter??d.weekly;t.updated=day;
  if(weekly>=target){t.weekly=weekly;t.days=days;t.stage='ready';t.counter=null;event(q,t,`Atleta aceitou: ${name(t.player)}`,`${name(t.player)} aceitou ${weekly.toLocaleString('pt-BR')} por semana por ${days} dias. Falta registrar a contratação.`);return {result:'accepted',talk:t}}
  if(++t.playerTries>=TRIES){close(q,t,'failed',day,'O atleta recusou após três propostas abaixo do pedido.');event(q,t,`Atleta recusou: ${name(t.player)}`,`${name(t.player)} encerrou a conversa.`);return {result:'failed',talk:t}}
  if(weekly>=target*NEAR){t.counter=r100((weekly+target)/2);event(q,t,`Contraproposta do atleta: ${name(t.player)}`,`${name(t.player)} pede ${t.counter.toLocaleString('pt-BR')} por semana. ${d.why}`);return {result:'counter',counter:t.counter,talk:t}}
  return {result:'rejected',talk:t,why:`Abaixo de 85% do pedido. ${d.why}`};
 };
 E.talkComplete=function(s,talkId){
  const {q,t}=find(s,talkId),day=fin(s.day);if(!t||t.stage!=='ready')return 'A negociação ainda não tem acordo com clube e atleta.';
  const qt=E.quote(s,t.player);if(!qt){close(q,t,'cancelled',day,'Jogador indisponível no registro.');return 'Jogador indisponível.'}
  if(t.club&&qt.team!==t.club){close(q,t,'cancelled',day,'O jogador mudou de clube durante a negociação.');return 'O jogador mudou de clube durante a negociação.'}
  const err=E.negotiate(s,t.player,t.fee||0,t.weekly,t.days);if(err)return err;
  t.stage='done';t.updated=day;event(q,t,`Contratação registrada: ${name(t.player)}`,`${name(t.player)} foi registrado no elenco.`);return '';
 };
 E.talkCancel=function(s,talkId){const {q,t}=find(s,talkId);if(!t||!open(t))return 'Nada para cancelar.';close(q,t,'cancelled',fin(s.day),'Cancelada pelo clube.');return ''};
 const baseTrain=E.train;E.train=function(s){const r=baseTrain.apply(this,arguments);if(s?.talks){tick(s);if((s.talks.events||[]).length)E.inboxSync?.(s)}return r};
 (E.inboxSources=E.inboxSources||[]).push(function(s){const q=s?.talks;if(!isObj(q)||!Array.isArray(q.events))return [];
  return q.events.map(e=>({id:'talk:'+e.id,day:fin(e.day,1),cat:'market',subject:e.subject,body:e.body,action:{page:'market',label:'Ver mercado'}}))});
})();
