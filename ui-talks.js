/* Market UI for staged transfers: start talks from the negotiation dialog, follow each stage in its own dialog,
   and see open talks on the market screen. The direct offer stays available (quick mode). */
(function(){
 'use strict';
 if(!E.talkStart||typeof negotiation!=='function')return;
 const fmt=n=>'R$ '+Math.round(n||0).toLocaleString('pt-BR');
 const STEP=[['club','Clube'],['player','Atleta'],['ready','Registro']];
 const LABEL={club:'Fase do clube',player:'Fase do atleta',ready:'Pronto para registrar',done:'Concluída',failed:'Encerrada sem acordo',expired:'Expirada',cancelled:'Cancelada'};
 const prevNeg=negotiation;
 negotiation=function(id,renew){
  prevNeg(id,renew);if(renew)return;const m=document.getElementById('modal');if(!m||!m.open)return;
  m.insertAdjacentHTML('beforeend',`<div class="tk-hint"><b>Negociação realista</b><p class="muted">Sonde o clube, acerte a taxa, depois o salário com o atleta e registre. Respostas seguem regras explicadas; sem sorte.</p>${btn('Negociar em fases','tkstart',id,'primary')}</div>`);
 };
 function timeline(t){const at=STEP.findIndex(x=>x[0]===t.stage),end=['done'].includes(t.stage);
  return `<ol class="tk-steps"><li class="on">Sondagem</li>${STEP.map(([k,l],i)=>`<li class="${end||i<at?'on':i===at?'now':''}${(k==='club'&&!t.club)?' skip':''}">${l}</li>`).join('')}</ol>`}
 function talkModal(talkId){
  const t=E.talks(s).find(x=>x.id===talkId);if(!t)return;
  let body='';
  if(t.stage==='club'){const target=t.counter??t.ask;body=`<p>${h(t.why)}</p><p>Pedido atual: <b>${fmt(target)}</b>${t.counter?' (contraproposta)':''} · tentativas restantes: ${3-t.clubTries}</p>
   <label>Sua proposta ao clube <input id="tkFee" type="number" min="0" step="1000" value="${target}"></label>${btn('Enviar ao clube','tkclub',t.id,'primary')}`}
  else if(t.stage==='player'){const d=E.talkDemand(s,t.id,t.days||180),target=t.counter??d.weekly;body=`<p>Taxa acertada com o clube: <b>${fmt(t.fee)}</b>.</p><p>${h(d.why)} Pedido: <b>${fmt(target)}</b>/semana${t.counter?' (contraproposta)':''} · tentativas restantes: ${3-t.playerTries}</p>
   <label>Salário semanal <input id="tkWeekly" type="number" min="100" step="100" value="${target}"></label><label>Prazo <select id="tkDays">${[90,180,360].map(x=>`<option value="${x}" ${x===(t.days||180)?'selected':''}>${x} dias</option>`).join('')}</select></label>${btn('Enviar ao atleta','tkplayer',t.id,'primary')}`}
  else if(t.stage==='ready')body=`<p>Acordo: taxa <b>${fmt(t.fee)}</b>, salário <b>${fmt(t.weekly)}</b>/semana, ${t.days} dias. Saldo: ${fmt(s.money)}.</p>${btn('Registrar contratação','tkdone',t.id,'primary')}`;
  else body=`<p>${h(LABEL[t.stage])}${t.reason?': '+h(t.reason):''}</p>`;
  const m=document.getElementById('modal');
  m.innerHTML=`<div class="row"><h2>Negociação · ${h(t.name)}</h2><span class="spacer"></span>${btn('Fechar','close')}</div><p class="muted">${h(t.clubName)} · aberta no dia ${t.opened} · expira 14 dias após a última resposta · valores simulados</p>${timeline(t)}<div class="tk-body">${body}</div>${t.open?btn('Cancelar negociação','tkcancel',t.id,'ghost'):''}`;
  if(!m.open)m.showModal();
 }
 window.DomTalkOpen=talkModal;
 document.addEventListener('click',e=>{const b=e.target.closest('[data-a]');if(!b||!/^tk/.test(b.dataset.a))return;e.stopImmediatePropagation();
  const a=b.dataset.a,id=b.dataset.id;let msg='';
  if(a==='tkstart'){const r=E.talkStart(s,id);if(r.error){toast(r.error);return}save();talkModal(r.talk.id);render();return}
  if(a==='tkopen'){talkModal(id);return}
  if(a==='tkclub'){const r=E.talkOfferClub(s,id,Number(document.getElementById('tkFee').value));msg=r.error||({accepted:'O clube aceitou.',counter:'O clube fez uma contraproposta.',rejected:'Proposta recusada. '+(r.why||''),failed:'O clube encerrou a negociação.'})[r.result]}
  else if(a==='tkplayer'){const r=E.talkOfferPlayer(s,id,Number(document.getElementById('tkWeekly').value),Number(document.getElementById('tkDays').value));msg=r.error||({accepted:'O atleta aceitou.',counter:'O atleta fez uma contraproposta.',rejected:'Proposta recusada. '+(r.why||''),failed:'O atleta encerrou a conversa.'})[r.result]}
  else if(a==='tkdone'){const err=E.talkComplete(s,id);msg=err||'Contratação registrada.'}
  else if(a==='tkcancel'){msg=E.talkCancel(s,id)||'Negociação cancelada.'}
  save();toast(msg);talkModal(id);render();
 },true);
 // Open talks on the market screen.
 const previous=render;
 render=function(){previous();if(page!=='market')return;const v=document.getElementById('view');if(!v||document.getElementById('talksPanel'))return;
  const list=E.talks(s).slice(0,8);if(!list.length)return;
  v.insertAdjacentHTML('afterbegin',`<section class="panel" id="talksPanel"><div class="eyebrow">Negociações</div><ul class="tk-list">${list.map(t=>`<li class="${t.open?'open':''}"><b>${h(t.name)}</b><span>${h(t.clubName)} · ${h(LABEL[t.stage])}</span>${btn(t.open?'Continuar':'Ver','tkopen',t.id,t.open?'primary':'ghost')}</li>`).join('')}</ul></section>`);
 };
})();
