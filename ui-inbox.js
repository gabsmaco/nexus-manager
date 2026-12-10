/* NEXUS Inbox screen and the Central dashboard strip (next match, calendar, messages, round results).
   Reads only through the public engine API; message state changes go through E.inbox* functions. */
(function(){
 'use strict';
 if(!E.inbox)return;
 const views=window.NEXUS_VIEWS=window.NEXUS_VIEWS||{};
 nav.splice(Math.max(0,nav.findIndex(x=>x[0]==='roster')),0,['inbox','✉  Mensagens']);
 let ib={view:'all',cat:'',query:'',open:null};
 const CATS=E.inboxCategories;
 const dayLabel=d=>{try{return E.gameDate({day:d}).toLocaleDateString('pt-BR',{day:'2-digit',month:'short'}).replace('.','')}catch{return 'Dia '+d}};
 const IC=id=>window.NexusIcons?.svg(id)||'';const icon={staff:IC('staff'),board:IC('board'),commercial:IC('coin'),legal:IC('law'),market:IC('swap'),competition:IC('trophy')};

 function row(m){return `<button class="ib-row ${m.read?'':'unread'} ${ib.open===m.id?'on':''}" data-a="ibopen" data-id="${h(m.id)}"><i class="ib-ic c-${h(m.cat)}" aria-hidden="true">${icon[m.cat]||'•'}</i><span class="ib-main"><b>${h(m.subject)}</b><span class="ib-sum">${h(E.inboxSummary(m))}</span><small>${E.inboxPriority(m)==='decision'?'<strong class="ib-need">Precisa de você</strong> · ':''}${h(m.from)} · ${h(dayLabel(m.day))}</small></span>${m.read?'':'<em class="ib-dot" aria-label="não lida"></em>'}</button>`}

 const LEVEL={decision:'Decisão',know:'Para saber',noise:'Resumos'};
 const order=l=>[...l].sort((a,b)=>(E.inboxPriority(b)==='decision')-(E.inboxPriority(a)==='decision'));
 views.inbox=function(){
  const list=order(LEVEL[ib.view]?E.inbox(s,{...ib,view:'all'}).filter(m=>E.inboxPriority(m)===ib.view):E.inbox(s,ib));
  if(ib.open&&!list.some(m=>m.id===ib.open))ib.open=null;
  const open=ib.open?list.find(m=>m.id===ib.open):list[0];
  if(open&&!open.read&&ib.keepUnread!==open.id){E.inboxRead(s,open.id);open.read=true}
  ib.open=open?.id||null;
  const unread=E.inboxUnread(s);
  const chip=(v,label)=>`<button class="ib-chip ${ib.view===v&&!ib.cat?'on':''}" data-a="ibview" data-id="${v}">${label}</button>`;
  const all=E.inbox(s,{view:'all'}),pending=all.filter(m=>m.choices&&m.choices.length&&!m.resolved).length,promises=E.inboxPromises(s).filter(x=>x.status==='open').length;
  // V4 stage: headline and counters above the classic two-pane layout (same controls and ids).
  const kv=(k,v,w)=>`<div class="${w?'warn':''}"><small>${k}</small><b>${v}</b></div>`;
  return `<div class="ib-v4"><section class="ib-stage"><div><span class="ib-eyebrow">Diretoria · comissão · comercial · mercado</span><h1>Mensagens</h1></div><div class="ib-kvs">${kv('Não lidas',unread,unread>0)}${kv('Decisões pendentes',pending,pending>0)}${kv('Promessas abertas',promises)}${kv('Total',all.length)}</div></section><div class="ib-wrap"><section class="panel ib-list"><div class="ib-head"><h3>Caixa de entrada</h3><span class="tag lime">${unread} não lida${unread===1?'':'s'}</span><span class="spacer"></span>${unread?btn('Ler todas','ibreadall','','ib-mini'):''}</div>
   <input id="ibsearch" class="ib-search" type="search" placeholder="Buscar mensagens" value="${h(ib.query)}" aria-label="Buscar mensagens">
   <div class="ib-chips">${chip('all','Todas')}${Object.entries(LEVEL).map(([k,v])=>chip(k,v)).join('')}${chip('unread','Não lidas')}${chip('archived','Arquivadas')}</div>
   ${(()=>{const p=E.inboxPromises(s).filter(x=>x.status==='open');return p.length?`<div class="ib-promises"><div class="eyebrow">Promessas em aberto</div>${p.map(x=>`<span>${h(E.player(s,x.player)?.name||x.player)} · ${x.kind==='start'?'titularidade até a partida '+x.untilMatch:'renovação até o dia '+x.untilDay}</span>`).join('')}</div>`:''})()}
   <div class="ib-rows">${list.length?list.map(row).join(''):'<p class="muted">Nenhuma mensagem neste filtro.</p>'}</div></section>
   <section class="panel ib-read">${open?`<div class="eyebrow">${h(CATS[open.cat]||'')}${open.fiction?' · conteúdo simulado':''}</div><h2>${h(open.subject)}</h2><p class="ib-meta">De <b>${h(open.from)}</b> · ${h(dayLabel(open.day))}</p><p class="ib-impact">${h(E.inboxSummary(open))}</p>
    ${open.choices&&open.choices.length?`<div class="ib-choices"><div class="eyebrow">${open.resolved?'Sua resposta':'Sua resposta · escolha uma vez'}</div>${open.choices.map(c=>`<button class="ib-choice ${open.resolved===c.id?'chosen':''}" data-a="ibchoice" data-id="${h(open.id+'|'+c.id)}" ${open.resolved?'disabled':''}><b>${h(c.label)}</b><small>${h(c.hint||'')}</small></button>`).join('')}</div>`:''}
    <details class="ib-full" ${E.inboxPriority(open)==='noise'?'open':''}><summary>${E.inboxPriority(open)==='noise'?'Lista':'Ler tudo'}</summary><div class="ib-body">${h(open.body)}</div></details>
    <div class="ib-actions">${open.action?btn(open.action.label,'ibgo',open.action.page,'primary'):''}${open.archived?btn('Restaurar','ibunarchive',open.id):btn('Arquivar','ibarchive',open.id)}${btn('Marcar como não lida','ibunread',open.id)}</div>`:'<p class="muted">Selecione uma mensagem.</p>'}</section></div></div>`;
 };

 // Central dashboard strip above the existing coach hub.
 const baseHome=views.home||(typeof hub==='function'?hub:home);
 views.home=function(){
  let strip='';
  try{
   const info=E.seasonInfo(s),op=info.finished?null:E.next(s),f=op?E.forecast(s):null,pct=f&&f.prob!==null?Math.round(f.prob*100):null;
   const next=op?`<div class="db-match">${logo(s.team)}<b>${team(s.team)}</b><em>vs</em><b>${team(op.id)}</b>${logo(op.id)}</div><p class="muted">${info.phase==='playoffs'?'Playoffs':'Rodada '+info.round+' de '+info.total} · ${h(dayLabel(s.day))}${pct!==null?` · chance simulada ${pct}%`:''}</p>${btn('Preparar partida','go','draft','primary')}${btn('Simular','go','staff','ghost')}`
    :`<p>${info.finished?'Temporada encerrada.':'Sem partida marcada.'}</p>${btn('Ver temporada','go','league')}`;
   // playoffs: the open series of the club (regular rounds are over), same source as the Central agenda
   const po=info.phase==='playoffs'&&(info.playoffs?.series||[]).find(m=>!m.winner&&[m.a,m.b].includes(s.team)),poOpp=po&&(po.a===s.team?po.b:po.a);
   const cal=(po?`<li><span>${po.stage==='final'?'F':'SF'}</span>${logo(poOpp)}<b>${team(poOpp)}</b></li>`:'')||(info.remaining||[]).slice(0,4).map(x=>`<li><span>R${x.round}</span>${logo(x.opponent)}<b>${team(x.opponent)}</b></li>`).join('')||'<li class="muted">Nada agendado.</li>';
   const msgs=order(E.inbox(s,{view:'unread'})).slice(0,3);
   const mail=msgs.length?msgs.map(m=>`<button class="db-mail" data-a="ibjump" data-id="${h(m.id)}"><i class="c-${h(m.cat)}">${icon[m.cat]||'•'}</i><span>${h(m.subject)}</span></button>`).join(''):'<p class="muted">Nenhuma mensagem nova.</p>';
   const res=(info.results||[]).slice(-4).reverse().map(x=>`<li><b class="${x.winner===x.a?'w':''}">${team(x.a)}</b><em>×</em><b class="${x.winner===x.b?'w':''}">${team(x.b)}</b></li>`).join('')||'<li class="muted">Nenhum resultado ainda.</li>';
   strip=`<div class="db-strip"><section class="panel db-card db-next"><div class="eyebrow">Próxima partida</div>${next}</section>
    <section class="panel db-card"><div class="eyebrow">Calendário</div><ul class="db-cal">${cal}</ul></section>
    <section class="panel db-card"><div class="eyebrow">Mensagens · ${E.inboxUnread(s)} novas</div>${mail}${btn('Abrir caixa de entrada','go','inbox','ghost')}</section>
    <section class="panel db-card"><div class="eyebrow">Resultados da liga · simulação</div><ul class="db-res">${res}</ul></section></div>`;
  }catch(e){strip=''}
  return strip+baseHome();
 };

 document.addEventListener('click',e=>{const b=e.target.closest('[data-a]');if(!b)return;const a=b.dataset.a,id=b.dataset.id;
  if(!/^ib/.test(a))return;e.stopImmediatePropagation();
  if(a!=='ibunread')ib.keepUnread=null;
  if(a==='ibopen')ib.open=id;
  else if(a==='ibview'){ib.view=id;ib.cat='';ib.open=null}
  else if(a==='ibarchive'){E.inboxArchive(s,id,true);ib.open=null}
  else if(a==='ibunarchive')E.inboxArchive(s,id,false);
  else if(a==='ibunread'){E.inboxRead(s,id,false);ib.keepUnread=id}
  else if(a==='ibreadall')E.inboxReadAll(s);
  else if(a==='ibchoice'){const k=id.lastIndexOf('|'),r=E.inboxRespond(s,id.slice(0,k),id.slice(k+1));toast(r.ok?'Resposta registrada.':r.error)}
  else if(a==='ibgo')return go(id);
  else if(a==='ibjump'){ib={view:'all',cat:'',query:'',open:id};return go('inbox')}
  render();
 },true);
 document.addEventListener('input',e=>{if(e.target.id!=='ibsearch')return;ib.query=e.target.value;ib.open=null;const pos=e.target.selectionStart;render();const el=document.getElementById('ibsearch');if(el){el.focus();el.setSelectionRange(pos,pos)}});
 window.DomInbox={state:()=>({...ib})};
 window.DomInboxOpen=id=>{ib={view:'all',cat:'',query:'',open:id};go('inbox')};
})();
