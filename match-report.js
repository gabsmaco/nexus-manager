/* NEXUS — per-player match grades (0-10) and MVP. Original module, post-processes the match report.
   Grades are a simulation summary, not an official rating. */
(function(g){
 "use strict";
 const E=g.NexusEngine;if(!E)throw Error("match-report.js requires engine.js");
 const baseSimulate=E.simulate,cap=(x,a,b)=>Math.max(a,Math.min(b,x)),num=x=>Number.isFinite(x)?x:0;
 function grades(players,winner,minutes){
  return players.map((side,i)=>{
   const kills=side.reduce((n,p)=>n+num(p.kills),0),dmg=side.reduce((n,p)=>n+num(p.damage),0)||1;
   return side.map(p=>{
    const k=num(p.kills),d=num(p.deaths),a=num(p.assists),kda=(k+a)/Math.max(1,d),kp=kills?(k+a)/kills:0,share=num(p.damage)/dmg;
    let x=6+(i===winner?.5:-.3)+cap((kda-3)*.25,-1.5,1.5)+cap((kp-.6)*3,-1,1);
    if(p.role==="sup")x+=cap((num(p.wards)/Math.max(1,minutes)-.9)*1.2,-.6,.8)+cap((kp-.65)*1.5,-.5,.6);
    else if(p.role==="jungle")x+=cap((kp-.65)*2,-.6,.8);
    else x+=cap((share-.22)*6,-1,1.2);
    return {name:p.name,role:p.role,champion:p.champion,style:p.style||"equilibrado",grade:Math.round(cap(x,3,10)*10)/10};
   });
  });
 }
 E.matchGrades=grades;
 // Save size guard: every match stored its full report (~60 KB) forever, so localStorage (~5 MB) filled up
 // after ~80 matches and saving failed silently. Keep full reports (replay, visual match) for the latest
 // FULL matches only; older entries keep a summary. History is capped at MAX entries.
 const FULL=3,MAX=300,KEEP=["blue","red","mvp","mvpGrade","grades","tactic","model","capped","enemyDraft"];
 E.compactHistory=function(s){
  if(!Array.isArray(s.history))return s;
  let full=0,fullCard=0;// card battles (shared engine) carry full reports too: only the latest one stays full
  for(const r of s.history){
   if(!r||typeof r!=="object"||!r.report)continue;
   if(r.card){if(fullCard<1&&!r.report.compact){fullCard++;continue}}
   else if(full<FULL&&!r.report.compact){full++;continue}
   if(r.report.compact)continue;
   const slim={compact:true};for(const k of KEEP)if(k in r.report)slim[k]=r.report[k];
   for(const side of ["blue","red"])if(slim[side])slim[side]={kills:slim[side].kills,gold:slim[side].gold,towers:slim[side].towers,dragons:slim[side].dragons,barons:slim[side].barons};
   r.report=slim;
  }
  if(s.history.length>MAX)s.history.length=MAX;
  return s;
 };
 E.simulate=function(s,card=false,rng=Math.random){
  // Player ids by role for both sides (photos in the DOM Arena), captured before the match changes state.
  let ids=null;
  if(!card){try{const own=Object.fromEntries(E.lineup(s).map(([r,p])=>[r,p.id])),opp=E.draftTools?.enemyPlayers(s)||{};
   ids=[E.R.map(r=>own[r]||null),E.R.map(r=>opp[r]?.id&&!String(opp[r].id).startsWith('ai-')?opp[r].id:null)];
   ids.teams=[s.team,E.next(s)?.id||null];}catch{ids=null}}
  const r=baseSimulate(s,card,rng);
  if(r&&!r.error&&!card&&ids&&r.report){r.report.playerIds=[ids[0],ids[1]];r.report.teams=ids.teams}
  if(r&&!r.error&&!card&&Array.isArray(r.report?.players)&&r.report.players.length===2){
   const winner=r.win?0:1,gs=grades(r.report.players,winner,r.minutes||30);
   const best=gs[winner].reduce((a,b)=>b.grade>a.grade?b:a);
   r.report.grades=gs;r.report.mvp=best.name;r.report.mvpGrade=best.grade;
  }
  if(r&&!r.error)E.compactHistory(s);
  return r;
 };
 const baseInitial=E.initial,baseMigrate=E.migrateGrowth;
 E.initial=function(id){return E.compactHistory(baseInitial(id))};
 if(baseMigrate)E.migrateGrowth=function(s){return E.compactHistory(baseMigrate(s))};
})(typeof window==='undefined'?globalThis:window);
