/* Club coaching staff (career). Only REAL professionals from the staff base can be hired (CHATGPT-REVIEW 7361781529):
   signing goes through staff-market.js (offers, counter-offers, release fee) and lands here via E.staffInstall. There
   is no generated candidate and no invented name; a slot with no eligible professional simply stays open.
   Simulated parts are labelled: level, asking wage (game formula, never a real salary) and effects.
   Effects are explicit and verifiable in the engine:
   - coach (Treinador de desenvolvimento): weekly development rate x (1 + max(0, skill-50)/250); see E.devBoost.
   - physio (Preparador físico): after each training day, fatigue -floor((skill-40)/25) per player (0..2).
   Costs: weekly salary, signing (2 weeks, charged by staff-market.js) and severance (4 weeks); after 2 unpaid weeks
   the professional leaves. With nobody hired, game results are identical to before (multiplier 1, no fatigue change).
   Saves from earlier versions may hold generated (fictional) professionals: migration flags them as legacy, they stop
   costing wages and stop having effects at once, and the user removes them explicitly at no cost
   (E.removeLegacyStaff), so no expense is duplicated and nothing is replaced silently. */
(function(){
 'use strict';
 const E=window.NexusEngine;if(!E)return;
 const ROLES={coach:{label:'Treinador de desenvolvimento',effect:k=>`desenvolvimento semanal +${Math.round(Math.max(0,k-50)/2.5)}%`},
  physio:{label:'Preparador físico',effect:k=>{const f=Math.max(0,Math.floor((k-40)/25));return f?`−${f} de cansaço por jogador a cada dia de treino`:'sem efeito mensurável no cansaço'}}};
 const CONTRACT=180;
 const fin=(n,d=0)=>Number.isFinite(Number(n))?Number(n):d,isObj=o=>o&&typeof o==='object'&&!Array.isArray(o);
 const wageOf=k=>Math.round((800+(k-40)**2*3)/100)*100;
 const validMember=m=>isObj(m)&&typeof m.id==='string'&&ROLES[m.role]&&Number.isFinite(m.skill);
 // Active = a real professional; legacy generated members never pay or act.
 const active=m=>validMember(m)&&m.real===true&&typeof m.person==='string'&&!m.legacy;

 function migrateStaff(s){
  if(!isObj(s.staff)||s.staff.version!==1)s.staff={version:1,hired:{},market:[],period:-1,payDay:fin(s.day,1)+7,unpaid:{},seq:0};
  const q=s.staff;
  if(!isObj(q.hired))q.hired={};for(const r of Object.keys(q.hired))if(!ROLES[r]||!validMember(q.hired[r]))delete q.hired[r];
  for(const m of Object.values(q.hired))if(!active(m)){m.legacy=true;m.real=false}
  q.market=[];// no generated candidates any more (kept as an empty array for older readers)
  if(!isObj(q.unpaid))q.unpaid={};for(const [r,m] of Object.entries(q.hired))if(m.legacy)delete q.unpaid[r];
  if(!Array.isArray(q.events))q.events=[];q.events=q.events.filter(x=>isObj(x)&&typeof x.id==='string').slice(-20);q.period=fin(q.period,-1);q.payDay=fin(q.payDay,fin(s.day,1)+7);q.seq=fin(q.seq);
  return q;
 }
 function ledger(s,label,amount){const c=E.migrateCareer?E.migrateCareer(s):s.career;if(!c||!Array.isArray(c.ledger))return;c.ledger.unshift({day:s.day,label,amount});if(c.ledger.length>150)c.ledger.length=150}
 function charge(s,label,amount){if(s.sandbox)return true;if(s.money<amount)return false;s.money-=amount;const c=s.career;if(c)c.spent=fin(c.spent)+amount;ledger(s,label,-amount);return true}
 function event(q,id,day,subject,body){if(q.events.some(x=>x.id===id))return;q.events.push({id,day,subject,body});if(q.events.length>20)q.events.splice(0,q.events.length-20)}
 // Sync the inbox only when staff has something to say, so an empty staff block changes nothing.
 const syncInbox=s=>{const q=s.staff;if(E.inboxSync&&(Object.keys(q.hired||{}).length||(q.events||[]).length))E.inboxSync(s)};
 function tick(s){
  const q=migrateStaff(s);
  while(q.payDay<=fin(s.day)){
   for(const [role,m] of Object.entries(q.hired)){
    if(!active(m))continue;// legacy: no wage, no departure; removed only by the user
    if(m.until<q.payDay){delete q.hired[role];delete q.unpaid[role];s.log?.unshift(`Contrato encerrado: ${m.name} (${ROLES[role].label})`);event(q,`end:${m.id}:${m.hired}`,q.payDay,`Contrato encerrado: ${m.name}`,`O contrato de ${m.name} (${ROLES[role].label}) terminou e a função ficou vaga.`);continue}
    if(charge(s,`Comissão: ${m.name}`,m.weekly))q.unpaid[role]=0;
    else if((q.unpaid[role]=fin(q.unpaid[role])+1)>=2){delete q.hired[role];delete q.unpaid[role];s.log?.unshift(`${m.name} deixou o clube por salários atrasados`);event(q,`left:${m.id}:${m.hired}`,q.payDay,`${m.name} deixou o clube`,`${m.name} (${ROLES[role].label}) saiu após duas semanas de salário atrasado.`)}
   }
   q.payDay+=7;
  }
 }
 E.migrateStaff=migrateStaff;
 E.staffRoles=Object.fromEntries(Object.entries(ROLES).map(([k,v])=>[k,v.label]));
 E.staffEffect=(role,skill)=>ROLES[role]?ROLES[role].effect(skill):'';
 E.devBoost=function(s){const m=s?.staff?.hired?.coach;return active(m)?1+Math.max(0,m.skill-50)/250:1};
 E.staffInfo=function(s){
  const q=migrateStaff(s),dress=m=>({...m,label:ROLES[m.role].label,effect:m.legacy?'sem efeito (profissional fictício de versão anterior)':ROLES[m.role].effect(m.skill),severance:m.legacy?0:m.weekly*4});
  return {hired:Object.fromEntries(Object.entries(q.hired).map(([r,m])=>[r,dress(m)])),market:[],weekly:Object.values(q.hired).filter(active).reduce((n,m)=>n+m.weekly,0),payDay:q.payDay,unpaid:{...q.unpaid},legacy:Object.entries(q.hired).filter(([,m])=>m.legacy).map(([r])=>r)};
 };
 // Kept for compatibility with older UI code: generated candidates no longer exist.
 E.hireStaff=function(){return 'Só profissionais reais podem ser contratados: use a tela Comissão técnica.'};
 // Atomic install used by staff-market.js for real professionals: every check runs before the single charge, so a
 // failure changes nothing.
 E.staffInstall=function(s,m,cost,label,days=CONTRACT){
  const q=migrateStaff(s);if(!validMember(m)||m.real!==true||typeof m.person!=='string')return 'Só profissionais reais podem ser contratados.';
  if(q.hired[m.role])return q.hired[m.role].legacy?'A vaga está ocupada por um profissional fictício de versão anterior: remova-o (sem custo) antes.':'A função já está ocupada. Dispense o atual antes.';
  if(Object.values(q.hired).some(x=>x.id===m.id||x.person===m.person))return 'Profissional já está na sua comissão.';
  if(!charge(s,label,Math.max(0,fin(cost))))return 'Caixa insuficiente para a contratação.';
  const {legacy,...clean}=m;void legacy;
  q.hired[m.role]={...clean,hired:fin(s.day),until:fin(s.day)+Math.max(1,fin(days,CONTRACT))};q.unpaid[m.role]=0;s.log?.unshift(`Contratado: ${m.name} (${ROLES[m.role].label})`);return '';
 };
 E.staffWage=wageOf;
 // The active real professional in a slot, or null (legacy generated members never act). Used by delegation.
 E.staffActive=(s,role)=>{const m=s?.staff?.hired?.[role];return active(m)?m:null};
 E.fireStaff=function(s,role){
  const q=migrateStaff(s),m=q.hired[role];if(!m)return 'Ninguém nessa função.';
  if(m.legacy)return E.removeLegacyStaff(s,role);
  if(!charge(s,`Rescisão: ${m.name}`,m.weekly*4))return 'Caixa insuficiente para a rescisão (4 semanas de salário).';
  delete q.hired[role];delete q.unpaid[role];s.log?.unshift(`Dispensado: ${m.name}`);return '';
 };
 // Explicit, free removal of a generated professional kept from an older save.
 E.removeLegacyStaff=function(s,role){
  const q=migrateStaff(s),m=q.hired[role];if(!m||!m.legacy)return 'Nenhum profissional fictício nessa função.';
  delete q.hired[role];delete q.unpaid[role];s.log?.unshift(`Removido (fictício de versão anterior, sem custo): ${m.name}`);return '';
 };
 const baseTrain=E.train;
 E.train=function(s){
  const r=baseTrain.apply(this,arguments),m=s?.staff?.hired?.physio;
  if(active(m)){const cut=Math.max(0,Math.floor((m.skill-40)/25));if(cut)for(const id of s.roster||[]){const e=s.edits?.[id];if(e&&fin(e.fatigue)>0)e.fatigue=Math.max(0,fin(e.fatigue)-cut)}}
  if(s?.staff){tick(s);syncInbox(s)}return r;
 };
 const baseSim=E.simulate;
 E.simulate=function(s,card=false,rng){const r=baseSim.apply(this,arguments);if(!card&&s?.staff){tick(s);syncInbox(s)}return r};
 // Inbox: contract ending soon, salary late, departures, legacy members to remove. Ids are stable.
 (E.inboxSources=E.inboxSources||[]).push(function(s){
  const q=s?.staff;if(!isObj(q)||!isObj(q.hired))return [];const out=[],day=fin(s.day,1);
  for(const [role,m] of Object.entries(q.hired)){if(!validMember(m))continue;
   if(m.legacy){out.push({id:`staff-legacy:${m.id}`,day,cat:'board',fiction:true,subject:`Comissão: remover ${m.name} (fictício)`,body:`${m.name} foi gerado por uma versão anterior do jogo. A comissão agora usa só profissionais reais: ele já não recebe salário nem tem efeito. Remova-o sem custo na tela Comissão técnica para liberar a vaga.`,action:{page:'crew',label:'Abrir comissão'}});continue}
   if(fin(m.until)-day<=14&&fin(m.until)>=day)out.push({id:`staff-end:${m.id}:${m.hired}`,day,cat:'board',fiction:true,subject:`Contrato de ${m.name} termina no dia ${m.until}`,body:`${m.name} (${ROLES[role].label}) encerra o contrato em ${m.until-day} dia(s). Renove na tela Comissão técnica; sem renovação, a vaga fica aberta.`,action:{page:'crew',label:'Abrir comissão'}});
   if(fin(q.unpaid?.[role])>=1)out.push({id:`staff-unpaid:${m.id}:${q.payDay}`,day,cat:'legal',fiction:true,subject:`Salário atrasado: ${m.name}`,body:`O caixa não cobriu o salário semanal de ${m.name}. Mais uma semana sem pagamento e o profissional deixa o clube.`,action:{page:'crew',label:'Abrir comissão'}});}
  for(const e of Array.isArray(q.events)?q.events:[])out.push({id:`staff-ev:${e.id}`,day:fin(e.day,day),cat:'board',fiction:true,subject:e.subject,body:e.body,action:{page:'crew',label:'Abrir comissão'}});
  return out;
 });
})();
