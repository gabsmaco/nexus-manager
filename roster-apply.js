/* NEXUS — club rosters of the six Tier 1 leagues (owner's order of 2026-12-08: "os times corretos").
   The catalogue's "current team" mixes later transfers, so the clubs are set from the players REGISTERED in the last
   regular stage of 2026 (Leaguepedia TournamentPlayers, CC BY-SA 3.0, tournament-players-data.js). IDs are kept and no
   player is created. A registered player missing from the catalogue leaves the position as it was; saved careers keep
   their own squad (career ownership). Loaded after the Leaguepedia adapter and before the engine. */
(function(g){
 'use strict';
 const D=g.NEXUS_DATA,TP=g.NEXUS_TOURNAMENT_PLAYERS,S=g.NexusRosterSnapshot;
 if(!D||D.mode!=='real'||!TP||!S)return;
 const REGION={CBLOL:'Brazil',LCK:'Korea',LPL:'China',LEC:'EMEA',LCS:'North America',LCP:'Asia Pacific','Circuito Desafiante':'Brazil'};
 const MAIN=/^(CBLOL|LCK|LPL|LEC|LCS|LCP)[/]/;// a player registered in a main league stays there (not at the academy)
 const slug=n=>String(n).normalize('NFD').replace(/[̀-ͯ]/g,'').replace(/[øØ]/g,'o').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-+|-+$/g,'');
 const hosted=new Set(g.NEXUS_HOSTED_MEDIA||[]),known=new Set(D.teams.map(t=>t.id)),byId=new Map(D.players.map(p=>[p.id,p])),placed=new Set();
 D.officialLeague={};// club -> Tier 1 league, from the registration pages (never from the players' last league)
 for(const page of Object.keys(TP.pages).sort((a,b)=>MAIN.test(b)-MAIN.test(a))){
  const r=S.fromRegistrations(D.players,TP,page),region=REGION[page.split('/')[0]];if(r.error||!region)continue;
  for(const [team,{lineup,extra}] of Object.entries(r.teams)){
   const ids=new Set([...Object.values(lineup).filter(Boolean),...extra].filter(id=>MAIN.test(page)||!placed.has(id)));if(!ids.size)continue;
   // a participant the catalogue did not list: added with the name used in the registration
   if(!known.has(team)){const file='logos/'+slug(team)+'.webp';D.teams.push({id:team,name:team,short:team.slice(0,3).toUpperCase(),region,logo:hosted.has(file)?file:null,localLogoPath:null,titles:[]});known.add(team)}
   // whoever the catalogue had at this club and was not registered leaves, only where the registration has a name
   for(const p of D.players)if(p.team===team&&!ids.has(p.id)&&lineup[p.role]){p.teamLast=team;p.team=null}
   for(const id of ids){const p=byId.get(id);p.team=team;placed.add(id)}
   D.officialLeague[team]=page.split('/')[0];
  }
 }
 D.rosterBase={label:'Elencos inscritos nas ligas em 2026 (Leaguepedia)',players:placed.size};
})(window);
