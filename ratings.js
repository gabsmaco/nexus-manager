/* NEXUS original heuristic: role-relative, sample-shrunk ratings. Not scouting measurements. */
(function(g){
"use strict";
const roles=["top","jungle","mid","adc","sup"];
const fields=["wr","kda","kp","csm","dpm","gpm","vspm"];
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const number=x=>typeof x==="number"&&Number.isFinite(x);
const source=p=>p.stats&&number(p.stats.games)&&p.stats.games>0?p.stats:p.career||{};
const median=a=>{const n=a.length,m=Math.floor(n/2);return n%2?a[m]:(a[m-1]+a[m])/2};
function create(players){
 const refs={};
 for(const r of roles){
  const group=players.filter(p=>p.role===r&&number(p.stats?.games)&&p.stats.games>=20);
  refs[r]={};
  for(const k of fields){
   const arr=group.map(p=>p.stats[k]).filter(x=>number(x)&&x>=0&&(k!=="wr"&&k!=="kp"||x<=1)).sort((a,b)=>a-b);
   if(arr.length<10)continue;
   const m=median(arr),mad=median(arr.map(x=>Math.abs(x-m)).sort((a,b)=>a-b));
   refs[r][k]={median:m,scale:Math.max(Math.abs(m)*.10,mad*1.4826,k==="wr"||k==="kp"?.04:.01)};
  }
 }
 function evaluate(p){
  const st=source(p),r=p.originalRole||p.role,ref=refs[r]||{},games=number(st.games)?Math.max(0,st.games):0;
  const weight=games/(games+40),z=k=>{const x=st[k],b=ref[k];return b&&number(x)&&x>=0&&(k!=="wr"&&k!=="kp"||x<=1)?clamp((x-b.median)/b.scale,-2.5,2.5)*weight:0};
  const mean=(keys)=>keys.reduce((n,k)=>n+z(k),0)/keys.length;
  const performance=mean(["wr","kda","kp",...(r==="sup"?["vspm"]:["dpm","gpm"])]);
  const experience=Math.min(5,Math.log1p(number(p.career?.games)?Math.max(0,p.career.games):games));
  const rating=Math.round(clamp(68+experience+performance*7,45,94));
  const base=number(p.overall)?p.overall:rating;
  const attr=(v)=>Math.round(clamp(base+v,1,99));
  const pool=(p.pool||[]).filter(x=>Array.isArray(x)&&number(x[1])&&x[1]>=3).length;
  return {rating,games,confidence:Math.round(weight*100),attributes:[
   ["Mecânica",attr(mean(["kda",r==="sup"?"kp":"dpm"])*6)],
   ["Macro",attr(mean(["wr","gpm"])*6)],
   ["Teamplay",attr(mean(["kp","kda"])*6)],
   ["Visão",attr(z("vspm")*6)],
   ["Experiência",attr(experience-2)],
   ["Champion pool",attr(clamp((pool-8)*.7,-5,7)*weight)]
  ]};
 }
 return {evaluate};
}
g.NexusRatings={create,model:create(g.NEXUS_DATA?.players||[])};
})(typeof window==="undefined"?globalThis:window);
