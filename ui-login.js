/* NEXUS — sign-in as the first screen (owner order 2026-12-09, design approved in 02-MSG-070).
   Entrar com Google → (first time only) apelido de treinador → the career screens as before.
   Active only when NexusAuth exists (build with window.NEXUS_LOGIN); otherwise ui-account.js keeps the local account.
   The gate blocks the whole page until the player is signed in AND has a nickname. The nickname is unique (checked in
   the Firestore nickname book, see firebase/firestore.rules); when the book cannot be reached the nickname is saved on
   this device only and marked "não verificado" — the game never claims a check that did not happen.
   Settings gets a small account card on top (nickname, e-mail, change nickname, Sair, Apagar conta). */
(function(){
 'use strict';
 const Auth=window.NexusAuth,Nick=window.NexusNickname;
 if(!Auth||!Nick||typeof render!=='function')return;
 const KEY='dom-account',esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const get=()=>{try{const a=JSON.parse(localStorage.getItem(KEY));return a&&typeof a.name==='string'&&a.name?a:null}catch(e){return null}};
 const put=a=>{try{localStorage.setItem(KEY,JSON.stringify({v:1,createdAt:get()?.createdAt||new Date().toISOString(),...a}));return true}catch(e){return false}};
 const drop=()=>{try{localStorage.removeItem(KEY)}catch(e){}};
 // terms of use / privacy: shown once per account and version; nothing is logged before the player accepts (ui-logs.js asks accepted())
 const TERMS='2026-12-09',TK='dom-terms';
 const okLocal=uid=>{try{const t=JSON.parse(localStorage.getItem(TK));return !!t&&t.v===TERMS&&!!uid&&t.uid===uid}catch(e){return false}};
 const stamp=(uid,at)=>{try{localStorage.setItem(TK,JSON.stringify({v:TERMS,at,uid}))}catch(e){}};
 let step='boot',user=null,msg='',busy=false,offline=false,rec0=null;
 const PRIVACY='Projeto de fã, sem afiliação com a Riot ou os clubes. O jogo usa só o seu e-mail e o apelido; o Firebase (Google) também guarda o nome e a foto da conta Google.';
 const head=sub=>`<header><b id="lgTitle">DOM <span>Esports Manager</span></b><small>${esc(sub)}</small></header>`;
 const err=()=>`<p class="lgn-err" role="alert">${esc(msg)}</p>`;
 function body(){
  if(step==='boot')return head('Verificando sua sessão…')+`<div class="lgn-body"><p role="status">Um instante.</p></div>`;
  if(step==='signin')return head('Entre para jogar')+`<div class="lgn-body"><p>Use a sua conta Google. Se for a primeira vez, a conta é criada na hora.</p>${err()}
   <button type="button" class="primary" data-lg="google"${busy?' disabled':''}>${busy?'Abrindo o Google…':'Entrar com Google'}</button><small class="lgn-small">${esc(PRIVACY)}</small></div>`;
  if(step==='terms')return head('Antes de continuar')+`<div class="lgn-body"><h2>Termos e privacidade</h2>
   <p>Ao continuar, você aceita os <a href="privacidade.html" target="_blank" rel="noopener">Termos e a Política de Privacidade</a>.</p><p class="muted"><small>Projeto de fã, não endossado pela Riot Games. League of Legends é marca da Riot Games, Inc. <a href="legal.html" target="_blank" rel="noopener">Créditos e aviso legal</a>.</small></p>
   <ul class="lgn-list"><li>O jogo usa o seu e-mail e o seu apelido; o apelido aparece para outros jogadores.</li><li>Depois do aceite, ele registra erros e ações-chave, sem o conteúdo do seu save. Os registros duram até 30 dias.</li><li>Você pode desligar o diagnóstico e apagar a conta em Configurações.</li></ul>${err()}
   <button type="button" class="primary" data-lg="accept"${busy?' disabled':''}>${busy?'Salvando…':'Aceitar e continuar'}</button>
   <button type="button" class="dsm-link" data-lg="out">Entrar com outra conta</button></div>`;
  if(step==='nick')return head('Primeiro acesso')+`<form class="lgn-body" id="lgNick" novalidate><h2>Como você quer ser chamado?</h2>
   <p>Esse é o seu apelido de treinador. Os outros jogadores vão ver ele nas salas.</p>
   <label class="sr-only" for="lgNickIn">Apelido de treinador</label><input id="lgNickIn" name="apelido" maxlength="${Nick.MAX}" autocomplete="nickname" placeholder="Ex.: Coach Mazu" autofocus>${err()}
   <button type="submit" class="primary"${busy?' disabled':''}>${busy?'Verificando…':'Continuar'}</button>
   <small class="lgn-small">${Nick.MIN} a ${Nick.MAX} caracteres. Dá para mudar depois em Configurações.</small>
   <button type="button" class="dsm-link" data-lg="out">Entrar com outra conta</button></form>`;
  return '';
 }
 function draw(){
  let w=document.getElementById('loginGate');
  if(step==='done'){if(w){w.remove();for(const e of document.querySelectorAll('[data-lg-inert]')){e.inert=false;e.removeAttribute('data-lg-inert')}render()}return}
  if(!w){w=document.createElement('div');w.id='loginGate';w.className='lgn-gate';document.body.append(w);
   for(const e of document.querySelectorAll('.topbar,aside,main')){e.inert=true;e.setAttribute('data-lg-inert','1')}}
  const had=document.getElementById('lgNickIn')?.value;
  w.innerHTML=`<div class="dsm-veil" role="dialog" aria-modal="true" aria-labelledby="lgTitle"><div class="dsm-box">${body()}</div></div>`;
  const i=document.getElementById('lgNickIn');if(i){if(had)i.value=had;i.focus()}
 }
 const set=(s,m)=>{step=s;msg=m||'';busy=false;draw()};
 // after sign-in: known nickname (device or book) goes straight in; otherwise ask for one
 async function enter(u){
  user=u;const a=get();
  if(a&&a.uid===u.uid&&okLocal(u.uid)){offline=false;return set('done')}
  let rec=null;
  try{rec=await Auth.nickname(u.uid)}catch(e){rec=null;offline=true}
  rec0=rec;
  // accepted on the server for this version: remember it here and go on; otherwise ask, before anything else
  if(rec&&rec.terms===TERMS)stamp(u.uid,rec.termsAt||new Date().toISOString());
  else if(!okLocal(u.uid))return set('terms');
  if(a&&a.uid===u.uid){offline=false;return set('done')}
  if(rec&&rec.name){put({name:rec.name,uid:u.uid,email:u.email,verified:true});return set('done')}
  set('nick')
 }
 async function boot(){
  draw();
  let u=null;
  try{u=await Promise.race([Auth.init(),new Promise((_,no)=>setTimeout(()=>no(new Error('timeout')),12000))])}
  catch(e){
   // login service unreachable: someone who already signed in here before keeps playing offline; a new visitor must retry
   const a=get();if(a&&a.uid){offline=true;return set('done')}
   return set('signin','Não foi possível falar com o login. Confira a internet e tente de novo.')}
  if(u)return enter(u);
  // signed out: a stale local account must not skip the gate
  if(get()?.uid)drop();
  set('signin')
 }
 document.addEventListener('click',async e=>{
  const b=e.target.closest&&e.target.closest('[data-lg]');if(!b)return;
  if(b.dataset.lg==='google'){if(busy)return;busy=true;msg='';draw();
   try{await enter(await Auth.signIn())}catch(x){set('signin',Auth.explain(x))}}
  if(b.dataset.lg==='out'){try{await Auth.signOut()}catch(x){}drop();user=null;set('signin')}
  if(b.dataset.lg==='accept'){if(busy||!user)return;busy=true;msg='';draw();
   const at=new Date().toISOString();stamp(user.uid,at);
   // existing account (has a nickname): record the acceptance on it now; new account: it is saved together with the nickname
   if(rec0&&rec0.name){try{await Auth.acceptTerms(user.uid,TERMS,at)}catch(x){}put({name:rec0.name,uid:user.uid,email:user.email,verified:true});return set('done')}
   const a=get();if(a&&a.uid===user.uid)return set('done');
   set('nick')}
 },true);
 document.addEventListener('submit',async e=>{
  const f=e.target;if(!f||f.id!=='lgNick')return;e.preventDefault();if(busy||!user)return;
  const v=Nick.validate(f.elements.apelido.value);if(!v.ok){set('nick',v.msg);return}
  busy=true;msg='';draw();
  let tt=null;try{tt=JSON.parse(localStorage.getItem(TK))}catch(x){}
  try{await Auth.claim(user.uid,v.name,v.key,tt&&tt.v===TERMS?{terms:TERMS,termsAt:tt.at}:null);put({name:v.name,uid:user.uid,email:user.email,verified:true});set('done')}
  catch(x){
   if(x&&x.code==='nick-taken')return set('nick',Auth.explain(x));
   // book unreachable (no internet, database not created yet): keep the nickname on this device, say so, retry later
   put({name:v.name,uid:user.uid,email:user.email,verified:false});set('done')}
 },true);
 // Configurações: account card on top
 function card(){
  const a=get()||{},mail=a.email||user?.email||'';
  return `<section class="panel" id="accCard"><h3>Conta</h3>
   <ul class="v4-kv"><li><span>Apelido</span><b>${esc(a.name||'—')}</b></li><li><span>E-mail</span><b>${esc(mail||'—')}</b></li>${a.verified===false?'<li><span>Apelido</span><b>não verificado (guardado só neste aparelho)</b></li>':''}</ul>
   <form id="accEdit" class="acc-form" novalidate><label for="accEditIn">Mudar apelido</label><input id="accEditIn" name="apelido" maxlength="${Nick.MAX}" value="${esc(a.name||'')}" autocomplete="nickname"><button type="submit">Salvar apelido</button><p class="acc-msg" role="alert"></p></form>
   <div class="acc-actions"><button type="button" data-lg="signout">Sair</button><button type="button" class="danger" data-lg="delacc">Apagar conta e dados de login</button></div>
   <p class="lgn-small">Apagar a conta remove o login e o apelido. Os saves deste navegador continuam; para apagá-los use "Apagar todos os saves".</p></section>`;
 }
 const previous=render;
 render=function(){previous.apply(this,arguments);if(document.documentElement.dataset.boot)return;
  const v=document.getElementById('view');
  if(v&&page==='settings'&&step==='done'&&!document.getElementById('accCard')&&v.querySelector('#newteam'))v.insertAdjacentHTML('afterbegin',card())};
 document.addEventListener('click',async e=>{
  const b=e.target.closest&&e.target.closest('[data-lg="signout"],[data-lg="delacc"]');if(!b)return;
  if(b.dataset.lg==='signout'){try{await Auth.signOut()}catch(x){}drop();user=null;step='signin';draw();return}
  if(!confirm('Apagar a sua conta? O login, o apelido e os registros de diagnóstico são removidos e não voltam. O Google vai pedir que você confirme o login.'))return;
  try{await Auth.deleteAccount();drop();try{localStorage.removeItem(TK)}catch(x){}user=null;step='signin';draw()}catch(x){toast(Auth.explain(x))}
 },true);
 document.addEventListener('submit',async e=>{
  const f=e.target;if(!f||f.id!=='accEdit')return;e.preventDefault();
  const m=f.querySelector('.acc-msg'),v=Nick.validate(f.elements.apelido.value);if(!v.ok){m.textContent=v.msg;return}
  const u=user||Auth.user();if(!u){m.textContent='Entre de novo para mudar o apelido.';return}
  try{await Auth.claim(u.uid,v.name,v.key);put({name:v.name,verified:true});toast('Apelido salvo.');document.getElementById('accCard')?.remove();render()}
  catch(x){if(x&&x.code==='nick-taken'){m.textContent=Auth.explain(x);return}put({name:v.name,verified:false});toast('Apelido salvo só neste aparelho.');document.getElementById('accCard')?.remove();render()}
 },true);
 window.NexusLogin={step:()=>step,offline:()=>offline,terms:TERMS,accepted:uid=>okLocal(uid||(Auth.user()&&Auth.user().uid)||(user&&user.uid))};
 boot();
})();
