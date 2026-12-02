/* Hireable technical staff. Candidates are fictional (generated, labeled as such) and deterministic per save and
   period. Effects are explicit and verifiable in the engine:
   - coach (Treinador de desenvolvimento): weekly development rate x (1 + max(0, skill-50)/250); see E.devBoost.
   - physio (Preparador físico): after each training day, fatigue -floor((skill-40)/25) per player (0..2).
   Costs: weekly salary, signing fee (2 weeks) and severance (4 weeks); 180-day contracts; after 2 unpaid weeks the
   professional leaves. With nobody hired, game results are identical to before (multiplier 1, no fatigue change). */
(function(){
 'use strict';
 const E=window.NexusEngine;if(!E)return;
 const ROLES={coach:{label:'Treinador de desenvolvimento',effect:k=>`desenvolvimento semanal +${Math.round(Math.max(0,k-50)/2.5)}%`},
  physio:{label:'Preparador físico',effect:k=>{const f=Math.max(0,Math.floor((k-40)/25));return f?`−${f} de cansaço por jogador a cada dia de treino`:'sem efeito mensurável no cansaço'}}};
 const PERIOD=28,PER_ROLE=3,CONTRACT=180,FIRST=['Ana','Bruno','Carla','Diego','Elisa','Felipe','Gabriela','Heitor','Isabela','João','Larissa','Marcos','Natália','Otávio','Paula','Rafael','Sofia','Tiago','Vitória','Yuri'];
 const LAST=['Albuquerque','Barreto','Cardoso','Duarte','Esteves','Fontes','Guimarães','Holanda','Igarashi','Junqueira','Lacerda','Moura','Nogueira','Pacheco','Quintela','Rezende','Siqueira','Teixeira','Valadares','Xavier'];
 const fin=(n,d=0)=>Number.isFinite(Number(n))?Number(n):d,isObj=o=>o&&typeof o==='object'&&!Array.isArray(o);
 function unit(t){let h=2166136261;for(let i=0;i<t.length;i++){h^=t.charCodeAt(i);h=Math.imul(h,16777619)}h^=h>>>13;h=Math.imul(h,1274126177);return ((h^(h>>>16))>>>0)/4294967296}
 const wageOf=k=>Math.round((800+(k-40)**2*3)/100)*100;
 const validMember=m=>isObj(m)&&typeof m.id==='string'&&ROLES[m.role]&&Number.isFinite(m.skill);

 function migrateStaff(s){
  if(!isObj(s.staff)||s.staff.version!==1)s.staff={version:1,hired:{},market:[],period:-1,payDay:fin(s.day,1)+7,unpaid:{},seq:0};
  const q=s.staff;
  if(!isObj(q.hired))q.hired={};for(const r of Object.keys(q.hired))if(!ROLES[r]||!validMember(q.hired[r]))delete q.hired[r];
  if(!Array.isArray(q.market))q.market=[];q.market=q.market.filter(validMember);
  if(!isObj(q.unpaid))q.unpaid={};if(!Array.isArray(q.events))q.events=[];q.events=q.events.filter(x=>isObj(x)&&typeof x.id==='string').slice(-20);q.period=fin(q.period,-1);q.payDay=fin(q.payDay,fin(s.day,1)+7);q.seq=fin(q.seq);
  return q;
 }
 function refreshMarket(s){
  const q=migrateStaff(s),period=Math.floor(fin(s.day)/PERIOD);if(q.period===period)return q;
  q.period=period;q.market=[];
  for(const role of Object.keys(ROLES))for(let i=0;i<PER_ROLE;i++){
   const u=k=>unit(['staff',s.team,period,role,i,k].join(':'));
   const skill=Math.round(45+u('skill')*50),name=FIRST[Math.floor(u('first')*FIRST.length)]+' '+LAST[Math.floor(u('last')*LAST.length)];
   q.market.push({id:`st-${period}-${role}-${i}`,role,name,skill,weekly:wageOf(skill),fictional:true});
  }
  const taken=new Set(Object.values(q.hired).map(m=>m.id));q.market=q.market.filter(m=>!taken.has(m.id));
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
    if(m.until<q.payDay){delete q.hired[role];delete q.unpaid[role];s.log?.unshift(`Contrato encerrado: ${m.name} (${ROLES[role].label})`);event(q,`end:${m.id}:${m.hired}`,q.payDay,`Contrato encerrado: ${m.name}`,`O contrato de ${m.name} (${ROLES[role].label}, profissional fictício) terminou e a função ficou vaga.`);continue}
    if(charge(s,`Comissão: ${m.name}`,m.weekly))q.unpaid[role]=0;
    else if((q.unpaid[role]=fin(q.unpaid[role])+1)>=2){delete q.hired[role];delete q.unpaid[role];s.log?.unshift(`${m.name} deixou o clube por salários atrasados`);event(q,`left:${m.id}:${m.hired}`,q.payDay,`${m.name} deixou o clube`,`${m.name} (${ROLES[role].label}, profissional fictício) saiu após duas semanas de salário atrasado.`)}
   }
   q.payDay+=7;
  }
 }
 E.migrateStaff=migrateStaff;
 E.staffRoles=Object.fromEntries(Object.entries(ROLES).map(([k,v])=>[k,v.label]));
 E.staffEffect=(role,skill)=>ROLES[role]?ROLES[role].effect(skill):'';
 E.devBoost=function(s){const m=s?.staff?.hired?.coach;return validMember(m)?1+Math.max(0,m.skill-50)/250:1};
 E.staffInfo=function(s){
  const q=refreshMarket(s),dress=m=>({...m,label:ROLES[m.role].label,effect:ROLES[m.role].effect(m.skill),fee:m.weekly*2,severance:m.weekly*4});
  return {hired:Object.fromEntries(Object.entries(q.hired).map(([r,m])=>[r,dress(m)])),market:q.market.map(dress),weekly:Object.values(q.hired).reduce((n,m)=>n+m.weekly,0),nextRefresh:(q.period+1)*PERIOD,payDay:q.payDay,unpaid:{...q.unpaid}};
 };
 E.hireStaff=function(s,id){
  const q=refreshMarket(s),i=q.market.findIndex(m=>m.id===id);if(i<0)return 'Profissional indisponível.';
  const m=q.market[i];if(q.hired[m.role])return 'A função já está ocupada. Dispense o atual antes.';
  if(!charge(s,`Contratação: ${m.name}`,m.weekly*2))return 'Caixa insuficiente para as luvas (2 semanas de salário).';
  q.market.splice(i,1);q.hired[m.role]={...m,hired:fin(s.day),until:fin(s.day)+CONTRACT};q.unpaid[m.role]=0;s.log?.unshift(`Contratado: ${m.name} (${ROLES[m.role].label})`);return '';
 };
 // Atomic install used by staff-market.js for real professionals: every check runs before the single charge, so a
 // failure changes nothing. The member then follows the same payroll, contract end and effects as anyone else.
 E.staffInstall=function(s,m,cost,label,days=CONTRACT){
  const q=migrateStaff(s);if(!validMember(m))return 'Profissional inválido.';
  if(q.hired[m.role])return 'A função já está ocupada. Dispense o atual antes.';
  if(Object.values(q.hired).some(x=>x.id===m.id))return 'Profissional já está na sua comissão.';
  if(!charge(s,label,Math.max(0,fin(cost))))return 'Caixa insuficiente para a contratação.';
  q.hired[m.role]={...m,hired:fin(s.day),until:fin(s.day)+Math.max(1,fin(days,CONTRACT))};q.unpaid[m.role]=0;s.log?.unshift(`Contratado: ${m.name} (${ROLES[m.role].label})`);return '';
 };
 E.staffWage=wageOf;
 E.fireStaff=function(s,role){
  const q=migrateStaff(s),m=q.hired[role];if(!m)return 'Ninguém nessa função.';
  if(!charge(s,`Rescisão: ${m.name}`,m.weekly*4))return 'Caixa insuficiente para a rescisão (4 semanas de salário).';
  delete q.hired[role];delete q.unpaid[role];s.log?.unshift(`Dispensado: ${m.name}`);return '';
 };
 const baseTrain=E.train;
 E.train=function(s){
  const r=baseTrain.apply(this,arguments),m=s?.staff?.hired?.physio;
  if(validMember(m)){const cut=Math.max(0,Math.floor((m.skill-40)/25));if(cut)for(const id of s.roster||[]){const e=s.edits?.[id];if(e&&fin(e.fatigue)>0)e.fatigue=Math.max(0,fin(e.fatigue)-cut)}}
  if(s?.staff){tick(s);syncInbox(s)}return r;
 };
 const baseSim=E.simulate;
 E.simulate=function(s,card=false,rng){const r=baseSim.apply(this,arguments);if(!card&&s?.staff){tick(s);syncInbox(s)}return r};
 // Inbox: contract ending soon, salary late, departures. Ids are stable per contract and pay week.
 (E.inboxSources=E.inboxSources||[]).push(function(s){
  const q=s?.staff;if(!isObj(q)||!isObj(q.hired))return [];const out=[],day=fin(s.day,1);
  for(const [role,m] of Object.entries(q.hired)){if(!validMember(m))continue;
   if(fin(m.until)-day<=14&&fin(m.until)>=day)out.push({id:`staff-end:${m.id}:${m.hired}`,day,cat:'board',fiction:true,subject:`Contrato de ${m.name} termina no dia ${m.until}`,body:`${m.name} (${ROLES[role].label}, profissional fictício) encerra o contrato em ${m.until-day} dia(s). Sem renovação automática: contrate outro profissional na tela Simulação quando a vaga abrir.`,action:{page:'staff',label:'Ver comissão'}});
   if(fin(q.unpaid?.[role])>=1)out.push({id:`staff-unpaid:${m.id}:${q.payDay}`,day,cat:'legal',fiction:true,subject:`Salário atrasado: ${m.name}`,body:`O caixa não cobriu o salário semanal de ${m.name}. Mais uma semana sem pagamento e o profissional deixa o clube.`,action:{page:'staff',label:'Ver comissão'}});}
  for(const e of Array.isArray(q.events)?q.events:[])out.push({id:`staff-ev:${e.id}`,day:fin(e.day,day),cat:'board',fiction:true,subject:e.subject,body:e.body,action:{page:'staff',label:'Ver comissão'}});
  return out;
 });
})();
