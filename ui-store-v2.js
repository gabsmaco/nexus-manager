/* STORE-V2, stage 3: the transactional IndexedDB record is on for everyone and wins whenever it is AHEAD of the current
   save (lost, damaged or refused by a full storage). Each record carries the save sequence of nexus-store: equal means
   the same save, higher means the record is newer. The localStorage save keeps being written, so switching this off in
   Configurações, or reverting this file, loses nothing. Before the record replaces anything, what is open is backed up;
   if that backup fails, nothing is replaced.
   Loaded after ui-store.js and BEFORE ui-newcareer.js, so the not-yet-chosen default career is never written. */
(function(){
 'use strict';
 if(!window.NexusStoreV2||!window.NexusStore||typeof save!=='function')return;
 const FLAG='nexus-save-v2',get=k=>{try{return localStorage.getItem(k)}catch(e){return null}},on=()=>get(FLAG)!=='0';
 const parse=t=>{try{return JSON.parse(t)}catch(e){return null}};
 const okSave=x=>!!x&&x.v===(window.NexusSaveVersion?window.NexusSaveVersion.CURRENT:2)&&!!T[x.team]&&Array.isArray(x.roster);
 const current=()=>parse(get(store+':meta'))?.seq|0;
 let v2=null;try{if(window.indexedDB)v2=window.NexusStoreV2.createStoreV2({db:window.NexusStoreV2.idbDb(window.indexedDB),valid:x=>x.wrap===1&&okSave(x.save)})}catch(e){v2=null}
 let rev=0,seq=0,status='desligado',check='',chain=Promise.resolve();

 // one write at a time; if another tab moved the revision, write again only when its record is not newer than this one
 const put=(text,mine)=>{chain=chain.then(async()=>{const value={wrap:1,seq:mine,save:JSON.parse(text)};let r=await v2.save(store,value,rev);
   if(!r.ok&&r.reason==='conflito'){const now=await v2.load(store);rev=now.rev;if((now.state?.seq|0)>mine){status='outra aba tem um registro mais novo';return}r=await v2.save(store,value,rev)}
   if(r.ok){rev=r.rev;status='em uso'}else status='falhou ('+r.reason+')'}).catch(()=>{status='falhou'});return chain};

 if(v2&&on()){
  status='abrindo';const atOpen=get(store);
  chain=v2.load(store).then(async r=>{rev=r.rev;status='em uso';const found=r.state;seq=found?.seq|0;
   if(found&&atOpen)check=JSON.stringify(found.save)===atOpen?'igual ao atual na abertura':'diferente do atual na abertura';
   await window.NexusStoreUI?.ready;// the older recovery (browser mirror) goes first
   if(found&&seq>current()&&JSON.stringify(found.save)!==JSON.stringify(s)){
    try{await window.NexusStore.backup(store,'Antes de recuperar o salvamento reforçado',JSON.stringify(s))}
    catch(e){status='recuperação adiada: não foi possível guardar a cópia';return}
    if(typeof stop==='function')stop();window.NexusStore.adopt(store);s=found.save;s.auto=false;save();render();toast('Carreira recuperada do salvamento reforçado.');return}
   if(!found&&okSave(parse(atOpen)))put(atOpen,current());// first run: copy the current save
  }).catch(()=>{status='indisponível: usando o salvamento atual'});
  const previousSave=save;
  save=function(){const ok=previousSave.apply(this,arguments);
   // a save refused because another tab is ahead is not copied; a full storage is exactly when the record matters
   if(window.NexusStore.status().where!=='conflict'){seq=ok?current():Math.max(current(),seq)+1;put(JSON.stringify(s),seq)}
   return ok};
 }
 window.NexusSaveV2={on,status:()=>status,check:()=>check,idle:()=>chain,read:()=>v2?v2.load(store).then(r=>r.state&&r.state.save):Promise.resolve(null)};

 document.addEventListener('change',e=>{const t=e.target;if(!t||t.id!=='savev2')return;
  try{if(t.checked)localStorage.removeItem(FLAG);else localStorage.setItem(FLAG,'0')}catch(x){toast('Não foi possível guardar a preferência.');return}
  save();chain.then(()=>location.reload())},true);

 const previous=render;
 render=function(){previous.apply(this,arguments);if(page!=='settings'||!v2)return;const panel=document.getElementById('storePanel');if(!panel||document.getElementById('savev2'))return;
  panel.insertAdjacentHTML('beforeend',`<p><label><input type="checkbox" id="savev2"${on()?' checked':''}> <b>Salvamento reforçado</b></label><br><span class="muted">Segunda cópia, gravada inteira ou nada, usada se a principal se perder. Estado: ${h(status)}.</span></p>`)};
})();
