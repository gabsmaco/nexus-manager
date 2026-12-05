// Academy squad (CHATGPT-REVIEW 7362840088, P1). Wraps the public NexusEngine API; no engine core change.
// - The Academy of a club comes only from a DOCUMENTED organisation link (NexusLeagues.academyOf, team-org-data.js).
// - Call-up: a player whose club is that Academy joins the main roster with no transfer fee (SIMULATED rule for squads
//   of the same organisation, labelled in the interface), the reference weekly wage and a 180-day contract.
// - Send-down: only a player who came up from that Academy goes back; contract ends without severance (simulated).
// - Save: s.academy={version:1,history:[{day,id,from,dir}]} (last 50), migrated idempotently from any old or broken value.
(function(g){
 const E=g.NexusEngine;if(!E||E.academyInfo)return;
 const LINEUP=['top','jungle','mid','adc','sup'],isObj=o=>o&&typeof o==='object'&&!Array.isArray(o);
 function migrateAcademy(s){
  if(!isObj(s.academy)||s.academy.version!==1)s.academy={version:1,history:[]};
  if(!Array.isArray(s.academy.history))s.academy.history=[];
  s.academy.history=s.academy.history.filter(x=>isObj(x)&&typeof x.id==='string'&&typeof x.from==='string'&&(x.dir==='up'||x.dir==='down')&&Number.isFinite(x.day)).slice(0,50);
  return s.academy;
 }
 const links=s=>g.NexusLeagues?.academyOf?.(s.team)||[];
 const D=()=>g.NEXUS_DATA||g.NEXUS_REAL||{players:[]};
 function upFrom(s,id){const h=migrateAcademy(s).history.find(x=>x.id===id);return h&&h.dir==='up'?h.from:null}
 E.migrateAcademy=migrateAcademy;
 E.academyInfo=function(s){
  migrateAcademy(s);const acs=links(s);
  const players=acs.flatMap(a=>D().players.filter(p=>LINEUP.includes(p.role)&&!s.roster.includes(p.id)&&E.clubOf(s,p.id)===a).map(p=>{const q=E.quote(s,p.id);return {id:p.id,name:p.name,role:p.role,academy:a,overall:E.player(s,p.id)?.overall??null,weekly:q?q.weekly:null}}))
   .sort((a,b)=>(b.overall??0)-(a.overall??0)||a.name.localeCompare(b.name));
  const promoted=s.roster.filter(id=>upFrom(s,id));
  return {academies:acs,players,promoted,history:s.academy.history.slice(0,10)};
 };
 E.academyCallUp=function(s,id){
  migrateAcademy(s);const acs=links(s);if(!acs.length)return 'Seu clube não tem Academy com vínculo documentado.';
  const p=D().players.find(x=>x.id===id);if(!p||!LINEUP.includes(p.role))return 'Jogador indisponível.';
  if(s.roster.includes(id))return 'Jogador já está no elenco principal.';
  const from=E.clubOf(s,id);if(!acs.includes(from))return 'Jogador não pertence à Academy do clube.';
  const q=E.quote(s,id);if(!q)return 'Jogador indisponível.';
  const c=E.migrateCareer(s);if(!s.sandbox&&c.debt>0)return 'Quite a dívida salarial antes de chamar jogadores.';
  // validated: apply atomically
  c.ownership[id]=s.team;c.contracts[id]={until:s.day+180,weekly:q.weekly,signed:s.day};s.roster.push(id);
  s.edits=s.edits||{};s.edits[id]={...(s.edits[id]||{}),morale:80,fatigue:0};
  if(!s.lineup[p.role])E.assign(s,id);
  s.academy.history.unshift({day:s.day,id,from,dir:'up'});s.academy.history.length=Math.min(50,s.academy.history.length);
  s.log.unshift('Academy: '+p.name+' chamado para o elenco principal');return '';
 };
 E.academySendDown=function(s,id){
  migrateAcademy(s);const from=upFrom(s,id);if(!from||!s.roster.includes(id))return 'Só jogadores chamados da Academy podem voltar para ela.';
  if(!links(s).includes(from))return 'O vínculo com a Academy não está mais documentado.';
  const c=E.migrateCareer(s),p=D().players.find(x=>x.id===id);
  s.roster=s.roster.filter(x=>x!==id);for(const r of Object.keys(s.lineup||{}))if(s.lineup[r]===id)delete s.lineup[r];
  delete c.contracts[id];c.ownership[id]=from;
  s.academy.history.unshift({day:s.day,id,from,dir:'down'});s.academy.history.length=Math.min(50,s.academy.history.length);
  s.log.unshift('Academy: '+(p?.name||id)+' voltou para '+from);return '';
 };
 const init=E.initial;E.initial=function(...a){const s=init.apply(this,a);migrateAcademy(s);return s};
})(typeof window!=='undefined'?window:globalThis);
