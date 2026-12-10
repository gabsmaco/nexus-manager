/* Staff market, step 4 (ROADMAP): offers to real professionals from the staff base (NexusStaff), inside the user's
   career only. Everything here is simulated and labelled: asking wages come from the game's formula (never a real
   salary), the release fee is a simulated compensation to the current club, rival interest is a simulated event (no invented person).
   Rules:
   - LIVRE_CONFIRMADO: direct offer to the professional;
   - EMPREGADO (even unverified): the club must be compensated (release fee) and the professional accept the wage;
   - DESCONHECIDO, RUMOR, APOSENTADO: no offer. Missing information never means "free".
   Decision is deterministic: wage >= ask and fee >= release -> signed atomically through E.staffInstall; within 85%
   -> one counter-offer at the asking terms; below -> refused, with a 7-day wait before a new offer to the same person.
   Hires occupy the staff.js slots (coach or physio), so payroll, contract end and effects are the
   ones in staff.js. Renewal keeps the slot and needs a wage at least equal to the current ask. */
(function(){
 'use strict';
 const E=window.NexusEngine;if(!E||!E.staffInstall)return;
 const PERIOD=28,WAIT=7,DAYS=[90,180,360];
 const fin=(n,d=0)=>Number.isFinite(Number(n))?Number(n):d,isObj=o=>o&&typeof o==='object'&&!Array.isArray(o);
 function unit(t){let h=2166136261;for(let i=0;i<t.length;i++){h^=t.charCodeAt(i);h=Math.imul(h,16777619)}h^=h>>>13;h=Math.imul(h,1274126177);return ((h^(h>>>16))>>>0)/4294967296}
 const N=()=>window.NexusStaff;
 function migrate(s){
  if(!isObj(s.staffDeals)||s.staffDeals.version!==1)s.staffDeals={version:1,offers:{}};
  const d=s.staffDeals;if(!isObj(d.offers))d.offers={};
  for(const [k,o] of Object.entries(d.offers))if(!isObj(o)||!['recusada','contraproposta'].includes(o.status)||!Number.isFinite(o.day))delete d.offers[k];
  return d;
 }
 const hiredReal=s=>Object.values(s.staff?.hired||{}).filter(m=>isObj(m)&&m.real);
 // Game slot and level for a real person: performance staff act as the physio, everyone else as the development coach.
 function terms(s,pid){
  const S=N(),p=S&&S.byId(pid);if(!p)return {ok:false,reason:'Profissional não encontrado na base.'};
  const a=S.attributes(p);if(!a)return {ok:false,reason:'Histórico insuficiente.'};
  const role=(p.roles||[]).every(r=>r==='performance')?'physio':'coach';
  const v=a.values,skill=Math.max(1,Math.min(100,Math.round(role==='physio'?v.training:(v.training*2+v.management+v.draft)/4)));
  const period=Math.floor(fin(s.day)/PERIOD),rival=unit(['rival',s.team,period,pid].join(':'))<0.25;
  const ask=Math.round(E.staffWage(skill)*(rival?1.15:1)/100)*100;
  const release=p.status==='EMPREGADO'?ask*8:0;
  const base={pid,nick:p.nick,status:p.status,team:p.team||null,role,label:E.staffRoles[role],skill,ask,release,rival,signing:ask*2,effect:E.staffEffect(role,skill)};
  if(hiredReal(s).some(m=>S.byId(m.person)===p))return {...base,ok:false,reason:'Já está na sua comissão.'};
  if(!['LIVRE_CONFIRMADO','EMPREGADO'].includes(p.status))return {...base,ok:false,reason:p.status==='DESCONHECIDO'?'Situação desconhecida: sem informação não significa livre, então não há proposta.':'Situação não permite proposta.'};
  const o=migrate(s).offers[pid];
  if(o&&o.status==='recusada'&&fin(s.day)-o.day<WAIT)return {...base,ok:false,reason:`Proposta recusada recentemente; nova proposta a partir do dia ${o.day+WAIT}.`,offer:o};
  return {...base,ok:true,offer:o||null};
 }
 function offer(s,pid,{weekly,fee=0,days=180}={}){
  const t=terms(s,pid);if(!t.ok)return {status:'erro',msg:t.reason};
  weekly=fin(weekly,NaN);fee=fin(fee,NaN);days=fin(days,NaN);
  if(!(weekly>0)||!(fee>=0)||!DAYS.includes(days))return {status:'erro',msg:'Proposta inválida.'};
  const d=migrate(s);
  if(weekly>=t.ask&&fee>=t.release){
   const m={id:'real:'+pid,person:pid,role:t.role,name:t.nick,skill:t.skill,weekly:Math.round(weekly),real:true,fee:Math.round(fee)};
   const err=E.staffInstall(s,m,Math.round(fee)+Math.round(weekly)*2,`Comissão (real, simulado): ${t.nick}`,days);
   if(err)return {status:'erro',msg:err};
   delete d.offers[pid];return {status:'aceita',msg:`${t.nick} aceitou. Contrato de ${days} dias na sua carreira.`};
  }
  if(weekly>=t.ask*0.85&&fee>=t.release*0.85){d.offers[pid]={status:'contraproposta',day:fin(s.day),weekly:t.ask,fee:t.release};return {status:'contraproposta',msg:`Contraproposta: R$ ${t.ask.toLocaleString('pt-BR')}/sem${t.release?' e liberação de R$ '+t.release.toLocaleString('pt-BR'):''}.`,counter:{weekly:t.ask,fee:t.release}}}
  d.offers[pid]={status:'recusada',day:fin(s.day)};return {status:'recusada',msg:'Proposta recusada.'};
 }
 function renew(s,role,{weekly,days=180}={}){
  const m=s.staff?.hired?.[role];if(!isObj(m))return 'Ninguém nessa função.';
  weekly=fin(weekly,NaN);days=fin(days,NaN);if(!(weekly>0)||!DAYS.includes(days))return 'Proposta inválida.';
  const ask=E.staffWage(m.skill);if(weekly<ask)return `Renovação recusada: pede ao menos ${ask}/sem.`;
  m.weekly=Math.round(weekly);m.until=Math.max(fin(m.until),fin(s.day))+days;s.log?.unshift(`Renovado: ${m.name} até o dia ${m.until}`);return '';
 }
 // Step 6: promote a player of the user's squad to development coach (same real person, simulated coaching level).
 // Eligible with at least 100 documented competitive games; the player contract ends by mutual agreement (no
 // severance) and the coach slot must be open. All checks run before any change.
 const MIN_GAMES=100;
 function promoteTerms(s,id){
  const p=E.player(s,id);if(!p||!(s.roster||[]).includes(id))return {ok:false,reason:'Jogador não está no seu elenco.'};
  const games=fin(p.career?.games,0),skill=Math.max(1,Math.min(100,Math.round(35+Math.min(30,games/20)+(fin(p.overall,60)-60)/2)));
  const base={id,name:p.name,games,skill,role:'coach',label:E.staffRoles.coach,ask:E.staffWage(skill),effect:E.staffEffect('coach',skill)};
  if(games<MIN_GAMES)return {...base,ok:false,reason:`Precisa de pelo menos ${MIN_GAMES} jogos competitivos documentados (tem ${games}).`};
  const q=E.migrateStaff(s);if(q.hired.coach)return {...base,ok:false,reason:'A vaga de treinador de desenvolvimento está ocupada.'};
  if(Object.values(q.hired).some(m=>m.person==='player:'+id))return {...base,ok:false,reason:'Já está na sua comissão.'};
  return {...base,ok:true};
 }
 function promote(s,id,days=360){
  const t=promoteTerms(s,id);if(!t.ok)return t.reason;days=fin(days,NaN);if(!DAYS.includes(days))return 'Prazo inválido.';
  const ct=s.career?.contracts?.[id],prev=ct?ct.until:undefined;if(ct)ct.until=fin(s.day);// mutual agreement: no severance
  const err=E.release(s,id);if(err){if(ct)ct.until=prev;return err}
  const m={id:'real:player:'+id,person:'player:'+id,formerPlayer:id,role:'coach',name:t.name,skill:t.skill,weekly:t.ask,real:true};
  return E.staffInstall(s,m,0,`Promoção a treinador: ${t.name}`,days);
 }
 E.staffPromoteTerms=promoteTerms;E.staffPromote=promote;E.staffPromoteMin=MIN_GAMES;
 E.migrateStaffDeals=migrate;E.staffTerms=terms;E.staffOffer=offer;E.staffRenew=renew;E.staffDays=DAYS.slice();
})();
