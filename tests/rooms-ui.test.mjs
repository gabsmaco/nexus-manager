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
  document:{addEventListener:(t,f)=>{if(t==='click')handler=f},getElementById:id=>fields[id]||null,querySelector:()=>({value:fields.vis||'public'})}});
 vm.runInContext(src('ui-rooms.js'),c,{filename:'ui-rooms.js'});
 const click=(a,id='')=>handler({target:{closest:()=>({dataset:{a,id}})},stopImmediatePropagation(){}});
 return {view:()=>window.NEXUS_VIEWS.rooms(),click,fields,room:()=>window.DomRooms.room(),nav:c.nav,kind:()=>window.DomRooms.transport()};
}
// a valid squad: five real players as cards, one per role
const cardsOk=K.ROLES.map((r,i)=>{const p=E.D.players.find(x=>x.role===r);return {uid:'c'+i,id:p.id,role:r,rating:80,rarity:'ELITE'}});
const valid=()=>({cards:cardsOk.map(c=>({...c})),squad:Object.fromEntries(cardsOk.map(c=>[c.role,c.uid])),money:1000,coins:50,history:[]});


// 1. no transport: says the server is not configured, offers nothing that looks online
{const p=page({s:valid()});const v=p.view();
 assert.match(v,/Servidor de salas ainda não configurado/);assert.doesNotMatch(v,/data-a="rmcreate"/);assert.equal(p.kind(),null);
 assert.ok(p.nav.some(x=>x[0]==='rooms'),'Salas in the menu');}

// 2. invalid squads are never filled in (CHATGPT-REVIEW 7398812487): 0-4 players, duplicated card, card not owned.
//    The screen says how many players and which positions are missing; Pronto stays blocked; no fallback lineup exists.
const cases=[
 ['0 jogadores',{cards:[],squad:{}},'elenco vazio: 0 de 5','Topo, Selva, Meio, Atirador, Suporte'],
 ...[1,2,3,4].map(n=>[n+' jogadores',{cards:cardsOk.slice(0,n).map(c=>({...c})),squad:Object.fromEntries(cardsOk.slice(0,n).map(c=>[c.role,c.uid]))},'jogadores insuficientes: '+n+' de 5','Posições vagas']),
 ['carta duplicada',{cards:cardsOk.map(c=>({...c})),squad:{...Object.fromEntries(cardsOk.map(c=>[c.role,c.uid])),mid:'c0'}},'carta duplicada (4 de 5 válidas)','Carta repetida em: Meio'],
 ['carta não possuída',{cards:cardsOk.map(c=>({...c})),squad:{...Object.fromEntries(cardsOk.map(c=>[c.role,c.uid])),sup:'alheia'}},'carta não possuída (4 de 5 válidas)','fora da sua coleção em: Suporte'],
 ['jogador inelegível',{cards:cardsOk.map(c=>c.role==='adc'?{...c,role:'sup'}:{...c}),squad:Object.fromEntries(cardsOk.map(c=>[c.role,c.uid]))},'jogador inelegível (4 de 5 válidas)','inelegível para a posição em: Atirador']];
for(const [tag,sq,title,detail] of cases){
 const p=page({flag:true,s:{...sq,money:1000,coins:50,history:[]}});assert.match(p.view(),/não é multiplayer/);
 await p.click('rmcreate');await p.click('rmguestjoin');assert.equal(p.room().state,'full',tag);
 const v=p.view();assert.match(v,/rm-err/,tag);assert.doesNotMatch(v,/data-a="rmconfirm"|rmtestsquad|elenco de teste/,tag);
 assert.ok(v.includes('Pronto bloqueado — '+title),tag+': '+title);assert.ok(v.includes(detail),tag+': '+detail);
 assert.doesNotMatch(v,/5 de 5/,tag+': never "5 de 5" for an invalid lineup');
 // accessible block (GEMINI-REVIEW 7399420260): alert region, a focusable disabled Pronto that points to it, a fix action
 assert.match(v,/role="alert" id="rmBlock"/);assert.match(v,/data-a="rmblocked" aria-disabled="true" aria-describedby="rmBlock"/);
 assert.match(v,/data-a="go" data-id="cards"/);
 await p.click('rmblocked');assert.equal(p.room().snapshots.host,undefined,tag);
 await p.click('rmready');await p.click('rmtestsquad');assert.equal(p.room().snapshots.host,undefined,tag+': ready refused, nothing filled in');
 assert.equal(p.room().state,'full',tag);}
// no URL switch for the synthetic opponent: ?salas=local alone gives the honest "no server" screen
{const p=page({search:'?salas=local',s:valid()});assert.match(p.view(),/Servidor de salas ainda não configurado/);assert.equal(p.kind(),null);}

// 3. local test, valid squad: confirmation, locked lineup, ready, immutable result, career save untouched
{const s=valid(),before=JSON.stringify(s),p=page({flag:true,s});
 p.fields.vis='private';await p.click('rmcreate');assert.match(p.room().code,/^[A-Z0-9]{6}$/);assert.equal(p.room().visibility,'private');
 await p.click('rmguestjoin');assert.equal(p.room().state,'full');
 assert.doesNotMatch(p.view(),/data-a="rmtestsquad"/,'no test lineup when the squad is valid');
 await p.click('rmconfirm');assert.match(p.view(),/não pode ser alterado sem sair da sala/);
 p.fields.rmTactic={value:'aggressive'};await p.click('rmready');assert.equal(p.room().snapshots.host.tactic,'aggressive');
 await p.click('rmguestready');assert.equal(p.room().state,'ready');
 await p.click('rmplay');const r=p.room();assert.equal(r.state,'done');assert.equal(r.result.kills.length,2);assert.ok(r.result.minutes>0);
 assert.ok(r.result.report,'match report kept for the replay');
 await p.click('rmplay');assert.deepEqual(p.room().result,r.result,'repeat returns the same result');
 // S2 (MSG-118): the final screen names both players, the score, the winner and offers Voltar às salas
 await p.click('rmwatch');{const v=p.view(),x=p.room();assert.match(v,/class="rm-result rm-final"/);assert.match(v,/(vencedor)/);assert.ok(v.includes(x.host)&&v.includes(x.guest),'both nicknames');assert.ok(v.includes(x.result.kills[0]+' × '+x.result.kills[1]),'final score');assert.match(v,/data-a="rmback"[^>]*>Voltar às salas/);assert.match(v,/data-a="rmrematch"/)}
 assert.match(p.view(),/sem recompensa econômica/);assert.equal(JSON.stringify(s),before,'career save untouched');
 // S2 rematch: a NEW room with the same visibility, never the finished one
 {const old=p.room();await p.click('rmrematch');const n=p.room();assert.notEqual(n.id,old.id,'revanche = sala nova');assert.equal(n.visibility,old.visibility);assert.ok(['open','full'].includes(n.state),'sala nova: '+n.state);assert.ok(!n.result,'sala nova sem resultado');assert.equal(old.state,'done')}}

// 4. non-local transport (stands in for the official server): no test buttons, and their actions are inert
{const T={kind:'server',...K.memoryRooms()},p=page({flag:true,transport:T,s:{cards:[],squad:{},money:1000,coins:50,history:[]}});
 await p.click('rmcreate');const id=p.room().id;T.join(id,'outro',p.room().code);
 const v=p.view();assert.doesNotMatch(v,/rmtestsquad|rmguestjoin|rmguestready|Teste local/);
 await p.click('rmtestsquad');await p.click('rmguestready');assert.equal(p.room().snapshots.host,undefined);assert.equal(p.room().snapshots.guest,undefined);
 assert.doesNotMatch(v,/não é multiplayer/);}
console.log('rooms-ui ok: sem servidor, squads inválidos (0-4, duplicada, não possuída) bloqueados sem preenchimento, squad válido até resultado imutável, botões de teste ausentes fora do teste local');
// 5. guest view (GEMINI-REVIEW 7399420260): the host's Pronto must not read as "your lineup is locked" for the guest
{const T={kind:'server',...K.memoryRooms()},s=valid(),p=page({transport:T,s});
 const host=T.create('anfitriao','private').room;p.fields.rmCode={value:host.code};await p.click('rmjoin');
 assert.equal(p.room().guest,'voce');assert.equal(p.room().state,'full');
 const hc=cardsOk.map(c=>({...c}));T.ready(host.id,'anfitriao',K.snapshot(Object.fromEntries(hc.map(c=>[c.role,c.uid])),hc,'balanced'));
 const v=p.view();assert.doesNotMatch(v,/Seu elenco está travado/);assert.match(v,/data-a="rmconfirm"/);
 console.log('rooms-ui ok: convidado vê o próprio estado');}
// decision window in the room screen (ut-online-sync): countdown shown, start refused while open, one final answer
{const s=valid(),p=page({flag:true,s});p.fields.rmWin={checked:true};
 await p.click('rmcreate');assert.equal(p.room().choiceMs,20e3,'window asked at creation');await p.click('rmguestjoin');
 await p.click('rmconfirm');p.fields.rmTactic={value:'aggressive'};await p.click('rmready');await p.click('rmguestready');assert.equal(p.room().state,'ready');
 let v=p.view();assert.match(v,/class="rm-win"/);assert.match(v,/relógio do servidor/);assert.match(v,/data-a="rmchoose"/);assert.doesNotMatch(v,/data-a="rmplay"/,'no start button while the window is open');
 await p.click('rmplay');assert.equal(p.room().state,'ready','start refused while open');
 p.fields.rmFinal={value:'scaling'};await p.click('rmchoose');assert.equal(p.room().choice.host.tactic,'scaling');
 v=p.view();assert.match(v,/Sua tática final/);assert.doesNotMatch(v,/data-a="rmchoose"/,'one answer only');
 const q=page({flag:true,s:valid()});await q.click('rmcreate');assert.equal(q.room().choiceMs,undefined,'no window unless asked');
 console.log('rooms-ui ok: janela de escolha com contagem, sem início com a janela aberta, uma resposta final')}
// the countdown never redraws the screen while the window is open (it used to reset the tactic being picked)
{const src=readFileSync(new URL('../ui-rooms.js',import.meta.url),'utf8');const tick=src.match(/setInterval\(\(\)=>\{if\(typeof document==='undefined'\)return;[\s\S]*?\},1000\);/);
 assert.ok(tick,'countdown ticker present');assert.match(tick[0],/if\(left>0\)el\.textContent=/,'only the seconds change while open');assert.match(tick[0],/else if\(typeof render==='function'\)render\(\)/,'redraw only when it closes');
 assert.match(src,/class="rm-left" data-end="\$\{Date\.now\(\)\+win\.left\}"/);console.log('rooms-ui ok: contagem não apaga a tática escolhida')}
