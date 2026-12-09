/* File inputs in Portuguese (plan 095-C): the browser's own "Choose File / No file chosen" follows the browser language, not the game's. Every visible
   input[type=file] gets a "Escolher arquivo" button and a status line; the real input stays in the page (same id, same change event, same .files), so no
   existing handler changes. Idempotent; new inputs are picked up by a MutationObserver. */
(function(){
 'use strict';
 const label=i=>i.getAttribute('aria-label')||(i.id&&document.querySelector('label[for="'+i.id+'"]')?.textContent)||'';
 function enhance(i){
  if(!i||i.dataset.fp||i.hidden||i.type!=='file')return;i.dataset.fp='1';
  const wrap=document.createElement('span'),b=document.createElement('button'),st=document.createElement('span');
  wrap.className='fp';b.type='button';b.className='fp-btn';b.textContent=i.multiple?'Escolher arquivos':'Escolher arquivo';
  const l=label(i).trim();if(l)b.setAttribute('aria-label',l+' — escolher arquivo');
  st.className='fp-st muted';st.setAttribute('role','status');st.textContent='Nenhum arquivo escolhido';
  b.disabled=i.disabled;b.addEventListener('click',()=>{if(!i.disabled)i.click()});
  i.addEventListener('change',()=>{const n=i.files?i.files.length:0;st.textContent=n===0?'Nenhum arquivo escolhido':n===1?i.files[0].name:n+' arquivos escolhidos'});
  i.classList.add('fp-native');i.tabIndex=-1;i.setAttribute('aria-hidden','true');
  i.parentNode.insertBefore(wrap,i);wrap.appendChild(b);wrap.appendChild(st);wrap.appendChild(i);
 }
 const scan=root=>(root.querySelectorAll?root.querySelectorAll('input[type="file"]:not([data-fp])'):[]).forEach(enhance);
 function start(){scan(document);new MutationObserver(m=>{for(const x of m)for(const n of x.addedNodes)if(n.nodeType===1){if(n.matches&&n.matches('input[type="file"]'))enhance(n);else scan(n)}}).observe(document.body,{childList:true,subtree:true})}
 if(document.body)start();else addEventListener('DOMContentLoaded',start);
})();
