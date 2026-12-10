/* Delegation and long simulation. Training is never mandatory: each area can be handled by the coach
   (manual) or delegated to the staff, which follows the same public engine actions a player would use.
   E.advance runs real calendar steps (training day, lineup, draft, match, season turn), never date skips,
   so a fast run gives exactly the same result as doing the same decisions by hand with the same rng. */
(function(g){
 'use strict';
 const E=g.NexusEngine;if(!E)return;
 const AREAS={training:'Treino',lineup:'Escalação'};
 const STOPS={choices:'Mensagem que pede resposta',sponsor:'Nova proposta de patrocínio',playoffs:'Início dos playoffs',seasonEnd:'Fim da temporada',error:'Erro do motor'};
 const isObj=x=>x&&typeof x==='object'&&!Array.isArray(x);
 function migrateDelegation(s){
  if(!isObj(s.delegation)||s.delegation.version!==1)s.delegation={version:1,areas:{},stopOn:{}};
  const q=s.delegation;if(!isObj(q.areas))q.areas={};if(!isObj(q.stopOn))q.stopOn={};
  for(const a of Object.keys(AREAS))q.areas[a]=q.areas[a]==='staff'?'staff':'manual';
  for(const k of Object.keys(q.areas))if(!AREAS[k])delete q.areas[k];
  for(const k of ['choices','sponsor','playoffs','seasonEnd'])q.stopOn[k]=q.stopOn[k]!==false;
  for(const k of Object.keys(q.stopOn))if(!STOPS[k])delete q.stopOn[k];
  return q;
 }
 // Staff training rule (explained to the user): rest a tired squad, fix weak role familiarity, else mechanics.
 // Thresholds without a hired coach: rest at average fatigue 55, role training below 80% familiarity (unchanged).
 // With an active real development coach (staff step 5), the simulated level sets them deterministically: every 5
 // points above 50 rests one point earlier and raises the familiarity bar one point (bounded 45-60 and 75-90).
 function thresholds(s){
  const c=E.staffActive?E.staffActive(s,'coach'):null;if(!c)return {rest:55,prof:80,by:null};
  const k=Math.round((c.skill-50)/5);return {rest:Math.max(45,Math.min(60,55-k)),prof:Math.max(75,Math.min(90,80+k)),by:c.name};
 }
 function staffFocus(s){
  const t=thresholds(s),who=t.by?`Decisão de ${t.by}: `:'';
  const ps=E.lineup(s).map(x=>x[1]).filter(Boolean);if(!ps.length)return {focus:'mechanics',reason:who+'Elenco incompleto: treino de mecânica.',by:t.by};
  const fat=ps.reduce((n,p)=>n+(p.fatigue||0),0)/ps.length;
  if(fat>=t.rest)return {focus:'rest',reason:who+`Cansaço médio ${Math.round(fat)}: descanso.`,by:t.by};
  const weak=ps.find(p=>Number.isFinite(p.prof)&&p.prof<t.prof);
  if(weak)return {focus:'role',reason:who+`${weak.name} com ${Math.round(weak.prof)}% de familiaridade na posição: treino de posição.`,by:t.by};
  return {focus:'mechanics',reason:who+'Elenco descansado e adaptado: treino de mecânica.',by:t.by};
 }
 // One calendar step: delegated training day, lineup, draft, match. Returns the match result or an error.
 function step(s,rng){
  const q=migrateDelegation(s);let focus=null;
  if(q.areas.training==='staff'){focus=staffFocus(s);s.training=focus.focus;E.train(s)}
  if(q.areas.lineup==='staff'||E.lineup(s).length<5)E.autoLine(s);
  if(E.lineup(s).length<5)return {error:'Escalação incompleta: contrate jogadores para as posições vazias.'};
  if(!E.draft(s))return {error:'Não foi possível montar o draft.'};
  const r=E.simulate(s,false,rng);
  return r&&r.error?{error:r.error}:{result:r,focus};
 }
 // Stop checks read raw state only: E.inbox()/E.sponsorInfo() sync or refresh, and a check must never change
 // the save (otherwise watching a run would change its result).
 const choicesPending=s=>(Array.isArray(s.inbox?.items)?s.inbox.items:[]).filter(m=>m&&Array.isArray(m.choices)&&m.choices.length&&!m.resolved&&!m.archived).length;
 const offers=s=>(Array.isArray(s.sponsors?.offers)?s.sponsors.offers:[]).map(o=>o&&o.id);
 const PLAN={match:{matches:1},week:{days:7},month:{days:30},season:{season:1}};
 // plan: {mode:'match'|'week'|'month'|'season'|'years', years, untilDay, maxMatches}
 // Stepper: each tick() runs at most one match, so a UI can show progress, pause and cancel between
 // ticks. E.advance is just ticks in a loop; both paths execute the same code.
 E.advanceStepper=function(s,plan={},rng=Math.random){
  const q=migrateDelegation(s),mode=plan.mode||'match',p=PLAN[mode]||{};
  const start={day:s.day,season:E.seasonInfo(s).number};
  const years=mode==='years'?Math.max(1,Math.min(20,plan.years|0||1)):0;
  const untilDay=Number.isFinite(plan.untilDay)?plan.untilDay:p.days?start.day+p.days:Infinity;
  const max=Math.min(plan.maxMatches||4000,mode==='match'?1:4000);
  const out={played:0,wins:0,losses:0,seasons:0,stopped:null,detail:'',log:[],startDay:start.day,mode,years};
  let seenChoices=choicesPending(s),seenOffers=new Set(offers(s)),phase=E.seasonInfo(s).phase;
  const finish=why=>{out.stopped=why;out.days=s.day-start.day;out.reason=why==='done'?'Período concluído':why==='cancelled'?'Cancelado pelo técnico':why==='draft'?'Draft alternado em andamento':STOPS[why]||why;return true};
  function tick(){
   if(out.stopped)return true;
   if(out.played>=max)return finish('done');
   let info=E.seasonInfo(s);
   if(info.finished){
    // Only a multi-year run turns the season by itself; any other run stops at the end of the season.
    if(mode!=='years')return finish('seasonEnd');
    const err=E.newSeason(s);if(err){out.detail=err;return finish('error')}
    out.seasons++;if(out.seasons>=years)return finish('done');
    info=E.seasonInfo(s);phase=info.phase;
   }
   if(s.day>=untilDay)return finish('done');
   const r=step(s,rng);
   if(r.error){out.detail=r.error;return finish(/draft alternado/i.test(r.error)?'draft':'error')}// P1-16: an open interactive draft is not an engine error; it stops with its own reason and a way back to the draft
   out.played++;r.result.win?out.wins++:out.losses++;
   out.log.push(`Dia ${s.day} · ${r.result.win?'Vitória':'Derrota'} ${r.result.kills}×${r.result.enemy} contra ${E.T?.[r.result.opponent||'']?.name||r.result.opponent||'adversário'}${r.focus?' · treino: '+({rest:'descanso',role:'posição',mechanics:'mecânica'}[r.focus.focus]||r.focus.focus):''}`);
   if(out.log.length>60)out.log.shift();
   info=E.seasonInfo(s);
   if(mode==='years'&&info.finished)return false;
   if(q.stopOn.playoffs&&phase!=='playoffs'&&info.phase==='playoffs'&&mode!=='years')return finish('playoffs');
   phase=info.phase;
   if(q.stopOn.choices&&mode!=='match'){const c=choicesPending(s);if(c>seenChoices)return finish('choices');seenChoices=c}
   if(q.stopOn.sponsor&&mode!=='match'&&mode!=='years'){const o=offers(s);if(o.some(id=>!seenOffers.has(id)))return finish('sponsor');seenOffers=new Set(o)}
   if(mode==='match')return finish('done');
   return false;
  }
  return {tick,cancel:()=>finish('cancelled'),state:()=>out,
   // Rough progress for the UI (0..1): days for week/month, seasons for multi-year, rounds for a season.
   progress:()=>{const i=E.seasonInfo(s);if(out.stopped)return 1;if(Number.isFinite(untilDay))return Math.min(1,(s.day-start.day)/(untilDay-start.day));
    if(mode==='years')return Math.min(1,(out.seasons+(i.round-1)/Math.max(1,i.total)*.9)/years);if(mode==='season')return Math.min(1,(i.round-1)/Math.max(1,i.total));return 0}};
 };
 E.advance=function(s,plan={},rng=Math.random){const st=E.advanceStepper(s,plan,rng);while(!st.tick());return st.state()};
 E.migrateDelegation=migrateDelegation;E.staffFocus=staffFocus;E.staffThresholds=thresholds;E.delegationAreas=AREAS;E.delegationStops=STOPS;
 E.delegate=function(s,area,mode){const q=migrateDelegation(s);if(!AREAS[area]||!['manual','staff'].includes(mode))return false;q.areas[area]=mode;return true};
 E.setStop=function(s,key,on){const q=migrateDelegation(s);if(!(key in q.stopOn))return false;q.stopOn[key]=!!on;return true};
})(typeof window==='undefined'?globalThis:window);
