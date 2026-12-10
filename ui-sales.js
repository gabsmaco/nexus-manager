/* "Vendas" screen: put our players up for sale and answer the offers other clubs send for them (player-sales.js).
   Offers, clubs and money are simulated and the screen says so. Own buttons use data-sale (the global click handler of
   app.js reacts to data-a), so nothing here can be taken over by another screen. */
(function(){
 'use strict';
 const E=window.NexusEngine;if(!E||!E.saleInfo||typeof nav==='undefined')return;
 const views=window.NEXUS_VIEWS=window.NEXUS_VIEWS||{};
 nav.splice(Math.max(0,nav.findIndex(x=>x[0]==='settings')),0,['sales','⇆  Vendas e propostas']);
 let msg='';
 const clubName=id=>(E.T[id]&&E.T[id].name)||id;
 views.sales=function(){
  const info=E.saleInfo(s),listed=new Map(info.listed.map(l=>[l.id,l.ask])),starters=new Set(Object.values(s.lineup||{}));
  const squad=s.roster.map(id=>E.player(s,id)).filter(Boolean).sort((a,b)=>b.overall-a.overall);
  const small=s.roster.length<=5;
  return `<div class="sl-wrap"><section class="panel" id="salesOffers"><div class="eyebrow">Propostas recebidas · clubes e valores simulados</div><h3>Propostas desta semana</h3>
   ${msg?`<p class="sl-msg" role="status">${h(msg)}</p>`:''}
   ${small?'<p class="muted">Seu elenco está no mínimo de cinco jogadores: nenhuma proposta chega e nenhuma venda é possível.</p>':''}
   ${info.offers.length?`<ul class="sl-list">${info.offers.map(o=>{const p=E.player(s,o.player);return `<li class="sl-offer"><div><b>${h(p?p.name:o.player)}</b> · ${h(clubName(o.club))}<br><small>Oferta <b>${money(o.fee)}</b> · valor de mercado ${money(o.value)}${o.listed?' · você pediu '+money(o.ask):' · proposta espontânea'}${starters.has(o.player)?' · <b>titular</b>':''}</small></div>
     <div class="sl-actions"><button type="button" data-sale="accept" data-id="${h(o.id)}" class="primary">Aceitar</button><button type="button" data-sale="decline" data-id="${h(o.id)}">Recusar</button></div></li>`}).join('')}</ul>`
    :(small?'':'<p class="muted">Nenhuma proposta nesta semana. Colocar um jogador à venda atrai ofertas toda semana; as propostas mudam a cada 7 dias.</p>')}
  </section>
  <section class="panel" id="salesRoster"><div class="eyebrow">Seu elenco</div><h3>Colocar à venda</h3>
   <p class="muted">O valor de mercado é uma estimativa do jogo (nota simulada). O preço pedido pode ir de 50% a 300% dele.</p>
   <ul class="sl-list">${squad.map(p=>{const v=E.saleValue(s,p.id),ask=listed.get(p.id);return `<li class="sl-row"><div><b>${h(p.name)}</b> <small>${h(role(p.role))} · nota ${p.overall}${starters.has(p.id)?' · titular':''}</small><br><small>Valor de mercado ${money(v)}${ask?` · <b>à venda por ${money(ask)}</b>`:''}</small></div>
     <div class="sl-actions">${ask?`<button type="button" data-sale="unlist" data-id="${h(p.id)}">Retirar da venda</button>`
      :`<label class="sl-ask">Preço <input type="number" min="${Math.round(v*.5)}" max="${Math.round(v*3)}" step="1000" value="${v}" data-ask="${h(p.id)}" aria-label="Preço pedido por ${h(p.name)}"></label><button type="button" data-sale="list" data-id="${h(p.id)}">Colocar à venda</button>`}</div></li>`}).join('')}</ul>
   ${info.sold.length?`<h4>Vendas recentes</h4><ul class="sl-list">${info.sold.slice(0,5).map(x=>{const p=P[x.id];return `<li class="sl-row"><span>${h(p?p.name:x.id)} → ${h(clubName(x.club))}</span><span>${money(x.fee)}</span></li>`}).join('')}</ul>`:''}
  </section></div>`};
 document.addEventListener('click',e=>{
  const b=e.target.closest&&e.target.closest('[data-sale]');if(!b)return;e.stopImmediatePropagation();e.preventDefault();
  const a=b.dataset.sale,id=b.dataset.id;let r='';
  if(a==='list'){const inp=document.querySelector('[data-ask="'+(window.CSS&&CSS.escape?CSS.escape(id):id)+'"]');r=E.saleList(s,id,Math.round(Number(inp&&inp.value)));msg=r||'Jogador colocado à venda.'}
  else if(a==='unlist'){r=E.saleUnlist(s,id);msg=r||'Jogador retirado da venda.'}
  else if(a==='decline'){r=E.saleDecline(s,id);msg=r||'Proposta recusada.'}
  else if(a==='accept'){const o=E.saleInfo(s).offers.find(x=>x.id===id);const p=o&&E.player(s,o.player);
   if(o&&!confirm(`Vender ${p?p.name:o.player} para ${clubName(o.club)} por ${money(o.fee)}?`))return;
   r=E.saleAccept(s,id);msg=r||`Venda concluída: ${p?p.name:'jogador'} foi para ${o?clubName(o.club):'outro clube'}.`}
  if(!r)save();render();
 },true);
})();
