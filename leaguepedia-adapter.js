/* Original data adapter; preserves existing career IDs and keeps unverified media separate. */
(function(g){
"use strict";
const norm=x=>String(x??"").trim().replace(/_/g," ").toLowerCase();
const roles={top:"top",jungle:"jungle",mid:"mid",middle:"mid",adc:"adc",bot:"adc",support:"sup",sup:"sup",coach:"coach",analyst:"analyst"};
const role=x=>roles[norm(x)], playable=x=>["top","jungle","mid","adc","sup"].includes(x);
const yes=x=>["1","true","yes"].includes(norm(x));
const page=x=>String(x??"").trim();
function merge(D,S){
 if(!D||!S||!Array.isArray(S.profiles)) return {updated:0,added:0};
 let updated=0,added=0,conflicts=[];
 const existing=new Map(D.players.map(p=>[norm(p.id),p]));
 const ids=new Set(D.players.map(p=>p.id));
 const teamKeys=new Map(D.teams.map(t=>[norm(t.id),t.id]));
 const teamByName=new Map();
 for(const t of D.teams){const k=norm(t.name);teamByName.set(k,teamByName.has(k)?null:t.id)}
 for(const t of S.teams||[]){
   const key=page(t.OverviewPage), name=page(t.Name);
   if(!key||!name||teamKeys.has(norm(key))||teamByName.has(norm(name)))continue;
   D.teams.push({id:key,name,short:page(t.Short)||name.slice(0,4),region:page(t.Region)||null,logo:null,roster:[],leaguepedia:true});
   teamKeys.set(norm(key),key);teamByName.set(norm(name),key);
 }
 const history=S.history||{};
 for(const row of S.profiles){
   const key=page(row.OverviewPage), name=page(row.ID), r=role(row.Role);
   if(!key||!name)continue;
   let p=existing.get(norm(key));
   if(!p){
     if(D.players.some(v=>norm(v.name)===norm(name))){conflicts.push(key);continue}
     if(!r||!playable(r)||yes(row.IsRetired)||yes(row.IsPersonality))continue;
     const id="lp:"+key;if(ids.has(id))continue;
     const team=teamKeys.get(norm(row.Team))||teamByName.get(norm(row.Team))||null;
     p={id,name,role:r,team,teamLast:page(row.TeamLast)||null,country:page(row.Country)||null,birthdate:page(row.Birthdate)||null,residency:page(row.Residency)||null,region:team?D.teams.find(t=>t.id===team)?.region:null,stats:null,career:null,history:[],traj:[],pool:[],titles:{total:0,intl:0,byLeague:{},list:[]},photo:null,contractEnd:null};
     D.players.push(p);ids.add(id);existing.set(norm(key),p);added++;
   }else{updated++;}
   const hist=history[key]||{},counts={},rolesSeen=new Set();
   for(const m of hist.matches||[]){
     const rr=role(m.IngameRole)||role(m.Role), n=Number(m.Games);
     if(playable(rr)&&Number.isFinite(n)&&n>0)counts[rr]=(counts[rr]||0)+n;
   }
   for(const c of hist.changes||[])for(const v of String(c.RolesIngame||"").split(/[;,]/)){const rr=role(v);if(playable(rr))rolesSeen.add(rr)}
   for(const v of String(row.RoleLast||"").split(/[;,]/)){const rr=role(v);if(playable(rr))rolesSeen.add(rr)}
   p.leaguepedia={page:key,source:S.source,retrievedAt:row.retrievedAt||S.retrievedAt,currentRole:r||null,currentTeam:page(row.Team)||null,retired:yes(row.IsRetired),roleGames:counts,documentedRoles:[...rolesSeen],rosterChanges:hist.changes||[],imageFile:page(row.Image)||null,image:S.images?.[page(row.Image)]||null};
 }
 return {updated,added,conflicts};
}
function proficiency(p,r){
 if(r===p.originalRole||r===p.role&&!p.originalRole)return 100;
 const lp=p.leaguepedia||{}, n=lp.roleGames?.[r]||0;
 if(n>0)return Math.min(95,Math.round(55+12*Math.log10(1+n)));
 if(lp.documentedRoles?.includes(r))return 65;
 return 45;
}
g.NexusLeaguepedia={merge,proficiency};
g.NEXUS_LP_REPORT=merge(g.NEXUS_DATA,g.NEXUS_LEAGUEPEDIA);
})(typeof window==="undefined"?globalThis:window);
