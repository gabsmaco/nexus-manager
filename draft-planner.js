/* NEXUS original bounded draft planner. Scores are simulation heuristics. */
(function(g){
"use strict";
const trait=(c,k)=>Number(c?.traits?.[k])||0;
const mean=a=>a.length?a.reduce((n,x)=>n+x,0)/a.length:0;
const weights={balanced:[1,1,1,1],aggressive:[1.6,1.4,.7,.8],objectives:[.8,1.2,1.1,1.5],split:[1.2,.8,1,1.1],scaling:[.6,.8,1.6,1]};
function comfort(p,c){
 const row=(p?.pool||[]).find(x=>x[0]===c.name||x[0]===c.key);
 const n=Math.max(0,Number(row?.[1])||0),wins=Number(row?.[2]);
 const edge=Number.isFinite(wins)&&wins>=0&&wins<=n?(wins-.5*n)/(n+30):0;
 return Math.min(5,Math.log1p(n)*1.1)+edge*3;
}
function choose({roles,champions,players,excluded,against={},tactic="balanced",edge=()=>0,pair=()=>0,width=24}){
 const byKey=new Map(champions.map(c=>[c.key,c])),blocked=new Set(excluded||[]);
 const eligible=Object.fromEntries(roles.map(r=>[r,champions.filter(c=>c.roles.includes(r)&&!blocked.has(c.key))]));
 if(roles.some(r=>!eligible[r].length))return null;
 const order=[...roles].sort((a,b)=>eligible[a].length-eligible[b].length||roles.indexOf(a)-roles.indexOf(b));
 const w=weights[tactic]||weights.balanced;
 function score(picks){
  const entries=Object.entries(picks),cs=entries.map(([,k])=>byKey.get(k)),n=cs.length;
  const t=k=>mean(cs.map(c=>trait(c,k)));
  const individual=entries.reduce((sum,[r,k])=>sum+comfort(players[r],byKey.get(k))+edge(byKey.get(k),byKey.get(against[r]),r),0);
  const synergy=mean(entries.flatMap(([r,k],i)=>entries.slice(i+1).map(([q,l])=>pair(byKey.get(k),byKey.get(l),r,q))));
  const mix=cs.some(c=>c.dmg==="AP")&&cs.some(c=>c.dmg==="AD");
  const phases=[(t("burst")+t("poke")+t("waveclear"))/3,(t("engage")+t("cc"))/2,(t("dps")+t("peel")+t("frontline"))/3,(t("dps")+t("sustain"))/2];
  const coverage=(mix?2:0)+Math.min(2,Math.max(0,t("frontline")-2))*.6+Math.min(2,Math.max(0,t("engage")-2))*.6;
  return individual+synergy*n*.8+phases.reduce((sum,x,i)=>sum+x*w[i],0)*n*.12+coverage*n/5;
 }
 let beam=[{picks:{},score:0,key:""}];
 for(const r of order){
  const next=[];
  for(const state of beam){
   const taken=new Set(Object.values(state.picks));
   for(const c of eligible[r]){
    if(taken.has(c.key))continue;
    const picks={...state.picks,[r]:c.key};
    next.push({picks,score:score(picks),key:order.map(q=>picks[q]||"").join("|")});
   }
  }
  next.sort((a,b)=>b.score-a.score||a.key.localeCompare(b.key));
  beam=next.slice(0,Math.max(1,Math.min(48,width)));
  if(!beam.length)return null;
 }
 return beam[0]?.picks||null;
}
g.NexusDraft={choose,comfort};
})(typeof window==="undefined"?globalThis:window);
