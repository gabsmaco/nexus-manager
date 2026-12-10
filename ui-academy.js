// Academy section on the Elenco page (P1). Shown only when the club has an Academy linked by a DOCUMENTED organisation
// (Leaguepedia Teams); the no-fee call-up is a simulated rule and the screen says so. Actions: acup (call up), acdown.
(()=>{
const V=window.NEXUS_VIEWS=window.NEXUS_VIEWS||{},base=V.roster;if(!base||!window.NexusEngine?.academyInfo)return;
const ROLE={top:'Topo',jungle:'Selva',mid:'Meio',adc:'Atirador',sup:'Suporte'};
function section(){
 const i=E.academyInfo(s);if(!i.academies.length)return '';
 const row=p=>`<li class="ac-p"><span class="ac-r">${ROLE[p.role]||h(p.role)}</span><b>${h(p.name)}</b><span class="ac-o">${p.overall??'—'}<small> OVR</small></span><span class="ac-w">${p.weekly?money(p.weekly)+'/sem':''}</span>${btn('Chamar','acup',p.id,'er-gold')}</li>`;
 const up=i.promoted.map(id=>E.player(s,id)).filter(Boolean);
 return `<section class="ac" aria-label="Academy">
  <div class="ac-h"><h3>Academy · ${i.academies.map(h).join(', ')}</h3><small title="Organização documentada na Leaguepedia (tabela Teams, CC BY-SA 3.0)">vínculo documentado · chamada sem taxa é regra simulada</small></div>
  ${i.players.length?`<ul class="ac-list">${i.players.map(row).join('')}</ul>`:'<p class="ac-empty">Nenhum jogador de lineup na Academy agora.</p>'}
  ${up.length?`<div class="ac-up"><small>Vindos da Academy</small>${up.map(p=>`<span class="ac-chip">${h(p.name)} ${btn('Devolver','acdown',p.id,'ghosted')}</span>`).join('')}</div>`:''}
 </section>`;
}
V.roster=function(){const html=base.apply(this,arguments),sec=section();return sec?html.replace(/<\/div>\s*$/,sec+'</div>'):html};
document.addEventListener('click',e=>{const b=e.target.closest('[data-a]');if(!b||!/^ac(up|down)$/.test(b.dataset.a))return;e.stopImmediatePropagation();
 const err=b.dataset.a==='acup'?E.academyCallUp(s,b.dataset.id):E.academySendDown(s,b.dataset.id);
 toast(err||(b.dataset.a==='acup'?'Chamado para o elenco principal':'Devolvido para a Academy'));if(!err){save();render()}},true);
})();
