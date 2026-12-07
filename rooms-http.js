/* NEXUS — HTTP transport for the Salas screen (beta-servidor-poc). Talks to the authoritative rooms server
   (server/rooms-server.mjs) on the SAME origin, and only when the page was served by that server: rooms-config.js
   sets window.NEXUS_ROOMS_API there; the published build ships it as null, so nothing here runs in production.
   Lab beta: loopback origins only. The server decides everything (cards, snapshot, match, result); this file only
   relays requests and keeps a small cache so the screen can render synchronously. Session token in sessionStorage
   (cleared when the tab closes); never in the career save. */
(function(){
 'use strict';
 const API=window.NEXUS_ROOMS_API,K=window.NexusCards;
 if(typeof API!=='string'||!/^\/[a-z]+$/.test(API)||!K)return;
 if(!/^(127\.0\.0\.1|localhost)$/.test(location.hostname))return;
 const SS=window.sessionStorage,TK='nexus.rooms.token',UK='nexus.rooms.user';
 let token=SS.getItem(TK),user=SS.getItem(UK),pub=[],mine=[],invites=[],cards=[],fr={friends:[],incoming:[],outgoing:[],limits:null};
 const cache=new Map();
 const forget=()=>{token=null;user=null;SS.removeItem(TK);SS.removeItem(UK);cache.clear();pub=[];mine=[];invites=[];cards=[];fr={friends:[],incoming:[],outgoing:[],limits:null}};
 async function call(method,path,body){
  let r;try{r=await fetch(API+path,{method,headers:{'content-type':'application/json',...(token?{authorization:'Bearer '+token}:{})},body:body===undefined?undefined:JSON.stringify(body)})}
  catch{return {error:'servidor de salas inacessível'}}
  let j={};try{j=await r.json()}catch{}
  if(r.status===401&&token&&!/\/(test|invite)\/login$/.test(path))forget();
  return r.ok?j:{error:j.error||'HTTP '+r.status};
 }
 const keep=x=>{if(x&&x.room&&x.room.id)cache.set(x.room.id,x.room);return x};
 const T={
  kind:'http',lab:window.NEXUS_ROOMS_LAB===true,auth:window.NEXUS_ROOMS_AUTH==='convite'?'convite':'teste',
  get user(){return user},get cards(){return cards},
  async login(u,pin){const j=T.auth==='convite'?await call('POST','/invite/login',{code:String(pin||u||'')}):await call('POST','/test/login',{user:u,pin});if(j.error)return j;token=j.token;user=j.user;SS.setItem(TK,token);SS.setItem(UK,user);await T.refresh();return j},
  async logout(){if(token)await call('POST','/logout',{});forget();return {}},
  async feedback(cat,text){return call('POST','/feedback',{cat,text})},
  // asynchronous challenge (friendly, no reward): leave a fixed defense; challenge someone's defense while they are offline
  async leaveDefense(squad,tactic){return call('POST','/defense',{squad,tactic})},
  async defenses(){const j=await call('GET','/defenses');return j.error?j:{defenses:j.defenses||[]}},
  async challenge(target,squad,tactic){return call('POST','/defense/challenge',{target,squad,tactic})},
  // friends and 1-to-1 chat (only accepted friends; the server enforces every limit)
  get friendList(){return fr},
  async friends(){const j=await call('GET','/friends');if(j.error)return j;const ch=JSON.stringify(j)!==JSON.stringify(fr);fr=j;return {changed:ch}},
  friendRequest:u=>call('POST','/friends/request',{user:u}),
  friendAccept:u=>call('POST','/friends/accept',{user:u}),
  friendRemove:u=>call('POST','/friends/remove',{user:u}),
  chatGet:(u,after)=>call('GET','/friends/messages?with='+encodeURIComponent(u)+'&after='+(Number(after)||0)),
  chatSend:(u,text)=>call('POST','/friends/messages',{to:u,text}),
  async starter(){const j=await call('POST','/test/starter',{});if(!j.error)cards=j.cards;return j},
  // one refresh = public list + my rooms/invites + my cards, then the open room by revision (cheap when unchanged)
  async refresh(current){
   if(!token)return false;const before=JSON.stringify([pub,mine,invites,cards,current&&cache.get(current)]);
   const [p,m,c]=await Promise.all([call('GET','/rooms'),call('GET','/me/rooms'),call('GET','/me/cards')]);
   if(!p.error)pub=p.rooms;if(!c.error)cards=c.cards;
   if(!m.error){mine=m.rooms;invites=m.invites;for(const r of [...m.rooms,...m.invites])cache.set(r.id,r)}
   if(current){const x=cache.get(current),j=await call('GET','/rooms/'+current+(x?'?sinceRev='+x.rev:''));if(j.room)cache.set(current,j.room)}
   return before!==JSON.stringify([pub,mine,invites,cards,current&&cache.get(current)]);
  },
  get:id=>cache.get(id)||null,listPublic:()=>pub,mine:()=>mine,invites:()=>invites,
  create:(_u,visibility,choiceMs)=>call('POST','/rooms',choiceMs?{visibility,choiceMs}:{visibility}).then(keep),
  joinCode:code=>call('POST','/rooms/join',{code}).then(keep),
  join:(id,_u,code)=>call('POST','/rooms/'+id+'/join',code?{code}:{}).then(keep),
  invite:(id,_u,who)=>call('POST','/rooms/'+id+'/invite',{user:who}).then(keep),
  decline:id=>call('POST','/rooms/'+id+'/decline',{}),
  leave:id=>call('POST','/rooms/'+id+'/leave',{}).then(keep),
  // only the squad mapping and the tactic travel; the server rebuilds the snapshot from its own copy of the cards
  ready:(id,_u,snap)=>call('POST','/rooms/'+id+'/ready',{squad:Object.fromEntries(K.ROLES.map(r=>[r,snap.lineup[r].uid])),tactic:snap.tactic}).then(keep),
  play:id=>call('POST','/rooms/'+id+'/play',{}).then(keep),
  // decision window: the deadline is checked by the server, never by this client
  choose:(id,_u,tactic)=>call('POST','/rooms/'+id+'/choose',{tactic}).then(keep),
  replay:id=>call('GET','/rooms/'+id+'/replay'),
 };
 window.NexusRoomsTransport=T;
})();
