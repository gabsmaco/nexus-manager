/* Career home (Central) V4 — "DOM Premium", the visual direction approved by the owner (CHATGPT-REVIEW 7356587060).
   Cinematic hub: original stage scene (static inline SVG, no image request), headline and broadcast score bug,
   PLAY / SIMULATE, the five starters grouped as overlapping portraits, an editorial column built only from game
   data (no invented quotes; simulated values labelled), illustrated mode tiles, a news ticker, then standings and
   the round strip below the fold. Performance: only the five starter photos load, with explicit size; motion is
   transform/opacity only, paused while the tab is hidden and off under prefers-reduced-motion.
   The classic panel stays available below. */
(function(){
 'use strict';
 const views=window.NEXUS_VIEWS=window.NEXUS_VIEWS||{};
 const classic=views.home||(typeof hub==='function'?hub:home);
 const lg=(id,cls='')=>{let l='';try{l=logo(id)||''}catch(e){}if(l.trim())return `<span class="hm-lg ${cls}">${l}</span>`;const n=String(team(id)||id||'?').replace(/[^\p{L}\p{N} ]/gu,'').trim().split(/\s+/);return `<span class="hm-lg ini ${cls}" title="Escudo não autorizado: iniciais">${h(((n[0]||'?')[0]+(n[1]?n[1][0]:(n[0]||'')[1]||'')).toUpperCase())}</span>`};
 const ini=id=>{const n=String(team(id)||id||'?').replace(/[^\p{L}\p{N} ]/gu,'').trim().split(/\s+/);return h(((n[0]||'?')[0]+(n[1]?n[1][0]:(n[0]||'')[1]||'')).toUpperCase())};
 const short=n=>{n=Number(n)||0;return Math.abs(n)>=1e6?'R$ '+(n/1e6).toFixed(n>=1e7?1:2).replace('.',',')+' mi':Math.abs(n)>=1e3?'R$ '+Math.round(n/1e3)+' mil':'R$ '+n};
 const ROLE={top:'Topo',jungle:'Selva',mid:'Meio',adc:'Atirador',sup:'Suporte'};
 // The classic panel is built only when opened (it was rendered hidden on every Central render: ~2/3 of the DOM).
 if(!window.__domClassicLazy){window.__domClassicLazy=1;document.addEventListener('toggle',e=>{const d=e.target;if(!(d instanceof Element)||!d.matches('.hm-classic')||!d.open)return;const b=d.querySelector('.hm-classic-body');if(b&&!b.childElementCount)b.innerHTML=classic()},true)}
 // Pause CSS motion while the tab is hidden (one listener for the whole session).
 if(!window.__domV4Vis){window.__domV4Vis=1;document.addEventListener('visibilitychange',()=>document.documentElement.classList.toggle('dom-hidden',document.hidden))}
 // Stage scene: built once, reused as a string on every render.
 const SCENE=`<svg viewBox="0 0 1200 620" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false"><defs>
  <linearGradient id="v4sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0a1230"/><stop offset=".6" stop-color="#0b1a33"/><stop offset="1" stop-color="#05070f"/></linearGradient>
  <radialGradient id="v4gG" cx="52%" cy="62%" r="45%"><stop offset="0" stop-color="#ffb347" stop-opacity=".5"/><stop offset="1" stop-color="#ffb347" stop-opacity="0"/></radialGradient>
  <radialGradient id="v4gM" cx="18%" cy="28%" r="42%"><stop offset="0" stop-color="#ff3d8b" stop-opacity=".32"/><stop offset="1" stop-color="#ff3d8b" stop-opacity="0"/></radialGradient>
  <radialGradient id="v4gT" cx="86%" cy="22%" r="40%"><stop offset="0" stop-color="#19d3c5" stop-opacity=".26"/><stop offset="1" stop-color="#19d3c5" stop-opacity="0"/></radialGradient>
  <linearGradient id="v4beam" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff3c4" stop-opacity=".45"/><stop offset="1" stop-color="#fff3c4" stop-opacity="0"/></linearGradient>
  <linearGradient id="v4floor" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0e1a33"/><stop offset="1" stop-color="#04060c"/></linearGradient>
  <pattern id="v4dots" width="9" height="9" patternUnits="userSpaceOnUse"><circle cx="4.5" cy="4.5" r="1.6" fill="#1d2a4a"/></pattern>
  <linearGradient id="v4vig" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#05070f" stop-opacity=".9"/><stop offset=".4" stop-color="#05070f" stop-opacity=".2"/><stop offset=".72" stop-color="#05070f" stop-opacity=".1"/><stop offset="1" stop-color="#05070f" stop-opacity=".85"/></linearGradient></defs>
  <rect width="1200" height="620" fill="url(#v4sky)"/>
  <path d="M90 40H1110M90 52H1110" stroke="#2a3757" stroke-width="3"/>
  <g class="v4-beam"><polygon points="378,52 392,52 490,520 270,520" fill="url(#v4beam)" opacity=".5"/></g>
  <g class="v4-beam b2"><polygon points="594,52 608,52 720,520 490,520" fill="url(#v4beam)" opacity=".42"/></g>
  <g class="v4-beam b3"><polygon points="816,52 830,52 930,520 720,520" fill="url(#v4beam)" opacity=".38"/></g>
  <g fill="#ffe7a1"><circle cx="385" cy="56" r="5"/><circle cx="601" cy="56" r="5"/><circle cx="823" cy="56" r="5"/><circle cx="230" cy="56" r="4" fill="#ff3d8b"/><circle cx="975" cy="56" r="4" fill="#19d3c5"/></g>
  <rect x="345" y="110" width="510" height="220" rx="4" fill="#0c1430" stroke="#22305a" stroke-width="3"/><rect x="345" y="110" width="510" height="220" fill="url(#v4dots)" opacity=".8"/>
  <text x="600" y="232" text-anchor="middle" font-family="Bahnschrift,system-ui" font-weight="900" font-size="58" fill="#fff" opacity=".07" letter-spacing="9">DOM ARENA</text>
  <rect width="1200" height="620" fill="url(#v4gG)"/><rect width="1200" height="620" fill="url(#v4gM)"/><rect width="1200" height="620" fill="url(#v4gT)"/>
  <path d="M0 470H1200V620H0Z" fill="url(#v4floor)"/><path d="M240 470H960L1040 512H160Z" fill="#131f3d" stroke="#ffc94d55"/>
  <rect width="1200" height="620" fill="url(#v4vig)"/></svg>`;
 const SIL='<svg viewBox="0 0 120 170" aria-hidden="true"><circle cx="60" cy="52" r="30" fill="#1b2440"/><path d="M8 170c4-50 26-72 52-72s48 22 52 72z" fill="#1b2440"/></svg>';
 // Mode tiles: own SVG illustrations (inline, no requests).
 const MODES=[
  ['roster','Elenco','Escalação e moral','#2a1550','<path d="M130 24l18-10h24l18 10-8 18-8-4v56h-28V38l-8 4z" fill="#ff3d8b" opacity=".85"/>'],
  ['market','Mercado','Sondagens e propostas','#3b2a07','<g transform="translate(122 12) rotate(8)"><rect width="52" height="70" rx="3" fill="#f5efe0"/><path d="M8 14h36M8 24h36M8 34h24" stroke="#9a8a66" stroke-width="3"/></g><path d="M156 92l26-36 6 4-26 36z" fill="#ffc94d"/>'],
  ['complex','Complexo','Campus do clube','#083b3a','<g transform="translate(104 18)"><path d="M10 40l30-16 30 16-30 16z" fill="#19d3c5"/><path d="M10 40v22l30 16V56z" fill="#0f8f86"/><path d="M70 40v22L40 78V56z" fill="#0b6e68"/><path d="M48 22l20-10 20 10-20 10z" fill="#ffc94d"/><path d="M48 22v14l20 10V32z" fill="#c9951f"/></g>'],
  ['arena','DOM Arena','Replays em 2D','#0b2a4a','<g transform="translate(116 10)"><rect width="76" height="76" rx="6" fill="#123d2e"/><path d="M8 68L68 8" stroke="#5fb0ff" stroke-width="7" opacity=".7"/><path d="M8 8v60h60M8 8h60v60" stroke="#d9c38a" stroke-width="5" fill="none" opacity=".55"/><circle cx="22" cy="54" r="5" fill="#5fb0ff"/><circle cx="54" cy="22" r="5" fill="#ff5d6c"/></g>'],
  ['cards','Ultimate Team','Cartas originais','#4a1030','<g transform="translate(132 12)"><rect x="-22" y="8" width="40" height="58" rx="4" fill="#19d3c5" transform="rotate(-16)"/><rect y="4" width="40" height="58" rx="4" fill="#ff3d8b" transform="rotate(-4)"/><rect x="18" y="4" width="40" height="58" rx="4" fill="#ffc94d" transform="rotate(10 18 4)"/></g>'],
  ['league','Temporada','Tabela e agenda','#2d2a10','<g transform="translate(134 12)" fill="#ffc94d"><path d="M6 0h40v14c0 14-8 24-20 26C14 38 6 28 6 14z"/><rect x="20" y="40" width="12" height="12"/><rect x="10" y="52" width="32" height="8" rx="2"/></g>']];
 const modeTile=([id,t,sub,c,art],badge)=>`<button class="v4-mode" data-a="go" data-id="${id}"><svg viewBox="0 0 200 104" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><rect width="200" height="104" fill="${c}"/><rect width="200" height="104" fill="url(#v4mfade)"/>${art}</svg>${badge?`<em>${h(badge)}</em>`:''}<span><b>${t}</b><small>${sub}</small></span></button>`;
 function squad(){
  // Order on stage: back-left, left, centre (best overall), right, back-right.
  const slots=R.map(r=>({r,id:s.lineup?.[r]||null,p:s.lineup?.[r]?E.player(s,s.lineup[r]):null}));
  // Centre stage goes to the best starter WITH a real portrait (owner, CHATGPT-REVIEW 7433622947): a player without a photo
  // keeps the same overall and chances, only a less prominent spot. Nobody with a photo -> the best overall, as before.
  const filled=slots.filter(x=>x.p).sort((a,b)=>(!!b.p.photo)-(!!a.p.photo)||b.p.overall-a.p.overall),star=filled[0]?.r;
  // Filled starters stand next to the star; open slots go to the back (hidden on narrow screens).
  const rest=slots.filter(x=>x.r!==star).sort((a,b)=>(!!b.p)-(!!a.p)),order=star?[rest[2],rest[0],slots.find(x=>x.r===star),rest[1],rest[3]]:slots;
  const pos=['l2','l1','c','r1','r2'];
  return order.map((x,i)=>x.p?`<button class="v4-p ${pos[i]}" data-a="profile" data-id="${h(x.id)}"><span class="v4-ph">${avatar(x.p)}</span><span class="v4-tag"><b>${x.p.overall}</b><span><small>${ROLE[x.r]}${x.r===star?' · destaque':''}</small>${h(x.p.name)}</span></span></button>`
   :`<button class="v4-p ${pos[i]} ghost" data-a="go" data-id="roster" title="Escalar ${ROLE[x.r]}"><span class="v4-sil">${SIL}</span><span class="v4-tag"><b>—</b><span><small>${ROLE[x.r]}</small>Vaga</span></span></button>`).join('');
 }
 views.home=function(){
  let info=null;try{info=E.seasonInfo(s)}catch(e){}
  const st=info?.standings||[],pos=st.findIndex(x=>x.id===s.team)+1,meRow=st[pos-1];
  const op=info&&!info.finished?E.next(s):null;let prob=null;try{const f=op?E.forecast(s):null;prob=f&&f.prob!=null?Math.round(f.prob*100):null}catch(e){}
  const opRow=op?st.find(x=>x.id===op.id):null,opPos=op?st.findIndex(x=>x.id===op.id)+1:0;
  const chem=(()=>{try{return E.chem(E.lineup(s).map(x=>x[1]))}catch(e){return null}})();
  const rep=(()=>{try{return Math.round(E.reputation(s))}catch(e){return null}})();
  const unread=E.inboxUnread?E.inboxUnread(s):0,mails=E.inbox?E.inbox(s,{view:'unread'}).slice(0,6):[];
  const tired=(s.roster||[]).map(id=>Number(s.edits?.[id]?.fatigue)||0).filter(x=>x>=55).length;
  const n=E.lineup(s).length,ready=n===5;
  const played=(s.wins||0)+(s.losses||0);
  const head=!info?'Central':info.finished?['Temporada','encerrada']:info.phase==='playoffs'?['Noite de','playoffs']:played===0?['Dia de','estreia']:['Rodada',String(info.round)];
  const eyebrow=info?`${h(info.region||'Liga')} · ${info.phase==='playoffs'?'Playoffs':`Rodada ${info.round} de ${info.total}`} · MD${info.phase==='playoffs'?((info.playoffs?.series||[]).find(m=>!m.winner&&[m.a,m.b].includes(s.team))?.bestOf||3):1}`:'';
  // Editorial column: a data story about the squad (simulated ratings, labelled) and real inbox items.
  // 7389284267: growth room = potential - intrinsic rating (not overall, which also discounts role proficiency),
  // over the whole roster; the margin, ties and the reason are shown; a squad near its ceiling says so.
  const room=s.roster.map(id=>E.player(s,id)).filter(p=>p&&Number.isFinite(p.potential)&&Number.isFinite(p.rating)).map(p=>({p,m:p.potential-p.rating})).sort((a,b)=>b.m-a.m||((a.p.age??99)-(b.p.age??99)));
  const best=room[0],ties=best?room.filter(x=>x.m===best.m):[];
  const story=best?`<article class="v4-story feat"><div class="v4-k"><span class="t1">Destaque · simulado</span><small>comissão técnica</small></div>
    ${best.m>=3?`<h3>${h(best.p.name)} tem a maior margem de evolução do elenco (+${best.m})${ties.length>1?` · empatado com ${ties.slice(1,3).map(x=>h(x.p.name)).join(', ')}${ties.length>3?' e outros':''}`:''}</h3><p>${ROLE[best.p.role]||h(best.p.role)}: nota ${best.p.rating}, potencial ${best.p.potential}${best.p.age!=null?`, ${best.p.age} anos`:''}. A margem compara potencial e nota do próprio jogador (sem o ajuste de posição). Avaliações simuladas pelo jogo.</p>`
     :`<h3>Elenco perto do teto: maior margem é +${best.m}</h3><p>Nenhum jogador tem margem de evolução de 3 pontos ou mais (${h(best.p.name)}: nota ${best.p.rating}, potencial ${best.p.potential}). Para crescer, procure jovens no Mercado ou na Academy. Avaliações simuladas pelo jogo.</p>`}</article>`:'';
  const news=mails.slice(0,2).map(m=>`<button class="v4-story" data-a="ibjump" data-id="${h(m.id)}"><div class="v4-k"><span class="t3">${h(m.from||'Mensagem')}</span><small>caixa de entrada</small></div><h3>${h(m.subject)}</h3></button>`).join('');
  const ticker=(mails.length?mails.map(m=>`<span><i>${h(m.from||'Mensagem')}</i>${h(m.subject)}</span>`):[`<span><i>Clube</i>Nada novo na caixa de entrada</span>`]).join('');
  const table=st.slice(0,8).map((x,i)=>`<li class="${x.id===s.team?'me':''}"><span>${i+1}</span>${lg(x.id)}<b>${h(team(x.id))}</b><em>${x.wins}</em><em>${x.losses}</em></li>`).join('');
  // In the playoffs the regular rounds are over: the agenda shows the club's open series (same source as the header)
  const po=info?.phase==='playoffs'&&(info.playoffs?.series||[]).find(m=>!m.winner&&[m.a,m.b].includes(s.team));
  const poRow=po?(()=>{const opp=po.a===s.team?po.b:po.a,me=po.a===s.team?po.scoreA:po.scoreB,them=po.a===s.team?po.scoreB:po.scoreA;
   return `<li class="next"><small>Playoffs · ${po.stage==='final'?'Final':'Semifinal'} · MD${po.bestOf} · ${me}–${them}</small>${lg(opp,'md')}<b>${h(team(opp))}</b><em>Próxima</em></li>`})():'';
  const rounds=poRow||(info?.remaining||[]).slice(0,6).map((x,i)=>`<li class="${i===0?'next':''}"><small>Rodada ${x.round}</small>${lg(x.opponent,'md')}<b>${h(team(x.opponent))}</b>${i===0?'<em>Próxima</em>':''}</li>`).join('');
  const hero=op?`<span class="v4-eyebrow">${eyebrow}</span><h1 class="v4-h1">${Array.isArray(head)?`${h(head[0])}<span>${h(head[1])}</span>`:h(head)}</h1>
    <div class="v4-bug"><div class="us"><em class="v4-cr">${(typeof logo==="function"&&logo(s.team))||ini(s.team)}</em><span>${team(s.team)}</span></div><div class="mid"><span>Próxima</span><b>VS</b></div><div class="them"><span>${team(op.id)}</span><em class="v4-cr">${(typeof logo==="function"&&logo(op.id))||ini(op.id)}</em></div></div>
    <p class="v4-meta"><b>${pos?pos+'º':'—'}</b> ${meRow?meRow.wins+'V '+meRow.losses+'D':''} · adversário <b>${opPos?opPos+'º':'—'}</b> ${opRow?opRow.wins+'V '+opRow.losses+'D':''} · ${tired?tired+' jogador(es) cansado(s)':'elenco descansado'}</p>
    ${ready?'':'<p class="v4-alert">Escalação incompleta: complete as cinco posições antes de jogar.</p>'}
    <div class="v4-cta">${ready?btn('▷  Jogar','go','pickban','v4-play')+btn('▷▷  Simular','pbquick','blue','v4-sim'):btn('Escalar time','go','roster','v4-play v4-fix')+'<button class="v4-sim ghosted" aria-disabled="true" disabled title="Complete as cinco posições para simular">▷▷  Simular</button>'}</div>
    ${prob!=null?`<div class="v4-prob"><div><span>Chance estimada (simulação)</span><span>${prob}%</span></div><i><span style="width:${prob}%"></span></i></div>`:''}`
   :`<span class="v4-eyebrow">${eyebrow||'Temporada'}</span><h1 class="v4-h1">${Array.isArray(head)?`${h(head[0])}<span>${h(head[1])}</span>`:h(head)}</h1><div class="v4-cta">${btn('Ver temporada','go','league','v4-play')}</div>`;
  return `<div class="v4"><svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs><linearGradient id="v4mfade" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#0d1426" stop-opacity=".85"/></linearGradient></defs></svg>
   <div class="v4-stage"><div class="v4-scene">${SCENE}</div>
    <section class="v4-left">${hero}</section>
    <section class="v4-squad"><div class="v4-stripes"><i></i><i></i><i></i></div>
     <div class="v4-chem">Entrosamento<b>${chem!=null?chem+'%':'—'}</b> · Titulares<b>${n}/5</b> · Reputação<b>${rep!=null?rep:'—'}</b><small>simulada</small></div>${squad()}</section>
    <div class="v4-news" role="complementary" aria-label="Notícias do clube">${story}${news||'<p class="v4-empty">Nada novo. Propostas, comissão e diretoria aparecem aqui quando você avança.</p>'}${btn(unread?unread+' mensagens novas':'Abrir caixa de entrada','go','inbox','v4-more')}</div>
   </div>
   <nav class="v4-modes" aria-label="Modos">${MODES.map(m=>modeTile(m,m[0]==='roster'&&n<5?(5-n)+' vaga'+(5-n>1?'s':''):m[0]==='arena'?'DOM':'')).join('')}</nav>
   <div class="v4-ticker"><b>NEXUS FEED</b><div class="v4-run">${ticker}${ticker}</div></div>
   <div class="v4-low">
    <section class="hm-card"><div class="hm-mh"><h3>${h(info?.region||'Liga')}</h3>${btn('Tabela completa','go','league','hm-link')}</div><ul class="hm-tab"><li class="hd"><span>#</span><span></span><b>Time</b><em>V</em><em>D</em></li>${table||'<li class="muted">Sem jogos ainda.</li>'}</ul></section>
    <section class="hm-card"><div class="hm-mh"><h3>Agenda</h3><small>ordem das rodadas</small></div><ul class="hm-rounds">${rounds||'<li class="muted">Nada agendado.</li>'}</ul></section>
    <section class="hm-card"><div class="hm-mh"><h3>Clube</h3>${btn('Escalação automática','autoline','','hm-link')}</div><ul class="v4-kv"><li><span>Campanha</span><b>${s.wins||0}V ${s.losses||0}D</b></li><li><span>Caixa</span><b>${s.sandbox?'∞':short(s.money)}</b></li><li><span>Reputação (simulada)</span><b>${rep!=null?rep:'—'}</b></li><li><span>Entrosamento</span><b>${chem!=null?chem+'%':'—'}</b></li></ul></section>
   </div>
  </div>
  <details class="hm-classic"><summary>Painel clássico (todas as ferramentas anteriores)</summary><div class="hm-classic-body"></div></details>`;
 };
})();
