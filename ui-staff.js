// DOM Premium V4 — Comissão técnica (staff step 3, ROADMAP). Two parts:
// - "Sua comissão": real professionals hired in the career (staff.js slots, no generated candidates), with
//   smfire handled by ui-sim.js, so contracts, wages and effects stay in one place;
// - "Base real": CBLOL/Academy coaching staff from staff-data.js via NexusStaff (Leaguepedia, unverified), with
//   filters, profile and comparison. Step 4 (staff-market.js): offers inside the user's career only, employed people
//   via a fictional release fee to the club, confirmed free agents directly, unknown status never (a missing record
//   never means "free"); counter-offer and renewal modals. Ratings and money for real people are simulated, labelled.
(()=>{
const V=window.NEXUS_VIEWS=window.NEXUS_VIEWS||{};
// portrait of a staff member: only a path from staff-photos.js (identity checked by tools/visual-audit.mjs) that the
// build actually ships (absent in the PI-neutral build); otherwise the labelled initials fallback of avatar()
const hasPic=pid=>{const path=(window.NEXUS_STAFF_PHOTOS||{})[pid]||(window.NEXUS_STAFF_PHOTOS_LP||{})[pid];return !!path&&(window.NEXUS_HOSTED_MEDIA||[]).includes(path)};
const photoFirst=l=>window.NexusFilters&&window.NexusFilters.photoFirst?window.NexusFilters.photoFirst(l,p=>hasPic(p.id)):l;
const face=(pid,nick)=>{const path=(window.NEXUS_STAFF_PHOTOS||{})[pid]||(window.NEXUS_STAFF_PHOTOS_LP||{})[pid],ok=path&&(window.NEXUS_HOSTED_MEDIA||[]).includes(path);return avatar({name:nick,photo:ok?path:null})};
if(!nav.some(x=>x[0]==='crew'))nav.splice(Math.max(0,nav.findIndex(x=>x[0]==='market'))+1,0,['crew','✪  Comissão técnica']);
const PAGE=24,ui={role:'',status:'',team:'',q:'',off:0,cmp:[]};
const ST_LABEL={EMPREGADO:'Empregado · não verificado',LIVRE_CONFIRMADO:'Livre (confirmado)',DESCONHECIDO:'Situação desconhecida',APOSENTADO:'Aposentado',RUMOR:'Rumor'};
const fmtDay=d=>{const m=String(d||'').match(/^(\d{4})-(\d{2})-(\d{2})/);return m?`${m[3]}/${m[2]}/${m[1]}`:'—'};
const S=()=>window.NexusStaff;
const stLabel=p=>p.status==='EMPREGADO'&&p.verified?'Empregado (verificado)':ST_LABEL[p.status]||p.status;
const roles=p=>(p.roles||[]).map(r=>S().ROLES[r]||r).join(' · ');
const opts=(o,cur)=>Object.entries(o).map(([k,v])=>`<option value="${h(k)}"${k===cur?' selected':''}>${h(v)}</option>`).join('');
// Real-only club staff (CHATGPT-REVIEW 7361781529): hired real professionals, legacy generated members from older saves
// (free explicit removal), and for each open slot the best eligible real candidates; no eligible person -> slot stays open.
function suggestions(role){
 if(!E.staffTerms||!window.NexusStaff)return [];
 return NexusStaff.people().map(p=>E.staffTerms(s,p.id)).filter(t=>t&&t.ok&&t.role===role).sort((x,y)=>y.skill-x.skill||x.ask-y.ask||String(x.nick).localeCompare(String(y.nick))).slice(0,3);
}
// Step 6: squad players with enough documented games can be promoted to development coach.
function promos(){
 if(!E.staffPromoteTerms)return '';
 const list=(s.roster||[]).map(id=>E.staffPromoteTerms(s,id)).filter(t=>t.ok).sort((x,y)=>y.skill-x.skill).slice(0,3);
 return list.length?'<li class="cw-empty">Ou promova um jogador do elenco:</li>'+list.map(t=>`<li class="cw-g sug"><div><b>${h(t.name)}</b><small>${t.games} jogos · nível simulado ${t.skill} · ${money(t.ask)}/sem</small><em>${h(t.effect)}</em></div>${btn('Promover','cwpromo',t.id,'cw-go')}</li>`).join(''):'';
}
function promoModal(id){
 const t=E.staffPromoteTerms(s,id);if(!t)return;
 $('modal').innerHTML=`<div class="row"><h2>Promover · ${h(t.name)}</h2><span class="spacer"></span>${btn('Fechar','close')}</div>
 ${t.ok?`<p>${h(t.name)} deixa o elenco e assume como <b>${h(t.label)}</b>: nível simulado ${t.skill}, ${money(t.ask)}/sem · ${h(t.effect)}.</p>
 <p class="cw-note">O contrato de jogador termina em comum acordo, sem rescisão nem luvas. Revise a escalação depois: a posição dele fica vaga.</p>
 <label>Prazo <select id="cwD">${(E.staffDays||[360]).map(d=>`<option value="${d}"${d===360?' selected':''}>${d} dias</option>`).join('')}</select></label>
 ${btn('Confirmar promoção','cwpromogo',id,'primary')}`:`<p>${h(t.reason)}</p>`}`;
 if(!$('modal').open)$('modal').showModal();
}
function game(){
 if(!E.staffInfo)return '';
 const q=E.staffInfo(s);
 const slot=r=>{const m=q.hired[r];
  if(m&&m.legacy)return `<li class="cw-g legacy"><div><b>${h(m.name)} <span class="cw-badge nv">Fictício · versão anterior</span></b><small>${h(m.label)} · sem salário e sem efeito desde a atualização</small></div>${btn('Remover (sem custo)','cwlegacy',r,'cw-go')}</li>`;
  if(m)return `<li class="cw-g on">${m.person?face(m.person,m.name):""}<div><b>${h(m.name)} <span class="cw-badge sim">Real · carreira</span></b><small>${h(m.label)} · nível simulado ${m.skill} · ${money(m.weekly)}/sem · até o dia ${m.until}</small><em>${h(m.effect)}</em>${r==='coach'&&E.staffThresholds?(t=>`<em>Treino delegado: descanso com cansaço médio ≥ ${t.rest}; treino de posição abaixo de ${t.prof}%</em>`)(E.staffThresholds(s)):''}</div><span class="cw-act">${btn('Renovar','cwrenew',r)}${btn('Dispensar','smfire',r,'ghost')}</span></li>`;
  const sug=suggestions(r);
  return `<li class="cw-g open"><div><b>${h(E.staffRoles[r])}</b><small>Vaga aberta</small></div></li>${sug.length?sug.map(t=>`<li class="cw-g sug">${face(t.pid,t.nick)}<div><b>${h(t.nick)}</b><small>${t.team?h(t.team)+' · ':''}nível simulado ${t.skill} · pede ${money(t.ask)}/sem${t.release?' · liberação '+money(t.release):''}</small><em>${h(t.effect)}</em></div>${btn('Proposta','cwoffer',t.pid,'cw-go')}</li>`).join(''):'<li class="cw-empty">Nenhum profissional real elegível agora: a vaga fica aberta.</li>'}${r==='coach'?promos():''}`};
 return `<section class="cw-card"><div class="cw-h"><b>Sua comissão</b><span class="cw-badge sim">Só profissionais reais</span></div><ul class="cw-glist">${Object.keys(E.staffRoles).map(slot).join('')}</ul>
 <small class="cw-note">Identidades reais da base; nível, salário e efeito são simulados pelo jogo. Rescisão custa 4 semanas de salário. Situação desconhecida não recebe proposta.</small></section>`;
}
function row(p){
 const a=S().attributes(p),on=ui.cmp.includes(p.id);
 return `<li class="cw-row">${face(p.id,p.nick)}<div class="cw-id"><b>${h(p.nick)}</b><small>${h(roles(p))}</small></div><span class="cw-team">${p.team?h(p.team):'—'}</span><span class="cw-st ${p.status.toLowerCase()}">${h(stLabel(p))}</span><span class="cw-conf" title="Confiança da estimativa simulada">${h(a?.confidence||'—')}</span><span class="cw-act">${btn('Perfil','cwprof',p.id)}${E.staffTerms&&E.staffTerms(s,p.id).ok?btn('Proposta','cwoffer',p.id,'cw-go'):''}${btn(on?'Remover':'Comparar','cwcmp',p.id,on?'cw-on':'')}</span></li>`;
}
function compare(){
 if(!ui.cmp.length)return '';
 const c=S().compare(ui.cmp),A=S().ATTR;
 return `<section class="cw-card cw-cmp"><div class="cw-h"><b>Comparação</b><span class="cw-badge sim">Notas simuladas</span>${btn('Limpar','cwclr','','ghost')}</div>
 <table><thead><tr><th></th>${c.people.map(x=>`<th>${h(x.nick)}<small>confiança ${h(x.attr.confidence)}</small></th>`).join('')}</tr></thead><tbody>
 ${Object.entries(A).map(([k,l])=>`<tr><th>${h(l)}</th>${c.people.map(x=>`<td class="${c.best[k].includes(x.id)&&c.people.length>1?'best':''}">${x.attr.values[k]}</td>`).join('')}</tr>`).join('')}
 <tr><th>Anos documentados</th>${c.people.map(x=>`<td>${x.attr.years}</td>`).join('')}</tr></tbody></table>
 <small class="cw-note">Estimativas do jogo derivadas do histórico público; não são avaliação real das pessoas.</small></section>`;
}
function base(){
 const N=S();if(!N)return '';
 const all=photoFirst(N.query(ui)),page=all.slice(ui.off,ui.off+PAGE),upd=N.data.updatedAt;
 return `<section class="cw-card"><div class="cw-h"><b>Base real · CBLOL e Academy</b><span class="cw-badge nv">Dados reais · não verificados</span></div>
 <div class="cw-filters"><input id="cwQ" placeholder="Buscar nick ou equipe" value="${h(ui.q)}" aria-label="Buscar na comissão técnica"><select id="cwRole" aria-label="Função"><option value="">Todas as funções</option>${opts(N.ROLES,ui.role)}</select><select id="cwStatus" aria-label="Situação"><option value="">Todas as situações</option>${opts(ST_LABEL,ui.status)}</select><select id="cwTeam" aria-label="Equipe atual"><option value="">Todas as equipes</option>${opts(Object.fromEntries(N.teams().map(t=>[t,t])),ui.team)}</select>${btn('Filtrar','cwgo','','cw-gold')}</div>
 <div class="cw-sec"><small>${all.length?`${ui.off+1}–${Math.min(ui.off+PAGE,all.length)} de ${all.length}`:'Nenhum resultado'}</small></div>
 <ul class="cw-list">${page.map(row).join('')}</ul>
 <div class="cw-pager">${ui.off>0?btn('Anteriores','cwprev'):''}${ui.off+PAGE<all.length?btn('Mais','cwmore'):''}</div>
 <small class="cw-note">Fonte: Leaguepedia (CC BY-SA)${upd?' · coleta de '+fmtDay(upd):''}. "Empregado" vem do último vínculo registrado; sem registro a situação é desconhecida, nunca livre. Salários reais não são importados. Propostas a pessoas reais acontecem só na sua carreira, com valores fictícios: empregados exigem liberação do clube; situação desconhecida não recebe proposta.</small></section>`;
}
function profile(id){
 const N=S(),p=N&&N.byId(id);if(!p)return;const a=N.attributes(p);
 $('modal').innerHTML=`<div class="row">${face(p.id,p.nick)}<h2>${h(p.nick)}</h2><span class="spacer"></span>${btn('Fechar','close')}</div>
 <p>${p.name?h(p.name)+' · ':''}${h(roles(p))} · ${h(p.region||'')}</p>
 <p><span class="cw-st ${p.status.toLowerCase()}">${h(stLabel(p))}</span>${p.team?' · '+h(p.team):''}</p>
 <h3>Atributos simulados <small>(confiança ${h(a.confidence)})</small></h3>
 <div class="cw-bars">${Object.entries(N.ATTR).map(([k,l])=>`<div><span>${h(l)}</span><i style="--v:${a.values[k]}%"></i><b>${a.values[k]}</b></div>`).join('')}</div>
 <small class="cw-note">Estimativa do jogo a partir de ${a.years} anos documentados em ${a.clubs} equipe(s). Não é avaliação real da pessoa.</small>
 <h3>Histórico documentado</h3><ul class="cw-hist">${(p.history||[]).slice().reverse().map(x=>`<li><b>${h(x.team)}</b> · ${h(N.ROLES[x.role]||x.role)} · ${fmtDay(x.from)} a ${x.to?fmtDay(x.to):'atual (não verificado)'}${x.inferred?' · <em>fim inferido</em>':''}</li>`).join('')}</ul>
 ${p.source?.url?`<small><a href="${h(p.source.url)}" target="_blank" rel="noopener noreferrer">${h(p.source.name||'Fonte')}</a> · CC BY-SA 3.0 · registro de ${fmtDay(p.source.published)}</small>`:''}`;
 if(!$('modal').open)$('modal').showModal();
}
const days=()=>`<label>Prazo <select id="cwD">${(E.staffDays||[180]).map(d=>`<option value="${d}"${d===180?' selected':''}>${d} dias</option>`).join('')}</select></label>`;
function offerModal(id){
 const t=E.staffTerms(s,id);if(!t)return;const c=t.offer&&t.offer.status==='contraproposta'?t.offer:null;
 $('modal').innerHTML=`<div class="row"><h2>Proposta · ${h(t.nick)}</h2><span class="spacer"></span>${btn('Fechar','close')}</div>
 <p><span class="cw-badge nv">Pessoa real · negociação simulada na sua carreira</span></p>
 ${t.ok?`<p>Função no clube: <b>${h(t.label)}</b> · nível simulado ${t.skill} · ${h(t.effect)}</p>
 <p>Pedida: <b>${money(t.ask)}/sem</b>${t.release?` · liberação para ${h(t.team)}: <b>${money(t.release)}</b>`:' · sem clube a compensar'} · luvas: 2 semanas de salário${t.rival?' · <em class="cw-rival">outro clube também fez proposta (simulado)</em>':''}</p>
 ${c?`<p class="cw-counter">Contraproposta: ${money(c.weekly)}/sem${c.fee?' e liberação de '+money(c.fee):''}.</p>`:''}
 <label>Salário semanal <input id="cwW" type="number" min="100" step="100" value="${c?c.weekly:t.ask}"></label>
 ${t.release?`<label>Liberação ao clube <input id="cwF" type="number" min="0" step="1000" value="${c?c.fee:t.release}"></label>`:''}${days()}
 <p class="cw-note">Valores simulados (fórmula do jogo); salários reais não são importados. Abaixo de 85% do pedido a proposta é recusada e só pode ser refeita após 7 dias.</p>
 ${btn(c?'Aceitar contraproposta':'Enviar proposta','cwsend',id,'primary')}`:`<p>${h(t.reason||'Sem proposta possível.')}</p>`}`;
 if(!$('modal').open)$('modal').showModal();
}
function renewModal(role){
 const m=s.staff?.hired?.[role];if(!m)return;const ask=E.staffWage(m.skill);
 $('modal').innerHTML=`<div class="row"><h2>Renovar · ${h(m.name)}</h2><span class="spacer"></span>${btn('Fechar','close')}</div>
 <p>Contrato até o dia ${m.until} · salário atual ${money(m.weekly)}/sem · pedida para renovar ${money(ask)}/sem</p>
 <label>Salário semanal <input id="cwW" type="number" min="100" step="100" value="${Math.max(ask,m.weekly)}"></label>${days()}
 ${btn('Renovar contrato','cwrenewgo',role,'primary')}`;
 if(!$('modal').open)$('modal').showModal();
}
V.crew=function(){
 const N=S(),q=E.staffInfo?E.staffInfo(s):null,list=N?N.people():[];
 return `<div class="cw">
 <section class="cw-stage"><div class="cw-title"><span class="cw-eyebrow">Treinadores, analistas e gestão</span><h1>Comissão técnica</h1></div>
  <div class="cw-kvs"><div><small>Contratados</small><b>${q?Object.keys(q.hired).length:0}/${E.staffRoles?Object.keys(E.staffRoles).length:0}</b></div><div><small>Folha da comissão</small><b>${money(q?.weekly||0)}</b></div><div><small>Base real</small><b>${list.length}</b></div><div><small>Empregados na base</small><b>${list.filter(p=>p.status==='EMPREGADO').length}</b></div></div></section>
 <div class="cw-body"><div class="cw-main">${compare()}${base()}</div><div class="cw-side">${game()}</div></div></div>`;
};
const read=()=>{ui.q=$('cwQ')?.value||'';ui.role=$('cwRole')?.value||'';ui.status=$('cwStatus')?.value||'';ui.team=$('cwTeam')?.value||'';ui.off=0};
document.addEventListener('click',e=>{const b=e.target.closest('[data-a]');if(!b||!/^cw/.test(b.dataset.a))return;e.stopImmediatePropagation();const a=b.dataset.a,id=b.dataset.id;
 if(a==='cwgo')read();else if(a==='cwmore')ui.off+=PAGE;else if(a==='cwprev')ui.off=Math.max(0,ui.off-PAGE);
 else if(a==='cwprof')return profile(id);
 else if(a==='cwcmp'){const i=ui.cmp.indexOf(id);if(i>=0)ui.cmp.splice(i,1);else{if(ui.cmp.length>=3)return toast('Compare até 3 pessoas.');ui.cmp.push(id)}}
 else if(a==='cwclr')ui.cmp=[];
 else if(a==='cwoffer')return offerModal(id);
 else if(a==='cwrenew')return renewModal(id);
 else if(a==='cwpromo')return promoModal(id);
 else if(a==='cwpromogo'){const err=E.staffPromote(s,id,+$('cwD').value);toast(err||'Promovido a treinador de desenvolvimento');if(err)return;save();$('modal').close()}
 else if(a==='cwlegacy'){const err=E.removeLegacyStaff(s,id);toast(err||'Profissional fictício removido, sem custo');if(!err)save()}
 else if(a==='cwsend'){const res=E.staffOffer(s,id,{weekly:+$('cwW').value,fee:+($('cwF')?.value||0),days:+$('cwD').value});toast(res.msg);save();if(res.status==='contraproposta')return offerModal(id);$('modal').close()}
 else if(a==='cwrenewgo'){const err=E.staffRenew(s,id,{weekly:+$('cwW').value,days:+$('cwD').value});toast(err||'Contrato renovado');if(err)return;save();$('modal').close()}
 render();
},true);
document.addEventListener('keydown',e=>{if(e.key==='Enter'&&e.target?.id==='cwQ'){read();render()}});
// Filters apply as soon as a menu changes (and while typing, after a short pause), not only on the filter button.
let cwT=0;
document.addEventListener('change',e=>{if(['cwRole','cwStatus','cwTeam'].includes(e.target?.id)){read();render()}});
document.addEventListener('input',e=>{if(e.target?.id!=='cwQ')return;clearTimeout(cwT);cwT=setTimeout(()=>{const pos=e.target.selectionStart;read();render();const q=$('cwQ');if(q){q.focus();try{q.setSelectionRange(pos,pos)}catch{}}},350)});
})();
