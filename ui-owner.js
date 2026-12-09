/* NEXUS — owner-only functions (02-MSG-074). In builds with Google login on, the Sandbox switch in Configurações (unlimited money,
   free packs, attribute editing) shows and works only for the account that has a document admins/<uid> in Firestore (created by the
   owner in the Firebase console; rules: read own document, write nobody). No e-mail and no uid is in this repository.
   HONEST LIMIT: this is a screen convenience. Code in a browser can always be changed by whoever runs it, so anyone can still edit
   their OWN save; what matters is that nothing here affects other players. Anything that does (rooms, nicknames, ranking) is checked
   on the server or by Firestore rules, never here. Builds without login (local demo, CI) keep the switch exactly as before. */
(function(){
 'use strict';
 let owner=false,checked=false;
 const gated=()=>!!window.NEXUS_LOGIN;
 // pure: what to do with the Sandbox switch
 function decide({gated,isOwner,sandboxOn}){
  if(!gated||isOwner)return {show:true,resetSandbox:false};
  return {show:false,resetSandbox:!!sandboxOn};
 }
 function apply(){
  const box=document.getElementById('sandbox');if(!box)return;
  const d=decide({gated:gated(),isOwner:owner,sandboxOn:typeof s!=='undefined'&&s&&s.sandbox});
  const row=box.closest('label')||box.parentElement;
  if(row)row.hidden=!d.show;box.disabled=!d.show;
  if(d.resetSandbox&&checked){s.sandbox=false;box.checked=false;if(typeof toast==='function')toast('O modo de testes é só do titular.');if(typeof render==='function')render()}
 }
 async function lookup(){
  if(!gated()||!window.NexusAuth||!NexusAuth.isAdmin){checked=true;return}
  try{let u=NexusAuth.user();if(!u&&NexusAuth.init){try{u=await NexusAuth.init()}catch(e){u=null}}owner=!!(u&&u.uid&&await NexusAuth.isAdmin(u.uid))}catch(e){owner=false}
  checked=true;apply();
 }
 // a change on the switch from a non-owner is refused (capture phase, before the app's own handler)
 document.addEventListener('change',e=>{
  if(!e.target||e.target.id!=='sandbox'||!gated()||owner)return;
  e.stopImmediatePropagation();e.target.checked=false;
 },true);
 window.NexusOwner={is:()=>owner,decide};
 function start(){
  const v=document.getElementById('view');if(v)new MutationObserver(apply).observe(v,{childList:true,subtree:true});
  if(window.NexusAuth&&NexusAuth.onChange)NexusAuth.onChange(()=>{owner=false;checked=false;lookup()});
  lookup();apply();
 }
 // deferred scripts run in page order and this one loads before nexus-auth.js: wire up once every script has run
 if(document.readyState==='loading'||document.readyState==='interactive')document.addEventListener('DOMContentLoaded',start);else start();
})();
