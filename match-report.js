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
 E.simulate=function(s,card=false,rng=Math.random){
  const r=baseSimulate(s,card,rng);
  if(r&&!r.error&&!card&&Array.isArray(r.report?.players)&&r.report.players.length===2){
   const winner=r.win?0:1,gs=grades(r.report.players,winner,r.minutes||30);
   const best=gs[winner].reduce((a,b)=>b.grade>a.grade?b:a);
   r.report.grades=gs;r.report.mvp=best.name;r.report.mvpGrade=best.grade;
  }
  return r;
 };
})(typeof window==='undefined'?globalThis:window);
