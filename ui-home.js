/* Career home (Central), redesigned: club banner with form and table position, next match, the five starters
   with morale/fatigue/growth, calendar, standings, messages, finances and staff. Every number comes from the save;
   simulated values are labeled. The classic panel stays available below (no feature removed). */
(function(){
 'use strict';
 const views=window.NEXUS_VIEWS=window.NEXUS_VIEWS||{};
 const classic=views.home||(typeof hub==='function'?hub:home);
 // Team badge: the logo when available, otherwise the team initials (most teams have no logo in the archive).
 const lg=id=>{let l='';try{l=logo(id)||''}catch(e){}if(l.trim())return '<span class="hm-lg">'+l+'</span>';const n=String(team(id)||id||'?').replace(/[^\p{L}\p{N} ]/gu,'').trim().split(/\s+/);return '<span class="hm-lg ini">'+h(((n[0]||'?')[0]+(n[1]?n[1][0]:(n[0]||'')[1]||'')).toUpperCase())+'</span>'};
 const fmt=n=>'R$ '+Math.round(n||0).toLocaleString('pt-BR');
 const bar=(v,cls)=>`<i class="hm-bar ${cls}"><b style="width:${Math.max(0,Math.min(100,Math.round(v)))}%"></b></i>`;
 const dl=d=>{try{return E.gameDate({day:d}).toLocaleDateString('pt-BR',{day:'2-digit',month:'short'}).replace('.','')}catch(e){return 'Dia '+d}};
 function starters(){
  return R.map(r=>{const id=s.lineup?.[r];if(!id)return `<div class="hm-p empty"><small>${h(role(r))}</small><p>Vaga aberta</p>${btn('Escalar','go','roster','')}</div>`;
   const p=E.player(s,id),g=Number(p.growth)||0;
   return `<button class="hm-p" data-a="profile" data-id="${h(id)}"><div class="hm-ph">${avatar(p)}<b class="hm-ovr">${p.overall}</b></div>
    <div class="hm-pi"><small>${h(role(r))}${p.age!=null?' · '+p.age+' anos':''}</small><strong>${h(p.name)}</strong>
    <span class="hm-l">Moral ${bar(p.morale,'m')}</span><span class="hm-l">Cansaço ${bar(p.fatigue,'f')}</span>
    <em class="${g>0?'up':g<0?'down':''}">${g>0?'▲ +'+g.toFixed(1):g<0?'▼ '+g.toFixed(1):'= estável'} · potencial ${p.potential}</em></div></button>`}).join('');
 }
 views.home=function(){
  let info=null;try{info=E.seasonInfo(s)}catch(e){}
  const st=info?.standings||[],pos=st.findIndex(x=>x.id===s.team)+1,row=st[pos-1];
  const form=(s.history||[]).filter(x=>x&&!x.card).slice(-5);
  const op=info&&!info.finished?E.next(s):null;let prob=null;try{const f=op?E.forecast(s):null;prob=f&&f.prob!=null?Math.round(f.prob*100):null}catch(e){}
  const chem=(()=>{try{return E.chem(E.lineup(s).map(x=>x[1]))}catch(e){return null}})();
  const rep=(()=>{try{return Math.round(E.reputation(s))}catch(e){return null}})();
  const fin=(()=>{try{return E.finances(s)}catch(e){return null}})();
  const sponsorWeekly=(s.sponsors?.active||[]).reduce((n,d)=>n+(Number(d.weekly)||0),0);
  const staffWeekly=Object.values(s.staff?.hired||{}).reduce((n,m)=>n+(Number(m.weekly)||0),0);
  const unread=E.inboxUnread?E.inboxUnread(s):0,mails=E.inbox?E.inbox(s,{view:'unread'}).slice(0,4):[];
  const dele=s.delegation?.areas||{};
  const table=st.slice(0,8).map((x,i)=>`<li class="${x.id===s.team?'me':''}"><span>${i+1}</span>${lg(x.id)}<b>${h(team(x.id))}</b><em>${x.wins}-${x.losses}</em></li>`).join('');
  const cal=(info?.remaining||[]).slice(0,5).map((x,i)=>`<li class="${i===0?'next':''}"><span>R${x.round}</span>${lg(x.opponent)}<b>${h(team(x.opponent))}</b></li>`).join('')||'<li class="muted">Nada agendado.</li>';
  const last=form.at(-1);
  return `<section class="hm-banner"><div class="hm-club">${lg(s.team)}<div><div class="eyebrow">${info?`Temporada ${info.number} · ${h(info.region||'')} · ${info.phase==='playoffs'?'playoffs':`rodada ${info.round} de ${info.total}`}`:'Carreira'} · ${h(dl(s.day))}</div>
    <h1>${h(team(s.team))}</h1><div class="hm-kpis"><span><small>Campanha</small><b>${s.wins}V ${s.losses}D</b></span><span><small>Posição</small><b>${pos?pos+'º':'—'}</b></span>
    <span><small>Forma</small><b class="hm-form">${form.length?form.map(x=>`<i class="${x.win?'w':'l'}">${x.win?'V':'D'}</i>`).join(''):'—'}</b></span>
    <span><small>Entrosamento</small><b>${chem!=null?chem+'%':'—'}</b></span><span><small>Reputação · simulada</small><b>${rep!=null?rep:'—'}</b></span></div></div></div>
   <div class="hm-next">${op?`<div class="eyebrow">Próxima partida</div><div class="hm-vs">${lg(s.team)}<em>vs</em>${lg(op.id)}</div><b>${h(team(op.id))}</b>
    ${prob!=null?`<div class="hm-prob"><i style="width:${prob}%"></i></div><small>${prob}% de chance estimada · simulação</small>`:''}
    <div class="hm-cta">${btn('Preparar partida','go','draft','primary')}${btn('Simular','go','staff','')}</div>`:`<div class="eyebrow">Temporada</div><b>${info?.finished?'Temporada encerrada':'Sem partida marcada'}</b><div class="hm-cta">${btn('Ver temporada','go','league','primary')}</div>`}</div></section>
  <section class="hm-sec"><div class="hm-h"><h3>Titulares</h3><div>${btn('Escalação automática','autoline','','ghost')}${btn('Elenco completo','go','roster','')}</div></div><div class="hm-xi">${starters()}</div></section>
  <div class="hm-grid">
   <section class="panel hm-c"><div class="eyebrow">Calendário</div><ul class="hm-cal">${cal}</ul>${last?`<p class="muted">Última: ${last.win?'vitória':'derrota'} ${last.kills}×${last.enemy} contra ${h(team(last.opponent))}</p>`:''}${btn('Temporada','go','league','ghost')}</section>
   <section class="panel hm-c"><div class="eyebrow">Classificação · ${h(info?.region||'liga')}</div><ul class="hm-tab">${table||'<li class="muted">Sem jogos ainda.</li>'}</ul></section>
   <section class="panel hm-c"><div class="eyebrow">Mensagens · ${unread} novas</div>${mails.length?mails.map(m=>`<button class="hm-mail" data-a="ibjump" data-id="${h(m.id)}"><b>${h(m.subject)}</b><small>${h(m.from||'')}</small></button>`).join(''):'<p class="muted">Nenhuma mensagem nova.</p>'}${btn('Caixa de entrada','go','inbox','ghost')}</section>
   <section class="panel hm-c"><div class="eyebrow">Clube</div><ul class="hm-kv"><li><span>Saldo</span><b>${s.sandbox?'∞':fmt(s.money)}</b></li><li><span>Folha de jogadores / semana</span><b>${fin?fmt(fin.weekly):'—'}</b></li><li><span>Comissão / semana</span><b>${fmt(staffWeekly)}</b></li><li><span>Patrocínios / semana</span><b class="up">${fmt(sponsorWeekly)}</b></li>
    <li><span>Treino</span><b>${dele.training==='staff'?'Comissão':'Você'}</b></li><li><span>Escalação</span><b>${dele.lineup==='staff'?'Comissão':'Você'}</b></li></ul>${btn('Patrocínios','go','sponsors','ghost')}${btn('Comissão','go','staff','ghost')}</section>
  </div>
  <details class="hm-classic"><summary>Painel clássico (todas as ferramentas anteriores)</summary>${classic()}</details>`;
 };
})();
