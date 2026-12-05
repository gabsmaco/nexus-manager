/* DOM Session Trace (CHATGPT-REVIEW 7388250424, 7388271868; queue: session-trace).
   Records what the player did, as semantic events, so a real playtest of the private demo can be read and turned into
   a regression scenario. Rules:
   - allowlist only: event types and fields are fixed; strings must match a strict pattern; anything else is dropped.
     No keystrokes, no free text, no ids, no error messages (they can carry personal data), no save content;
   - never breaks the game: every entry point is wrapped; it never calls the game RNG nor changes game state;
   - visible: a "REC" chip with pause, export (NDJSON) and clear; on only in the private demo (its badge) or with
     ?trace=1 for local tests; stored in its own IndexedDB ('dom-trace'), outside saves and outside Git;
   - versioned lines: {"v":1,"t":<ms since session start>,"type":...}. */
(function(g){
 'use strict';
 const V=1,MAX=2000;
 const WORD=/^[a-z][a-z0-9-]{0,30}$/,NAME=/^[A-Za-z]{1,30}$/,WHERE=/^(primary|mirror|mirror-pending|none|conflict)$/;
 // type -> field -> validator returning the clean value or undefined
 const SCHEMA={
  session:{build:x=>typeof x==='string'&&/^[0-9a-f]{7,12}$|^dev$/.test(x)?x:undefined,ua:x=>/^(desktop|mobile)$/.test(x)?x:undefined},
  nav:{page:x=>typeof x==='string'&&WORD.test(x)?x:undefined},
  action:{a:x=>typeof x==='string'&&WORD.test(x)?x:undefined,page:x=>typeof x==='string'&&WORD.test(x)?x:undefined},
  save:{ok:x=>typeof x==='boolean'?x:undefined,where:x=>typeof x==='string'&&WHERE.test(x)?x:undefined},
  error:{kind:x=>typeof x==='string'&&NAME.test(x)?x:undefined},
  mark:{label:x=>typeof x==='string'&&WORD.test(x)?x:undefined},
 };
 const REQUIRED={nav:'page',action:'a',save:'ok',error:'kind',mark:'label'};
 function clean(type,fields){
  const sc=SCHEMA[type];if(!sc)return null;const out={};
  for(const k of Object.keys(sc)){let v;try{v=sc[k](fields&&fields[k])}catch(e){v=undefined}if(v!==undefined)out[k]=v}
  // the main field of each type is required: an event whose content was all rejected is dropped, not kept empty
  const need=REQUIRED[type];return need&&!(need in out)?null:out;
 }
 function createTrace({now=()=>Date.now(),max=MAX,onChange=()=>{}}={}){
  const t0=now();let events=[],paused=false,dropped=0;
  const tr={
   record(type,fields){try{
    if(paused)return false;const f=clean(type,fields);if(!f){dropped++;return false}
    const e={v:V,t:Math.max(0,Math.round(now()-t0)),type,...f};events.push(e);if(events.length>max)events=events.slice(-max);
    onChange(tr);return true}catch(err){return false}},
   pause(){paused=true;onChange(tr)},resume(){paused=false;onChange(tr)},
   get paused(){return paused},get size(){return events.length},get dropped(){return dropped},
   clear(){events=[];dropped=0;onChange(tr)},
   list:()=>events.slice(),
   ndjson:()=>events.map(e=>JSON.stringify(e)).join('\n')+(events.length?'\n':''),
  };
  return tr;
 }
 // NDJSON -> validated events (lines that do not pass the schema are rejected, not repaired)
 function parse(text){
  const ok=[],bad=[];String(text||'').split(/\r?\n/).forEach((l,i)=>{if(!l.trim())return;let e=null;try{e=JSON.parse(l)}catch(x){}
   const f=e&&e.v===V&&Number.isFinite(e.t)&&clean(e.type,e);
   if(f&&Object.keys(e).every(k=>k==='v'||k==='t'||k==='type'||k in f))ok.push({v:V,t:e.t,type:e.type,...f});else bad.push(i+1)});
  return {events:ok,bad};
 }
 // Events -> replay steps a browser harness can run (clicks on data-a/nav buttons in order; marks become checkpoints)
 function replaySteps(events){
  const steps=[];for(const e of events){
   if(e.type==='nav')steps.push({click:`#nav button[data-id="${e.page}"]`,expect:{page:e.page}});
   else if(e.type==='action'&&e.a!=='go')steps.push({click:`[data-a="${e.a}"]`,on:e.page||null});
   else if(e.type==='mark')steps.push({checkpoint:e.label});
   else if(e.type==='error')steps.push({expectNoError:e.kind});
  }return steps;
 }
 const lib={createTrace,parse,replaySteps,clean,SCHEMA,V,MAX};

 // Browser wiring
 if(typeof document==='undefined'||typeof window==='undefined'){g.NexusTraceLib=lib;return}
 g.NexusTraceLib=lib;
 // the private demo badge is injected right before </body>, after the scripts: decide once the document is parsed
 const start=()=>{
 let enabled=false;try{enabled=!!document.querySelector('.dom-demo-badge')||new URLSearchParams(location.search).get('trace')==='1'}catch(e){}
 if(!enabled)return;
 const DB='dom-trace';let chip=null,flushT=0;
 const idb=()=>new Promise((res,rej)=>{const r=indexedDB.open(DB,1);r.onupgradeneeded=()=>r.result.createObjectStore('sessions');r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error)});
 const sid='s'+Date.now();
 const persist=()=>{clearTimeout(flushT);flushT=setTimeout(()=>{try{idb().then(d=>{const tx=d.transaction('sessions','readwrite');tx.objectStore('sessions').put(tr.ndjson(),sid);tx.oncomplete=()=>d.close()}).catch(()=>{})}catch(e){}},800)};
 const paint=()=>{try{if(!chip)return;chip.querySelector('[data-tr="state"]').textContent=tr.paused?'Ⅱ pausado':'● REC';chip.querySelector('[data-tr="n"]').textContent=tr.size+' eventos';chip.querySelector('[data-tr="toggle"]').textContent=tr.paused?'Continuar':'Pausar'}catch(e){}};
 const tr=createTrace({onChange:()=>{paint();persist()}});
 g.NexusTrace=tr;
 tr.record('session',{build:(document.querySelector('.dom-demo-badge')?.textContent.match(/\b[0-9a-f]{7}\b/)||['dev'])[0],ua:matchMedia('(pointer:coarse)').matches?'mobile':'desktop'});
 const pageNow=()=>{try{return typeof page==='string'?page:undefined}catch(e){return undefined}};
 // clicks: only the data-a name (and the page it happened on); navigation records the target page name
 document.addEventListener('click',e=>{try{const b=e.target.closest&&e.target.closest('[data-a]');if(!b||b.closest('#dom-trace'))return;const a=b.dataset.a;
  if(a==='go')tr.record('nav',{page:b.dataset.id});else tr.record('action',{a,page:pageNow()})}catch(x){}},{capture:true,passive:true});
 addEventListener('error',e=>{try{tr.record('error',{kind:e.error&&e.error.name||'Error'})}catch(x){}});
 addEventListener('unhandledrejection',e=>{try{tr.record('error',{kind:e.reason&&e.reason.name||'Rejection'})}catch(x){}});
 // save status: recorded only when (ok, where) changes, never the content
 try{if(typeof save==='function'){const raw=save;let lastKey='';save=function(){const ok=raw.apply(this,arguments);try{const w=window.NexusStore?.status().where,k=ok+'|'+w;if(k!==lastKey){lastKey=k;tr.record('save',{ok:!!ok,where:w})}}catch(x){}return ok}}}catch(e){}
 const ui=()=>{if(chip||!document.body)return;chip=document.createElement('div');chip.id='dom-trace';chip.setAttribute('role','status');
  chip.style.cssText='position:fixed;right:10px;bottom:10px;z-index:2147483001;display:flex;gap:6px;align-items:center;font:12px/1.2 system-ui,sans-serif;color:#edf4f8;background:rgba(9,14,20,.92);border:1px solid #ff5c7a;border-radius:8px;padding:6px 8px';
  chip.innerHTML='<b data-tr="state" style="color:#ff8aa0">● REC</b><span data-tr="n"></span><button type="button" data-tr="toggle">Pausar</button><button type="button" data-tr="export">Exportar</button><button type="button" data-tr="clear">Limpar</button>';
  chip.title='Registro local da sessão (eventos de navegação e ações, sem textos nem dados pessoais). Fica só neste navegador.';
  chip.addEventListener('click',e=>{const k=e.target.dataset&&e.target.dataset.tr;if(!k)return;e.stopPropagation();
   if(k==='toggle')tr.paused?tr.resume():tr.pause();
   else if(k==='clear'){if(confirm('Apagar o registro desta sessão?'))tr.clear()}
   else if(k==='export'){const u=URL.createObjectURL(new Blob([tr.ndjson()],{type:'application/x-ndjson'})),l=document.createElement('a');l.href=u;l.download='dom-trace-'+sid+'.ndjson';l.click();setTimeout(()=>URL.revokeObjectURL(u),1000)}});
  document.body.appendChild(chip);paint()};
 ui();
 };
 document.readyState==='loading'?document.addEventListener('DOMContentLoaded',start):start();
})(typeof window!=='undefined'?window:globalThis);
