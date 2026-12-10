/* NEXUS — Sponsorships and squad development screen. Original UI module.
   Registers itself through window.NEXUS_VIEWS (see render() in app.js); uses app.js helpers. */
(function(){
 'use strict';
 if(!E.sponsorInfo)return;
 const views=window.NEXUS_VIEWS=window.NEXUS_VIEWS||{};
 nav.splice(nav.findIndex(x=>x[0]==='settings'),0,['sponsors','◎  Patrocínios e evolução']);

 function spark(points){
  if(!points||points.length<2)return '<small class="muted">sem histórico</small>';
  const xs=points.map(p=>p.rating),lo=Math.min(...xs)-1,hi=Math.max(...xs)+1,w=120,ht=28;
  const pts=xs.map((v,i)=>`${(i/(xs.length-1)*w).toFixed(1)},${(ht-(v-lo)/(hi-lo)*ht).toFixed(1)}`).join(' ');
  const up=xs[xs.length-1]>=xs[0];
  return `<svg class="nx-spark" viewBox="0 0 ${w} ${ht}" width="${w}" height="${ht}" role="img" aria-label="Evolução de ${xs[0]} para ${xs[xs.length-1]}"><polyline fill="none" stroke="${up?'var(--mint)':'#ff7a8a'}" stroke-width="2" points="${pts}"/></svg>`;
 }
 function deal(d,offer){
  const days=offer?`expira no dia ${Math.trunc(+d.expires)||0} · contrato de ${Math.trunc(+d.days)||0} dias`:`até o dia ${Math.trunc(+d.until)||0}`;
  return `<div class="panel nx-deal ${offer?'offer':''}"><div class="eyebrow">${h(d.label)}</div><h3>${h(d.brand)}</h3>
   <div class="nx-terms"><span><b>${money(d.weekly)}</b><small>por semana</small></span><span><b>${money(d.win)}</b><small>por vitória</small></span><span><b>${money(d.title)}</b><small>por título</small></span></div>
   <small>${days}</small>${offer?`<div class="actions">${btn('Assinar','spaccept',d.id,'primary')}${btn('Recusar','spreject',d.id)}</div>`:''}</div>`;
 }
 views.sponsors=function(){
  const info=E.sponsorInfo(s),rep=info.reputation;
  const squad=s.roster.map(id=>E.player(s,id)).filter(Boolean).sort((a,b)=>(b.age===null)-(a.age===null)||b.overall-a.overall);
  const starters=new Set(Object.values(s.lineup));
  // V4 stage: club, simulated reputation and sponsorship figures; the sections below keep their controls.
  return `<div class="sp-v4"><section class="sp-stage"><div><span class="sp-eyebrow">Patrocínios · reputação simulada</span><h1>${team(s.team)}</h1>
   <div class="sp-rep"><div class="nx-rep"><div style="width:${rep}%"></div></div><b>${rep}<small>/100</small></b></div><small class="sp-note">Reputação: média dos titulares, campanha da temporada e títulos. Valores maiores trazem propostas melhores.</small></div>
  <div class="sp-kvs"><div><small>Receita semanal</small><b>${money(info.weekly)}</b><em>${info.active.length} de 3 cotas ocupadas</em></div><div><small>Recebido até agora</small><b>${money(info.earned)}</b><em>desde o primeiro contrato</em></div><div class="${info.offers.length?'hot':''}"><small>Propostas abertas</small><b>${info.offers.length}</b><em>próximas no dia ${info.nextOffer} · hoje ${s.day}</em></div></div></section>
  <section class="panel"><div class="row"><h3>Contratos ativos</h3><span class="spacer"></span><small class="muted">Pagamento semanal junto da folha. Marcas fictícias.</small></div>
   <div class="nx-deals">${info.active.map(d=>deal(d,false)).join('')||'<p class="muted">Nenhum contrato assinado.</p>'}</div></section>
  <section class="panel"><h3>Propostas</h3><div class="nx-deals">${info.offers.map(o=>deal(o,true)).join('')||'<p class="muted">Sem propostas abertas. Novas chegam a cada 14 dias para as cotas livres.</p>'}</div></section>
  <section class="panel"><div class="row"><h3>Desenvolvimento do elenco</h3><span class="spacer"></span><small class="muted">Idade real (data de nascimento da base). Evolução e potencial são simulados.</small></div>
   <div class="tablewrap"><table><thead><tr><th>Jogador</th><th>Pos.</th><th>Idade</th><th>Nota</th><th>Potencial</th><th>Variação</th><th>Últimas semanas</th><th>Situação</th></tr></thead><tbody>
   ${squad.map(p=>`<tr><td>${btn(p.name,'profile',p.id,'nx-link')}</td><td>${role(p.role)}</td><td>${p.age??'<span class="muted">não informada</span>'}</td><td><b>${p.rating}</b></td><td>${p.potential}</td>
    <td class="${p.growth>0?'green':p.growth<0?'nx-down':''}">${p.growth>0?'+':''}${p.growth}</td><td>${spark(E.growthHistory(s,p.id))}</td><td>${starters.has(p.id)?'Titular':'<span class="muted">Reserva: evolui mais devagar</span>'}</td></tr>`).join('')}
   </tbody></table></div>
   <small>Até 19 anos evolui mais rápido; o auge vai dos 23 aos 26; a partir dos 27 a nota tende a cair. O treino de mecânica acelera a evolução. Mais de 3 semanas sem jogar custa ritmo.</small></section></div>`;
 };
 document.addEventListener('click',e=>{
  const b=e.target.closest('[data-a]');if(!b)return;const a=b.dataset.a,id=b.dataset.id;
  if(a!=='spaccept'&&a!=='spreject')return;
  e.stopImmediatePropagation();
  const msg=a==='spaccept'?E.acceptSponsor(s,id):E.rejectSponsor(s,id);
  toast(msg||(a==='spaccept'?'Contrato de patrocínio assinado.':'Proposta recusada.'));render();
 },true);
 render();
})();
