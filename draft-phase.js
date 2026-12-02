/* NEXUS — alternating tournament draft (bans and picks in official order).
   Original module. Loaded after engine.js and career-growth.js.
   Order (20 steps, B = blue, R = red):
     Ban 1:  B R B R B R          Pick 1: B R R B B R
     Ban 2:  R B R B              Pick 2: R B B R
   The AI answers each step: bans target the opponent's comfort picks (open roles in phase 2),
   picks use the beam planner against revealed enemy picks, with flex and denial bonuses.
   Roles of AI picks stay hidden until the draft ends (flex picks). */
(function(g){
 "use strict";
 const E=g.NexusEngine;if(!E||!E.draftTools)throw Error("draft-phase.js requires engine.js with draftTools");
 const {D,R}=E,tools=E.draftTools,NexusDraft=g.NexusDraft;
 const C=new Map(D.champions.map(c=>[c.key,c]));
 const ORDER=[
  ["blue","ban"],["red","ban"],["blue","ban"],["red","ban"],["blue","ban"],["red","ban"],
  ["blue","pick"],["red","pick"],["red","pick"],["blue","pick"],["blue","pick"],["red","pick"],
  ["red","ban"],["blue","ban"],["red","ban"],["blue","ban"],
  ["red","pick"],["blue","pick"],["blue","pick"],["red","pick"]];
 const other=side=>side==="blue"?"red":"blue";
 const isObj=o=>o&&typeof o==="object"&&!Array.isArray(o);
 const baseSimulate=E.simulate,baseEnemyDraft=E.enemyDraft;

 function fearlessUsed(s){return s.fearless?(s.used||[]):[]}
 function taken(q){return new Set([...q.bans.blue,...q.bans.red,...q.picks.blue.map(p=>p.key),...q.picks.red.map(p=>p.key)])}
 function blocked(s,q){return new Set([...taken(q),...fearlessUsed(s)])}
 function openRoles(q,side){const used=new Set(q.picks[side].map(p=>p.role));return R.filter(r=>!used.has(r))}
 function players(s,side){
  const q=s.phase;
  return side===q.side?Object.fromEntries(E.lineup(s)):tools.enemyPlayers(s);
 }
 function valid(q){
  if(!isObj(q)||q.version!==1||!["blue","red"].includes(q.side)||!Number.isInteger(q.step)||q.step<0||q.step>ORDER.length)return false;
  for(const side of ["blue","red"]){
   if(!Array.isArray(q.bans?.[side])||!Array.isArray(q.picks?.[side]))return false;
   if(q.picks[side].some(p=>!isObj(p)||!C.has(p.key)||!R.includes(p.role)))return false;
   if(q.bans[side].some(k=>!C.has(k)))return false;
  }
  return true;
 }
 function state(s){if(s.phase&&!valid(s.phase))delete s.phase;return s.phase||null}

 /* ---------- AI decisions ---------- */
 function comfort(p,c){return NexusDraft?NexusDraft.comfort(p,c):0}
 // Ban: the champion the opponent is most comfortable on, in roles they still have to fill.
 function aiBan(s,side){
  const q=s.phase,foe=other(side),targets=players(s,foe),roles=openRoles(q,foe),no=blocked(s,q);
  let best=null;
  for(const c of D.champions){
   if(no.has(c.key))continue;
   let score=0;
   for(const r of roles)if(c.roles.includes(r))score=Math.max(score,comfort(targets[r],c));
   score+=(c.roles.filter(r=>roles.includes(r)).length-1)*.4; // flex threats are worth more
   if(!best||score>best.score||score===best.score&&c.key<best.key)best={key:c.key,score};
  }
  return best?.key||null;
 }
 // Pick: plan the remaining roles against what the opponent revealed, then lock the most valuable one.
 function aiPick(s,side){
  const q=s.phase,roles=openRoles(q,side),own=players(s,side),foe=other(side),no=blocked(s,q);
  const against=Object.fromEntries(q.picks[foe].map(p=>[p.role,p.key]));
  const plan=NexusDraft?.choose({roles,champions:D.champions,players:own,excluded:no,against,tactic:side===q.side?s.tactic:"balanced",
   edge:tools.laneEdge,pair:tools.pair})||{};
  const foeRoles=openRoles(q,foe),foePlayers=players(s,foe);
  let best=null;
  for(const r of roles){
   const c=C.get(plan[r]);if(!c)continue;
   const flex=c.roles.filter(x=>roles.includes(x)).length-1;
   const deny=Math.max(0,...foeRoles.filter(x=>c.roles.includes(x)).map(x=>comfort(foePlayers[x],c)));
   const counter=against[r]?tools.laneEdge(c,C.get(against[r]),r):0;
   const score=comfort(own[r],c)+flex*.8+deny*.35+counter*.5;
   if(!best||score>best.score)best={key:c.key,role:r,score};
  }
  if(best)return best;
  // Fallback: any legal champion for an open role.
  for(const r of roles){const c=D.champions.find(c=>c.roles.includes(r)&&!no.has(c.key));if(c)return {key:c.key,role:r}}
  return null;
 }

 /* ---------- Public API ---------- */
 E.DRAFT_ORDER=ORDER.map(([side,type])=>({side,type}));
 E.phaseStart=function(s,side="blue"){
  if(!["blue","red"].includes(side))return "Lado inválido.";
  if(E.lineup(s).length!==5)return "Complete as cinco posições antes do draft.";
  s.phase={version:1,side,step:0,bans:{blue:[],red:[]},picks:{blue:[],red:[]},log:[]};
  s.draft={};s.bans=[];
  E.phaseAI(s);return "";
 };
 E.phaseInfo=function(s){
  const q=state(s);if(!q)return null;
  const done=q.step>=ORDER.length,[side,type]=done?[null,null]:ORDER[q.step];
  const no=blocked(s,q);
  return {side:q.side,enemy:other(q.side),step:q.step,total:ORDER.length,done,turn:side,type,yourTurn:!done&&side===q.side,
   bans:{blue:q.bans.blue.slice(),red:q.bans.red.slice()},
   picks:{blue:q.picks.blue.map(p=>({...p})),red:q.picks.red.map(p=>({...p}))},
   openRoles:openRoles(q,q.side),available:D.champions.filter(c=>!no.has(c.key)).map(c=>c.key),log:q.log.slice()};
 };
 function apply(s,side,type,key,role){
  const q=s.phase;
  if(type==="ban")q.bans[side].push(key);else q.picks[side].push({key,role});
  q.log.push({step:q.step,side,type,key,role:side===q.side||type==="ban"?role||null:null});
  q.step++;
  if(q.step>=ORDER.length)finish(s);
 }
 // Runs AI steps until it is the user's turn or the draft is over.
 E.phaseAI=function(s){
  const q=state(s);if(!q)return 0;let n=0;
  while(q.step<ORDER.length&&ORDER[q.step][0]!==q.side){
   const [side,type]=ORDER[q.step];
   if(type==="ban"){const k=aiBan(s,side);if(!k)return n;apply(s,side,type,k)}
   else{const p=aiPick(s,side);if(!p)return n;apply(s,side,type,p.key,p.role)}
   n++;
  }
  return n;
 };
 E.phaseAct=function(s,key,role){
  const q=state(s);if(!q)return "Inicie o draft primeiro.";
  if(q.step>=ORDER.length)return "O draft já terminou.";
  const [side,type]=ORDER[q.step];
  if(side!==q.side)return "Aguarde a vez do adversário.";
  const c=C.get(key);if(!c)return "Campeão desconhecido.";
  if(blocked(s,q).has(key))return s.fearless&&fearlessUsed(s).includes(key)?"Campeão já usado na série (Fearless).":"Campeão indisponível.";
  if(type==="pick"){
   if(!openRoles(q,side).includes(role))return "Escolha uma posição ainda aberta.";
   if(!c.roles.includes(role))return c.name+" não joga nessa posição.";
  }
  apply(s,side,type,key,type==="pick"?role:undefined);
  E.phaseAI(s);return "";
 };
 // Suggestion for the user's current step, using the same AI logic.
 E.phaseSuggest=function(s){
  const q=state(s);if(!q||q.step>=ORDER.length||ORDER[q.step][0]!==q.side)return null;
  return ORDER[q.step][1]==="ban"?{key:aiBan(s,q.side)}:aiPick(s,q.side);
 };
 E.phaseAuto=function(s){const q=state(s);if(!q)return "Inicie o draft primeiro.";while(q.step<ORDER.length){const x=E.phaseSuggest(s);if(!x)return "Sem escolha legal disponível.";const e=E.phaseAct(s,x.key,x.role);if(e)return e}return ""};
 E.phaseCancel=function(s){delete s.phase;s.draft={};s.bans=[]};
 function finish(s){
  const q=s.phase,me=q.side,foe=other(me);
  s.draft=Object.fromEntries(q.picks[me].map(p=>[p.role,p.key]));
  s.bans=[...q.bans.blue,...q.bans.red];
  q.locked=Object.fromEntries(q.picks[foe].map(p=>[p.role,p.key]));
 }
 // The locked enemy composition is used only while the user's draft still matches the finished phase.
 function lockedEnemy(s){
  const q=state(s);if(!q||!q.locked||q.step<ORDER.length)return null;
  const mine=q.picks[q.side];
  if(mine.length!==5||mine.some(p=>s.draft?.[p.role]!==p.key))return null;
  return q.locked;
 }
 E.enemyDraft=function(s){return lockedEnemy(s)||baseEnemyDraft(s)};
 E.simulate=function(s,card=false,rng=Math.random){
  if(card)return baseSimulate(s,card,rng);
  const q=state(s);
  if(q&&q.step<ORDER.length)return {error:"Termine o draft alternado (ou cancele) antes de jogar."};
  const locked=lockedEnemy(s);
  if(locked){
   const mine=new Set(Object.values(s.draft));
   if(Object.values(locked).some(k=>mine.has(k)))return {error:"Draft inválido: campeão repetido entre os times."};
  }
  const result=baseSimulate(s,card,rng);
  if(!result.error){if(locked)result.draftMode="alternado";delete s.phase}
  return result;
 };
})(typeof window==='undefined'?globalThis:window);
