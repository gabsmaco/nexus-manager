/* Logo da liga antes do nome da liga (CBLOL, LCK, LPL, LEC, LCP), so quando o arquivo logos/league-*.png existe no build.
   Origem das imagens: PandaScore (tools/panda-league-logos.mjs, uso privado; origem de cada arquivo em logos/league-manifest.json).
   LCS fica de fora de proposito: a imagem da PandaScore para essa liga e a da "LTA North", nao a da LCS.
   Sem arquivo, nada muda (o nome segue como texto). Desligar: localStorage nexus-leaguelogos=off */
(function(){'use strict';
 try{if(localStorage.getItem('nexus-leaguelogos')==='off')return}catch(e){}
 const LEAGUES=['CBLOL','LCK','LPL','LEC','LCP'],SKIP=/^(SCRIPT|STYLE|OPTION|SELECT|TEXTAREA|INPUT|SVG|CANVAS|TITLE|NOSCRIPT)$/;
 const files=()=>{const h=window.NEXUS_HOSTED_MEDIA||[],o={};for(const l of LEAGUES){const f=h.find(p=>p.startsWith('logos/league-'+l.toLowerCase()+'.'));if(f)o[l]=f}return o};
 let raf=0;const pending=new Set();
 function process(root){
  const F=files(),names=Object.keys(F);if(!names.length)return;
  const w=document.createTreeWalker(root,NodeFilter.SHOW_TEXT,{acceptNode(n){const p=n.parentElement;
   if(!p||SKIP.test(p.tagName)||p.closest('select,textarea,[contenteditable],svg,[data-ll]'))return NodeFilter.FILTER_REJECT;
   const t=n.nodeValue;return t&&t.length<=40&&t.trim()?NodeFilter.FILTER_ACCEPT:NodeFilter.FILTER_REJECT}});
  const todo=[];for(let n;n=w.nextNode();)todo.push(n);
  for(const n of todo){const t=n.nodeValue.trim();if(!F[t])continue;           // the whole text is exactly a league name
   const p=n.parentElement;if(p.querySelector('img.ll-i'))continue;
   const im=document.createElement('img');im.className='ll-i';im.alt='';im.setAttribute('aria-hidden','true');im.src=F[t];
   im.onerror=()=>im.remove();p.insertBefore(im,n);p.setAttribute('data-ll','1')}}
 function schedule(nodes){nodes.forEach(n=>pending.add(n));if(raf)return;raf=requestAnimationFrame(()=>{raf=0;const l=[...pending];pending.clear();for(const n of l)if(n.isConnected)try{process(n)}catch(e){}})}
 {const st=document.createElement('style');st.textContent='.ll-i{display:inline-block;vertical-align:middle;height:1.3em;width:auto;max-width:3.4em;margin-right:.4em;object-fit:contain}';document.head.appendChild(st)}
 function start(){const mo=new MutationObserver(ms=>{const l=[];for(const m of ms)for(const a of m.addedNodes){if(a.nodeType===1&&!(a.classList&&a.classList.contains('ll-i')))l.push(a);else if(a.nodeType===3&&a.parentElement&&!a.parentElement.hasAttribute('data-ll'))l.push(a.parentElement)}if(l.length)schedule(l)});
  mo.observe(document.body,{childList:true,subtree:true});schedule([document.body])}
 if(document.body)start();else addEventListener('DOMContentLoaded',start);
})();
