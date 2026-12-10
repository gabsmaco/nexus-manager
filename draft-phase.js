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
 let banWhy=null;
 function aiBan(s,side){
  const q=s.phase,foe=other(side),targets=players(s,foe),roles=openRoles(q,foe),no=blocked(s,q);
  let best=null;
  for(const c of D.champions){
   if(no.has(c.key))continue;
   let score=0,why=null;
   for(const r of roles)if(c.roles.includes(r)){const v=comfort(targets[r],c);if(v>score||!why){score=Math.max(score,v);if(v>=score)why={role:r,player:targets[r]?.name||targets[r]?.id||'',champ:c.key}}}
   score+=(c.roles.filter(r=>roles.includes(r)).length-1)*.4; // flex threats are worth more
   if(!best||score>best.score||score===best.score&&c.key<best.key)best={key:c.key,score,why};
  }
  banWhy=best?.why||null;return best?.key||null;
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
  return {side:q.side,enemy:other(q.side),step:q.step,total:ORDER.length,done,turn:side,type,yourTurn:!done&&side===q.side,aiTurn:!done&&side!==q.side,
   bans:{blue:q.bans.blue.slice(),red:q.bans.red.slice()},
   // M6 (audit P2-5): the AI's flex roles stay hidden until the draft ends (the screen promises it; the API used to hand them out)
   picks:{blue:q.picks.blue.map(p=>({...p,role:!done&&'blue'!==q.side?null:p.role})),red:q.picks.red.map(p=>({...p,role:!done&&'red'!==q.side?null:p.role}))},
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
 // E.phasePaced: the screen drives the AI one step at a time (E.phaseAIStep) so each ban/pick takes its time
 E.phasePaced=false;
 E.phaseAI=function(s,force){
  if(E.phasePaced&&!force)return 0;
  const q=state(s);if(!q)return 0;let n=0;
  while(q.step<ORDER.length&&ORDER[q.step][0]!==q.side){
   const [side,type]=ORDER[q.step];
   if(type==="ban"){const k=aiBan(s,side);if(!k)return n;apply(s,side,type,k)}
   else{const p=aiPick(s,side);if(!p)return n;apply(s,side,type,p.key,p.role)}
   n++;
  }
  return n;
 };
 // one AI step (the opponent's turn), with the reason the commission can explain
 E.phaseAIStep=function(s){
  const q=state(s);if(!q||q.step>=ORDER.length)return null;const [side,type]=ORDER[q.step];if(side===q.side)return null;
  if(type==="ban"){const k=aiBan(s,side);if(!k)return null;const why=banWhy;apply(s,side,type,k);return {side,type,key:k,why}}
  const p=aiPick(s,side);if(!p)return null;apply(s,side,type,p.key,p.role);return {side,type,key:p.key,role:s.phase.step>=ORDER.length?p.role:null}
 };
 // Commission scouting: each player's most played champions (games, win rate), from the pool data; nothing invented
 E.phaseScout=function(s,which){
  const q=state(s);if(!q)return [];const side=which==="own"?q.side:other(q.side),no=blocked(s,q),pl=players(s,side);
  return Object.entries(pl).map(([role,p])=>({role,player:p?.name||p?.id||"",top:(p?.pool||[]).map(x=>{const c=D.champions.find(c=>c.name===x[0]||c.key===x[0]);const n=Number(x[1])||0,w=Number(x[2]);return {key:c?.key||null,name:c?.name||String(x[0]),n,wr:Number.isFinite(w)&&n>0&&w<=n?Math.round(w/n*100):null,gone:!!(c&&no.has(c.key))}}).sort((a,b)=>b.n-a.n).slice(0,4)}));
 };
 // Composition read of both sides from the champions' simulated traits: damage mix always, what is missing from the
 // third pick on (before that, nothing is "missing" yet). A pick covers a need when its trait is 6 or more.
 E.phaseComp=function(s){
  const q=state(s);if(!q)return [];
  return ["blue","red"].map(side=>{const cs=q.picks[side].map(p=>D.champions.find(c=>c.key===p.key)).filter(Boolean),has=k=>cs.some(c=>(Number(c.traits?.[k])||0)>=6);
   const ap=cs.some(c=>c.dmg==="AP"),ad=cs.some(c=>c.dmg==="AD");
   return {side,yours:side===q.side,picks:cs.length,damage:!cs.length?null:ap&&ad?"dano misto":ap?"só dano mágico":ad?"só dano físico":null,
    missing:cs.length<3?[]:[["frontline","linha de frente"],["engage","iniciação"],["cc","controle"]].filter(([k])=>!has(k)).map(([,n])=>n)}});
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
 // Coach recommendations for the user's step, with reasons (comfort, counter, synergy, flex, denial).
 // M6: the advice panels may not use the AI's hidden positions. Before the draft ends they work from what the user can infer:
 // each enemy champion in its usual role, in pick order. The AI itself and the automatic pick are unchanged (match results).
 function enemySeen(q){const real=q.picks[other(q.side)];if(q.step>=ORDER.length)return real;const used=new Set();
  return real.map(p=>{const role=(C.get(p.key)?.roles||[]).find(r=>!used.has(r))||R.find(r=>!used.has(r));used.add(role);return {key:p.key,role}})}
 E.phaseRecommend=function(s,n=3){
  const q=state(s);if(!q||q.step>=ORDER.length||ORDER[q.step][0]!==q.side)return [];
  const type=ORDER[q.step][1],me=q.side,foe=other(me),no=blocked(s,q),mine=players(s,me),theirs=players(s,foe);
  const C2=k=>C.get(k),gamesOn=(p,c)=>Number((p?.pool||[]).find(x=>x[0]===c.name||x[0]===c.key)?.[1])||0;
  const out=[];
  if(type==="ban"){
   const used=new Set(enemySeen(q).map(p=>p.role)),roles=R.filter(r=>!used.has(r));
   for(const c of D.champions){if(no.has(c.key))continue;let best=null;
    for(const r of roles)if(c.roles.includes(r)){const v=comfort(theirs[r],c);if(!best||v>best.v)best={v,r}}
    if(!best)continue;
    out.push({key:c.key,score:best.v+(c.roles.filter(r=>roles.includes(r)).length-1)*.4,reasons:[`${theirs[best.r]?.name||'Adversário'} tem ${gamesOn(theirs[best.r],c)} jogos com ele`,...(c.roles.filter(r=>roles.includes(r)).length>1?['ameaça flex']:[])]});
   }
  }else{
   const roles=openRoles(q,me),against=Object.fromEntries(enemySeen(q).map(p=>[p.role,p.key])),ownPicks=q.picks[me].map(p=>({c:C2(p.key),r:p.role}));
   for(const c of D.champions){if(no.has(c.key))continue;
    for(const r of roles){if(!c.roles.includes(r))continue;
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
  const over=q.step>=ORDER.length,vs=enemySeen(q).map(p=>({key:p.key,role:over?p.role:null,edge:c.roles.includes(p.role)?tools.laneEdge(c,C.get(p.key),p.role):null}));
  const with_=q.picks[me].map(p=>({key:p.key,synergy:tools.pair(c,C.get(p.key),c.roles[0],p.role)}));
  return {key,roles:c.roles.slice(),dmg:c.dmg,traits:{...(c.traits||{})},vs,with:with_};
 };
 E.phaseAuto=function(s){const q=state(s);if(!q)return "Inicie o draft primeiro.";const was=E.phasePaced;E.phasePaced=false;try{E.phaseAI(s,true)}finally{E.phasePaced=was}
  E.phasePaced=false;try{return phaseAutoRun(s,q)}finally{E.phasePaced=was}};
 function phaseAutoRun(s,q){while(q.step<ORDER.length){const x=E.phaseSuggest(s);if(!x)return "Sem escolha legal disponível.";const e=E.phaseAct(s,x.key,x.role);if(e)return e}return ""};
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
