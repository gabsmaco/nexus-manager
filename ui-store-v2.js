/* STORE-V2, stage 2 (trial run): opt-in switch in Configurações, off by default. When on, every accepted save is also
   written to the transactional IndexedDB record, and at startup that record is compared with the current save. It never
   replaces the career on screen: nexus-store stays in charge (saving, recovery, conflicts between tabs), so this stage
   cannot lose a save. Making the record the primary one is stage 3, after the comparison has held in real use.
   Loaded after ui-store.js and BEFORE ui-newcareer.js, so the not-yet-chosen default career is never written. */
(function(){
 'use strict';
 if(!window.NexusStoreV2||!window.NexusStore||typeof save!=='function')return;
 const FLAG='nexus-save-v2',get=k=>{try{return localStorage.getItem(k)}catch(e){return null}},on=()=>get(FLAG)==='1';
 const okSave=x=>!!x&&x.v===1&&!!T[x.team]&&Array.isArray(x.roster);
 let v2=null;try{if(window.indexedDB)v2=window.NexusStoreV2.createStoreV2({db:window.NexusStoreV2.idbDb(window.indexedDB),valid:x=>x.wrap===1&&okSave(x.save)})}catch(e){v2=null}
 let rev=0,status='desligado',check='',chain=Promise.resolve();

 // one write at a time. The current save already accepted this text, so a revision moved by another tab is read again
 // and the write retried once
 const put=text=>{chain=chain.then(async()=>{const value={wrap:1,save:JSON.parse(text)};let r=await v2.save(store,value,rev);
   if(!r.ok&&r.reason==='conflito'){rev=r.rev;r=await v2.save(store,value,rev)}
   if(r.ok){rev=r.rev;status='gravando junto'}else status='falhou ('+r.reason+')'}).catch(()=>{status='falhou'});return chain};
 if(v2&&on()){
  status='abrindo';const atOpen=get(store);
  chain=v2.load(store).then(r=>{rev=r.rev;status='gravando junto';
   if(r.state&&atOpen)check=JSON.stringify(r.state.save)===atOpen?'igual ao atual na abertura':'diferente do atual na abertura';
  }).catch(()=>{status='indisponível'});
  let parsed=null;try{parsed=atOpen&&JSON.parse(atOpen)}catch(e){}
  if(okSave(parsed))chain.then(()=>{if(rev===0&&status!=='indisponível')put(atOpen)});// first run: copy the current save
  const current=save;
  save=function(){const ok=current.apply(this,arguments);if(window.NexusStore.status().where!=='conflict')put(JSON.stringify(s));return ok};
 }
 window.NexusSaveV2={on,status:()=>status,check:()=>check,idle:()=>chain,read:()=>v2?v2.load(store).then(r=>r.state&&r.state.save):Promise.resolve(null)};

 document.addEventListener('change',e=>{const t=e.target;if(!t||t.id!=='savev2')return;
  try{if(t.checked)localStorage.setItem(FLAG,'1');else localStorage.removeItem(FLAG)}catch(x){toast('Não foi possível guardar a preferência.');return}
  save();chain.then(()=>location.reload())},true);

 const previous=render;
 render=function(){previous.apply(this,arguments);if(page!=='settings'||!v2)return;const panel=document.getElementById('storePanel');if(!panel||document.getElementById('savev2'))return;
  panel.insertAdjacentHTML('beforeend',`<p><label><input type="checkbox" id="savev2"${on()?' checked':''}> <b>Salvamento novo (em teste)</b></label><br><span class="muted">Grava uma segunda cópia, inteira ou nada. O salvamento atual continua valendo. Estado: ${h(status)}${check?' · '+h(check):''}.</span></p>`)};
})();
