/* NEXUS — "Nova versão disponível" (02-MSG-066). The publish tool stamps the running version into the page
   (<meta name="nexus-version">) and writes version.json next to it (never cached). When the tab comes back to the front and
   every 10 minutes while it is open, version.json is read; if it differs from the stamped version a small notice appears.
   It NEVER reloads by itself: the player taps Recarregar (the game saves first) or Depois.
   Builds without the stamp (local, tests, CI) never read anything and show nothing. */
(function(){
 'use strict';
 const loaded=(document.querySelector('meta[name="nexus-version"]')||{}).content||'';
 if(!loaded)return;
 let shown=false;
 const read=async()=>{try{const r=await fetch('version.json',{cache:'no-store'});if(!r.ok)return null;const j=await r.json();return j&&typeof j.v==='string'&&j.v?j.v:null}catch(e){return null}};
 async function check(){
  if(shown||document.visibilityState==='hidden')return;
  const v=await read();if(v&&v!==loaded)show();
 }
 function show(){
  if(shown)return;// two checks can be in flight at once (tab back to the front + the 10-minute timer): one notice only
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
})();
