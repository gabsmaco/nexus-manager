/* NEXUS — "Nova versão disponível" (02-MSG-066). The publish tool writes version.json next to the page (never cached).
   The first read after the page opens is the version this tab runs; later reads (when the tab comes back to the front and
   every 10 minutes while it is open) that differ show a small notice. It NEVER reloads by itself: the player taps
   Recarregar (the game saves first) or Depois. Builds without version.json (local, tests) show nothing. */
(function(){
 'use strict';
 let loaded=null,shown=false;
 const read=async()=>{try{const r=await fetch('version.json',{cache:'no-store'});if(!r.ok)return null;const j=await r.json();return j&&typeof j.v==='string'&&j.v?j.v:null}catch(e){return null}};
 async function check(){
  if(shown||document.visibilityState==='hidden')return;
  const v=await read();if(!v)return;
  if(loaded===null){loaded=v;return}
  if(v!==loaded)show();
 }
 function show(){
  shown=true;const d=document.createElement('div');d.id='updateNotice';d.setAttribute('role','status');
  d.innerHTML='<span>Nova versão disponível.</span><button type="button" class="primary" data-up="reload">Recarregar</button><button type="button" data-up="later">Depois</button>';
  document.body.append(d);
 }
 document.addEventListener('click',e=>{
  const b=e.target.closest&&e.target.closest('#updateNotice [data-up]');if(!b)return;
  if(b.dataset.up==='later'){document.getElementById('updateNotice')?.remove();return}
  try{if(typeof save==='function')save()}catch(x){}
  location.reload();
 });
 document.addEventListener('visibilitychange',check);
 setInterval(check,10*60*1000);
 check();
})();
