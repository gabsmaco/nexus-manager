/* NEXUS — account and first entry (owner's request of 2026-12-08). A first-time player creates an account (a nickname,
   kept on this device) and only then chooses a club: no club, money or career exists before that. Players who already
   have a career are never stopped; they can create or rename the account in Configurações. There is no password and no
   server account: nothing leaves the device. Loaded after ui-newcareer.js. */
(function(){
 'use strict';
 if(typeof render!=='function'||!window.NexusNewCareer)return;
 const KEY='dom-account',q=new URLSearchParams(location.search),direct=q.has('start')||q.get('demo')==='1';
 const get=k=>{try{return localStorage.getItem(k)}catch(e){return null}};
 const read=()=>{try{const a=JSON.parse(get(KEY));return a&&a.v===1&&typeof a.name==='string'&&a.name?a:null}catch(e){return null}};
 const clean=x=>String(x||'').replace(/\s+/g,' ').trim().slice(0,20);
 function write(name){const n=clean(name);if(n.length<3)return false;
  try{localStorage.setItem(KEY,JSON.stringify({v:1,name:n,createdAt:read()?.createdAt||new Date().toISOString()}));return true}catch(e){return false}}
 const noCareer=()=>window.NexusNewCareer.active()&&!get(store);
 const needs=()=>!direct&&!window.NEXUS_LOGIN&&!read()&&noCareer(); // with Google sign-in on, ui-login.js owns the first screen
 window.NexusAccount={name:()=>read()?.name||'',needs};
 const form=(id,label,value)=>`<form id="${id}" class="acc-form" novalidate><label for="${id}Name">Apelido de treinador</label><input id="${id}Name" name="apelido" maxlength="20" autocomplete="nickname" value="${h(value)}"><button type="submit" class="primary">${label}</button><p class="acc-msg" role="alert"></p></form>`;
 const previous=render;
 render=function(){previous.apply(this,arguments);if(document.documentElement.dataset.boot)return;
  document.body.classList.toggle('dom-first',noCareer());
  const v=document.getElementById('view');if(!v)return;
  if(needs()&&page!=='rooms'){const t=document.getElementById('pageTitle');if(t)t.textContent='Criar conta';
   v.innerHTML=`<div class="nc acc"><section class="nc-hero"><span class="nc-eyebrow">Bem-vindo ao DOM Esports Manager</span><h1>Crie sua conta</h1><p>Escolha um apelido e depois o clube da sua carreira. A conta fica guardada neste aparelho.</p>${form('accnew','Criar conta','')}</section></div>`;return}
  if(page==='settings'&&!window.NEXUS_LOGIN&&!noCareer()&&!document.getElementById('accedit'))v.insertAdjacentHTML('beforeend',`<section class="panel" id="accPanel"><h2>Conta</h2>${form('accedit',read()?'Salvar apelido':'Criar conta',read()?.name||'')}</section>`)};
 document.addEventListener('submit',e=>{const f=e.target;if(!f||(f.id!=='accnew'&&f.id!=='accedit'))return;e.preventDefault();
  if(!write(f.elements.apelido.value)){f.querySelector('.acc-msg').textContent='Use de 3 a 20 caracteres.';return}
  if(f.id==='accnew')render();else toast('Conta salva.')},true);
 if(!document.documentElement.dataset.boot)render();
})();
