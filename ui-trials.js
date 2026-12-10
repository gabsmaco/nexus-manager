// Talent trials section on the Elenco page (P1). Every candidate and rating is FICTIONAL and SIMULATED, and the screen
// says so. Actions: pnopen, pnmatch, pnshort, pninvite, pnclose, pnrel (capture-phase listener).
(()=>{
const V=window.NEXUS_VIEWS=window.NEXUS_VIEWS||{},base=V.roster;if(!base||!window.NexusEngine?.trialsInfo)return;
const ROLE={top:'Topo',jungle:'Selva',mid:'Meio',adc:'Atirador',sup:'Suporte'},OP={Recomendado:'pn-ok',Observar:'pn-mid',Dispensar:'pn-no'};
const range=x=>x.exact?`<b>${x.lo}</b>`:`${x.lo}–${x.hi}`;
function section(){
 const i=E.trialsInfo(s),c=i.campaign;
 const open=`<div class="pn-open"><label>Olheiros <select id="pnScouts"><option>1</option><option selected>2</option><option>3</option></select></label><label>Vagas <select id="pnSlots"><option>4</option><option selected>6</option><option>8</option></select></label>${btn('Abrir peneira','pnopen','','er-gold')}<small>Custo: ${money(i.costs.scout)} por olheiro + ${money(i.costs.slot)} por vaga</small></div>`;
 const cand=x=>`<li class="pn-c${x.short?' on':''}"><span class="ac-r">${ROLE[x.role]}</span><b>${h(x.tag)}</b><span class="pn-n">${x.now}<small> atual</small></span><span class="pn-p">${x.lo}–${x.hi}<small> potencial</small></span><span class="pn-o ${OP[x.opinion]}">${x.opinion}</span><span class="pn-act">${x.invited?'<span class="pn-tag">convidado</span>':btn(x.short?'Tirar':'Shortlist','pnshort',x.tid,'ghosted')+(x.short?btn('Convidar','pninvite',x.tid,'er-gold'):'')}</span></li>`;
 const camp=c?`<div class="pn-camp"><div class="pn-bar"><span>${h(c.id.toUpperCase())} · ${c.slots} vagas · ${c.scouts} olheiro(s) · partidas-teste ${c.matches}/${c.maxMatches}</span>${c.matches<c.maxMatches?btn('Partida-teste','pnmatch'):''}${btn('Encerrar','pnclose','','ghosted')}</div><ul class="ac-list">${c.candidates.map(cand).join('')}</ul><small class="pn-note">Parecer da comissão e faixas de potencial são simulados; cada partida-teste estreita a faixa.</small></div>`:open;
 const pros=i.prospects.length?`<div class="pn-base"><small>Base (${i.prospects.length}/${i.limits.prospects}) · potencial revelado aos poucos, a cada semana</small><ul class="ac-list">${i.prospects.map(p=>`<li class="ac-p"><span class="ac-r">${ROLE[p.role]}</span><b>${h(p.tag)}</b><span class="pn-n">${p.now}<small> atual</small></span><span class="pn-p">${range(p)}<small> potencial</small></span>${btn('Dispensar','pnrel',p.tid,'ghosted')}</li>`).join('')}</ul><small class="pn-note">Promoção ao elenco principal: próxima etapa.</small></div>`:'';
 return `<section class="ac pn" aria-label="Peneiras"><div class="ac-h"><h3>Peneiras</h3><small>talentos fictícios · avaliações simuladas · sem dados pessoais</small></div>${camp}${pros}</section>`;
}
V.roster=function(){const html=base.apply(this,arguments);return html.replace(/<\/div>\s*$/,section()+'</div>')};
document.addEventListener('click',e=>{const b=e.target.closest('[data-a]');if(!b||!/^pn(open|match|short|invite|close|rel)$/.test(b.dataset.a))return;e.stopImmediatePropagation();
 const a=b.dataset.a,id=b.dataset.id;
 const err=a==='pnopen'?E.trialOpen(s,Number(document.getElementById('pnScouts')?.value)||2,Number(document.getElementById('pnSlots')?.value)||6):a==='pnmatch'?E.trialMatch(s):a==='pnshort'?E.trialShortlist(s,id):a==='pninvite'?E.trialInvite(s,id):a==='pnclose'?E.trialClose(s):E.trialRelease(s,id);
 const ok={pnopen:'Peneira aberta',pnmatch:'Partida-teste concluída',pnshort:'Shortlist atualizada',pninvite:'Convidado para a base',pnclose:'Peneira encerrada',pnrel:'Prospecto dispensado'}[a];
 toast(err||ok);if(!err){save();render()}},true);
})();
