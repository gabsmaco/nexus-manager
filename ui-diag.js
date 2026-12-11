/* NEXUS — local diagnostics panel in Configurações (queue diag-local). Everything is read from this browser and shown on
   screen: version, browser and screen, load timings, long frames (PerformanceObserver), JS memory when the browser exposes
   it, storage use, save size, number of backups, page errors since the page opened. Nothing is sent anywhere. "Copiar
   diagnóstico" puts the same text in a box (and on the clipboard when allowed) so a player can paste it to whoever is
   helping; it carries no nickname, e-mail or save content. */
(function(){
 'use strict';
 const ID='diagPanel',stat={long:0,worst:0,frames:0,errors:0,source:'',top:[]};
 // the three worst frames: screen, script file, function and time. File and function names only, never page content.
 function note(e){
  const x=(e.scripts||[]).slice().sort((a,b)=>b.duration-a.duration)[0],file=x?String(x.sourceURL||'').split('?')[0].split('/').pop():'';
  const who=x?((file||'página')+' · '+(x.sourceFunctionName||String(x.invoker||'').split('/').pop()||'código')):'desenho da tela (sem script identificado)';
  stat.top.push({ms:Math.round(e.duration),where:typeof page==='string'?page:'abertura',who:who.slice(0,90)});stat.top.sort((a,b)=>b.ms-a.ms);stat.top.length=Math.min(3,stat.top.length)}
 // long frames: the newer long-animation-frame entries when the browser has them, otherwise long tasks
 try{const types=PerformanceObserver.supportedEntryTypes||[],t=types.includes('long-animation-frame')?'long-animation-frame':types.includes('longtask')?'longtask':'';
  if(t){stat.source=t;new PerformanceObserver(l=>{for(const e of l.getEntries()){stat.long++;if(e.duration>stat.worst)stat.worst=Math.round(e.duration);note(e)}}).observe({type:t,buffered:true})}}catch(e){}
 addEventListener('error',()=>{stat.errors++});addEventListener('unhandledrejection',()=>{stat.errors++});
 const mb=n=>Number.isFinite(n)?(n/1048576).toFixed(n<10485760?1:0)+' MB':'—',ms=n=>Number.isFinite(n)?Math.round(n)+' ms':'—';
 // the engine tokens come last in a user agent ('... Safari/537.36 Edg/158'): pick the real browser, not the first match
 const browserName=ua=>{for(const k of ['Edg','OPR','Firefox','Chrome','Safari']){const m=String(ua).match(new RegExp(k+'\\/[\\d.]+'));if(m)return m[0].replace('Edg/','Edge/').replace('OPR/','Opera/')}return String(ua).slice(0,60)};
 // pure: rows from a plain snapshot (so the text can be tested without a browser)
 function rows(d){
  return [
   ['Versão',d.version||'build local (sem marca de versão)'],
   ['Navegador',d.browser||'—'],['Tela',d.screen||'—'],
   ['Carga da página',d.nav?`DOM pronto ${ms(d.nav.dcl)} · carga completa ${ms(d.nav.load)}`:'—'],
   ['Quadros longos',d.long.source?`${d.long.count} desde que a página abriu · pior ${ms(d.long.worst)} (${d.long.source})`:'este navegador não informa'],
   ...(d.long.top||[]).map((t,i)=>[(i+1)+'º pior travamento',`${ms(t.ms)} na tela ${t.where}: ${t.who}`]),
   ['Memória do JavaScript',d.heap!=null?mb(d.heap):'este navegador não informa'],
   ['Armazenamento do navegador',d.storage?`${mb(d.storage.usage)} de ${mb(d.storage.quota)}`:'este navegador não informa'],
   ['Tamanho do save (aprox.)',d.save!=null?mb(d.save):'sem save'],
   ['Cópias de segurança',d.backups!=null?String(d.backups):'—'],
   ['Erros na página',String(d.errors)]];
 }
 const text=d=>'DOM Esports Manager · diagnóstico local\n'+rows(d).map(([k,v])=>k+': '+v).join('\n')+'\n(Sem apelido, e-mail nem conteúdo do save.)';
 async function collect(){
  const d={version:(document.querySelector('meta[name="nexus-version"]')||{}).content||'',errors:stat.errors,long:{source:stat.source,count:stat.long,worst:stat.worst,top:stat.top.slice()}};
  try{d.browser=browserName(navigator.userAgent)}catch(e){}
  try{d.screen=`${innerWidth}×${innerHeight} (tela ${screen.width}×${screen.height}, escala ${devicePixelRatio})`}catch(e){}
  try{const n=performance.getEntriesByType('navigation')[0];if(n)d.nav={dcl:n.domContentLoadedEventEnd,load:n.loadEventEnd}}catch(e){}
  try{if(performance.memory)d.heap=performance.memory.usedJSHeapSize}catch(e){}
  try{if(navigator.storage&&navigator.storage.estimate){const e=await navigator.storage.estimate();d.storage={usage:e.usage,quota:e.quota}}}catch(e){}
  try{if(typeof store!=='undefined'){const v=localStorage.getItem(store);d.save=v?v.length*2:null}}catch(e){}
  try{if(window.NexusStore&&typeof store!=='undefined'&&NexusStore.backups)d.backups=(await NexusStore.backups(store)).length}catch(e){}
  return d;
 }
 function panel(){
  const s=document.createElement('section');s.className='panel';s.id=ID;
  s.innerHTML='<h3>Diagnóstico</h3><p class="muted">Dados lidos deste navegador, só na sua tela. Nada é enviado. Se algo estiver lento ou travando, copie e cole para quem está ajudando.</p><pre class="dg-box" id="dgBox" aria-live="polite">Lendo…</pre><div class="acc-actions"><button type="button" data-dg="refresh">Atualizar</button><button type="button" data-dg="copy">Copiar diagnóstico</button></div>';
  return s;
 }
 async function fill(){const b=document.getElementById('dgBox');if(!b)return;const t=text(await collect());b.textContent=t;return t}
 function ensure(){
  const v=document.getElementById('view');
  if(!v||document.getElementById(ID)||!v.querySelector('#newteam')||!v.querySelector('#sandbox'))return;
  v.appendChild(panel());fill();
 }
 document.addEventListener('click',async e=>{
  const b=e.target.closest&&e.target.closest('#'+ID+' [data-dg]');if(!b)return;
  const t=await fill();
  if(b.dataset.dg==='copy'){let ok=false;try{await navigator.clipboard.writeText(t);ok=true}catch(x){}
   if(typeof toast==='function')toast(ok?'Diagnóstico copiado.':'Selecione o texto da caixa e copie.')}
 });
 window.NexusDiag={rows,text,collect,browserName};
 function start(){ensure();const v=document.getElementById('view');if(v)new MutationObserver(ensure).observe(v,{childList:true})}
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start);else start();
})();
