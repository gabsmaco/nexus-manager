/* Career home (Central) v3 — pilot of the visual direction (CHATGPT-REVIEW 7353946138): dense sports layout.
   Next match card with crests, form and a dominant PLAY call to action; five tall starter cards with big overall,
   morale and fatigue, photo anchored at the bottom; chemistry bar; messages, standings and the round strip.
   Every number comes from the save; simulated values are labelled. The classic panel stays available below. */
(function(){
 'use strict';
 const views=window.NEXUS_VIEWS=window.NEXUS_VIEWS||{};
 const classic=views.home||(typeof hub==='function'?hub:home);
 // Team badge: the logo when available, otherwise the team initials (most teams have no authorised logo).
 const lg=(id,cls='')=>{let l='';try{l=logo(id)||''}catch(e){}if(l.trim())return `<span class="hm-lg ${cls}">${l}</span>`;const n=String(team(id)||id||'?').replace(/[^\p{L}\p{N} ]/gu,'').trim().split(/\s+/);return `<span class="hm-lg ini ${cls}" title="Escudo não autorizado: iniciais">${h(((n[0]||'?')[0]+(n[1]?n[1][0]:(n[0]||'')[1]||'')).toUpperCase())}</span>`};
 const fmt=n=>'R$ '+Math.round(n||0).toLocaleString('pt-BR');
 const short=n=>{n=Number(n)||0;return Math.abs(n)>=1e6?'R$ '+(n/1e6).toFixed(n>=1e7?1:2).replace('.',',')+' mi':Math.abs(n)>=1e3?'R$ '+Math.round(n/1e3)+' mil':'R$ '+n};
 const ROLE={top:'Topo',jungle:'Selva',mid:'Meio',adc:'Atirador',sup:'Suporte'};
 const chips=list=>list.length?list.map(x=>`<i class="${x?'w':'l'}">${x?'V':'D'}</i>`).join(''):'<em>sem jogos</em>';
 function starters(){
  return R.map(r=>{const id=s.lineup?.[r];
   if(!id)return `<div class="hm-p empty"><small>${ROLE[r]}</small><b>Vaga aberta</b>${btn('Escalar','go','roster','')}</div>`;
   const p=E.player(s,id),g=Number(p.growth)||0;
   return `<button class="hm-p" data-a="profile" data-id="${h(id)}"><div class="hm-pt"><small>${ROLE[r]}</small><b class="hm-ovr">${p.overall}</b><strong>${h(p.name)}</strong>
     <span title="Moral e cansaço">♥ ${p.morale} · ⚡ ${p.fatigue}</span><em class="${g>0?'up':g<0?'down':''}">${g>0?'▲ +'+g.toFixed(1):g<0?'▼ '+g.toFixed(1):'estável'} · pot. ${p.potential}</em></div>
     <div class="hm-ph">${avatar(p)}</div></button>`}).join('');
 }
 views.home=function(){
  let info=null;try{info=E.seasonInfo(s)}catch(e){}
  const st=info?.standings||[],pos=st.findIndex(x=>x.id===s.team)+1;
  const mine=(s.history||[]).filter(x=>x&&!x.card).slice(0,5).reverse().map(x=>!!x.win);
  const op=info&&!info.finished?E.next(s):null;let prob=null;try{const f=op?E.forecast(s):null;prob=f&&f.prob!=null?Math.round(f.prob*100):null}catch(e){}
  const opRow=op?st.find(x=>x.id===op.id):null,opPos=op?st.findIndex(x=>x.id===op.id)+1:0,meRow=st[pos-1];
  const chem=(()=>{try{return E.chem(E.lineup(s).map(x=>x[1]))}catch(e){return null}})();
  const rep=(()=>{try{return Math.round(E.reputation(s))}catch(e){return null}})();
  const unread=E.inboxUnread?E.inboxUnread(s):0,mails=E.inbox?E.inbox(s,{view:'unread'}).slice(0,4):[];
  const fat=(s.roster||[]).map(id=>Number(s.edits?.[id]?.fatigue)||0),tired=fat.filter(x=>x>=55).length;
  const ready=E.lineup(s).length===5;
  const table=st.slice(0,8).map((x,i)=>`<li class="${x.id===s.team?'me':''}"><span>${i+1}</span>${lg(x.id)}<b>${h(team(x.id))}</b><em>${x.wins}</em><em>${x.losses}</em></li>`).join('');
  const rounds=(info?.remaining||[]).slice(0,6).map((x,i)=>`<li class="${i===0?'next':''}"><small>Rodada ${x.round}</small>${lg(x.opponent,'md')}<b>${h(team(x.opponent))}</b>${i===0?'<em>Próxima</em>':''}</li>`).join('');
  const label=info?(info.phase==='playoffs'?'Playoffs':`Rodada ${info.round} de ${info.total}`):'';
  const next=op?`<div class="hm-match">
     <div class="hm-mh"><h3>Próxima partida</h3><small>${h(info?.region||'Liga')} · ${h(label)} · MD1</small></div>
     <div class="hm-vs"><div class="hm-side">${lg(s.team,'xl')}<b>${h(team(s.team))}</b><small>${pos?pos+'º · ':''}${meRow?meRow.wins+'V '+meRow.losses+'D':''}</small><div class="hm-chips">${chips(mine)}</div></div>
      <span class="hm-x">VS</span>
      <div class="hm-side">${lg(op.id,'xl')}<b>${h(team(op.id))}</b><small>${opPos?opPos+'º · ':''}${opRow?opRow.wins+'V '+opRow.losses+'D':''}</small><div class="hm-chips muted">forma não registrada</div></div></div>
     <div class="hm-today"><b>Hoje</b><span class="${tired?'warn':'ok'}">${tired?tired+' jogador(es) cansado(s)':'Elenco descansado'}</span></div>
     ${prob!=null?`<div class="hm-prob"><span style="width:${prob}%"></span></div><small class="muted">${prob}% de chance estimada · simulação</small>`:''}
     ${ready?'':'<p class="hm-alert">Escalação incompleta: complete as cinco posições antes de jogar.</p>'}
     <div class="hm-cta">${btn('▷▷  Simular','pbquick','blue','hm-sim')}${btn('▷  Jogar','go','pickban','hm-play')}</div></div>`
   :`<div class="hm-match"><div class="hm-mh"><h3>Temporada</h3></div><p>${info?.finished?'Temporada encerrada.':'Sem partida marcada.'}</p><div class="hm-cta">${btn('Ver temporada','go','league','hm-play')}</div></div>`;
  return `<div class="hm3">
   <section class="hm-card hm-next">${next}</section>
   <section class="hm-card hm-squad"><div class="hm-mh"><h3>${h(team(s.team))} <span class="hm-tag">${E.lineup(s).length}/5</span></h3><div>${btn('Escalação automática','autoline','','hm-link')}${btn('Gerenciar','go','roster','hm-link')}</div></div>
    <div class="hm-xi">${starters()}</div>
    <div class="hm-chem"><div><span>Entrosamento</span><b>${chem!=null?chem+'%':'—'}</b></div><i><span style="width:${chem||0}%"></span></i>
     <small>Campanha ${s.wins}V ${s.losses}D${pos?' · '+pos+'º':''} · reputação ${rep!=null?rep:'—'} (simulada) · caixa ${s.sandbox?'∞':short(s.money)}</small></div></section>
   <section class="hm-card"><div class="hm-mh"><h3>Mensagens</h3>${btn(unread?unread+' novas':'Caixa','go','inbox','hm-link')}</div>${mails.length?mails.map(m=>`<button class="hm-mail" data-a="ibjump" data-id="${h(m.id)}"><b>${h(m.subject)}</b><small>${h(m.from||'')}</small></button>`).join(''):'<p class="muted">Nada novo. Propostas, comissão e diretoria aparecem aqui quando você avança.</p>'}</section>
   <section class="hm-card"><div class="hm-mh"><h3>${h(info?.region||'Liga')}</h3>${btn('Tabela completa','go','league','hm-link')}</div><ul class="hm-tab"><li class="hd"><span>#</span><span></span><b>Time</b><em>V</em><em>D</em></li>${table||'<li class="muted">Sem jogos ainda.</li>'}</ul></section>
   <section class="hm-card"><div class="hm-mh"><h3>Agenda</h3><small>ordem das rodadas</small></div><ul class="hm-rounds">${rounds||'<li class="muted">Nada agendado.</li>'}</ul></section>
  </div>
  <details class="hm-classic"><summary>Painel clássico (todas as ferramentas anteriores)</summary>${classic()}</details>`;
 };
})();
