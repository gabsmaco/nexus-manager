/* NEXUS — "Animação de abrir pacotes" in Configurações (02-MSG-072). The pack opening (sealed pack, shake, reveal) used to be
   skipped whenever the operating system asked for reduced motion, which looked like a broken animation to a player who never
   chose that. Now the animation is ON by default whatever the system says; the player can turn it off, or ask the game to
   follow the system setting. The choice lives on this device only (localStorage "dom-pack-anim": on | off | system). */
(function(){
 'use strict';
 const KEY='dom-pack-anim',MODES=['on','off','system'];
 function mode(){try{const v=localStorage.getItem(KEY);return MODES.includes(v)?v:'on'}catch(e){return 'on'}}
 // true = skip the animation (reveal at once). Read by ui-ut.js at every render.
 function skip(){const m=mode();if(m==='off')return true;if(m==='system')return !!(window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches);return false}
 function set(v){if(!MODES.includes(v))return false;try{localStorage.setItem(KEY,v);return true}catch(e){return false}}
 // the stylesheet keeps the system's reduced-motion rule only unless the mode is "on"
 const mark=()=>{try{document.documentElement.setAttribute('data-pack-anim',mode())}catch(e){}};mark();
 window.NexusPackAnim={mode,skip,set:v=>{const ok=set(v);mark();return ok},MODES};
 const ID='packAnimPanel',LAB={on:'Ligada (padrão)',off:'Desligada: abrir o pacote direto',system:'Seguir a configuração do computador'};
 function panel(){
  const s=document.createElement('section');s.className='panel';s.id=ID;
  s.innerHTML='<h3>Animação de abrir pacotes</h3><p class="muted">Vale só neste aparelho. Mesmo com "Pular animação" você pode revelar todas as cartas de uma vez.</p><label class="muted" for="packAnimSel">Como abrir pacotes</label> <select id="packAnimSel">'+MODES.map(m=>'<option value="'+m+'"'+(m===mode()?' selected':'')+'>'+LAB[m]+'</option>').join('')+'</select>';
  return s;
 }
 function ensure(){
  const v=document.getElementById('view');
  if(!v||document.getElementById(ID)||!v.querySelector('#newteam')||!v.querySelector('#sandbox'))return;
  v.appendChild(panel());
 }
 document.addEventListener('change',e=>{const t=e.target;if(!t||t.id!=='packAnimSel')return;set(t.value);if(typeof toast==='function')toast('Animação de pacotes: '+LAB[mode()].split(':')[0].toLowerCase()+'.')});
 function start(){ensure();const v=document.getElementById('view');if(v)new MutationObserver(ensure).observe(v,{childList:true})}
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start);else start();
})();
