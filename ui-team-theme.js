'use strict';
/* Career theme wiring (MSG-142): applied after every render from the active career; the club choice screen keeps the DOM red
   (only the selected club sheet previews its colour). The switch lives in Configurações. */
(function(){
  const TT=window.NexusTeamTheme;if(!TT||typeof render!=='function')return;
  const active=()=>!window.NexusNewCareer?.active?.()&&typeof s!=='undefined'&&s?(T[s.team]?.name||s.team):null;
  function panel(){
    const v=document.getElementById('view');if(!v||!v.querySelector('#newteam')||!v.querySelector('#sandbox')||v.querySelector('#teamTheme'))return;
    const on=TT.enabled();
    v.insertAdjacentHTML('beforeend',`<section class="panel" id="teamTheme"><h3>Cor do time</h3><p class="muted">Cor do time (tema da carreira): destaque, cabeçalho e botões seguem o clube quando ele tem paleta medida. Os demais usam o vermelho DOM.</p><button type="button" data-tt="${on?'off':'on'}" aria-pressed="${on}">${on?'Voltar ao vermelho DOM':'Usar a cor do time'}</button></section>`);
  }
  const base=render;
  render=function(){const r=base.apply(this,arguments);TT.apply(active());if(typeof page!=='undefined'&&page==='settings')panel();return r};
  document.addEventListener('click',e=>{const b=e.target.closest?.('[data-tt]');if(!b)return;TT.setEnabled(b.dataset.tt==='on');render()},true);
  TT.apply(active());
})();
