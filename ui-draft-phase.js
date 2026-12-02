/* NEXUS — alternating draft screen. Original UI module, registered via window.NEXUS_VIEWS. */
(function(){
 'use strict';
 if(!E.phaseStart)return;
 const views=window.NEXUS_VIEWS=window.NEXUS_VIEWS||{};
 nav.splice(nav.findIndex(x=>x[0]==='league'),0,['pickban','⚔  Draft alternado']);
 const ROLE_NAMES={top:'Topo',jungle:'Caçador',mid:'Meio',adc:'Atirador',sup:'Suporte'};
 let roleSel=null,search='';
 const champ=k=>D.champions.find(c=>c.key===k);
 function chip(k,cls=''){const c=champ(k);return `<span class="nx-chip ${cls}" title="${h(c?.name||k)}">${h(c?.name||k)}</span>`}
 function sidePanel(i,side){
  const mine=side===i.side,picks=i.picks[side];
  const rows=R.map((r,idx)=>{const p=mine?picks.find(x=>x.role===r):picks[idx];
   return `<div class="nx-pickrow"><small>${mine||i.done?role(p?.role||r):'Pick '+(idx+1)}</small><b>${p?h(champ(p.key)?.name):'<span class="muted">—</span>'}</b></div>`}).join('');
  return `<section class="panel nx-side ${side}"><div class="row"><h3>${side==='blue'?'Lado azul':'Lado vermelho'} · ${mine?team(s.team):h(E.next(s)?.name||'Adversário')}</h3></div>
   <div class="eyebrow">BANS</div><div class="nx-bans">${i.bans[side].map(k=>chip(k,'ban')).join('')||'<small class="muted">nenhum</small>'}</div>
   <div class="eyebrow">PICKS</div>${rows}${!mine&&!i.done?'<small class="muted">Posições da IA ficam ocultas até o fim (flex picks).</small>':''}</section>`;
 }
 const STYLE={agressivo:'Agressivo',seguro:'Seguro',equilibrado:'Equilibrado'};
 function lastMatch(){
  const r=s.history.find(x=>!x.card&&x.report?.grades);if(!r)return '';
  const g=r.report.grades,b=r.report.buffs||[];
  const side=(i,title)=>`<div><div class="eyebrow">${title}</div>${g[i].map(p=>`<div class="nx-grade"><span>${role(p.role)}</span><b>${h(p.name)}</b><small>${h(champ(p.champion)?.name||p.champion)} · ${STYLE[p.style]||''}</small><em class="${p.grade>=7.5?'hi':p.grade<5.5?'lo':''}">${p.grade.toFixed(1)}</em></div>`).join('')}</div>`;
  const obj=i=>[b[i]?.soul?'alma do dragão':'',b[i]?.elders?b[i].elders+'× Ancião':''].filter(Boolean).join(' · ');
  return `<section class="panel nx-last"><div class="row"><h3>Última partida · ${r.win?'Vitória':'Derrota'} ${r.kills} × ${r.enemy} contra ${h(r.opponent)}</h3><span class="spacer"></span><span class="tag lime">MVP ${h(r.report.mvp)} · ${Number(r.report.mvpGrade).toFixed(1)}</span></div>
   <small class="muted">${r.minutes} min${obj(0)?' · Azul: '+obj(0):''}${obj(1)?' · Vermelho: '+obj(1):''} · notas simuladas de 0 a 10</small><div class="nx-grades">${side(0,team(s.team))}${side(1,h(r.opponent))}</div></section>`;
 }
 views.pickban=function(){
  const i=E.phaseInfo(s);
  if(!i)return `<section class="hero"><div class="eyebrow">DRAFT DE TORNEIO</div><h2>Draft alternado contra ${h(E.next(s)?.name||'o adversário')}</h2>
   <p>Bans e picks na ordem oficial: 3 bans por lado, picks 1-2-2-1, mais 2 bans por lado e os últimos 4 picks. A IA responde a cada escolha: bane seus campeões de conforto e faz counter picks.${s.fearless?' <b>Fearless ativo:</b> campeões já usados na série ficam bloqueados.':''}</p>
   <div class="actions">${btn('Começar no lado azul','pbstart','blue','primary')}${btn('Começar no lado vermelho','pbstart','red')}</div>
   ${E.lineup(s).length<5?'<p class="muted">Complete as cinco posições no Elenco antes do draft.</p>':''}</section>`+lastMatch();
  const sug=i.yourTurn?E.phaseSuggest(s):null;
  if(i.type==='pick'&&(!roleSel||!i.openRoles.includes(roleSel)))roleSel=sug?.role||i.openRoles[0];
  const turn=i.done?'Draft concluído':i.yourTurn?(i.type==='ban'?'Sua vez: banir':'Sua vez: escolher para '+ROLE_NAMES[roleSel]):'Adversário escolhendo…';
  const avail=new Set(i.available),q=search.toLowerCase();
  const grid=D.champions.filter(c=>avail.has(c.key)&&(i.type!=='pick'||c.roles.includes(roleSel))&&(!q||c.name.toLowerCase().includes(q)))
   .sort((a,b)=>a.name.localeCompare(b.name)).map(c=>`<button class="nx-tile ${sug?.key===c.key?'sug':''}" data-a="pbpick" data-id="${h(c.key)}" ${i.yourTurn?'':'disabled'}>${h(c.name)}<small>${c.roles.map(role).join(' / ')}</small></button>`).join('');
  return `<section class="panel nx-draftbar"><div class="row"><div><div class="eyebrow">PASSO ${Math.min(i.step+1,i.total)} DE ${i.total}</div><h3 data-turn="${i.done?'done':i.yourTurn?'you':'ai'}">${turn}</h3></div><span class="spacer"></span>
   ${i.done?btn('▶ Jogar na DOM Arena','pbarena','','primary')+btn('Simular sem assistir','play'):`${sug?btn('Sugestão: '+(champ(sug.key)?.name||''),'pbpick',sug.key):''}${btn('Completar automaticamente','pbauto')}`}${btn('Cancelar draft','pbcancel')}</div>
   <div class="nx-progress"><div style="width:${i.step/i.total*100}%"></div></div></section>
  <div class="nx-draftgrid">${sidePanel(i,'blue')}${sidePanel(i,'red')}</div>
  ${i.done?'':`<section class="panel"><div class="row">${i.type==='pick'?i.openRoles.map(r=>btn(ROLE_NAMES[r],'pbrole',r,r===roleSel?'primary':'')).join(' '):'<b>Escolha um campeão para banir</b>'}<span class="spacer"></span><input id="pbsearch" placeholder="Buscar campeão" value="${h(search)}"></div>
   <div class="nx-tiles">${grid||'<p class="muted">Nenhum campeão disponível com esse filtro.</p>'}</div></section>`}`;
 };
 document.addEventListener('click',e=>{
  const b=e.target.closest('[data-a]');if(!b)return;const a=b.dataset.a,id=b.dataset.id;
  if(!['pbstart','pbpick','pbrole','pbauto','pbcancel','pbarena'].includes(a))return;
  e.stopImmediatePropagation();let msg='';
  if(a==='pbarena'){if(run())go(window.NEXUS_VIEWS.arena?'arena':'pickban');else render();return}
  if(a==='pbstart'){msg=E.phaseStart(s,id);roleSel=null;search=''}
  else if(a==='pbpick'){const i=E.phaseInfo(s);msg=E.phaseAct(s,id,i?.type==='pick'?roleSel:undefined);search=''}
  else if(a==='pbrole')roleSel=id;
  else if(a==='pbauto')msg=E.phaseAuto(s);
  else if(a==='pbcancel')E.phaseCancel(s);
  if(msg)toast(msg);render();
 },true);
 document.addEventListener('input',e=>{if(e.target.id!=='pbsearch')return;search=e.target.value;const pos=e.target.selectionStart;render();const el=document.getElementById('pbsearch');if(el){el.focus();el.setSelectionRange(pos,pos)}});
 render();
})();
