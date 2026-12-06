/* NEXUS — card mode contracts v1 (ut-contratos). Original module, pure logic, no DOM and no save access.
   The same file is meant to run in the browser and in the future authoritative server: versioned shapes for card,
   squad, snapshot, room and match result, with validators and the room state machine. Friendly matches only: no
   economic reward in the beta (reward.kind === 'none'). Nothing here is official until a server runs it; the offline
   prototype never migrates into an official economy. Determinism: matches take a seed, never Math.random. */
(function(g){
 'use strict';
 const V=1,ROLES=['top','jungle','mid','adc','sup'],RARITIES=['FLASH','ELITE','OURO','PRATA','BRONZE'];
 const STATES=['open','full','ready','playing','done','cancelled','expired'];
 const TACTICS=['balanced','aggressive','objectives','split','scaling'];
 const TTL={open:30*60e3,full:15*60e3};// room expires if nobody joins / nobody confirms in time
 const isStr=(x,max=64)=>typeof x==='string'&&x.length>0&&x.length<=max;
 // FNV-1a 32-bit over a string: stable hash for snapshots and seeds (not a security primitive)
 function fnv(str){let h=0x811c9dc5;for(let i=0;i<str.length;i++){h^=str.charCodeAt(i);h=Math.imul(h,0x01000193)>>>0}return h>>>0}
 function rng(seed){let a=seed>>>0;return function(){a=(a+0x6D2B79F5)>>>0;let t=a;t=Math.imul(t^(t>>>15),t|1);t^=t+Math.imul(t^(t>>>7),t|61);return ((t^(t>>>14))>>>0)/4294967296}}
 const canon=x=>JSON.stringify(x,Object.keys(x).sort());

 function validateCard(c){
  const e=[];if(!c||typeof c!=='object')return ['carta ausente'];
  if(!isStr(c.uid))e.push('uid');if(!isStr(c.id))e.push('id');if(!ROLES.includes(c.role))e.push('role');
  if(!Number.isInteger(c.rating)||c.rating<40||c.rating>99)e.push('rating');if(!RARITIES.includes(c.rarity))e.push('rarity');
  return e;
 }
 // squad {role: uid}; every slot filled with an owned card of that role, no card twice
 function validateSquad(squad,cards){
  const e=[],byUid=new Map((cards||[]).map(c=>[c.uid,c])),seen=new Set();
  for(const r of ROLES){const uid=squad?.[r],c=byUid.get(uid);
   if(!c){e.push(r+': carta não pertence à coleção');continue}
   if(seen.has(uid))e.push(r+': carta repetida');seen.add(uid);
   if(c.role!==r)e.push(r+': posição da carta é '+c.role);
   if(c.loan)e.push(r+': carta de empréstimo não pode ser usada online');
   if(c.recovery)e.push(r+': carta de recuperação não pode ser usada online');
   const ce=validateCard(c);if(ce.length)e.push(r+': carta inválida ('+ce.join(', ')+')');
  }
  return e;
 }
 // immutable lineup taken when a player marks "Pronto": only what the match needs, plus a hash
 function snapshot(squad,cards,tactic='balanced'){
  const e=validateSquad(squad,cards);if(e.length)return {error:e.join('; ')};
  if(!TACTICS.includes(tactic))return {error:'tática inválida'};
  const byUid=new Map(cards.map(c=>[c.uid,c]));
  const lineup=Object.fromEntries(ROLES.map(r=>{const c=byUid.get(squad[r]);return [r,{uid:c.uid,id:c.id,rating:c.rating}]}));
  const body={v:V,tactic,lineup};
  return Object.freeze({...body,hash:fnv(JSON.stringify([V,tactic,ROLES.map(r=>[r,lineup[r].uid,lineup[r].id,lineup[r].rating])]))});
 }
 function validateSnapshot(s){
  if(!s||s.v!==V)return ['versão do snapshot'];const e=[];if(!TACTICS.includes(s.tactic))e.push('tactic');
  for(const r of ROLES){const x=s.lineup?.[r];if(!x||!isStr(x.uid)||!isStr(x.id)||!Number.isInteger(x.rating)||x.rating<40||x.rating>99)e.push(r)}
  if(!e.length&&snapshotHash(s)!==s.hash)e.push('hash');
  return e;
 }
 const snapshotHash=s=>fnv(JSON.stringify([V,s.tactic,ROLES.map(r=>[r,s.lineup[r].uid,s.lineup[r].id,s.lineup[r].rating])]));
 // players for the shared engine: the real player record with the card rating as overall
 function toPlayers(s,P){return Object.fromEntries(ROLES.map(r=>{const x=s.lineup[r],p=P[x.id];return [r,p?{...p,role:r,overall:x.rating}:null]}))}

 // ---- room state machine. Transitions are pure: (room, action) -> {room} | {error}. The caller persists.
 function code(id){const A='ABCDEFGHJKLMNPQRSTUVWXYZ23456789';let h=fnv('code:'+id),out='';for(let i=0;i<6;i++){out+=A[h%A.length];h=Math.floor(h/A.length)||fnv(out+id)}return out}
 function createRoom({id,host,visibility='private',now,choiceMs=0}){
  if(!isStr(id)||!isStr(host))return {error:'sala ou anfitrião inválido'};
  if(!['public','private'].includes(visibility))return {error:'visibilidade inválida'};
  if(!Number.isFinite(now))return {error:'relógio ausente'};
  return {room:{v:V,id,code:code(id),visibility,host,guest:null,invited:null,state:'open',createdAt:now,updatedAt:now,expiresAt:now+TTL.open,snapshots:{},seed:null,result:null,reward:{kind:'none'},rev:1,
   // ut-online-sync: optional decision window (ms, max 60 s) opened when both are ready; 0 = no window (rooms as before)
   ...(Number.isFinite(choiceMs)&&choiceMs>0?{choiceMs:Math.min(60e3,Math.round(choiceMs))}:{})}};
 }
 const next=(room,patch,now)=>({room:{...room,...patch,updatedAt:now,rev:room.rev+1}});
 const live=r=>!['done','cancelled','expired'].includes(r.state);
 function expire(room,now){if(live(room)&&room.state!=='playing'&&now>=room.expiresAt)return next(room,{state:'expired'},now);return {room}}
 function invite(room,{by,user,now}){
  room=expire(room,now).room;if(room.state!=='open')return {error:'sala não está aberta'};
  if(by!==room.host)return {error:'só o anfitrião convida'};if(!isStr(user)||user===room.host)return {error:'convidado inválido'};
  return next(room,{invited:user},now);
 }
 function join(room,{user,code:c,now}){
  room=expire(room,now).room;if(room.state!=='open')return {error:room.state==='expired'?'sala expirada':'sala indisponível'};
  if(!isStr(user)||user===room.host)return {error:'usuário inválido'};
  // private rooms: the code or an invitation is required; a third user never gets in
  if(room.visibility==='private'&&c!==room.code&&room.invited!==user)return {error:'sala privada: código ou convite necessário'};
  // the pending invitation ends here: a stale invite must not keep access to the room (GEMINI-REVIEW server-review)
  return next(room,{guest:user,invited:null,state:'full',expiresAt:now+TTL.full},now);
 }
 function decline(room,{user,now}){room=expire(room,now).room;if(room.invited!==user||room.state!=='open')return {error:'nenhum convite pendente'};return next(room,{invited:null},now)}
 function leave(room,{user,now}){
  room=expire(room,now).room;if(!live(room)||room.state==='playing')return {error:'não é possível sair agora'};
  if(user===room.host)return next(room,{state:'cancelled'},now);
  if(user===room.guest)return next(room,{guest:null,state:'open',snapshots:{},expiresAt:now+TTL.open},now);
  return {error:'usuário não está na sala'};
 }
 // "Pronto": stores the immutable snapshot; it cannot be replaced afterwards. Both ready -> seed fixed, state ready.
 function ready(room,{user,snap,now}){
  room=expire(room,now).room;if(room.state!=='full')return {error:room.state==='expired'?'sala expirada':'sala não está completa'};
  const side=user===room.host?'host':user===room.guest?'guest':null;if(!side)return {error:'usuário não está na sala'};
  if(room.snapshots[side])return {error:'elenco já confirmado'};
  const e=validateSnapshot(snap);if(e.length)return {error:'snapshot inválido: '+e.join(', ')};
  const snapshots={...room.snapshots,[side]:snap};
  if(!(snapshots.host&&snapshots.guest))return next(room,{snapshots},now);
  // neither side alone picks the seed; the server will mix in a secret it never discloses before the result
  return next(room,{snapshots,state:'ready',expiresAt:now+TTL.full,...(room.choiceMs>0?{choice:{opens:now,until:now+room.choiceMs,host:null,guest:null}}:{}),seed:fnv([room.id,snapshots.host.hash,snapshots.guest.hash].join(':'))},now);
 }
 // DECISION WINDOW on the server clock (ut-online-sync): after both lineups are locked, each side may answer the other
 // with a final tactic until the same deadline for both; one answer per side, no change afterwards; a side that does not
 // answer keeps its snapshot tactic. The match cannot start while the window is open and someone has not answered.
 function choose(room,{user,tactic,now}){
  room=expire(room,now).room;if(room.state!=='ready')return {error:'sala não está pronta'};
  const ch=room.choice;if(!ch)return {error:'esta sala não tem janela de escolha'};if(now>=ch.until)return {error:'janela de escolha encerrada'};
  const side=user===room.host?'host':user===room.guest?'guest':null;if(!side)return {error:'usuário não está na sala'};
  if(ch[side])return {error:'escolha já registrada'};if(!TACTICS.includes(tactic))return {error:'tática inválida'};
  return next(room,{choice:{...ch,[side]:{tactic,at:now}}},now);
 }
 const windowOpen=(room,now)=>!!(room.choice&&now<room.choice.until&&!(room.choice.host&&room.choice.guest));
 const tacticOf=(room,side)=>room.choice?.[side]?.tactic||room.snapshots[side].tactic;
 // runs once: a room already done returns its stored result (idempotent; replays never change the outcome)
 // seedOf: the server's keyed mix (HMAC) of the public seed; without it, the plain FNV mix of the local prototype
 function play(room,{E,P,now,secret='',seedOf=null,show=SHOW}){
  if(room.state==='done')return {room,repeated:true};
  room=expire(room,now).room;if(room.state!=='ready')return {error:room.state==='expired'?'sala expirada':'sala não está pronta'};
  if(windowOpen(room,now))return {error:'janela de escolha aberta'};
  const seed=seedOf?seedOf(room.seed)>>>0:secret?fnv(room.seed+':'+secret):room.seed;
  const result=matchResult(room,{E,P,seed});if(result.error)return {error:result.error};
  return finish(room,result,now,show);
 }
 // the heavy, pure part of play(): same snapshots + same seed -> same result (the server may run it in a worker thread)
 function matchResult(room,{E,P,seed}){
  const g2=E.squadMatch({blue:toPlayers(room.snapshots.host,P),red:toPlayers(room.snapshots.guest,P),blueTactic:tacticOf(room,'host'),redTactic:tacticOf(room,'guest')},rng(seed));
  if(g2.error)return {error:g2.error};
  return {v:V,winner:g2.win?room.host:room.guest,kills:[g2.kills,g2.enemy],minutes:g2.minutes,draft:g2.draft,report:g2.report,events:g2.events,seed};
 }
 // the transition of play() with a result computed elsewhere: idempotent (done -> repeated), refuses rooms not ready
 function finish(room,result,now,show=SHOW){
  if(room.state==='done')return {room,repeated:true};
  room=expire(room,now).room;if(room.state!=='ready')return {error:room.state==='expired'?'sala expirada':'sala não está pronta'};
  if(windowOpen(room,now))return {error:'janela de escolha aberta'};
  if(!result||result.v!==V||result.seed==null)return {error:'resultado inválido'};
  // the clock is written into the room: every reader (both players, a rejoin, a restart) uses the same one
  return next(room,{state:'done',result,show:{from:now+show.lead,speed:show.speed}},now);
 }
 // ut-online-sync (CHATGPT-REVIEW 7426507785): ONE presentation clock, owned by the server. Both players watch the same
 // match second at the same time (start = showFrom, fixed speed): nobody can speed up, skip or learn the result early,
 // because the server only hands out what already happened on that clock. Rejoin = ask again (stateless, resyncs).
 const SHOW={lead:4000,speed:8};
 function presentation(room,now){if(!room||room.state!=='done'||!room.result)return null;
  const sh=room.show||{},from=Number.isFinite(sh.from)?sh.from:room.updatedAt,speed=Number(sh.speed)>0?Number(sh.speed):SHOW.speed;// rooms finished before this field: finish time, default speed
  const total=Math.max(1,Math.round((Number(room.result.minutes)||0)*60));
  const t=Math.max(0,Math.min(total,(now-from)/1000*speed));
  return {from,speed,total,t:Math.floor(t),revealed:now>=from+total*1000/speed}}
 // the part of the report already shown at match second t: snapshots are taken at second 55 of each minute
 function reportUntil(rep,t){if(!rep)return null;const at=e=>Number.isFinite(e?.t)&&e.t<=t;
  return {...rep,snapshots:(rep.snapshots||[]).filter(s=>s.minute*60-5<=t),feed:(rep.feed||[]).filter(at),partial:true,until:t}}
 // tiny in-memory adapter with the same contract the server will expose (no UI, no persistence): used by tests
 function memoryRooms({now=()=>Date.now()}={}){
  const rooms=new Map();let n=0;
  const apply=(id,fn)=>{const r=rooms.get(id);if(!r)return {error:'sala inexistente'};const out=fn(r);if(out.room)rooms.set(id,out.room);return out};
  return {
   create:(host,visibility,choiceMs)=>{const out=createRoom({id:'r'+(++n),host,visibility,now:now(),choiceMs});if(out.room)rooms.set(out.room.id,out.room);return out},
   get:id=>rooms.get(id)||null,
   byCode:c=>[...rooms.values()].find(r=>r.code===c)||null,
   listPublic:()=>[...rooms.values()].map(r=>expire(r,now()).room).filter(r=>r.visibility==='public'&&r.state==='open'),
   invite:(id,by,user)=>apply(id,r=>invite(r,{by,user,now:now()})),
   join:(id,user,c)=>apply(id,r=>join(r,{user,code:c,now:now()})),
   decline:(id,user)=>apply(id,r=>decline(r,{user,now:now()})),
   leave:(id,user)=>apply(id,r=>leave(r,{user,now:now()})),
   ready:(id,user,snap)=>apply(id,r=>ready(r,{user,snap,now:now()})),
   choose:(id,user,tactic)=>apply(id,r=>choose(r,{user,tactic,now:now()})),
   play:(id,deps)=>apply(id,r=>play(r,{...deps,now:now()})),
  };
 }
 g.NexusCards={V,ROLES,RARITIES,STATES,TACTICS,TTL,SHOW,presentation,reportUntil,fnv,rng,validateCard,validateSquad,snapshot,validateSnapshot,toPlayers,
  createRoom,invite,join,decline,leave,ready,choose,play,matchResult,finish,expire,memoryRooms,windowOpen};
})(typeof window!=='undefined'?window:globalThis);
