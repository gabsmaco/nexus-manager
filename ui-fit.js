/* NEXUS — ajuste automatico a tela: se a pagina e mais alta que a janela, reduz a escala (zoom) o suficiente para
   caber sem rolagem (minimo 72%); o menu nunca fica mais largo que a janela (quebra em 2 linhas se precisar).
   Agora vem DESLIGADO (ele encolhia a página e anulava o zoom do usuário, audit P1-13). Ligar: localStorage nexus-fit = "on" ou ?fit=1. Nao altera dados nem regras. */
(function(){
 'use strict';
 let on=false;try{on=(localStorage.getItem('nexus-fit')==='on'||/[?&]fit=1/.test(location.search))&&!/[?&]fit=0/.test(location.search)}catch(e){}
 if(!on)return;
 // phone/touch (02-MSG-090): the page scrolls normally; shrinking it would take the touch targets below 44 px
 try{if(matchMedia('(pointer:coarse)').matches||innerWidth<700)return}catch(e){}
 const MIN=.72,root=document.documentElement;let z=1,raf=0,busy=false;
 function measure(){
  if(busy)return;busy=true;
  try{const nat=document.body.getBoundingClientRect().height/z,vh=window.innerHeight;
   // the window can be taller than the page (nothing to do) or the page needs shrinking; ignore tiny changes
   const want=nat<=vh+4?1:Math.max(MIN,Math.min(1,vh/nat));
   if(Math.abs(want-z)>.012){z=want;root.style.zoom=z===1?'':String(Math.round(z*1000)/1000)}}
  finally{busy=false}}
 function schedule(){if(raf)return;raf=requestAnimationFrame(()=>{raf=0;measure()})}
 function start(){
  new MutationObserver(schedule).observe(document.body,{childList:true,subtree:true});
  addEventListener('resize',schedule);addEventListener('load',schedule);setTimeout(schedule,400);setTimeout(schedule,1500)}
 if(document.body)start();else addEventListener('DOMContentLoaded',start);
})();
