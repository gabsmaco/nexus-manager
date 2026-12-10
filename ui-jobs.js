/* Job offers on the Temporada screen, shown when the season is over. Accepting keeps a backup of the career first and
   only then changes clubs; if the backup cannot be made, nothing changes. */
(function(){
 'use strict';
 if(typeof render!=='function'||!window.NexusEngine?.jobOffers)return;
 const E=window.NexusEngine;
 let busy=false;
 const previous=render;
 render=function(){previous.apply(this,arguments);if(page!=='league')return;const v=document.getElementById('view');if(!v||document.getElementById('jobOffers'))return;
  const offers=E.jobOffers(s);if(!offers.length)return;
  v.insertAdjacentHTML('afterbegin',`<section class="panel" id="jobOffers"><div class="eyebrow">Propostas de emprego · simuladas</div><h3>Outros clubes querem você</h3>
   <p class="muted">Sua reputação: ${offers[0].reputation}. Suas cartas e moedas vão com você.</p>
   <ul class="stb-list">${offers.map(o=>`<li><b>${h(o.name)}</b><span>força do elenco ${o.strength}</span>${btn('Aceitar','jobaccept',o.id,'')}</li>`).join('')}</ul></section>`)};
 document.addEventListener('click',e=>{const b=e.target.closest?.('[data-a="jobaccept"]');if(!b)return;e.stopImmediatePropagation();e.preventDefault();
  const id=b.dataset.id,offer=E.jobOffers(s).find(o=>o.id===id);if(!offer||busy)return;
  if(!confirm(`Assumir o ${offer.name}? O clube atual fica para trás; suas cartas e moedas continuam com você.`))return;
  busy=true;
  Promise.resolve(window.NexusStore?window.NexusStore.backup(store,'Antes de trocar de clube',JSON.stringify(s)):null)
   .then(()=>{if(typeof stop==='function')stop();const error=E.acceptJob(s,id);if(error){toast(error);return}save();go('home');toast('Você agora comanda o '+offer.name+'.')})
   .catch(()=>toast('Não foi possível guardar a cópia de segurança; nada foi alterado.')).finally(()=>{busy=false})},true);
})();
