/* Escudo do time em todo lugar em que o nome do time aparece.
   Passada de DOM: quando um texto contem o nome exato de um time e nao ha escudo ao lado, coloca o escudo (a imagem do proprio time
   em T[time].logo; sem imagem, o escudo gerado de logo()) antes do nome. Nao mexe em campos, opcoes, titulos nem atributos.
   Desligar: localStorage nexus-teamlogos=off */
(function(){'use strict';
 try{if(localStorage.getItem('nexus-teamlogos')==='off')return}catch(e){}
 const SKIP=/^(SCRIPT|STYLE|OPTION|SELECT|TEXTAREA|INPUT|SVG|CANVAS|TITLE|NOSCRIPT)$/;
 const HAS='.teamlogo,.lg-crest,.bd-crest,.da-crest,.dm-crest,.v4-cr,.tl-i,.club-crest,img.crest,svg.crest,[class*="crest"],[class*="teamlogo"]';
 let re=null,ids=null,sig='',raf=0;
 function build(){if(typeof T==='undefined'||typeof logo!=='function')return false;
  const names=[];const m=new Map();for(const id of Object.keys(T)){const n=String(T[id]?.name||id||'').trim();if(n.length>=2&&!m.has(n)){m.set(n,id);names.push(n)}}
  const s=names.length+':'+names[0]+names[names.length-1];if(s===sig&&re)return true;sig=s;ids=m;
  names.sort((a,b)=>b.length-a.length);re=names.length?new RegExp('(^|[\\s·:>—–-])('+names.map(n=>n.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')).join('|')+')(?=$|[\\s·:,.;)—–-])'):null;return !!re}
 function near(p){
  if(!p||p.nodeType!==1)return false;
  if(p.querySelector&&p.querySelector(HAS))return true;
  for(let el=p,k=0;el&&k<3;el=el.parentElement,k++){
   const a=el.previousElementSibling,b=el.nextElementSibling;
   if(a&&(a.matches(HAS)||a.querySelector(HAS)&&a.children.length<3))return true;
   if(b&&(b.matches(HAS)||b.querySelector(HAS)&&b.children.length<3))return true;
   if(el.parentElement){const f=el.parentElement.firstElementChild;if(f&&f!==el&&(f.matches(HAS)))return true}}
  return false}
 function process(root){
  if(!build())return;
  const w=document.createTreeWalker(root,NodeFilter.SHOW_TEXT,{acceptNode(n){const p=n.parentElement;if(!p||SKIP.test(p.tagName)||p.closest('select,textarea,[contenteditable],[data-tl],svg,.teamlogo'))return NodeFilter.FILTER_REJECT;const t=n.nodeValue;return t&&t.length<160&&t.trim()?NodeFilter.FILTER_ACCEPT:NodeFilter.FILTER_REJECT}});
  const todo=[];for(let n;n=w.nextNode();)todo.push(n);
  for(const n of todo){const t=n.nodeValue,mm=re.exec(t);if(!mm)continue;const name=mm[2],id=ids.get(name);if(id==null)continue;
   if(t.length>name.length+14)continue;const p=n.parentElement;if(near(p))continue;
   const at=mm.index+mm[1].length,rest=at>0?n.splitText(at):n;
   const html=logo(id);if(!html)continue;
   const sp=document.createElement('span');sp.className='tl-i';sp.setAttribute('aria-hidden','true');sp.innerHTML=html;p.insertBefore(sp,rest);p.setAttribute('data-tl','1')}}
 function schedule(nodes){nodes.forEach(n=>pending.add(n));if(raf)return;raf=requestAnimationFrame(()=>{raf=0;const l=[...pending];pending.clear();for(const n of l)if(n.isConnected)try{process(n)}catch(e){}})}
 const pending=new Set();
 {const st=document.createElement('style');st.textContent='.tl-i{display:inline-flex;align-items:center;vertical-align:middle;margin-right:.45em;height:1.25em;width:1.25em;flex:none}.tl-i img,.tl-i svg{height:100%;width:100%;object-fit:contain;display:block}';document.head.appendChild(st)}
/* diagnostico: lista times sem imagem oficial no build (usam o escudo provisorio). No console: nexusLogosReport() */
 window.nexusLogosReport=function(){const miss=[],ok=[];for(const id of Object.keys(T)){(T[id]&&T[id].logo?ok:miss).push(T[id]?.name||id)}console.table({com_logo:ok.length,sem_logo:miss.length});console.log('Sem logo oficial:',miss.join(', '));return {ok,miss}};
 function start(){const mo=new MutationObserver(ms=>{const l=[];for(const m of ms)for(const a of m.addedNodes){if(a.nodeType===1&&!(a.classList&&a.classList.contains('tl-i')))l.push(a);else if(a.nodeType===3&&a.parentElement&&!a.parentElement.hasAttribute('data-tl'))l.push(a.parentElement)}if(l.length)schedule(l)});
  mo.observe(document.body,{childList:true,subtree:true});schedule([document.body])}
 if(document.body)start();else addEventListener('DOMContentLoaded',start);
})();
