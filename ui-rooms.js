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
 let _t=null;const tp=()=>_t||(_t=window.NexusRoomsTransport||(window.NEXUS_SALAS_LOCAL===true?{kind:'local',...K.memoryRooms()}:null));
 const LABEL={open:'Aberta',full:'Completa',ready:'Pronta',playing:'Jogando',done:'Concluída',cancelled:'Cancelada',expired:'Expirada'};
 const ROLE={top:'Topo',jungle:'Selva',mid:'Meio',adc:'Atirador',sup:'Suporte'};
 const TACT={balanced:'Equilibrada',aggressive:'Agressiva',objectives:'Objetivos',split:'Pressão lateral',scaling:'Escalonamento'};
 let current=null,msg='',confirm=false;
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
   <div class="rm-box"><h3>Criar sala</h3><label><input type="radio" name="rmvis" value="public" checked> Pública</label> <label><input type="radio" name="rmvis" value="private"> Privada por código</label><div>${btn('Criar sala','rmcreate','','primary')}</div></div>
   <div class="rm-box"><h3>Entrar por código</h3><input id="rmCode" maxlength="6" placeholder="CÓDIGO" autocomplete="off" ${tp().kind==='local'?'disabled':''}> ${btn('Entrar','rmjoin','',tp().kind==='local'?'ghosted':'')}${tp().kind==='local'?'<small>Entrar na sala de outra pessoa exige o servidor.</small>':''}</div>
   <div class="rm-box"><h3>Salas públicas abertas</h3>${pub.length?`<ul class="rm-list">${pub.map(r=>`<li><b>${h(r.code)}</b> · anfitrião ${h(r.host)} · expira em ${mmss(r.expiresAt-Date.now())} ${btn('Abrir','rmopen',r.id)}</li>`).join('')}</ul>`:'<p class="muted">Nenhuma sala pública aberta.</p>'}</div>
  </section>`;
 }
 function side(r,who,label){const snap=r.snapshots[who];return `<div class="rm-side rm-${who}"><small>${label}</small><b>${h(r[who]||'Vaga aberta')}</b>${snap?`<em>Pronto (elenco travado) · ${TACT[snap.tactic]}</em><ol>${K.ROLES.map(x=>`<li>${ROLE[x]} · ${h(E.P[snap.lineup[x].id]?.name||snap.lineup[x].id)} ${snap.lineup[x].rating}</li>`).join('')}</ol>`:(r[who]?'<em>Escolhendo elenco</em>':'')}</div>`}
 function roomView(r){
  const left=r.expiresAt-Date.now(),mine=r.host===ME,test=tp().kind==='local';
  let body='';
  if(r.state==='open')body=`<p>${r.visibility==='private'?`Código da sala: <b class="rm-code">${h(r.code)}</b> · `:''}Expira em ${mmss(left)} sem oponente.</p>
   ${mine?`<label>Convidar usuário <input id="rmInvite" placeholder="apelido"></label> ${btn('Convidar','rminvite')}${r.invited?` <small>convite pendente: ${h(r.invited)}</small>`:''}`:''}
   ${test?`<p class="rm-test">${btn('Teste local: convidado entra','rmguestjoin')}</p>`:''}`;
  if(r.state==='full'){const done=!!r.snapshots[mine?'host':'guest'];
   body=`<p>Confirmação em ${mmss(left)}.</p>${done?'<p>Seu elenco está travado. Aguardando o oponente.</p>':(()=>{const b=blocker(s.squad||{},s.cards||[]);
    return b?`<div class="rm-err" role="alert" id="rmBlock"><b>${b.title}</b><ul>${b.items.map(x=>`<li>${x}</li>`).join('')}</ul><p>Nenhuma sala completa o elenco automaticamente.</p>${btn('Editar escalação em Cartas','go','cards','primary')}</div>
     <button class="ghosted" data-a="rmblocked" aria-disabled="true" aria-describedby="rmBlock">Travar elenco e marcar Pronto</button>`:`<label>Tática <select id="rmTactic">${Object.entries(TACT).map(([k,v])=>`<option value="${k}">${v}</option>`).join('')}</select></label>
     ${confirm?`<p class="rm-warn">Após confirmar, o elenco não pode ser alterado sem sair da sala.</p>${btn('Confirmar e travar elenco','rmready','','primary')} ${btn('Voltar','rmnoconfirm')}`:btn('Travar elenco e marcar Pronto','rmconfirm','','primary')}`})()}
    ${test&&!r.snapshots.guest?`<p class="rm-test">${btn('Teste local: convidado marca Pronto','rmguestready')}</p>`:''}`}
  if(r.state==='ready')body=`<p>Elencos travados · seed determinística ${(r.seed>>>0).toString(16).padStart(8,'0')}.</p>${btn('▶ Iniciar partida','rmplay','','primary')}`;
  if(r.state==='done'){const x=r.result;body=`<div class="rm-result"><b>${x.winner===ME?'Vitória':'Derrota'}</b> · ${x.kills[0]} × ${x.kills[1]} · ${x.minutes} min</div><p class="muted">Amistoso · sem recompensa econômica. Resultado imutável: repetir a partida devolve o mesmo resultado.</p>`}
  if(r.state==='cancelled')body='<p>Sala cancelada pelo anfitrião.</p>';
  if(r.state==='expired')body=`<p class="rm-warn">Sala expirada (${r.guest?'15 min sem confirmação de Pronto':'30 min sem oponente'}).</p>`;
  const canLeave=['open','full'].includes(r.state);
  return `<section class="rm-room"><div class="rm-head"><span class="rm-state rm-${r.state}">${LABEL[r.state]}</span><b>${r.visibility==='private'?'Sala privada':'Sala pública'}</b><span class="spacer"></span>
   ${canLeave?btn(mine?'Cancelar sala':'Sair da sala','rmleave'):''}${btn('Voltar ao lobby','rmback')}</div>
   <div class="rm-sides">${side(r,'host','Anfitrião (azul)')}<span class="rm-vs">VS</span>${side(r,'guest','Convidado (vermelho)')}</div>${body}</section>`;
 }
 views.rooms=function(){
  const banner=`<div class="rm-banner">${tp()?tp().kind==='local'?'<b>Teste local</b> · os dois lados neste navegador · <b>não é multiplayer</b> · amistoso sem recompensa':'Salas online · amistoso sem recompensa':'<b>Servidor de salas ainda não configurado.</b> O multiplayer real (salas públicas e privadas, convites) depende do servidor autoritativo do beta. Nada aqui é simulado como online.'}</div>`;
  const r=room();
  return `<section class="hero rm-hero"><div class="eyebrow">Modo de cartas · salas</div><h1>Salas</h1><p>Crie uma sala, convide um amigo e joguem um amistoso com os elencos travados.</p></section>${banner}${msg?`<p class="rm-msg" role="status">${h(msg)}</p>`:''}${tp()?(r?roomView(r):lobby()):''}`;
 };
 if(typeof nav!=='undefined'&&Array.isArray(nav)&&!nav.some(x=>x[0]==='rooms'))nav.push(['rooms','⌂  Salas']);
 document.addEventListener('click',e=>{const b=e.target.closest('[data-a]');if(!b||!/^rm/.test(b.dataset.a))return;e.stopImmediatePropagation();
  const a=b.dataset.a,id=b.dataset.id;msg='';const out=x=>{if(x&&x.error)msg=x.error;return x};
  if(!tp()){render();return}
  if(a==='rmcreate'){const vis=document.querySelector('input[name="rmvis"]:checked')?.value||'public';const x=out(tp().create(ME,vis));if(x.room)current=x.room.id;confirm=false}
  else if(a==='rmopen'){current=id}
  else if(a==='rmback'){current=null;confirm=false}
  else if(a==='rmjoin'){const c=(document.getElementById('rmCode')?.value||'').trim().toUpperCase();const r=tp().byCode(c);if(!r)msg='Código não encontrado.';else{const x=out(tp().join(r.id,ME,c));if(x.room)current=r.id}}
  else if(a==='rminvite'){out(tp().invite(current,ME,(document.getElementById('rmInvite')?.value||'').trim()))}
  else if(a==='rmleave'){out(tp().leave(current,ME));confirm=false}
  else if(a==='rmconfirm'){confirm=true}
  else if(a==='rmnoconfirm'){confirm=false}
  else if(a==='rmblocked'){msg='Pronto bloqueado: corrija a escalação em Cartas.'}
  else if(a==='rmready'){const snap=K.snapshot(s.squad||{},s.cards||[],document.getElementById('rmTactic')?.value||'balanced');if(snap.error)msg=snap.error;else out(tp().ready(current,ME,snap));confirm=false}
  else if(a==='rmplay'){out(tp().play(current,{E,P:E.P}))}
  else if(a==='rmguestjoin'&&tp().kind==='local'){out(tp().join(current,GUEST,room()?.code))}
  else if(a==='rmguestready'&&tp().kind==='local'){const cs=guestCards(current);out(tp().ready(current,GUEST,K.snapshot(squadOf(cs),cs,'balanced')))}
  render();
 },true);
 window.DomRooms={transport:()=>tp()?.kind||null,room:()=>room()};
})();
