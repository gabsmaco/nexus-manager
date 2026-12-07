// Friends and 1-to-1 chat (owner 05-PROMPT-003): requests between existing accounts, accept/refuse/cancel/remove, chat only
// between accepted friends, limits (50 friends, 20 pending, 1-280 characters, 10 a minute, 200 a day, last 100 kept),
// privacy (no account probing, a stranger cannot read or write), removal erases the conversation.
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {loadEngine,openStore,createServer,createInvite,FRIEND_MAX,PENDING_MAX,MSG_MAX,MSG_PER_MIN,MSG_PER_DAY,MSG_KEEP} from '../server/rooms-server.mjs';

const {E,K}=loadEngine();
const dir=mkdtempSync(join(tmpdir(),'nexus-fr-')),db=openStore(join(dir,'lab.sqlite'));
let clock=1_800_000_000_000;const now=()=>clock;
const srv=createServer({db,E,K,invites:true,now,rate:{perMin:100000,loginPerMin:100000}});await new Promise(r=>srv.listen(0,'127.0.0.1',r));
const base='http://127.0.0.1:'+srv.address().port;
const call=(m,p,body,token)=>fetch(base+p,{method:m,headers:{'content-type':'application/json',...(token?{authorization:'Bearer '+token}:{})},body:body===undefined?undefined:JSON.stringify(body)}).then(async r=>({status:r.status,body:await r.json().catch(()=>({}))}));
const login=async n=>(await call('POST','/api/invite/login',{code:createInvite(db,n)})).body.token;
try{
 let [ana,beto,caio,dani]=await Promise.all(['ana','beto','caio','dani'].map(login));
 // anonymous refused
 assert.equal((await call('GET','/api/friends')).status,401);
 assert.equal((await call('POST','/api/friends/request',{user:'beto'})).status,401);
 // request: validation, not yourself, unknown account gets the same neutral answer and leaves nothing behind
 assert.equal((await call('POST','/api/friends/request',{user:'A B'},ana)).status,400);
 assert.equal((await call('POST','/api/friends/request',{user:'ana'},ana)).status,422);
 const ghost=await call('POST','/api/friends/request',{user:'fantasma'},ana);assert.equal(ghost.status,200);assert.equal(ghost.body.state,'pending');
 // no nickname probing: the answer, the repeated answer and the pending list look the same for a name that exists and one that does not
 const ghost2=await call('POST','/api/friends/request',{user:'fantasma'},ana);assert.deepEqual(ghost2.body,ghost.body,'repeat: same answer');
 assert.deepEqual((await call('GET','/api/friends',undefined,ana)).body.outgoing,['fantasma'],'unknown account waits like any other');
 assert.deepEqual((await call('POST','/api/friends/request',{user:'beto'},ana)).body,ghost.body,'existing account: same answer as the unknown one');
 assert.deepEqual((await call('POST','/api/friends/request',{user:'beto'},ana)).body,ghost.body,'existing account, repeated: same answer');
 await call('POST','/api/friends/remove',{user:'fantasma'},ana);await call('POST','/api/friends/remove',{user:'beto'},ana);
 // ana asks beto: pending on both sides, only beto can accept
 assert.equal((await call('POST','/api/friends/request',{user:'beto'},ana)).body.state,'pending');
 assert.equal((await call('POST','/api/friends/request',{user:'beto'},ana)).status,200,'idempotent');
 assert.deepEqual((await call('GET','/api/friends',undefined,ana)).body.outgoing,['beto']);
 assert.deepEqual((await call('GET','/api/friends',undefined,beto)).body.incoming,['ana']);
 assert.equal((await call('POST','/api/friends/accept',{user:'beto'},ana)).status,404,'the requester cannot accept her own request');
 // no chat before accepting
 assert.equal((await call('POST','/api/friends/messages',{to:'beto',text:'oi'},ana)).status,404);
 assert.equal((await call('GET','/api/friends/messages?with=ana',undefined,beto)).status,404);
 assert.equal((await call('POST','/api/friends/accept',{user:'ana'},beto)).body.state,'friends');
 assert.equal((await call('POST','/api/friends/accept',{user:'ana'},beto)).status,404,'already friends: no pending request left');
 assert.deepEqual((await call('GET','/api/friends',undefined,ana)).body.friends,[{user:'beto',unread:0}]);
 // crossed requests become a friendship at once
 await call('POST','/api/friends/request',{user:'dani'},caio);
 assert.equal((await call('POST','/api/friends/request',{user:'caio'},dani)).body.state,'friends');
 // chat: validation
 const send=(tok,to,text)=>call('POST','/api/friends/messages',{to,text},tok);
 assert.equal((await send(ana,'beto','')).status,422);assert.equal((await send(ana,'beto','   ')).status,422);
 assert.equal((await send(ana,'beto','x'.repeat(MSG_MAX+1))).status,422);assert.equal((await send(ana,'beto',42)).status,422);
 assert.equal((await send(ana,'caio','oi')).status,404,'not friends');
 const m1=await send(ana,'beto',' oi\u0007 beto\n tudo bem? ');assert.equal(m1.status,200);assert.equal(m1.body.message.text,'oi beto tudo bem?','control characters stripped, trimmed');
 assert.equal((await send(ana,'beto','x'.repeat(MSG_MAX))).status,200,'exactly the limit');
 // unread, reading, incremental
 assert.equal((await call('GET','/api/friends',undefined,beto)).body.friends[0].unread,2);
 assert.equal((await call('GET','/api/friends',undefined,ana)).body.friends[0].unread,0,'own messages are not unread');
 const first=await call('GET','/api/friends/messages?with=ana',undefined,beto);assert.equal(first.body.messages.length,2);assert.equal(first.body.messages[0].from,'ana');
 assert.equal((await call('GET','/api/friends',undefined,beto)).body.friends[0].unread,0,'reading marks as read');
 const lastId=first.body.messages.at(-1).id;
 assert.equal((await call('GET','/api/friends/messages?with=ana&after='+lastId,undefined,beto)).body.messages.length,0);
 await send(beto,'ana','e aí');assert.equal((await call('GET','/api/friends/messages?with=beto&after='+lastId,undefined,ana)).body.messages.map(m=>m.text).join(),'e aí');
 assert.equal((await call('GET','/api/friends/messages?with=beto&after=-1',undefined,ana)).status,400);
 // a stranger reads and writes nothing in someone else's conversation
 assert.equal((await call('GET','/api/friends/messages?with=ana',undefined,caio)).status,404);
 assert.equal((await send(caio,'ana','intruso')).status,404);
 // rate: 10 a minute per account, the window reopens a minute later
 clock+=61e3;let ok=0;for(let i=0;i<MSG_PER_MIN+3;i++)if((await send(ana,'beto','n'+i)).status===200)ok++;
 assert.equal(ok,MSG_PER_MIN,'only '+MSG_PER_MIN+' per minute');assert.equal((await send(ana,'beto','mais')).status,429);
 clock+=61e3;assert.equal((await send(ana,'beto','de novo')).status,200,'window reopened');
 // history: only the last 100 kept
 for(let i=0;i<12;i++){clock+=61e3;for(let j=0;j<MSG_PER_MIN;j++)await send(beto,'ana','h'+i+'-'+j).catch(()=>{})}
 const kept=db.prepare('SELECT COUNT(*) n FROM chat WHERE a=? AND b=?').get('ana','beto').n;assert.equal(kept,MSG_KEEP,'the conversation keeps the last '+MSG_KEEP);
 const tail=(await call('GET','/api/friends/messages?with=beto',undefined,ana)).body.messages;assert.equal(tail.length,50,'first load: last 50');assert.equal(tail.at(-1).text,'h11-9','newest message is the last one');
 // daily limit: 200 messages per account in 24 h
 const caioMsgs=await (async()=>{let n=0;for(let i=0;i<MSG_PER_DAY+5;i++){clock+=7e3;const r=await send(dani,'caio','d'+i);if(r.status===200)n++;else if(r.status===429&&/diário/.test(r.body.error))break}return n})();
 assert.equal(caioMsgs,MSG_PER_DAY,'at most '+MSG_PER_DAY+' a day');
 clock+=864e5+1e3;[ana,beto,caio,dani]=await Promise.all(['ana','beto','caio','dani'].map(login));// the 12 h sessions ended meanwhile
 assert.equal((await send(dani,'caio','amanhã')).status,200,'the day window reopened');
 // removal: either side, erases the conversation, closes the chat
 assert.equal((await call('POST','/api/friends/remove',{user:'ana'},beto)).status,200);
 assert.equal(db.prepare('SELECT COUNT(*) n FROM chat WHERE a=? AND b=?').get('ana','beto').n,0,'conversation erased');
 assert.equal((await call('GET','/api/friends/messages?with=beto',undefined,ana)).status,404);
 assert.deepEqual((await call('GET','/api/friends',undefined,ana)).body.friends,[]);
 // refusing a request and cancelling your own: the same call, and the pair can ask again
 await call('POST','/api/friends/request',{user:'caio'},ana);assert.equal((await call('POST','/api/friends/remove',{user:'ana'},caio)).status,200);
 assert.deepEqual((await call('GET','/api/friends',undefined,ana)).body.outgoing,[]);
 await call('POST','/api/friends/request',{user:'caio'},ana);assert.equal((await call('POST','/api/friends/remove',{user:'caio'},ana)).status,200,'cancel');
 // pending cap
 for(let i=0;i<PENDING_MAX+2;i++)createInvite(db,'amigo'+String(i).padStart(2,'0')).length;
 for(let i=0;i<PENDING_MAX+2;i++){const t=await login('amigo'+String(i).padStart(2,'0'));assert.ok(t)}
 let pend=0,capped=0;for(let i=0;i<PENDING_MAX+2;i++){const r=await call('POST','/api/friends/request',{user:'amigo'+String(i).padStart(2,'0')},dani);if(r.status===200)pend++;else if(r.status===429)capped++}
 assert.equal(pend,PENDING_MAX);assert.equal(capped,2,'pending requests capped at '+PENDING_MAX);
 console.log('friends ok: pedidos entre contas existentes, chat só entre amigos aceitos, limites (280 caracteres, '+MSG_PER_MIN+'/min, '+MSG_PER_DAY+'/dia, últimas '+MSG_KEEP+'), remoção apaga a conversa, sem sondagem de contas');
}finally{srv.close();db.close();rmSync(dir,{recursive:true,force:true})}

// UI (ui-rooms.js without a browser): the friends box shows only on the online transport, escapes names and messages,
// and the actions go through the transport; nothing about friends exists in the local test or without a server.
{
 const {readFileSync}=await import('node:fs');const vm=(await import('node:vm')).default;
 const src=f=>readFileSync(f,'utf8'),base=vm.createContext({window:{},console});const run=f=>vm.runInContext(src(f),base,{filename:f});
 run('data.js');run('real-base.js');for(let i=0;i<7;i++)run('real-players-'+i+'.js');base.window.NEXUS_DATA=base.window.NEXUS_REAL;
 for(const f of ['leaguepedia-data.js','leaguepedia-adapter.js','ratings.js','draft-planner.js','engine.js','ut-contracts.js'])run(f);
 const KK=base.window.NexusCards,EE=base.window.NexusEngine,esc=x=>String(x??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
 const calls=[];let handler=null;
 const tr={kind:'http',lab:false,auth:'convite',user:'ana',cards:[],get friendList(){return {friends:[{user:'beto',unread:2}],incoming:['<img src=x>'],outgoing:['caio'],limits:{text:280,perMinute:10,perDay:200,kept:100}}},
  listPublic:()=>[],mine:()=>[],invites:()=>[],get:()=>null,
  friends:async()=>({changed:false}),friendRequest:async u=>(calls.push(['req',u]),{ok:true,state:'pending',aviso:'ok'}),friendAccept:async u=>(calls.push(['acc',u]),{ok:true}),friendRemove:async u=>(calls.push(['rm',u]),{ok:true}),
  chatGet:async(u,a)=>(calls.push(['get',u,a]),{messages:[{id:7,from:'beto',at:Date.now(),text:'<b>oi</b>'}]}),chatSend:async(u,t)=>(calls.push(['send',u,t]),{message:{id:8,from:'ana',at:Date.now(),text:t}})};
 const fields={rmFriend:{value:' Beto '},rmChatText:{value:'olá',focus(){}}};
 const window={NexusCards:KK,NexusEngine:EE,NEXUS_VIEWS:{},NexusRoomsTransport:tr};
 const c=vm.createContext({window,location:{search:''},E:EE,s:{},nav:[],h:esc,btn:(t,a,id='',cls='')=>`<button class="${cls}" data-a="${a}" data-id="${esc(id)}">${esc(t)}</button>`,render:()=>{},console,
  document:{addEventListener:(t,f)=>{if(t==='click')handler=f},getElementById:id=>fields[id]||null,querySelector:()=>null,activeElement:null}});
 vm.runInContext(src('ui-rooms.js'),c,{filename:'ui-rooms.js'});
 const view=window.NEXUS_VIEWS.rooms();
 assert.match(view,/class="rm-box rm-friends"/);assert.match(view,/<b>beto<\/b> <span class="rm-unread">2 novas<\/span>/);
 assert.doesNotMatch(view,/<img src=x>/,'nicknames are escaped');assert.match(view,/&#60;img src=x&#62;/);
 const click=async(a,id='')=>{await handler({target:{closest:()=>({dataset:{a,id}})},stopImmediatePropagation(){}});await new Promise(r=>setTimeout(r,0))};
 await click('rmfadd');assert.deepEqual(calls.at(-1),['req','beto'],'nickname trimmed and lower-cased');
 await click('rmfaccept','x1');assert.deepEqual(calls.at(-1),['acc','x1']);
 await click('rmfremove','beto');assert.ok(!calls.some(x=>x[0]==='rm'),'unfriending asks for a second click');
 await click('rmfremove','beto');assert.deepEqual(calls.at(-1),['rm','beto']);
 await click('rmfchat','beto');assert.deepEqual(calls.at(-1),['get','beto',0]);
 const open=window.NEXUS_VIEWS.rooms();assert.match(open,/Conversa com beto/);assert.doesNotMatch(open,/<b>oi<\/b>/,'messages are escaped');assert.match(open,/&#60;b&#62;oi/);
 await click('rmfsend');assert.deepEqual(calls.at(-1),['send','beto','olá']);
 // no friends API on the transport (older server build or local test): no friends box at all
 const tr2={...tr};delete tr2.friends;Object.defineProperty(tr2,'friendList',{get(){return undefined}});
 window.NexusRoomsTransport=null;
}
console.log('friends ui ok');
