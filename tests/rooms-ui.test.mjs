// Salas (ui-rooms.js) without a browser: honest banner without a server, invalid squad blocked, valid squad full flow
// to an immutable result, and the local-test lineup button absent and inert on a non-local (official) transport.
// Requested in CHATGPT-REVIEW 7398756199. Friendly matches never touch the career save.
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
const src=f=>readFileSync(f,'utf8');
const base=vm.createContext({window:{},console});const run=(f,c=base)=>vm.runInContext(src(f),c,{filename:f});
run('data.js');run('real-base.js');for(let i=0;i<7;i++)run('real-players-'+i+'.js');base.window.NEXUS_DATA=base.window.NEXUS_REAL;
for(const f of ['leaguepedia-data.js','leaguepedia-adapter.js','ratings.js','draft-planner.js','engine.js','ut-contracts.js'])run(f);
const E=base.window.NexusEngine,K=base.window.NexusCards;
const esc=x=>String(x??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
// one page = one fresh load of ui-rooms.js with stubbed globals
function page({search='',flag=false,transport=null,s}){
 let handler=null;const fields={};
 const window={NexusCards:K,NexusEngine:E,NEXUS_VIEWS:{},NEXUS_SALAS_LOCAL:flag,NexusRoomsTransport:transport};
 const c=vm.createContext({window,location:{search},E,s,nav:[['home','Central']],h:esc,
  btn:(t,a,id='',cls='')=>`<button class="${cls}" data-a="${a}" data-id="${id}">${t}</button>`,render:()=>{},console,
  document:{addEventListener:(t,f)=>{handler=f},getElementById:id=>fields[id]||null,querySelector:()=>({value:fields.vis||'public'})}});
 vm.runInContext(src('ui-rooms.js'),c,{filename:'ui-rooms.js'});
 const click=(a,id='')=>handler({target:{closest:()=>({dataset:{a,id}})},stopImmediatePropagation(){}});
 return {view:()=>window.NEXUS_VIEWS.rooms(),click,fields,room:()=>window.DomRooms.room(),nav:c.nav,kind:()=>window.DomRooms.transport()};
}
// a valid squad: five real players as cards, one per role
const cardsOk=K.ROLES.map((r,i)=>{const p=E.D.players.find(x=>x.role===r);return {uid:'c'+i,id:p.id,role:r,rating:80,rarity:'ELITE'}});
const valid=()=>({cards:cardsOk.map(c=>({...c})),squad:Object.fromEntries(cardsOk.map(c=>[c.role,c.uid])),money:1000,coins:50,history:[]});
const invalid=()=>({cards:cardsOk.slice(0,3).map(c=>({...c})),squad:{top:'c0',jungle:'c1',mid:'c2'},money:1000,coins:50,history:[]});

// 1. no transport: says the server is not configured, offers nothing that looks online
{const p=page({s:valid()});const v=p.view();
 assert.match(v,/Servidor de salas ainda não configurado/);assert.doesNotMatch(v,/data-a="rmcreate"/);assert.equal(p.kind(),null);
 assert.ok(p.nav.some(x=>x[0]==='rooms'),'Salas in the menu');}

// 2. local test, invalid squad: Pronto blocked, labelled test lineup offered
{const p=page({flag:true,s:invalid()});assert.match(p.view(),/não é multiplayer/);
 p.click('rmcreate');p.click('rmguestjoin');assert.equal(p.room().state,'full');
 const v=p.view();assert.match(v,/rm-err/);assert.doesNotMatch(v,/data-a="rmconfirm"/);assert.match(v,/data-a="rmtestsquad"/);
 p.click('rmready');assert.equal(p.room().snapshots.host,undefined,'ready refused with an invalid squad');
 p.click('rmtestsquad');assert.ok(p.room().snapshots.host,'labelled test lineup locks');}

// 3. local test, valid squad: confirmation, locked lineup, ready, immutable result, career save untouched
{const s=valid(),before=JSON.stringify(s),p=page({search:'?salas=local',s});
 p.fields.vis='private';p.click('rmcreate');assert.match(p.room().code,/^[A-Z0-9]{6}$/);assert.equal(p.room().visibility,'private');
 p.click('rmguestjoin');assert.equal(p.room().state,'full');
 assert.doesNotMatch(p.view(),/data-a="rmtestsquad"/,'no test lineup when the squad is valid');
 p.click('rmconfirm');assert.match(p.view(),/não pode ser alterado sem sair da sala/);
 p.fields.rmTactic={value:'aggressive'};p.click('rmready');assert.equal(p.room().snapshots.host.tactic,'aggressive');
 p.click('rmguestready');assert.equal(p.room().state,'ready');
 p.click('rmplay');const r=p.room();assert.equal(r.state,'done');assert.equal(r.result.kills.length,2);assert.ok(r.result.minutes>0);
 assert.ok(r.result.report,'match report kept for the replay');
 p.click('rmplay');assert.deepEqual(p.room().result,r.result,'repeat returns the same result');
 assert.match(p.view(),/sem recompensa econômica/);assert.equal(JSON.stringify(s),before,'career save untouched');}

// 4. non-local transport (stands in for the official server): no test buttons, and their actions are inert
{const T={kind:'server',...K.memoryRooms()},p=page({flag:true,transport:T,s:invalid()});
 p.click('rmcreate');const id=p.room().id;T.join(id,'outro',p.room().code);
 const v=p.view();assert.doesNotMatch(v,/rmtestsquad|rmguestjoin|rmguestready|Teste local/);
 p.click('rmtestsquad');p.click('rmguestready');assert.equal(p.room().snapshots.host,undefined);assert.equal(p.room().snapshots.guest,undefined);
 assert.doesNotMatch(v,/não é multiplayer/);}
console.log('rooms-ui ok: sem servidor, squad inválido, squad válido até resultado imutável, botões de teste ausentes fora do teste local');
