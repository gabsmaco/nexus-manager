/* NEXUS — Salas (lobby and room) over the card-mode contracts v1 (ut-contracts.js). Task beta-menu-lobby;
   UX from DOM-REDESIGN-01-GEMINI (7397934619): single lobby screen (create public/private, join by code, public list)
   and the seven room states with an explicit confirmation before the immutable "Pronto" snapshot.
   Honest by construction: real multiplayer needs the authoritative server (not configured yet). Without a transport
   the screen says so. Only the test harness (window.NEXUS_SALAS_LOCAL, set by the Live Demo) enables a LOCAL TEST transport (both sides in this browser, labelled as such) used
   by the Live Demo and playtests. Friendly matches only: no reward, nothing written to the career save. */
(function(){
 'use strict';
 const K=window.NexusCards,views=window.NEXUS_VIEWS=window.NEXUS_VIEWS||{};if(!K||!window.NexusEngine)return;
 const ME='voce',GUEST='convidado-teste';
 // transport contract (the server will implement the same calls); local test = in-memory rooms of this page
 // resolved on first use. No URL switch: synthetic opponents exist only in test harnesses (CHATGPT-REVIEW 7398812487)
 // the simulated local test (both sides in one browser) is a laboratory tool: it is offered only with ?lab=1 (Lote D); players never see it
 const labMode=()=>{try{return /(?:^|[?&])lab=1(?:&|$)/.test(String(location.search||''))}catch(e){return false}};
 let _t=null;const tp=()=>_t||(_t=window.NexusRoomsTransport||(window.NEXUS_SALAS_LOCAL===true?{kind:'local',...K.memoryRooms()}:null));
 const LABEL={open:'Aberta',full:'Completa',ready:'Pronta',playing:'Jogando',done:'Concluída',cancelled:'Cancelada',expired:'Expirada'};
 const ROLE={top:'Topo',jungle:'Selva',mid:'Meio',adc:'Atirador',sup:'Suporte'};
 const TACT={balanced:'Equilibrada',aggressive:'Agressiva',objectives:'Objetivos',split:'Pressão lateral',scaling:'Escalonamento'};
 let current=null,msg='',confirm=false,pick={},defs=[];
 // who I am: the logged-in account on the server; the fixed local name in the local test
 const me=()=>tp()?.user||ME,online=()=>tp()?.kind==='http';
 // which lineup Pronto checks: online, the cards the SERVER holds for this account and the squad picked here;
 // offline/local test, the career's card collection and squad
 const myCards=()=>online()?tp().cards:(s.cards||[]),mySquad=()=>online()?pick:(s.squad||{});
 const room=()=>{const r=current&&tp()?tp().get(current):null;return r?K.expire(r,Date.now()).room:null};
 const mmss=ms=>{ms=Math.max(0,ms);const m=Math.floor(ms/60000),x=Math.floor(ms%60000/1000);return String(m).padStart(2,'0')+':'+String(x).padStart(2,'0')};
 // the guest's lineup in the local test: real players chosen from the room id (deterministic), never your cards
 function guestCards(id){return K.ROLES.map((r,i)=>{const pool=E.D.players.filter(p=>p.role===r);const p=pool[K.fnv(id+':'+r)%pool.length];return {uid:'g-'+i,id:p.id,role:r,rating:70+(K.fnv(id+r)%15),rarity:'OURO'}})}
 const squadOf=cs=>Object.fromEntries(cs.map(c=>[c.role,c.uid]));
 // why Pronto is blocked (CHATGPT-REVIEW 7398812487, GEMINI-REVIEW 7399420260): vacant positions are counted apart from
 // invalid cards, so a full but invalid lineup never reads "insuficientes: 5 de 5". Nothing is ever filled in.
 function blocker(squad,cards){
  if(!K.validateSquad(squad,cards).length)return null;
  const by=new Map(cards.map(c=>[c.uid,c])),seen=new Set(),vag=[],dup=[],alien=[],inel=[];let ok=0;
  for(const r of K.ROLES){const uid=squad[r],c=by.get(uid);
   if(!uid){vag.push(r);continue}if(!c){alien.push(r);continue}if(seen.has(uid)){dup.push(r);continue}seen.add(uid);
   if(c.role!==r||K.validateCard(c).length){inel.push(r);continue}ok++}
  const L=a=>a.map(r=>ROLE[r]).join(', '),items=[];
  if(vag.length)items.push('Posições vagas: '+L(vag)+'.');
  if(dup.length)items.push('Carta repetida em: '+L(dup)+'. Cada posição exige uma carta distinta da sua coleção.');
  if(alien.length)items.push('Carta fora da sua coleção em: '+L(alien)+'.');
  if(inel.length)items.push('Carta inelegível para a posição em: '+L(inel)+'.');
  const title=!dup.length&&!alien.length&&!inel.length?(ok?`Pronto bloqueado — jogadores insuficientes: ${ok} de 5`:'Pronto bloqueado — elenco vazio: 0 de 5')
   :`Pronto bloqueado — ${dup.length?'carta duplicada':alien.length?'carta não possuída':'jogador inelegível'} (${ok} de 5 válidas)`;
  return {title,items,ok};
 }
 function lobby(){
  const pub=tp().listPublic();
  return `<section class="rm-lobby">
   <div class="rm-box"><h3>Criar sala</h3><label><input type="radio" name="rmvis" value="public" checked> Pública</label> <label><input type="radio" name="rmvis" value="private"> Privada por código</label> <label title="depois dos dois Prontos, cada lado tem o mesmo prazo, no relógio do servidor, para responder com a tática final"><input type="checkbox" id="rmWin"> Janela de escolha de tática (20 s)</label><div>${btn('Criar sala','rmcreate','','primary')}</div></div>
   <div class="rm-box"><h3>Entrar por código</h3><input id="rmCode" maxlength="6" placeholder="CÓDIGO" autocomplete="off" ${tp().kind==='local'?'disabled':''}> ${btn('Entrar','rmjoin','',tp().kind==='local'?'ghosted':'')}${tp().kind==='local'?'<small>Entrar na sala de outra pessoa exige o servidor.</small>':''}</div>
   ${online()?`<div class="rm-box"><h3>Minhas salas</h3>${tp().mine().length?`<ul class="rm-list">${tp().mine().map(r=>`<li>${LABEL[r.state]} · ${r.visibility==='private'?'privada':'pública'} · ${h(r.host)} × ${h(r.guest||'vaga')} ${btn('Abrir','rmopen',r.id)}</li>`).join('')}</ul>`:'<p class="muted">Nenhuma sala sua em andamento.</p>'}
    ${tp().invites().length?`<h3>Convites</h3><ul class="rm-list">${tp().invites().map(r=>`<li>${h(r.host)} convidou você · código <b>${h(r.code)}</b> ${btn('Aceitar','rmaccept',r.id)} ${btn('Recusar','rmdecline',r.id)}</li>`).join('')}</ul>`:''}</div>`:''}
   ${online()&&tp().challenge?`<div class="rm-box rm-async"><h3>Desafio assíncrono</h3><p class="muted">Deixe um elenco como defesa e outros jogadores o desafiam mesmo com você offline. Amistoso: sem recompensa.</p>${picker()}
    <div class="rm-row">${btn('Deixar como minha defesa','rmdefend')}</div>
    ${defs.length?`<ul class="rm-list">${defs.map(d=>`<li>defesa de <b>${h(d.account)}</b> ${btn('Desafiar','rmchallenge',d.account)}</li>`).join('')}</ul>`:'<p class="muted">Ninguém deixou uma defesa ainda.</p>'}</div>`:''}
   ${online()&&tp().feedback?`<div class="rm-box rm-feedback"><h3>Enviar sugestão ao titular</h3><p class="muted">Fica só no computador do titular, com seu apelido e o horário. Nada mais é coletado.</p>
    <label>Tipo <select id="rmFbCat"><option value="bug">Erro</option><option value="jogabilidade">Jogabilidade</option><option value="visual">Visual</option><option value="ideia">Ideia</option><option value="outro">Outro</option></select></label>
    <textarea id="rmFbText" maxlength="1000" rows="3" placeholder="O que aconteceu ou o que você sugere?"></textarea> ${btn('Enviar sugestão','rmfeedback')}</div>`:''}
   <div class="rm-box"><h3>Salas abertas</h3>${pub.length?`<ul class="rm-list rm-open">${pub.map(r=>{
    // 02-MSG-069: who made it, format, seats, how long it has been waiting; one tap to enter (own rooms open instead)
    const waited=Math.max(0,(K.TTL?.open||30*60e3)-(r.expiresAt-Date.now()));
    return `<li><b>${h(r.host)}</b> · sala ${h(r.code)} · amistoso BO1 · <span title="vagas">${r.guest?2:1}/2</span> · aberta há ${mmss(waited)} ${r.host===me()?btn('Abrir','rmopen',r.id):btn('Entrar','rmenter',r.id,'primary')}</li>`}).join('')}</ul>`:'<p class="muted">Nenhuma sala aberta agora. Crie uma e espere um adversário.</p>'}</div>
  </section>`;
 }
 function side(r,who,label){const snap=r.snapshots[who];return `<div class="rm-side rm-${who}"><small>${label}</small><b>${h(r[who]||'Vaga aberta')}</b>${snap&&snap.locked?'<em>Pronto (elenco travado; revelado quando os dois confirmarem)</em>':snap?`<em>Pronto (elenco travado) · ${TACT[snap.tactic]}</em><ol>${K.ROLES.map(x=>`<li>${ROLE[x]} · ${h(E.P[snap.lineup[x].id]?.name||snap.lineup[x].id)} ${snap.lineup[x].rating}</li>`).join('')}</ol>`:(r[who]?'<em>Escolhendo elenco</em>':'')}</div>`}
 // online: choose, per position, one of YOUR server cards for that position; nothing is preselected or filled in
 function picker(){const cs=myCards();return `<div class="rm-box rm-pick"><h3>Seu elenco no servidor</h3>${cs.length?K.ROLES.map(r=>{const opts=cs.filter(c=>c.role===r);
   return `<label>${ROLE[r]} <select data-rmpick="${r}"><option value="">— escolher —</option>${opts.map(c=>`<option value="${h(c.uid)}" ${pick[r]===c.uid?'selected':''}>${h(E.P[c.id]?.name||c.id)} · ${c.rating}</option>`).join('')}</select></label>`}).join(' ')
  :`<p>Sua conta ainda não tem cartas no servidor.</p>${tp().lab?btn('Receber pacote de teste do laboratório','rmstarter','','primary')+'<small> 5 jogadores reais escolhidos pelo servidor · só laboratório · sem valor</small>':tp().auth==='convite'?btn('Receber pacote inicial do piloto','rmstarter','','primary')+'<small> 5 jogadores escolhidos pelo servidor · uma vez por conta · sem valor</small>':''}`}</div>`}
 // online login (lab): test account protected by a test PIN; not the official login
 // closed pilot: one invitation code per guest, created by the owner; nothing else to type
 function login(){if(tp().auth==='convite')return `<section class="rm-lobby"><div class="rm-box"><h3>Entrar nas salas do piloto</h3>
   <p class="muted">Digite o código de convite que você recebeu.</p>
   <label>Código do convite <input id="rmPin" maxlength="12" autocomplete="off" placeholder="ex.: K7M2Q9XRT4" style="text-transform:uppercase"></label>
   <div>${btn('Entrar','rmlogin','','primary')}</div></div></section>`;
  return `<section class="rm-lobby"><div class="rm-box"><h3>Entrar no laboratório de salas</h3>
   <p class="muted">Conta de <b>teste</b> deste servidor local, protegida por um PIN de teste. Não é o login oficial.</p>
   <label>Apelido <input id="rmUser" maxlength="20" autocomplete="off" placeholder="ex.: ana"></label> <label>PIN de teste <input id="rmPin" type="password" maxlength="32" autocomplete="off"></label>
   <div>${btn('Entrar','rmlogin','','primary')}</div></div></section>`}
 function roomView(r){
  const left=r.expiresAt-Date.now(),mine=r.host===me(),test=tp().kind==='local';
  let body='';
  if(r.state==='open')body=`<p>${mine?'<b>Aguardando adversário…</b> ':''}${r.visibility==='private'?`Código da sala: <b class="rm-code">${h(r.code)}</b> · `:''}Expira em ${mmss(left)} sem oponente.</p>
   ${!mine&&online()&&r.visibility==='public'&&r.host!==me()?`<p>${btn('Entrar na sala','rmenter',r.id,'primary')}</p>`:''}
   ${mine?`<label>Convidar usuário <input id="rmInvite" placeholder="apelido"></label> ${btn('Convidar','rminvite')}${r.invited?` <small>convite pendente: ${h(r.invited)}</small>`:''}`:''}
   ${test?`<p class="rm-test">${btn('Teste local: convidado entra','rmguestjoin')}</p>`:''}`;
  if(r.state==='full'){const done=!!r.snapshots[mine?'host':'guest'];
   body=`<p>Confirmação em ${mmss(left)}.</p>${done?'<p>Seu elenco está travado. Aguardando o oponente.</p>':(()=>{const b=blocker(mySquad(),myCards());
    return (online()?picker():'')+(b?`<div class="rm-err" role="alert" id="rmBlock"><b>${b.title}</b><ul>${b.items.map(x=>`<li>${x}</li>`).join('')}</ul><p>Nenhuma sala completa o elenco automaticamente.</p>${online()?'':btn('Editar escalação em Cartas','go','cards','primary')}</div>
     <button class="ghosted" data-a="rmblocked" aria-disabled="true" aria-describedby="rmBlock">Travar elenco e marcar Pronto</button>`:`<label>Tática <select id="rmTactic">${Object.entries(TACT).map(([k,v])=>`<option value="${k}">${v}</option>`).join('')}</select></label>
     ${confirm?`<p class="rm-warn">Após confirmar, o elenco não pode ser alterado sem sair da sala.</p>${btn('Confirmar e travar elenco','rmready','','primary')} ${btn('Voltar','rmnoconfirm')}`:btn('Travar elenco e marcar Pronto','rmconfirm','','primary')}`)})()}
    ${test&&!r.snapshots.guest?`<p class="rm-test">${btn('Teste local: convidado marca Pronto','rmguestready')}</p>`:''}`}
  // decision window (ut-online-sync): same deadline for both on the server clock; works with the server view
  // ({mine,other,serverNow}) and with the local test room (raw {host,guest})
  const win=r.state==='ready'&&r.choice?(()=>{const c=r.choice,sd=mine?'host':'guest',od=mine?'guest':'host';
   const skew=Number.isFinite(c.serverNow)?Date.now()-c.serverNow:0,left=c.until-(Date.now()-skew);
   const my=c.mine!==undefined?c.mine:c[sd],other=c.other!==undefined?c.other:c[od];return {left,my,other,open:left>0&&!(my&&other)}})():null;
  if(r.state==='ready'&&win&&win.open)body=`<div class="rm-win" role="timer" aria-live="polite"><b>Janela de escolha</b> · <span class="rm-left" data-end="${Date.now()+win.left}">${Math.ceil(win.left/1000)}</span> s · o prazo vale pelo relógio do servidor, igual para os dois</div>
   <p>${win.my?`Sua tática final: <b>${TACT[win.my.tactic]||h(win.my.tactic)}</b> (não muda mais).`:`Responda ao elenco do oponente com a tática final, ou mantenha a do Pronto. <label>Tática <select id="rmFinal">${Object.entries(TACT).map(([k,v])=>`<option value="${k}">${v}</option>`).join('')}</select></label> ${btn('Confirmar tática final','rmchoose','','primary')}`}</p>
   <p class="muted">Oponente: ${win.other?'já respondeu (a escolha aparece quando a janela fechar)':'ainda decidindo'}. A partida começa quando os dois responderem ou o prazo acabar.</p>`;
  else if(r.state==='ready')body=`<p>Elencos travados · ${online()?'a partida roda uma única vez no servidor, com semente secreta.':'seed determinística '+(r.seed>>>0).toString(16).padStart(8,'0')+'.'}</p>${btn('▶ Iniciar partida','rmplay','','primary')}`;
  if(r.state==='done'&&!r.result){const p=r.presentation||{};const mm=t=>Math.floor((t||0)/60)+':'+String(Math.floor((t||0)%60)).padStart(2,'0');
   body=`<div class="rm-result rm-live"><b>Transmissão sincronizada</b> · ${mm(p.t)} de ${mm(p.total)}</div><p class="muted">Os dois jogadores acompanham o mesmo instante pelo relógio do servidor (${p.speed||'—'}×). Ninguém acelera nem vê o resultado antes do fim. A tela se atualiza sozinha.</p>${tp()?.replay&&window.NexusArena?.openSync?btn('▶ Assistir sincronizado na DOM Arena','rmsync','','primary'):''}`}
  else if(r.state==='done'){const x=r.result,can=!!(x.report?.feed&&x.report?.snapshots?.length&&window.NexusArena);
   body=can&&!watched[r.id]?`<div class="rm-result rm-live"><b>Partida pronta</b> · a batalha rola ao vivo na DOM Arena</div><p class="muted">O resultado aparece quando a luta terminar.</p>${btn('▶ Assistir a batalha','rmwatch','','primary')}`
    :`<div class="rm-result rm-final" role="status"><b>${x.winner===me()?'Vitória':'Derrota'}</b> · <span class="${x.winner===r.host?'w':''}">${h(r.host)}${x.winner===r.host?' (vencedor)':''}</span> <b>${x.kills[0]} × ${x.kills[1]}</b> <span class="${x.winner===r.guest?'w':''}">${h(r.guest)}${x.winner===r.guest?' (vencedor)':''}</span> · ${x.minutes} min</div><p class="muted">Amistoso · sem recompensa econômica.</p><p>${can?btn('↺ Rever na DOM Arena','rmwatch'):''} ${r.host===me()?btn('Revanche','rmrematch'):'<small class="muted">O anfitrião pode propor a revanche.</small>'} ${btn('Voltar às salas','rmback','','primary')}</p>`}  if(r.state==='cancelled')body='<p>Sala cancelada pelo anfitrião.</p>';
  if(r.state==='expired')body=`<p class="rm-warn">Sala expirada (${r.guest?'15 min sem confirmação de Pronto':'30 min sem oponente'}).</p>`;
  const canLeave=['open','full'].includes(r.state);
  return `<section class="rm-room"><div class="rm-head"><span class="rm-state rm-${r.state}">${LABEL[r.state]}</span><b>${r.visibility==='private'?'Sala privada':'Sala pública'}</b><span class="spacer"></span>
   ${canLeave?btn(mine?'Cancelar sala':'Sair da sala','rmleave'):''}${btn('Voltar ao lobby','rmback')}</div>
   <div class="rm-sides">${side(r,'host','Anfitrião (azul)')}<span class="rm-vs">VS</span>${side(r,'guest','Convidado (vermelho)')}</div>${body}</section>`;
 }
 // Real server state when no transport is active (plan 095-E): the page never pretends to be online. With NEXUS_ROOMS_API unset (production, neutral build) it says
 // the server is not configured; with it set, one GET /health tells "desligado/inacessível" from "no ar, mas as salas online ainda não estão habilitadas neste endereço".
 let probe=null;
 function probeServer(){const A=window.NEXUS_ROOMS_API;if(typeof A!=='string'||probe)return;probe={state:'checking'};
  const ctl=typeof AbortController==='function'?new AbortController():null,tm=ctl?setTimeout(()=>ctl.abort(),4000):0;
  fetch(A+'/health',{signal:ctl?ctl.signal:undefined}).then(r=>{probe={state:r.ok?'up':'down'}}).catch(()=>{probe={state:'down'}}).then(()=>{clearTimeout(tm);if(document.querySelector('.rm-hero')&&typeof render==='function')render()})}
 function serverState(){const A=window.NEXUS_ROOMS_API;
  if(typeof A!=='string')return '<b>Salas online em breve.</b> Jogar contra outra pessoa ainda não está disponível. Por enquanto, a carreira e o Ultimate Team rodam contra a IA. Nada aqui é simulado como online.';
  probeServer();const st=probe&&probe.state;
  if(st==='up')return '<b>O servidor de salas responde, mas as salas online ainda não estão habilitadas neste endereço.</b> Nada aqui é simulado como online; o teste local abaixo não é multiplayer.';
  if(st==='down')return '<b>Servidor de salas indisponível agora.</b> Tente de novo mais tarde. Nada aqui é simulado como online.';
  return '<b>Verificando o servidor de salas…</b> Nada aqui é simulado como online.'}
 views.rooms=function(){
  const banner=`<div class="rm-banner">${tp()?tp().kind==='local'?'<b>Teste local</b> · os dois lados neste navegador · <b>não é multiplayer</b> · amistoso sem recompensa':`<b>${tp().lab?'Laboratório de salas':'Salas online'}</b> · servidor autoritativo${tp().lab?' local de teste (não publicado)':''} · amistoso sem recompensa${tp().user?` · conectado como <b>${h(tp().user)}</b> ${btn('Sair','rmlogout')}`:''}`:serverState()}</div>`;
  const r=room();
  return `<section class="hero rm-hero"><div class="eyebrow">Modo de cartas · salas</div><h1>Salas</h1><p>Crie uma sala, convide um amigo e joguem um amistoso com os elencos travados.</p></section>${banner}${msg?`<p class="rm-msg" role="status">${h(msg)}</p>`:''}${tp()?(online()&&!tp().user?login():r?roomView(r):lobby()):`<div class="rm-box rm-next"><h3>O que fazer agora</h3><p>${labMode()?'Enquanto o servidor oficial não existe, você pode testar o fluxo completo de salas neste navegador (os dois lados aqui, <b>não é multiplayer</b>, sem recompensa) ou montar seu elenco no Ultimate Nexus.':'Salas online ainda não estão disponíveis. Monte seu elenco no Ultimate Nexus e jogue contra a IA por enquanto.'}</p>${labMode()?btn('Abrir teste local de salas','rmlocalon','','primary')+' ':''}${btn('Ir para o Ultimate Nexus','go','cards')}</div>`}`;
 };
 if(typeof nav!=='undefined'&&Array.isArray(nav)&&!nav.some(x=>x[0]==='rooms'))nav.push(['rooms','⌂  Salas']);
 // actions: the local test answers synchronously, the server asynchronously; both go through the same code
 let busy=false;
 const watched={};// rooms whose battle was already shown live (the result only appears after it)
 // UT online step 2: same instant for both players, from the server clock. The arena needs the first minute snapshot
 // (second 55 on the server clock): wait for it, never invent it.
 function openLive(r){watched[r.id]=1;
  const first=async(n=0)=>{const d=await tp().replay(r.id);if(d&&!d.error&&!d.report?.snapshots?.length&&n<30){msg='Abrindo a transmissão: aguardando o primeiro minuto da partida no servidor…';render();await new Promise(ok=>setTimeout(ok,1000));return first(n+1)}return d};
  return first().then(d=>{msg='';const ok=d&&!d.error&&window.NexusArena.openSync({host:r.host,opponent:r.host+' × '+r.guest,label:'AO VIVO SINCRONIZADO · '+r.host+' × '+r.guest,backLabel:'Voltar às salas',backPage:'rooms',refetch:()=>tp().replay(r.id)},d);
   if(ok)page='arena';else msg='Transmissão indisponível para esta sala agora.';render()})}
 // the battle starts by itself for both players the first time this tab sees the match running (owner, 08/12)
 const autoLive=()=>{const r=online()&&room();if(!r||r.state!=='done'||r.result||watched[r.id]||!tp().replay||!window.NexusArena?.openSync)return false;openLive(r);return true};
 const liveOpen=r=>{const x=r&&r.result;return !!(x&&window.NexusArena&&window.NexusArena.openExternal({day:'amistoso',opponent:`${r.host} × ${r.guest}`,win:x.winner===r.host,kills:x.kills[0],enemy:x.kills[1],minutes:x.minutes,report:x.report,draft:x.draft,autoplay:true,live:true,label:'AO VIVO · amistoso de sala · '+r.host+' × '+r.guest}))};
 document.addEventListener('click',async e=>{const b=e.target.closest('[data-a]');if(!b||!/^rm/.test(b.dataset.a))return;e.stopImmediatePropagation();
  const a=b.dataset.a,id=b.dataset.id;msg='';if(busy)return;
  const out=async x=>{x=await x;if(x&&x.error)msg=x.error;return x||{}};
  if(a==='rmlocalon'){if(!labMode())return;if(!tp())_t={kind:'local',...K.memoryRooms()};render();return}
  if(!tp()){render();return}
  if(a==='rmsync'){const r=room();if(r&&tp()?.replay)openLive(r);return}
  if(a==='rmwatch'){const r=room();if(r&&liveOpen(r)){watched[r.id]=1;page='arena'}else{if(r)watched[r.id]=1;msg='Batalha indisponível para esta sala; o resultado foi liberado.'}render();return}
  if(a==='rmreplay'){const r=room(),x=r&&r.result;// friendly replay: nothing is written to the career save
   if(x&&window.NexusArena.openExternal({day:'amistoso',opponent:`${r.host} × ${r.guest}`,win:x.winner===r.host,kills:x.kills[0],enemy:x.kills[1],minutes:x.minutes,report:x.report,draft:x.draft})){page='arena'}else msg='Replay indisponível para esta sala.';render();return}
  busy=true;
  try{
   if(a==='rmlogin'){await out(tp().login((document.getElementById('rmUser')?.value||'').trim().toLowerCase(),document.getElementById('rmPin')?.value||''))}
   else if(a==='rmlogout'){await tp().logout();current=null;pick={}}
   else if(a==='rmstarter'){await out(tp().starter())}
   else if(a==='rmdefend'){const x=await out(tp().leaveDefense(pick,'balanced'));if(x.defense){msg='Defesa fixada. Outros jogadores já podem desafiá-la.';defs=(await tp().defenses()).defenses||[]}}
   else if(a==='rmchallenge'){const x=await out(tp().challenge(id,pick,'balanced'));if(x.room){current=x.room.id;msg=x.repeated?'Você já jogou contra esta defesa; aqui está o resultado.':'Partida jogada pelo servidor.';await tp().refresh(current)}}
   else if(a==='rmfeedback'){const x=await out(tp().feedback(document.getElementById('rmFbCat')?.value||'outro',document.getElementById('rmFbText')?.value||''));if(x.ok)msg='Sugestão enviada. Obrigado!'}
   else if(a==='rmcreate'){const vis=document.querySelector('input[name="rmvis"]:checked')?.value||'public',w=document.getElementById('rmWin')?.checked?20e3:0;const x=await out(tp().create(me(),vis,w));if(x.room)current=x.room.id;confirm=false;pick={}}
   else if(a==='rmopen'){current=id;pick={};if(online())await tp().refresh(current)}
   else if(a==='rmback'){current=null;confirm=false}
   else if(a==='rmjoin'){const c=(document.getElementById('rmCode')?.value||'').trim().toUpperCase();
    if(tp().joinCode){const x=await out(tp().joinCode(c));if(x.room){current=x.room.id;pick={}}}
    else{const r=tp().byCode(c);if(!r)msg='Código não encontrado.';else{const x=await out(tp().join(r.id,me(),c));if(x.room)current=r.id}}}
   else if(a==='rmenter'){const r=tp().get(id)||tp().listPublic().find(x=>x.id===id);if(r&&r.host===me()){current=id;pick={}}
    else{const x=await out(tp().join(id,me(),r?.visibility==='public'?undefined:r?.code));if(x.room){current=id;pick={}}else if(online())await tp().refresh()}}
   else if(a==='rmaccept'){const r=tp().get(id);const x=await out(tp().join(id,me(),r?.code));if(x.room){current=id;pick={}}}
   else if(a==='rmdecline'){await out(tp().decline(id,me()));if(online())await tp().refresh()}
   else if(a==='rminvite'){await out(tp().invite(current,me(),(document.getElementById('rmInvite')?.value||'').trim().toLowerCase()))}
   else if(a==='rmleave'){await out(tp().leave(current,me()));confirm=false}
   else if(a==='rmconfirm'){confirm=true}
   else if(a==='rmnoconfirm'){confirm=false}
   else if(a==='rmblocked'){msg=online()?'Pronto bloqueado: escolha uma carta sua para cada posição.':'Pronto bloqueado: corrija a escalação em Cartas.'}
   else if(a==='rmready'){const snap=K.snapshot(mySquad(),myCards(),document.getElementById('rmTactic')?.value||'balanced');if(snap.error)msg=snap.error;else await out(tp().ready(current,me(),snap));confirm=false}
   else if(a==='rmchoose'){await out(tp().choose(current,me(),document.getElementById('rmFinal')?.value||'balanced'))}
   else if(a==='rmplay'){await out(tp().play(current,{E,P:E.P}));const r=room();if(r&&r.state==='done'&&r.result&&!online()){if(liveOpen(r)){watched[r.id]=1;page='arena'}}else autoLive()}
   else if(a==='rmrematch'){const old=room();if(!old||old.state!=='done'||old.host!==me())return;const x=await out(tp().create(me(),old.visibility||'private',0));if(x.room){current=x.room.id;confirm=false;pick={};delete watched[old.id];if(tp().kind==='local')await out(tp().join(current,GUEST,room()?.code))}}// S2 rematch: a NEW room (never reuses the finished one); locally the test guest joins at once, online the host shares the new code
   else if(a==='rmguestjoin'&&tp().kind==='local'){await out(tp().join(current,GUEST,room()?.code))}
   else if(a==='rmguestready'&&tp().kind==='local'){const cs=guestCards(current);await out(tp().ready(current,GUEST,K.snapshot(squadOf(cs),cs,'balanced')))}
  }finally{busy=false}
  render();
 },true);
 // online squad picks: only uids of this account's server cards for that position are accepted
 document.addEventListener('change',e=>{const el=e.target.closest('[data-rmpick]');if(!el||!online())return;const r=el.dataset.rmpick,c=tp().cards.find(x=>x.uid===el.value&&x.role===r);
  if(c)pick[r]=c.uid;else delete pick[r];confirm=false;render()},true);
 // the other player's moves arrive by polling the server (incremental by revision); never re-render while typing
 if(typeof setInterval==='function')setInterval(async()=>{if(!online()||!tp().user||busy||!document.querySelector('.rm-hero'))return;
  const ae=document.activeElement;if(ae&&/^(INPUT|SELECT|TEXTAREA)$/.test(ae.tagName)&&ae.closest('.rm-lobby,.rm-room'))return;
  // the list of defenses to challenge is only needed on the lobby (no open room)
  if(!current&&tp().defenses){const d=await tp().defenses();if(d.defenses&&JSON.stringify(d.defenses)!==JSON.stringify(defs)){defs=d.defenses;render()}}
  if(await tp().refresh(current))render();autoLive()},3000);
 window.DomRooms={transport:()=>tp()?.kind||null,room:()=>room()};
})();
// decision window countdown: repaint once a second while the window is on screen (display only; the server decides)
// countdown: only the seconds change each tick; the screen is redrawn only when the window closes, so the tactic the
// player is picking in the menu is never reset mid-choice (found by the Live Demo, 2026-12-05)
if(typeof setInterval==='function')setInterval(()=>{if(typeof document==='undefined')return;const el=document.querySelector('.rm-win .rm-left');if(!el)return;
 const left=Number(el.dataset.end)-Date.now();if(left>0)el.textContent=String(Math.ceil(left/1000));else if(typeof render==='function')render()},1000);
