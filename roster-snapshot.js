/* NEXUS — dated roster snapshot (task elenco-0-dados, CHATGPT-REVIEW 7399543277).
   Which players were documented at a club on a given day, from the dated stints in player.history (Leaguepedia,
   CC BY-SA 3.0, collected with the catalogue). Pure and read-only: nothing is inferred or filled in. A position with no
   documented player stays null and is reported as a coverage gap. Labelled as a historical snapshot of that day, never
   as a future (2027) roster. */
(function(g){
 'use strict';
 const ROLES=['top','jungle','mid','adc','sup'];
 const isDay=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d);
 // stint covering `day`: from <= day < to (to null = still open at collection time)
 function teamAt(p,day){const h=Array.isArray(p?.history)?p.history:[];const s=h.find(x=>x&&isDay(x.from)&&x.from<=day&&(!x.to||(isDay(x.to)&&x.to>day)));return s?s.team:null}
 // at(players, teamIds, day) -> {day, label, teams:{id:{lineup:{role:id|null}, extra:[ids], gaps:[roles]}}, complete, incomplete}
 function at(players,teamIds,day){
  if(!isDay(day))return {error:'data inválida'};
  const want=new Set(teamIds||[]),by={};for(const id of want)by[id]=[];
  for(const p of players||[]){if(!p||p.inactive)continue;const t=teamAt(p,day);if(t&&want.has(t))by[t].push(p)}
  const teams={};let complete=0;
  for(const id of want){
   // more than one documented player per role (substitutes): the first by id is the starter, deterministic; others kept
   const ps=by[id].slice().sort((a,b)=>String(a.id)<String(b.id)?-1:1),lineup={},extra=[];
   for(const p of ps){if(ROLES.includes(p.role)&&!lineup[p.role])lineup[p.role]=p.id;else extra.push(p.id)}
   for(const r of ROLES)lineup[r]=lineup[r]||null;
   const gaps=ROLES.filter(r=>!lineup[r]);if(!gaps.length)complete++;
   teams[id]={lineup,extra,gaps};
  }
  return {day,label:'Elenco documentado em '+day.split('-').reverse().join('/')+' (snapshot histórico, Leaguepedia)',teams,complete,incomplete:want.size-complete};
 }
 g.NexusRosterSnapshot={ROLES,teamAt,at};
})(typeof window!=='undefined'?window:globalThis);
