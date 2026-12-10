/* NEXUS — private diagnostics log (02-MSG-076). Only in builds with Google login on, and only for a signed-in player.
   WHAT is recorded: game errors (message only, cleaned of addresses, paths and numbers), login failures (the error code only), save failures,
   site version, load-time bucket, and key actions (start a career, open a pack, Ultimate Team match, create/join a room).
   NEVER: token, password, e-mail, nickname, save content, anything typed, data about other people.
   HOW: one Firestore document per (account, day, kind) holding a counter, so repeated errors become one number. Batched at most once a
   minute, at most 40 writes per visit. Document id = <uid>__<yyyymmdd>__<kind>; rules in firebase/firestore.rules: the player can write and
   delete only their own, only the owner (admins/<uid>) can read. Documents expire after 30 days (Firestore TTL on field "exp").
   The player can switch it off and delete what was sent (Configurações > Privacidade e diagnóstico). Nothing here is sent without login. */
(function(){
 'use strict';
 const OFF='dom-logs-off',DAYKEY='dom-logs-day',MAXW=40,EVERY=60000;
 const MAP={ncgo:'career-start',utbreak:'pack-open',cardplay:'ut-match',rmcreate:'room-create',rmenter:'room-join',rmjoin:'room-join'};
 const q=Object.create(null);let writes=0,timer=null;
 const gated=()=>!!window.NEXUS_LOGIN;
 const off=()=>{try{return localStorage.getItem(OFF)==='1'}catch(e){return false}};
 // nothing is queued or sent before the player accepted the current terms (ui-login.js; the Firestore rule checks it too)
 const consented=uid=>{const L=window.NexusLogin;return !!(L&&L.accepted&&L.accepted(uid))};
 const enabled=()=>gated()&&!off()&&consented();
 const version=()=>String((document.querySelector('meta[name="nexus-version"]')||{}).content||'local').slice(0,20);
 const day=()=>new Date().toISOString().slice(0,10).replace(/-/g,'');
 // messages can carry addresses, file paths, e-mails and long numbers: strip them, keep it short
 const clean=s=>String(s==null?'':s).replace(/https?:\/\/\S+/g,'<url>').replace(/[\w.+-]+@[\w-]+\.[\w.-]+/g,'<email>').replace(/[A-Za-z]:\\[^\s]*/g,'<path>').replace(/\d{6,}/g,'#').replace(/\s+/g,' ').trim().slice(0,80);
 const bucket=m=>{let h=0;for(const c of String(m))h=(h*31+c.charCodeAt(0))>>>0;return 'err'+(h%8)};
 function schedule(){if(!timer)timer=setTimeout(()=>{timer=null;flush()},EVERY)}
 function event(kind,code){
  if(!enabled())return;
  const e=q[kind]||(q[kind]={code:'',n:0});e.n++;const c=clean(code);if(c)e.code=c;schedule();
 }
 function jsError(prefix,msg){const m=clean(msg)||'erro';event(bucket(m),prefix+m)}
 function counters(){let c=null;try{c=JSON.parse(localStorage.getItem(DAYKEY))}catch(e){}if(!c||c.d!==day()||typeof c.n!=='object'||!c.n)c={d:day(),n:{}};return c}
 // 30-day cleanup: the real one is the owner's local script (tools/logs-cleanup.mjs, daily). This is a silent reserve: once a day each
 // device removes its own account's expired documents. Cheap: one small query per day, errors ignored.
 const PRUNE='dom-logs-prune';
 function prune(A,uid){let last='';try{last=localStorage.getItem(PRUNE)||''}catch(e){}if(last===day())return;
  try{localStorage.setItem(PRUNE,day())}catch(e){}
  if(A.logPrune)Promise.resolve(A.logPrune(uid)).catch(()=>{})}
 async function flush(){
  const A=window.NexusAuth;if(!enabled()||!A||!A.logPut||!Object.keys(q).length)return 0;
  let u=A.user&&A.user();if(!u&&A.init){try{u=await A.init()}catch(e){u=null}}
  if(!u||!u.uid||!consented(u.uid))return 0;
  prune(A,u.uid);
  const kinds=A.LOG_KINDS||[],c=counters(),exp=new Date(Date.now()+30*864e5),jobs=[];let sent=0;
  for(const k of Object.keys(q)){
   const e=q[k];if(!kinds.includes(k)){delete q[k];continue}
   if(writes>=MAXW)break;
   c.n[k]=Math.min((c.n[k]||0)+e.n,100000);
   jobs.push(A.logPut(u.uid+'__'+c.d+'__'+k,{uid:u.uid,v:version(),kind:k,code:e.code.slice(0,80),n:c.n[k],d:c.d,exp}).catch(()=>{}));
   delete q[k];writes++;sent++;
  }
  try{localStorage.setItem(DAYKEY,JSON.stringify(c))}catch(e){}
  await Promise.all(jobs);return sent;
 }
 addEventListener('error',e=>jsError('',e&&e.message));
 addEventListener('unhandledrejection',e=>jsError('rej: ',e&&e.reason&&(e.reason.message||e.reason)));
 document.addEventListener('click',e=>{const b=e.target&&e.target.closest&&e.target.closest('[data-a]');const k=b&&MAP[b.dataset.a];if(k)event(k,'')},true);
 document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='hidden')flush()});
 addEventListener('load',()=>setTimeout(()=>{
  try{const n=performance.getEntriesByType('navigation')[0],t=n&&n.loadEventEnd;if(t>0)event('load',t<1000?'<1s':t<3000?'1-3s':t<6000?'3-6s':'>6s')}catch(e){}
 },0));
 // a failed save is worth knowing about: wrap the page's save() once, without changing what it returns
 function wrapSave(){if(typeof window.save==='function'&&!window.save.__dl){const o=window.save;const w=function(){const r=o.apply(this,arguments);if(r===false)event('savefail','armazenamento');return r};w.__dl=1;window.save=w}}
 // ---- Configurações > Privacidade e diagnóstico
 const ID='logsPanel';
 function panel(){
  const s=document.createElement('section');s.className='panel';s.id=ID;
  s.innerHTML='<h3>Privacidade e diagnóstico</h3><p class="muted">Para corrigir erros e entender o desempenho, o jogo registra erros do jogo (sem dados do seu save), falhas ao salvar, versão, tempo de carregamento e ações-chave (iniciar carreira, abrir pacote, partida do Ultimate Team, sala). Nunca registra senha, e-mail, apelido, o conteúdo do seu save nem o que você digita. Só o titular do jogo vê, e os registros expiram em 30 dias.</p><label><input type="checkbox" id="logsOn"> Enviar registros de erro e uso</label><div class="acc-actions"><button type="button" data-lg2="del">Apagar meus registros agora</button></div><p class="muted" id="logsMsg" role="status" aria-live="polite"></p><p class="muted"><a href="contato.html" target="_blank" rel="noopener">Contato, feedback e denúncia</a> · <a href="privacidade.html" target="_blank" rel="noopener">Termos e privacidade</a></p>';
  s.querySelector('#logsOn').checked=!off();return s;
 }
 function ensure(){
  const v=document.getElementById('view');
  if(!gated()||!v||document.getElementById(ID)||!v.querySelector('#newteam')||!v.querySelector('#sandbox'))return;
  v.appendChild(panel());
 }
 document.addEventListener('change',e=>{
  if(!e.target||e.target.id!=='logsOn')return;
  try{localStorage.setItem(OFF,e.target.checked?'0':'1')}catch(x){}
  if(!e.target.checked)for(const k of Object.keys(q))delete q[k];
 });
 document.addEventListener('click',async e=>{
  const b=e.target&&e.target.closest&&e.target.closest('#'+ID+' [data-lg2="del"]');if(!b)return;
  const A=window.NexusAuth,m=document.getElementById('logsMsg');
  try{let u=A&&A.user&&A.user();if(!u&&A&&A.init)u=await A.init();
   if(!u||!u.uid||!A.logDel)throw new Error('sem login');
   for(const k of Object.keys(q))delete q[k];
   await A.logDel(u.uid);try{localStorage.removeItem(DAYKEY)}catch(x){}
   if(m)m.textContent='Seus registros foram apagados.';
  }catch(x){if(m)m.textContent='Não foi possível apagar agora. Tente de novo mais tarde.'}
 });
 window.NexusLog={event,flush,enabled,pending:()=>Object.keys(q).length,_t:{clean,bucket,day,MAP,MAXW}};
 function start(){wrapSave();ensure();const v=document.getElementById('view');if(v)new MutationObserver(ensure).observe(v,{childList:true})}
 if(document.readyState==='loading'||document.readyState==='interactive')document.addEventListener('DOMContentLoaded',start);else start();
})();
