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
 // Legality is bipartite matching, not a per-role headcount: a flex champion counted for both TOP and MID
 // cannot fill both slots. A state is feasible only if every remaining slot (both teams) can be matched to a
 // distinct available champion AND enough spare champions remain for the mandatory bans still to come
 // (bans must land on spares, never on a champion a slot needs). Blocked = banned/picked/Fearless-used.
 function slots(q){return ["blue","red"].flatMap(side=>openRoles(q,side).map(role=>({side,role})))}
 function bansLeft(step){return ORDER.slice(step).filter(([,type])=>type==="ban").length}
 function feasible(no,open,bans){
  const avail=D.champions.filter(c=>!no.has(c.key));
  if(avail.length<open.length+bans)return false;
  const byRole=Object.fromEntries(R.map(r=>[r,avail.filter(c=>c.roles.includes(r))]));
  const order=open.slice().sort((a,b)=>byRole[a.role].length-byRole[b.role].length);
  const matchOf=new Map(); // champion key -> slot index in `order`
  const augment=(i,seen)=>{
   for(const c of byRole[order[i].role]){
    if(seen.has(c.key))continue;seen.add(c.key);
    const j=matchOf.get(c.key);
    if(j===undefined||augment(j,seen)){matchOf.set(c.key,i);return true}
   }
   return false;
  };
  for(let i=0;i<order.length;i++)if(!augment(i,new Set()))return false;
  return true;
 }
 function legalBan(s,q,key){const no=blocked(s,q);if(no.has(key)||!C.has(key))return false;no.add(key);
  return feasible(no,slots(q),bansLeft(q.step+1))}
 function legalPick(s,q,side,key,role){
  const c=C.get(key),no=blocked(s,q);
  if(!c||no.has(key)||!openRoles(q,side).includes(role)||!c.roles.includes(role))return false;
  no.add(key);
  return feasible(no,slots(q).filter(x=>x.side!==side||x.role!==role),bansLeft(q.step+1));
 }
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
   if(no.has(c.key)||!legalBan(s,q,c.key))continue;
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
  const scoreOf=(c,r)=>{
   const flex=c.roles.filter(x=>roles.includes(x)).length-1;
   const deny=Math.max(0,...foeRoles.filter(x=>c.roles.includes(x)).map(x=>comfort(foePlayers[x],c)));
   const counter=against[r]?tools.laneEdge(c,C.get(against[r]),r):0;
   return comfort(own[r],c)+flex*.8+deny*.35+counter*.5;
  };
  let best=null;
  for(const r of roles){
   const c=C.get(plan[r]);if(!c||!legalPick(s,q,side,c.key,r))continue;
   const score=scoreOf(c,r);
   if(!best||score>best.score)best={key:c.key,role:r,score};
  }
  if(best)return best;
  // Fallback: best-scoring pick that keeps the whole draft feasible (matching + reserved bans).
  for(const r of roles)for(const c of D.champions){
   if(no.has(c.key)||!legalPick(s,q,side,c.key,r))continue;
   const score=scoreOf(c,r);
   if(!best||score>best.score)best={key:c.key,role:r,score};
  }
  return best;
 }

 /* ---------- Public API ---------- */
 E.DRAFT_ORDER=ORDER.map(([side,type])=>({side,type}));
 E.phaseStart=function(s,side="blue"){
  if(!["blue","red"].includes(side))return "Lado inválido.";
  if(E.lineup(s).length!==5)return "Complete as cinco posições antes do draft.";
  const fresh={version:1,side,step:0,bans:{blue:[],red:[]},picks:{blue:[],red:[]},log:[]};
  if(!feasible(blocked(s,fresh),slots(fresh),bansLeft(0)))
   return "Catálogo insuficiente para concluir o draft (picks e bans obrigatórios) com as restrições atuais.";
  s.phase=fresh;
  s.draft={};s.bans=[];
  E.phaseAI(s);return "";
 };
 E.phaseInfo=function(s){
  const q=state(s);if(!q)return null;
  const done=q.step>=ORDER.length,[side,type]=done?[null,null]:ORDER[q.step];
  const no=blocked(s,q);
  // Legal options for the current step under the same matching validation as phaseAct/AI/recommendations.
  const legalPicks=done||type!=="pick"?[]:D.champions.filter(c=>!no.has(c.key))
   .flatMap(c=>openRoles(q,side).filter(r=>legalPick(s,q,side,c.key,r)).map(role=>({key:c.key,role})));
  const legalAvailable=done?[]:type==="ban"
   ?D.champions.filter(c=>legalBan(s,q,c.key)).map(c=>c.key)
   :[...new Set(legalPicks.map(p=>p.key))];
  return {side:q.side,enemy:other(q.side),step:q.step,total:ORDER.length,done,turn:side,type,yourTurn:!done&&side===q.side,
   bans:{blue:q.bans.blue.slice(),red:q.bans.red.slice()},
   picks:{blue:q.picks.blue.map(p=>({...p})),red:q.picks.red.map(p=>({...p}))},
   openRoles:openRoles(q,q.side),available:D.champions.filter(c=>!no.has(c.key)).map(c=>c.key),
   legalAvailable,legalPicks,log:q.log.slice()};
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
  if(type==="ban"&&!legalBan(s,q,key))return "Banimento ilegal: inviabilizaria completar os picks e bans restantes dos dois times.";
  if(type==="pick"){
   if(!openRoles(q,side).includes(role))return "Escolha uma posição ainda aberta.";
   if(!c.roles.includes(role))return c.name+" não joga nessa posição.";
   if(!legalPick(s,q,side,key,role))return "Pick ilegal: inviabilizaria completar os picks e bans restantes dos dois times.";
  }
  apply(s,side,type,key,type==="pick"?role:undefined);
  E.phaseAI(s);return "";
 };
 // Suggestion for the user's current step, using the same AI logic.
 E.phaseSuggest=function(s){
  const q=state(s);if(!q||q.step>=ORDER.length||ORDER[q.step][0]!==q.side)return null;
  return ORDER[q.step][1]==="ban"?{key:aiBan(s,q.side)}:aiPick(s,q.side);
 };
 // Coach recommendations for the user's step, with reasons (comfort, counter, synergy, flex, denial).
 E.phaseRecommend=function(s,n=3){
  const q=state(s);if(!q||q.step>=ORDER.length||ORDER[q.step][0]!==q.side)return [];
  const type=ORDER[q.step][1],me=q.side,foe=other(me),no=blocked(s,q),mine=players(s,me),theirs=players(s,foe);
  const C2=k=>C.get(k),gamesOn=(p,c)=>Number((p?.pool||[]).find(x=>x[0]===c.name||x[0]===c.key)?.[1])||0;
  const out=[];
  if(type==="ban"){
   const roles=openRoles(q,foe);
   for(const c of D.champions){if(no.has(c.key)||!legalBan(s,q,c.key))continue;let best=null;
    for(const r of roles)if(c.roles.includes(r)){const v=comfort(theirs[r],c);if(!best||v>best.v)best={v,r}}
    if(!best)continue;
    out.push({key:c.key,score:best.v+(c.roles.filter(r=>roles.includes(r)).length-1)*.4,reasons:[`${theirs[best.r]?.name||'Adversário'} tem ${gamesOn(theirs[best.r],c)} jogos com ele`,...(c.roles.filter(r=>roles.includes(r)).length>1?['ameaça flex']:[])]});
   }
   // No ban overlaps the foe's open roles: fall back to the validated suggestion (same legalBan matching),
   // so the coach/timer never faces an empty recommendation while a legal ban exists.
   if(!out.length){const k=aiBan(s,me);if(k&&legalBan(s,q,k))out.push({key:k,score:0,reasons:['escolha legal do treinador']})}
  }else{
   const roles=openRoles(q,me),against=Object.fromEntries(q.picks[foe].map(p=>[p.role,p.key])),ownPicks=q.picks[me].map(p=>({c:C2(p.key),r:p.role}));
   for(const c of D.champions){if(no.has(c.key))continue;
    for(const r of roles){if(!legalPick(s,q,me,c.key,r))continue;
     const comf=comfort(mine[r],c),edge=against[r]?tools.laneEdge(c,C2(against[r]),r):0;
     const syn=ownPicks.length?ownPicks.reduce((a,o)=>a+tools.pair(c,o.c,r,o.r),0)/ownPicks.length:0;
     const flex=c.roles.filter(x=>roles.includes(x)).length-1;
     const reasons=[];
     if(gamesOn(mine[r],c))reasons.push(`${mine[r].name}: ${gamesOn(mine[r],c)} jogos com ele`);
     if(edge>.4)reasons.push(`vantagem contra ${C2(against[r]).name}`);else if(edge<-.4)reasons.push(`desvantagem contra ${C2(against[r]).name}`);
     if(syn>.15)reasons.push('boa sinergia com seus picks');
     if(flex>0)reasons.push('flex pick: esconde a posição');
     out.push({key:c.key,role:r,score:comf+edge*.5+syn*2+flex*.5,comfort:comf,edge,synergy:syn,reasons:reasons.length?reasons:['opção sólida para a posição']});
    }
   }
  }
  out.sort((a,b)=>b.score-a.score||a.key.localeCompare(b.key));
  const seen=new Set();return out.filter(x=>!seen.has(x.key)&&seen.add(x.key)).slice(0,n);
 };
 // Matchup analysis of one champion against the current draft (for the analysis panel).
 E.phaseAnalyze=function(s,key){
  const q=state(s),c=C.get(key);if(!q||!c)return null;const me=q.side,foe=other(me);
  const vs=q.picks[foe].map(p=>({key:p.key,role:p.role,edge:c.roles.includes(p.role)?tools.laneEdge(c,C.get(p.key),p.role):null}));
  const with_=q.picks[me].map(p=>({key:p.key,synergy:tools.pair(c,C.get(p.key),c.roles[0],p.role)}));
  return {key,roles:c.roles.slice(),dmg:c.dmg,traits:{...(c.traits||{})},vs,with:with_};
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
 // Battle Gate (battle-gate.js): coverage check on the FINAL draft before the match. It never
 // runs a match, never changes the result and never blocks the legacy flow: an uncovered
 // champion only produces the explicit legacy-fallback toast + trace outcome before kickoff.
 function gateRoster(s,q){
  try{
   const ov=p=>p?(Number.isFinite(p.overall)?p.overall:(E.rating?E.rating(p):75)):75,roster=[];
   if(q&&q.step>=ORDER.length){
    for(const side of ["blue","red"]){const ps=players(s,side);
     for(const p of q.picks[side])roster.push({side,role:p.role,playerId:p.role,championId:p.key,overall:ov(ps[p.role])})}
   }else if(!q&&s.draft&&Object.keys(s.draft).length===5){
    const own=Object.fromEntries(E.lineup(s)),red=E.enemyDraft(s),opp=tools.enemyPlayers(s);
    for(const r of R){roster.push({side:"blue",role:r,playerId:r,championId:s.draft[r],overall:ov(own[r])});
     roster.push({side:"red",role:r,playerId:r,championId:red[r],overall:ov(opp[r])})}
   }else if(q){
    for(const side of ["blue","red"])for(const p of q.picks[side])roster.push({side,role:p.role,playerId:p.role,championId:p.key,overall:75});
   }else if(s.draft){
    for(const r of Object.keys(s.draft))roster.push({side:"blue",role:r,playerId:r,championId:s.draft[r],overall:75});
   }
   return roster;
  }catch(e){return []}
 }
 function battleGate(s,q){
  try{
   if(!g.DomBattleGate)return;
   const res=g.DomBattleGate.check({mode:"career",page:"match",matchId:"career-"+(s.day||1),
    seed:Number.isInteger(s.day)?s.day:1,roster:gateRoster(s,q),
    blueTactic:s.tactic||"balanced",redTactic:"balanced",E});
   g.DomBattleGate.announce(res);
  }catch(e){}
 }
 E.simulate=function(s,card=false,rng=Math.random){
  if(card)return baseSimulate(s,card,rng);
  const q=state(s);
  battleGate(s,q);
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
