// League participation, versioned by league and season (CHATGPT-REVIEW 7362840088, P1 competitive integrity).
// Before this, the season builder took the first seven teams of the user's region in ALPHABETICAL order, so Tier 2,
// Academy or amateur squads (e.g. Juventus Gaming White, documented in CELOL Série A / Liga Galáctica Série B 2026)
// could appear in the "CBLOL". Now:
// - a team listed as a documented participant of the region's Tier 1 league plays only against other listed teams;
// - any other team of that region plays in a clearly labelled SIMULATED access division (never promoted to Tier 1
//   automatically, Academy squads included);
// - regions without data keep the previous behaviour (pick() returns null).
// The 2027 CBLOL lineup is not officially confirmed (promotion tournament and invited slot pending), so the simulated
// 2027 season uses the last DOCUMENTED season (2026, Leaguepedia TournamentRosters) and says so. Never inferred.
(function(root){
 const LEAGUES={
  CBLOL:{region:'Brazil',tier:1,name:'CBLOL',seasons:{
   // Regular splits only (event-data.js, collected 2026-12-03). The earlier list of 12 also had the guests of two
   // showmatches (CNB Legends, PaiN Legends, Ilha das Lendas, Sucata): they were never CBLOL participants.
   '2026':{status:'NAO_VERIFICADO',teams:['FURIA','Fluxo W7M','LOUD','Leviatan','LØS','RED Canids','Vivo Keyd Stars','paiN Gaming'],
    source:{name:'Leaguepedia, TournamentRosters (CBLOL/2026 Season/Split 1 e Split 2), CC BY-SA 3.0',url:'https://lol.fandom.com/wiki/CBLOL/2026_Season/Split_2',published:'2026-12-03'}},
   // Not official: rosters registered on Leaguepedia for the 2027 Cup and the promotion tournament participants, with
   // no result. PENDENTE seasons are kept for display and never used to build a season.
   '2027':{status:'PENDENTE',teams:['FURIA','Fluxo W7M','LOUD','Leviatan','LØS','RED Canids','Vivo Keyd Stars','paiN Gaming'],
    promotion:['9z Globant','Estral Esports','Golden Lions','KaBuM! Ilha das Lendas','LØS'],
    source:{name:'Leaguepedia, TournamentRosters (CBLOL/2027 Season/Cup e Promotion), CC BY-SA 3.0',url:'https://lol.fandom.com/wiki/CBLOL/2027_Season/Promotion',published:'2026-12-03'}}}},
  // Other Tier 1 leagues: teams of the LAST REGULAR stage of 2026 (event-data.js, request 2, collected 2026-12-03),
  // names exactly as on Leaguepedia. Names missing from the catalogue are reported as absent, never matched by guess.
  LCK:season('Korea','LCK','2026','LCK/2026 Season/Rounds 3-4',['BNK FEARX','DN SOOPers','Dplus Kia','Gen.G','HANJIN BRION','Hanwha Life Esports','Kiwoom DRX','KT Rolster','Nongshim RedForce','T1']),
  LPL:season('China','LPL','2026','LPL/2026 Season/Split 3',["Anyone's Legend",'Bilibili Gaming','EDward Gaming','Invictus Gaming','JD Gaming','LGD Gaming','LNG Esports','Ninjas in Pyjamas.CN','Team WE','ThunderTalk Gaming','Top Esports','Weibo Gaming']),
  LEC:season('EMEA','LEC','2026','LEC/2026 Season/Summer Season',['Fnatic','G2 Esports','GIANTX','Karmine Corp','Movistar KOI','Natus Vincere','Shifters','SK Gaming','Team Heretics','Team Vitality']),
  LCS:season('North America','LCS','2026','LCS/2026 Season/Summer Season',['Cloud9','Dignitas','Disguised','FlyQuest','LYON (2024 American Team)','Sentinels','Shopify Rebellion','Team Liquid']),
  LCP:season('Asia Pacific','LCP','2026','LCP/2026 Season/Split 3',['CTBC Flying Oyster','Deep Cross Gaming','DetonatioN FocusMe','Fukuoka SoftBank HAWKS gaming','GAM Esports','Ground Zero Gaming','MVK Esports','Team Secret Whales'])
 };
 // International events: documented PARTICIPATION only (event-data.js, request 3, collected 2026-12-03). Seeds,
 // formats and results are not recorded here; any future format is simulated and labelled as such.
 const src=page=>({name:`Leaguepedia, TournamentRosters (${page}), CC BY-SA 3.0`,url:'https://lol.fandom.com/wiki/'+encodeURIComponent(page.replace(/ /g,'_')).replace(/%2F/g,'/'),published:'2026-12-03'});
 const INTERNATIONAL={
  '2026':[
   {id:'first-stand',name:'First Stand',stages:{'Evento':['Bilibili Gaming','BNK FEARX','G2 Esports','Gen.G','JD Gaming','LOUD','LYON (2024 American Team)','Team Secret Whales']},source:src('2026 First Stand')},
   {id:'msi',name:'MSI',stages:{'Evento':['Bilibili Gaming','Deep Cross Gaming','FURIA','G2 Esports','Hanwha Life Esports','Karmine Corp','LYON (2024 American Team)','T1','Team Liquid','Team Secret Whales','Top Esports']},source:src('2026 Mid-Season Invitational')},
   {id:'worlds',name:'Worlds',stages:{'Play-In':['Cloud9','FURIA','Karmine Corp','MVK Esports'],'Main Event':["Anyone's Legend",'Bilibili Gaming','CTBC Flying Oyster','Dplus Kia','G2 Esports','Gen.G','Hanwha Life Esports','Invictus Gaming','Karmine Corp','LØS','LYON (2024 American Team)','Movistar KOI','T1','Team Liquid','Team Secret Whales','Top Esports']},source:src('2026 Season World Championship')}
  ]
 };
 // Organisation and status (team-org-data.js, Leaguepedia Teams). An Academy link exists only when two catalogue squads
 // share a DOCUMENTED OrganizationPage and exactly one of them is a documented Tier 1 participant: never from names.
 const ORG=()=>root.NEXUS_TEAM_ORG_DATA?.teams||{};
 function status(teamId){const t=ORG()[teamId];return t?{org:t.org,disbanded:t.disbanded===true,renamedTo:t.renamedTo}:null}
 function tier1Set(L=LEAGUES){return new Set(Object.values(L).flatMap(l=>{const y=Object.keys(l.seasons).filter(k=>l.seasons[k]?.status!=='PENDENTE').sort().pop();return y?l.seasons[y].teams:[]}))}
 function academies(L=LEAGUES){
  const by={};for(const [n,t] of Object.entries(ORG()))if(t?.org)(by[t.org]??=[]).push(n);
  const t1=tier1Set(L),out=[];for(const [org,ids] of Object.entries(by)){const mains=ids.filter(i=>t1.has(i));if(mains.length!==1)continue;for(const a of ids)if(a!==mains[0]&&!t1.has(a))out.push({main:mains[0],academy:a,org})}
  return out.sort((a,b)=>a.main.localeCompare(b.main)||a.academy.localeCompare(b.academy));
 }
 const academyOf=teamId=>academies().filter(x=>x.main===teamId).map(x=>x.academy);
 const mainOf=teamId=>academies().find(x=>x.academy===teamId)?.main||null;
 // Documented international appearances of a team: [{year,event,stages:[...]}].
 function appearances(teamId,I=INTERNATIONAL){
  const out=[];for(const [year,evs] of Object.entries(I))for(const e of evs){const st=Object.entries(e.stages).filter(([,t])=>t.includes(teamId)).map(([k])=>k);if(st.length)out.push({year,event:e.name,stages:st,url:e.source.url})}
  return out;
 }
 function season(region,name,year,page,teams){
  return {region,tier:1,name,seasons:{[year]:{status:'NAO_VERIFICADO',teams,source:{name:`Leaguepedia, TournamentRosters (${page}), CC BY-SA 3.0`,url:'https://lol.fandom.com/wiki/'+encodeURIComponent(page.replace(/ /g,'_')).replace(/%2F/g,'/'),published:'2026-12-03'}}}};
 }
 const ACCESS='Divisão de acesso (simulada)';
 const isObj=o=>o&&typeof o==='object'&&!Array.isArray(o);
 function validate(L=LEAGUES){
  const out=[];for(const [k,l] of Object.entries(L)){if(!isObj(l)||typeof l.region!=='string'||!Number.isInteger(l.tier)||!isObj(l.seasons)){out.push(k+': liga inválida');continue}
   for(const [y,s] of Object.entries(l.seasons)){if(!/^\d{4}$/.test(y))out.push(`${k}/${y}: temporada inválida`);if(!isObj(s)||!Array.isArray(s.teams)||!s.teams.length)out.push(`${k}/${y}: sem equipes`);else if(new Set(s.teams).size!==s.teams.length)out.push(`${k}/${y}: equipe repetida`);
    if(!isObj(s?.source)||!/^https:\/\//.test(s.source.url||'')||!/^\d{4}-\d{2}-\d{2}$/.test(s.source.published||''))out.push(`${k}/${y}: fonte com link e data obrigatória`)}}
  return out;
 }
 // Latest documented (non-pending) season of the region's Tier 1 league, or null.
 function tier1(region,L=LEAGUES){
  const l=Object.values(L).find(x=>isObj(x)&&x.region===region&&x.tier===1);if(!l)return null;
  const year=Object.keys(l.seasons).filter(y=>l.seasons[y]?.status!=='PENDENTE').sort().pop();return year?{league:l.name,year,...l.seasons[year]}:null;
 }
 // Pending (unofficial) seasons of the region's Tier 1 league, for display only.
 function pending(region,L=LEAGUES){
  const l=Object.values(L).find(x=>isObj(x)&&x.region===region&&x.tier===1);if(!l)return [];
  return Object.entries(l.seasons).filter(([,s])=>s?.status==='PENDENTE').map(([year,s])=>({league:l.name,year,...s}));
 }
 // candidates: same-region teams with a full roster; partial: same-region teams with at least one lineup player (both
 // sorted). A documented Tier 1 participant plays even with an off-season roster (empty slots use the engine's unnamed
 // 'Reserva IA'); participants missing from the catalogue or with no player are reported as absent, never replaced.
 function pick(region,teamId,candidates,partial=candidates,L=LEAGUES){
  const t=tier1(region,L);if(!t||!Array.isArray(candidates))return null;const set=new Set(t.teams),have=new Set(Array.isArray(partial)?partial:candidates);
  if(set.has(teamId)){const teams=t.teams.filter(id=>id!==teamId&&have.has(id));/* the whole league, not a cut of eight */return {teams,league:t.league,tier:1,basis:t.year,status:t.status,source:t.source,absent:t.teams.filter(id=>id!==teamId&&!teams.includes(id))}}
  return {teams:candidates.filter(id=>id!==teamId&&!set.has(id)&&status(id)?.disbanded!==true).slice(0,7),league:ACCESS,tier:2,basis:null,status:'SIMULADO',source:null,absent:[]};
 }
 root.NexusLeagues={LEAGUES,ACCESS,INTERNATIONAL,validate,tier1,pending,pick,appearances,status,academies,academyOf,mainOf};
})(typeof window!=='undefined'?window:globalThis);
