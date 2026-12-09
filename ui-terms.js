/* Hard terms explained the first time they show up (plan 095-D): LIVRE, notas de 0 a 10, entrosamento, potencial and Mensagens. One short, dismissible note
   at the top of the screen, one term at a time, never again after "Entendi" (stored per browser, like the tutorial's own term list, which it also reads so a term
   the tutorial already explained is not repeated). Same wording style as the tutorial. Off in automated browsers unless ?terms=1; off during the tutorial and
   before a club is chosen. Nothing here touches the game state or the save. */
(function(){
 'use strict';
 if(typeof render!=='function'||typeof s==='undefined')return;
 const KEY='dom-terms-seen',Q=(()=>{try{return(location.search.match(/[?&]terms=(\w+)/)||[])[1]||''}catch(e){return ''}})();
 const AUTO=Q==='1'||(Q!=='off'&&!navigator.webdriver);
 const TERMS=[
  {k:'inbox',t:'Mensagens',x:'é a sua caixa de entrada: propostas, avisos e notícias chegam aqui, e cada mensagem diz o que você pode fazer.',when:p=>p==='inbox'},
  {k:'livre',t:'LIVRE',x:'quer dizer jogador livre (agente livre): ele está sem clube no momento e pode ser contratado.',when:(p,tx)=>/\bLIVRE\b|Agente livre/.test(tx)},
  {k:'chem',t:'Entrosamento',x:'é o quanto os 5 jogadores combinam entre si. Ajuda um pouco nas partidas.',when:(p,tx)=>/Entrosamento/i.test(tx)},
  {k:'potencial',t:'Potencial',x:'é até onde o jogador pode chegar com o tempo e o treino. É uma estimativa simulada do jogo, não uma promessa.',when:(p,tx)=>/potencial/i.test(tx)},
  {k:'nota10',t:'Notas de 0 a 10',x:'são as notas da partida, calculadas pelo jogo a partir do desempenho no mapa. São simuladas.',when:(p,tx)=>/de 0 a 10|0 a 10/.test(tx)}
 ];
 const get=()=>{try{const a=JSON.parse(localStorage.getItem(KEY));return Array.isArray(a)?a.filter(x=>typeof x==='string'):[]}catch(e){return []}};
 const put=a=>{try{localStorage.setItem(KEY,JSON.stringify(a))}catch(e){}};
 const tutSeen=()=>{try{const t=JSON.parse(localStorage.getItem('dom-tutorial-v2'));return Array.isArray(t&&t.seen)?t.seen:[]}catch(e){return []}};
 function apply(){
  document.querySelectorAll('.term-hint').forEach(n=>n.remove());
  if(!AUTO||document.documentElement.dataset.boot||document.querySelector('.tut-card')||(window.NexusNewCareer&&window.NexusNewCareer.active()))return;
  const view=document.getElementById('view');if(!view||!view.firstElementChild)return;
  const seen=new Set([...get(),...tutSeen()]),tx=view.textContent||'',pg=typeof page==='string'?page:'';
  const term=TERMS.find(m=>!seen.has(m.k)&&m.when(pg,tx));if(!term)return;
  const n=document.createElement('div');n.className='term-hint';n.setAttribute('role','note');n.dataset.term=term.k;
  n.innerHTML='<span><b>'+term.t+'</b> '+term.x+'</span><button type="button" data-term-ok="'+term.k+'">Entendi</button>';
  view.insertBefore(n,view.firstChild);
 }
 const baseRender=render;
 render=function(){const r=baseRender.apply(this,arguments);try{apply()}catch(e){}return r};
 document.addEventListener('click',e=>{const b=e.target.closest&&e.target.closest('[data-term-ok]');if(!b)return;e.stopImmediatePropagation();e.preventDefault();
  const a=get();if(!a.includes(b.dataset.termOk)){a.push(b.dataset.termOk);put(a)}apply()},true);
})();
