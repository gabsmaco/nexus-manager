/* Career mode: will this player join THIS club? Two sources, both explained to the user:
   1) window.NEXUS_RELATIONS (relations-data.js): documented disputes with a source link;
      'litigio' blocks the signing, 'saida-conturbada' makes him ask for 20% more salary;
   2) the player's own history in YOUR save: if you released him, he is resentful for 180 days (asks 15% more at your club).
   No randomness. Pure rules over the save; absent data changes nothing. */
(function(){
 'use strict';
 const E=window.NexusEngine;if(!E||!E.negotiate)return;
 const norm=x=>String(x||'').toLowerCase().replace(/[^a-z0-9]+/g,'');
 const RESENT_DAYS=180,RESENT=.15,SOFT=.2;
 const nameOf=id=>E.P?.[id]?.name||id,teamName=id=>E.T?.[id]?.name||id||'';
 function staticRel(playerId,club){
  const list=Array.isArray(window.NEXUS_RELATIONS)?window.NEXUS_RELATIONS:[];const pn=norm(nameOf(playerId)),cn=norm(teamName(club));
  return list.find(r=>r&&norm(r.player)===pn&&(norm(r.club)===cn||norm(r.club)===norm(club)))||null;
 }
 // E.relation(save, playerId, clubId) -> {block, markup, reason, source?} | null
 E.relation=function(s,playerId,club){
  if(!s||!playerId||!club)return null;
  const r=staticRel(playerId,club);
  if(r)return r.kind==='litigio'
   ?{block:true,markup:0,kind:r.kind,reason:`Regra simulada do jogo: ${nameOf(playerId)} não negocia com ${teamName(club)} nesta carreira. Fato público: ${r.summary}`,source:r.source}
   :{block:false,markup:SOFT,kind:r.kind,reason:`Regra simulada do jogo: ${nameOf(playerId)} pede 20% a mais para fechar com ${teamName(club)}. Fato público: ${r.summary}`,source:r.source};
  const g=s.career?.grudges?.[playerId];
  if(g&&g.club===club&&Number.isFinite(g.day)&&(Number(s.day)||0)-g.day<=RESENT_DAYS)
   return {block:false,markup:RESENT,kind:'dispensado',reason:`Regra do jogo: você dispensou ${nameOf(playerId)} há ${Math.max(0,(Number(s.day)||0)-g.day)} dias; voltar custa 15% a mais.`};
  return null;
 };
 const origRelease=E.release;
 E.release=function(s,id){const club=s&&s.team,r=origRelease.apply(this,arguments);
  if(r===''&&club){s.career=s.career||{};s.career.grudges=s.career.grudges&&typeof s.career.grudges==='object'?s.career.grudges:{};s.career.grudges[id]={club,day:Number(s.day)||0,kind:'dispensado'}}
  return r};
 const origNeg=E.negotiate;
 E.negotiate=function(s,id,fee,weekly,days){const rel=E.relation(s,id,s&&s.team);
  if(rel?.block)return rel.reason;
  if(rel&&rel.markup&&!s.sandbox){const q=E.quote(s,id);if(q&&Number.isFinite(weekly)&&weekly<q.minWeekly*(1+rel.markup))return `${rel.reason} Mínimo: ${Math.ceil(q.minWeekly*(1+rel.markup)).toLocaleString('pt-BR')} por semana.`}
  return origNeg.apply(this,arguments)};
 if(E.talkStart){const o=E.talkStart;E.talkStart=function(s,id){const rel=E.relation(s,id,s&&s.team);if(rel?.block)return {error:rel.reason};return o.apply(this,arguments)}}
 if(E.talkDemand){const o=E.talkDemand;E.talkDemand=function(s,talkId,days){const d=o.apply(this,arguments);if(!d)return d;
  const t=(s.talks?.list||[]).find(x=>x.id===talkId),rel=t&&E.relation(s,t.player,s.team);
  if(!rel||!rel.markup)return d;const w=Math.round(d.weekly*(1+rel.markup)/100)*100;return {...d,weekly:w,why:d.why+' '+rel.reason}}}
})();
