// Two players, two isolated pages (the real ui-rooms.js + rooms-http.js), one authoritative server over real HTTP on
// 127.0.0.1 (CHATGPT-REVIEW 7399997911 / 7400012559): login with test PIN, server-assigned lab pack, private room,
// invite seen by the other page, accept, Pronto only after picking own server cards, opponent hidden until both lock,
// match run once on the server, the same result on both pages. Also: the published config keeps the transport off.
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync,mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {loadEngine,openStore,createServer} from '../server/rooms-server.mjs';

const src=f=>readFileSync(new URL('../'+f,import.meta.url),'utf8');
const {E,K}=loadEngine();
const dir=mkdtempSync(join(tmpdir(),'nexus-online-'));
// this test drives the UI up to the result in real time: an instant presentation clock (the shared-clock rule itself
// is covered with a controlled clock in rooms-server.test.mjs)
const INSTANT={lead:0,speed:1e9};
const db=openStore(join(dir,'lab.sqlite')),srv=createServer({db,E,K,testAuth:true,show:INSTANT});
await new Promise(r=>srv.listen(0,'127.0.0.1',r));const BASE='http://127.0.0.1:'+srv.address().port;
const esc=x=>String(x??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const tick=()=>new Promise(r=>setTimeout(r,0));

function page({api='/api',hostname='127.0.0.1'}={}){
 const handlers={},fields={},store=new Map();
 const window={NexusCards:K,NexusEngine:E,NEXUS_VIEWS:{},NEXUS_ROOMS_API:api,NEXUS_ROOMS_LAB:true,
  sessionStorage:{getItem:k=>store.has(k)?store.get(k):null,setItem:(k,v)=>store.set(k,String(v)),removeItem:k=>store.delete(k)}};
 const c=vm.createContext({window,location:{hostname,search:''},E,s:{cards:[],squad:{}},nav:[['home','Central']],h:esc,console,
  fetch:(u,o)=>fetch(BASE+u,o),
  btn:(t,a,id='',cls='')=>`<button class="${cls}" data-a="${a}" data-id="${id}">${t}</button>`,render:()=>{},
  document:{addEventListener:(t,f)=>{handlers[t]=f},getElementById:id=>fields[id]??null,querySelector:()=>({value:fields.vis||'public'}),activeElement:null}});
 vm.runInContext(src('rooms-http.js'),c,{filename:'rooms-http.js'});vm.runInContext(src('ui-rooms.js'),c,{filename:'ui-rooms.js'});
 const click=(a,id='')=>handlers.click({target:{closest:()=>({dataset:{a,id}})},stopImmediatePropagation(){}});
 const choose=(role,uid)=>handlers.change({target:{closest:()=>({dataset:{rmpick:role},value:uid})}});
 const set=(id,value)=>{fields[id]={value}};
 return {view:()=>window.NEXUS_VIEWS.rooms(),click,choose,set,fields,t:window.NexusRoomsTransport,room:()=>window.DomRooms.room(),kind:()=>window.DomRooms.transport()};
}
try{
 // the published build: rooms-config.js sets null -> no transport, honest "no server" screen; foreign hosts refused
 {const ctx={window:{}};vm.runInNewContext(src('rooms-config.js'),ctx);assert.equal(ctx.window.NEXUS_ROOMS_API,null)}
 assert.equal(page({api:null}).kind(),null);assert.equal(page({hostname:'nexus-manager-sigma.vercel.app'}).kind(),null,'never on a public host');
 assert.equal(page({api:'https://evil.example/api'}).kind(),null,'same-origin path only');

 const A=page(),B=page();assert.equal(A.kind(),'http');
 assert.match(A.view(),/Entrar no laboratório de salas/);assert.match(A.view(),/não é o login oficial/i);
 A.set('rmUser',{value:'ana'}.value);A.set('rmPin','1234');await A.click('rmlogin');
 B.set('rmUser','beto');B.set('rmPin','5678');await B.click('rmlogin');
 assert.match(A.view(),/conectado como <b>ana<\/b>/);
 // wrong PIN for an existing account: refused, shown, still logged out
 {const X=page();X.set('rmUser','ana');X.set('rmPin','0000');await X.click('rmlogin');assert.match(X.view(),/PIN incorretos/);assert.equal(X.t.user,null)}

 // A creates a private room and invites B; B's page finds the invitation by polling (refresh), without the room id
 A.fields.vis='private';await A.click('rmcreate');const code=A.room().code;assert.match(code,/^[A-Z0-9]{6}$/);
 A.set('rmInvite','beto');await A.click('rminvite');
 await B.t.refresh();assert.match(B.view(),/ana<\/b>? convidou você|ana convidou você/);
 const rid=B.t.invites()[0].id;await B.click('rmaccept',rid);assert.equal(B.room().state,'full');
 await A.t.refresh(A.room().id);assert.equal(A.room().guest,'beto','host page sees the guest after polling');

 // Pronto: no cards yet -> blocked with the lab pack offer; nothing preselected after receiving the pack
 assert.match(A.view(),/Pronto bloqueado — elenco vazio: 0 de 5/);assert.match(A.view(),/Receber pacote de teste do laboratório/);
 await A.click('rmstarter');assert.equal(A.t.cards.length,5);assert.match(A.view(),/elenco vazio: 0 de 5/,'nothing filled in automatically');
 await A.click('rmready');assert.equal(A.room().snapshots.host,undefined,'blocked Pronto does nothing');
 for(const c of A.t.cards)A.choose(c.role,c.uid);
 A.choose('top','lab-beto-0');assert.match(A.view(),/0 de 5|4 de 5/,'a card of another account is not accepted');A.choose('top',A.t.cards.find(c=>c.role==='top').uid);
 assert.doesNotMatch(A.view(),/Pronto bloqueado/);await A.click('rmconfirm');await A.click('rmready');
 assert.ok(A.room().snapshots.host.lineup,'own locked lineup visible');
 await B.t.refresh(rid);assert.deepEqual({...B.room().snapshots.host},{locked:true});assert.match(B.view(),/revelado quando os dois confirmarem/);
 await B.click('rmstarter');for(const c of B.t.cards)B.choose(c.role,c.uid);await B.click('rmconfirm');await B.click('rmready');
 assert.equal(B.room().state,'ready');assert.match(B.view(),/roda uma única vez no servidor/);assert.doesNotMatch(B.view(),/seed determinística/);

 // both press play at once -> one execution; both pages show the same result (winner from each point of view)
 await A.t.refresh(rid);await Promise.all([A.click('rmplay'),B.click('rmplay')]);await A.t.refresh(rid);await B.t.refresh(rid);
 const ra=A.room().result,rb=B.room().result;assert.deepEqual({...ra},{...rb});assert.ok(['ana','beto'].includes(ra.winner));
 assert.match(A.view(),ra.winner==='ana'?/Vitória/:/Derrota/);assert.match(B.view(),ra.winner==='beto'?/Vitória/:/Derrota/);
 const rep=await A.t.replay(rid);assert.ok(rep.report&&rep.events,'shared replay data');assert.deepEqual(rep,await B.t.replay(rid));
 // logout clears the session on that page only
 await A.click('rmlogout');assert.equal(A.t.user,null);assert.match(A.view(),/Entrar no laboratório/);assert.equal(B.t.user,'beto');
 console.log('rooms-online ok: 2 páginas + servidor real; login de teste com PIN, pacote do laboratório, convite por polling, Pronto só com cartas do servidor escolhidas, oponente oculto, partida única, mesmo resultado e replay nos dois lados');
}finally{await new Promise(r=>srv.close(r));db.close();rmSync(dir,{recursive:true,force:true})}

// lab static serving: the page and the lab config from the same origin; no traversal outside the folder
{const {writeFileSync,mkdirSync}=await import('node:fs');const d=mkdtempSync(join(tmpdir(),'nexus-static-'));mkdirSync(join(d,'www'));writeFileSync(join(d,'www','index.html'),'<!doctype html>ok');writeFileSync(join(d,'segredo.txt'),'x');
 const db2=openStore(':memory:'),s2=createServer({db:db2,E,K,testAuth:true,staticDir:join(d,'www')});await new Promise(r=>s2.listen(0,'127.0.0.1',r));const b2='http://127.0.0.1:'+s2.address().port;
 try{assert.equal(await (await fetch(b2+'/')).text(),'<!doctype html>ok');
  assert.match(await (await fetch(b2+'/rooms-config.js')).text(),/NEXUS_ROOMS_API="\/api";window.NEXUS_ROOMS_LAB=true/);
  for(const p of ['/../segredo.txt','/%2e%2e/segredo.txt','/..%5csegredo.txt','/%E0%A4%A'])assert.ok([400,404].includes((await fetch(b2+p)).status),p);
  assert.equal((await fetch(b2+'/api/health')).status,200);console.log('rooms-online ok: estáticos do laboratório sem travessia de pasta');
 }finally{await new Promise(r=>s2.close(r));db2.close();rmSync(d,{recursive:true,force:true})}}
