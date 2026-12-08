/* Job offers between seasons (queue task carreira-mundial). When a season is over, up to three clubs of the same region
   invite the manager; how strong they are follows the manager's simulated reputation. Offers are fiction of the game,
   never a statement by a real club.
   Accepting keeps the WORLD (who plays where, player development, market history), the card mode, preferences and the
   season archive. Only what belonged to the old club starts again, exactly as in a new career at the new one. */
(function(g){
 'use strict';
 const E=g.NexusEngine;if(!E||!E.newSeason||!E.reputation)return;
 const {D,T,R}=E;
 // what belongs to a club: taken from a new career of the new club, or removed when a new career has no such field.
 // Everything not listed (cards, coins, utCup, edits, history, preferences) is left untouched.
 const CLUB_KEYS=['money','roster','lineup','roles','wins','losses','fixtures','form','log','draft','bans','used','sponsors','staff','staffDeals','academy','trials','talks','inbox','released','matchFlow','phase'];
 const hash=t=>{let h=2166136261;for(let i=0;i<t.length;i++){h^=t.charCodeAt(i);h=Math.imul(h,16777619)}return h>>>0};
 function squad(s,id){const by={};for(const p of D.players)if(R.includes(p.role)&&E.clubOf(s,p)===id){const v=E.rating(p);if(!(by[p.role]>=v))by[p.role]=v}return R.every(r=>by[r]!==undefined)?R.reduce((a,r)=>a+by[r],0)/5:null}
 E.jobOffers=function(s){
  const info=E.seasonInfo(s);if(info.phase!=='finished'&&!s.season.finished)return [];
  const region=T[s.team]?.region;if(!region)return [];
  const clubs=D.teams.filter(t=>t.id!==s.team&&t.region===region).map(t=>({id:t.id,strength:squad(s,t.id)})).filter(c=>c.strength!==null)
   .sort((a,b)=>a.strength-b.strength||a.id.localeCompare(b.id));
  if(!clubs.length)return [];
  const reputation=E.reputation(s),target=Math.round(reputation/100*(clubs.length-1));
  return clubs.map((c,i)=>({...c,far:Math.abs(i-target),tie:hash(s.team+'|'+s.season.number+'|'+c.id)})).sort((a,b)=>a.far-b.far||a.tie-b.tie).slice(0,3)
   .map(c=>({id:c.id,name:T[c.id].name,strength:Math.round(c.strength),reputation}));
 };
 E.acceptJob=function(s,id){
  if(!E.jobOffers(s).some(o=>o.id===id))return 'Essa proposta não está disponível.';
  const from=s.team,wasChampion=s.season.playoffs?.champion===from;
  const error=E.newSeason(s);if(error)return error;// archives the finished season and moves the other clubs
  const number=s.season.number,archives=s.season.archives,fresh=E.initial(id);
  const past=Array.isArray(s.manager?.past)?s.manager.past:[];
  s.manager={version:1,past:[...past,{team:from,untilSeason:number-1,champion:wasChampion}].slice(-20)};
  s.team=id;
  for(const k of CLUB_KEYS){if(k in fresh)s[k]=fresh[k];else delete s[k]}
  // the new squad is whoever plays there in THIS world, not in the original data
  s.roster=D.players.filter(p=>E.clubOf(s,p)===id).map(p=>p.id);s.lineup={};E.autoLine(s);
  const c=s.career;c.contracts={};c.ledger=[];c.debt=0;c.earned=0;c.spent=0;c.payDay=s.day+7;E.migrateCareer(s);
  s.season=null;E.seasonInfo(s);s.season.number=number;s.season.archives=archives;
  return '';
 };
})(typeof window==='undefined'?globalThis:window);
