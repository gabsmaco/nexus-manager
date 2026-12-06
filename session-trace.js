/* DOM Session Trace (CHATGPT-REVIEW 7388250424, 7388271868; queue: session-trace).
   Records what the player did, as semantic events, so a real playtest of the private demo can be read and turned into
   a regression scenario. Rules:
   - allowlist only: event types and fields are fixed; strings must match a strict pattern; anything else is dropped.
     No keystrokes, no free text, no ids, no error messages (they can carry personal data), no save content;
   - never breaks the game: every entry point is wrapped; it never calls the game RNG nor changes game state;
   - visible: a "REC" chip with a local live panel (filter, cursor, export NDJSON / since cursor), pause and clear;
     on only in the private demo (its badge) or with ?trace=1 for local tests; stored in mode-isolated IndexedDB
     ('dom-trace-demo' or 'dom-trace-real'), outside saves and outside Git; outcomes are ok/refused/error/unknown with a fixed reason enum
     and a local correlation counter — toast text itself is never recorded; ok is only recorded when a handler
     explicitly confirms it, otherwise the outcome is unknown;
   - versioned lines: {"v":1,"t":<ms since session start>,"seq":<cursor>,"type":...}. */
(function(g){
 'use strict';
 const V=1,MAX=2000;
 const WORD=/^[a-z][a-z0-9-]{0,30}$/,NAME=/^[A-Za-z]{1,30}$/,WHERE=/^(primary|mirror|mirror-pending|none|conflict|refused|no-lock)$/;
 const POS=x=>Number.isInteger(x)&&x>0&&x<1e9?x:undefined;
 const RESULT=/^(ok|refused|error|unknown)$/,REASON=/^(none|insufficient-coins|insufficient-balance|incomplete-squad|invalid-draft|unavailable|refused-offer|debt|season-finished|postponed|cancelled|unknown|legacy-fallback|col-ready|col-unavailable)$/;
 // type -> field -> validator returning the clean value or undefined
 const SCHEMA={
  session:{build:x=>typeof x==='string'&&/^[0-9a-f]{7,12}$|^dev$/.test(x)?x:undefined,ua:x=>/^(desktop|mobile)$/.test(x)?x:undefined,mode:x=>/^(demo|real)$/.test(x)?x:undefined},
  nav:{page:x=>typeof x==='string'&&WORD.test(x)?x:undefined,corr:POS},
  action:{a:x=>typeof x==='string'&&WORD.test(x)?x:undefined,page:x=>typeof x==='string'&&WORD.test(x)?x:undefined,corr:POS},
  outcome:{a:x=>typeof x==='string'&&WORD.test(x)?x:undefined,page:x=>typeof x==='string'&&WORD.test(x)?x:undefined,result:x=>typeof x==='string'&&RESULT.test(x)?x:undefined,reason:x=>typeof x==='string'&&REASON.test(x)?x:undefined,corr:POS},
  save:{ok:x=>typeof x==='boolean'?x:undefined,where:x=>typeof x==='string'&&WHERE.test(x)?x:undefined},
  error:{kind:x=>typeof x==='string'&&NAME.test(x)?x:undefined,corr:POS},
  mark:{label:x=>typeof x==='string'&&WORD.test(x)?x:undefined},
 };
 const REQUIRED={nav:'page',action:'a',outcome:'result',save:'ok',error:'kind',mark:'label'};
 function clean(type,fields){
  const sc=SCHEMA[type];if(!sc)return null;const out={};
  for(const k of Object.keys(sc)){let v;try{v=sc[k](fields&&fields[k])}catch(e){v=undefined}if(v!==undefined)out[k]=v}
  // the main field of each type is required: an event whose content was all rejected is dropped, not kept empty
  const need=REQUIRED[type];return need&&!(need in out)?null:out;
 }
 function createTrace({now=()=>Date.now(),max=MAX,maxSettled=1000,onChange=()=>{}}={}){
  const t0=now();let events=[],paused=false,dropped=0,seq=0,corrSeq=0;
  // Per-action tokens: each begun action keeps its own corr, so a late confirmation (after an 'unknown')
  // lands on the right action even if another action started meanwhile. Settled corrs are pruned FIFO.
  const pending=new Map(),settled=new Set();
  const prune=()=>{while(settled.size>maxSettled)settled.delete(settled.values().next().value);
   while(pending.size>maxSettled)pending.delete(pending.keys().next().value)};
  const tr={
   record(type,fields){try{
    if(paused)return false;const f=clean(type,fields);if(!f){dropped++;return false}
    const e={v:V,t:Math.max(0,Math.round(now()-t0)),seq:++seq,type,...f};events.push(e);if(events.length>max)events=events.slice(-max);
    onChange(tr);return true}catch(err){return false}},
   begin(a,page){try{const corr=++corrSeq,token=Object.freeze({corr,a,page});
    pending.set(corr,{a,page,unknown:false});prune();
    tr.record(a==='go'?'nav':'action',{a,page,corr});return token}catch(err){return null}},
   lastToken(){const k=[...pending.keys()].at(-1);return k===undefined?null:Object.freeze({corr:k,...pending.get(k)})},
   markUnknown(token,reason='unknown'){try{const e=token&&pending.get(token.corr);
    if(!e||e.unknown||settled.has(token.corr)||!REASON.test(reason))return false;e.unknown=true;
    return tr.record('outcome',{a:e.a,page:e.page,result:'unknown',reason,corr:token.corr})}catch(err){return false}},
   // confirmOutcome(token,result,reason) settles that action (also after its 'unknown', same corr).
   // The legacy confirmOutcome(result,reason) form is refused: without a token it could settle the
   // wrong action when operations overlap. Toasts may settle only a sole pending action (below).
   confirmOutcome(...args){try{
    let token,result,reason;
    if(args[0]&&typeof args[0]==='object'){[token,result='ok',reason='none']=args}
    else return false;
    if(!token||settled.has(token.corr))return false;
    const e=pending.get(token.corr);if(!e)return false;
    pending.delete(token.corr);settled.add(token.corr);prune();
    return tr.record('outcome',{a:e.a,page:e.page,result,reason,corr:token.corr})}catch(err){return false}},
   confirmSolePending(result,reason){try{if(pending.size!==1)return false;
    return tr.confirmOutcome(tr.lastToken(),result,reason)}catch(err){return false}},
   // A generic toast is only a diagnostic hint, never a definitive confirmation: record unknown for a
   // sole pending action without settling it, so a later handler confirmation can still land on its corr.
   diagnoseSolePending(){try{if(pending.size!==1)return false;
    return tr.markUnknown(tr.lastToken())}catch(err){return false}},
   get pendingSize(){return pending.size},get settledSize(){return settled.size},
   pause(){paused=true;onChange(tr)},resume(){paused=false;onChange(tr)},
   get paused(){return paused},get size(){return events.length},get dropped(){return dropped},get cursor(){return seq},
   clear(){events=[];dropped=0;pending.clear();settled.clear();onChange(tr)},
   list:()=>events.slice(),
   listSince:(cursor=0)=>events.filter(e=>e.seq>cursor),
   ndjson:()=>events.map(e=>JSON.stringify(e)).join('\n')+(events.length?'\n':''),
   ndjsonSince:(cursor=0)=>{const xs=events.filter(e=>e.seq>cursor);return xs.map(e=>JSON.stringify(e)).join('\n')+(xs.length?'\n':'')},
  };
  return tr;
 }
 // NDJSON -> validated events (lines that do not pass the schema are rejected, not repaired)
 function parse(text){
  const ok=[],bad=[];String(text||'').split(/\r?\n/).forEach((l,i)=>{if(!l.trim())return;let e=null;try{e=JSON.parse(l)}catch(x){}
   const f=e&&e.v===V&&Number.isFinite(e.t)&&clean(e.type,e);
   if(f&&Object.keys(e).every(k=>k==='v'||k==='t'||k==='seq'||k==='type'||k in f)&&(!('seq' in e)||POS(e.seq)))ok.push({v:V,t:e.t,...(POS(e.seq)?{seq:e.seq}:{}),type:e.type,...f});else bad.push(i+1)});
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
 const sessionMode=search=>/(?:^|[?&])demo=1(?:&|$)/.test(String(search||''))?'demo':'real';
 const lib={createTrace,parse,replaySteps,clean,sessionMode,SCHEMA,V,MAX};

 // Browser wiring
 if(typeof document==='undefined'||typeof window==='undefined'){g.NexusTraceLib=lib;return}
 g.NexusTraceLib=lib;
 // the private demo badge is injected right before </body>, after the scripts: decide once the document is parsed
 const start=()=>{
 let enabled=false,mode='real';try{const q=new URLSearchParams(location.search);mode=sessionMode(location.search);enabled=!!document.querySelector('.dom-demo-badge')||q.get('trace')==='1'}catch(e){}
 if(!enabled)return;
 const DB='dom-trace-'+mode;let chip=null,flushT=0;
 const idb=()=>new Promise((res,rej)=>{const r=indexedDB.open(DB,1);r.onupgradeneeded=()=>r.result.createObjectStore('sessions');r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error)});
 const sid=mode+'-s'+Date.now();
 const persist=()=>{clearTimeout(flushT);flushT=setTimeout(()=>{try{idb().then(d=>{const tx=d.transaction('sessions','readwrite');tx.objectStore('sessions').put(tr.ndjson(),sid);tx.oncomplete=()=>d.close()}).catch(()=>{})}catch(e){}},800)};
 const paint=()=>{try{if(!chip)return;chip.querySelector('[data-tr="state"]').textContent=tr.paused?'Ⅱ pausado':'● REC';chip.querySelector('[data-tr="n"]').textContent=tr.size+' eventos · cursor '+tr.cursor;chip.querySelector('[data-tr="toggle"]').textContent=tr.paused?'Continuar':'Pausar';
  const list=chip.querySelector('[data-tr="list"]'),filter=chip.querySelector('[data-tr="filter"]')?.value||'all';
  if(list)list.textContent=tr.list().filter(e=>filter==='all'||e.type===filter).slice(-40).map(e=>[e.seq,e.type,e.a||e.page||e.kind||e.label||'',e.result||'',e.reason||'',e.corr?'#'+e.corr:''].filter(Boolean).join(' ')).join('\n')||'Sem eventos neste filtro.'}catch(e){}};
 const tr=createTrace({onChange:()=>{paint();persist()}});
 g.NexusTrace=tr;
 tr.record('session',{build:(document.querySelector('.dom-demo-badge')?.textContent.match(/\b[0-9a-f]{7}\b/)||['dev'])[0],ua:matchMedia('(pointer:coarse)').matches?'mobile':'desktop',mode});
 const pageNow=()=>{try{return typeof page==='string'?page:undefined}catch(e){return undefined}};
 // Known refusal/error toasts settle only when exactly one action is pending (unambiguous); handlers
 // confirm with the token captured via NexusTrace.lastToken() at click time. A generic toast is merely
 // diagnostic (unknown, not settled): absence of a refusal is never evidence of ok.
 const outcome=(result,reason)=>tr.confirmSolePending(result,reason);
 // clicks: only the data-a name (and the page it happened on); navigation records the target page name
 addEventListener('click',e=>{try{const b=e.target.closest&&e.target.closest('[data-a]');if(!b||b.closest('#dom-trace'))return;const a=b.dataset.a;
  if(a==='go')tr.begin('go',b.dataset.id);
  else{const token=tr.begin(a,pageNow());
   if(/^(pack|cardplay|cardassign|utauto|draft|play|train|autoline|assign|utcomplete|utrecovery)$/.test(a))
    setTimeout(()=>tr.markUnknown(token),1000)}}catch(x){}},{capture:true,passive:true});
 // toast text is never recorded: known refusal messages map to a fixed reason enum, correlated to the last action
 try{if(typeof toast==='function'){const rawToast=toast;toast=function(msg){try{const m=String(msg||'').toLowerCase();
   if(/moedas insuficientes/.test(m))outcome('refused','insufficient-coins');
   else if(/saldo insuficiente|orçamento insuficiente/.test(m))outcome('refused','insufficient-balance');
   else if(/complete as cinco/.test(m))outcome('refused','incomplete-squad');
   else if(/draft inválido|complete o draft|não há draft legal/.test(m))outcome('refused','invalid-draft');
   else if(/indisponível/.test(m))outcome('refused','unavailable');
   else if(/recusada/.test(m))outcome('refused','refused-offer');
   else if(/dívida/.test(m))outcome('refused','debt');
   else if(/temporada encerrada/.test(m))outcome('refused','season-finished');
   else if(/adiada/.test(m))outcome('refused','postponed');
   else if(/cancelada/.test(m))outcome('refused','cancelled');
   // a generic failure toast (e.g. an unrelated save failure) never settles a pending action:
   // it is diagnostic only — the action's own handler/token decides its outcome
   else tr.diagnoseSolePending()}catch(x){}
  return rawToast.apply(this,arguments)}}}catch(e){}
 addEventListener('error',e=>{try{tr.record('error',{kind:e.error&&e.error.name||'Error'})}catch(x){}});
 addEventListener('unhandledrejection',e=>{try{tr.record('error',{kind:e.reason&&e.reason.name||'Rejection'})}catch(x){}});
 // save status: recorded only when (ok, where) changes, never the content; where comes from this
 // save's own result/Promise, never the global NexusStore.status() (another save may have moved it)
 try{if(typeof save==='function'){const raw=save;let lastKey='';save=function(){const r=raw.apply(this,arguments);const note=v=>{try{const ok=v===true||!!(v&&v.ok),w=v&&typeof v==='object'?v.where:v===true?'primary':'none',k=ok+'|'+w;if(k!==lastKey){lastKey=k;tr.record('save',{ok,where:w})}}catch(x){}};
  if(r&&typeof r.then==='function')r.then(note,()=>note({ok:false,where:'none'}));else note(r);return r}}}catch(e){}
 const ui=()=>{if(chip||!document.body)return;chip=document.createElement('div');chip.id='dom-trace';chip.setAttribute('role','status');
  chip.style.cssText='position:fixed;right:10px;bottom:56px;z-index:2147483001;display:flex;flex-wrap:wrap;justify-content:flex-end;gap:6px;align-items:center;max-width:min(520px,94vw);font:12px/1.2 system-ui,sans-serif;color:#edf4f8;background:rgba(9,14,20,.92);border:1px solid #ff5c7a;border-radius:8px;padding:6px 8px';
  chip.innerHTML='<b data-tr="state" style="color:#ff8aa0">● REC</b><span data-tr="n"></span><button type="button" data-tr="panel">Painel</button><button type="button" data-tr="toggle">Pausar</button><button type="button" data-tr="export">Exportar</button><button type="button" data-tr="export-since">Desde cursor</button><button type="button" data-tr="clear">Limpar</button><div data-tr="panelbox" hidden style="flex-basis:100%"><label>Filtrar <select data-tr="filter"><option value="all">todos</option><option value="nav">nav</option><option value="action">action</option><option value="outcome">outcome</option><option value="error">error</option><option value="save">save</option></select></label><pre data-tr="list" style="max-height:220px;overflow:auto;white-space:pre-wrap;margin:6px 0 0"></pre></div>';
  chip.title='Registro local da sessão (eventos de navegação, ações e resultados, sem textos nem dados pessoais). Fica só neste navegador.';
  let exportedCursor=0;
  const download=(text,suffix)=>{const u=URL.createObjectURL(new Blob([text],{type:'application/x-ndjson'})),l=document.createElement('a');l.href=u;l.download='dom-trace-'+sid+suffix+'.ndjson';l.click();setTimeout(()=>URL.revokeObjectURL(u),1000)};
  chip.addEventListener('change',e=>{if(e.target.dataset&&e.target.dataset.tr==='filter')paint()});
  chip.addEventListener('click',e=>{const k=e.target.dataset&&e.target.dataset.tr;if(!k)return;e.stopPropagation();
   if(k==='panel'){const box=chip.querySelector('[data-tr="panelbox"]');box.hidden=!box.hidden;paint()}
   else if(k==='toggle')tr.paused?tr.resume():tr.pause();
   else if(k==='clear'){if(confirm('Apagar o registro desta sessão?'))tr.clear()}
   else if(k==='export'){download(tr.ndjson(),'');exportedCursor=tr.cursor}
   else if(k==='export-since'){download(tr.ndjsonSince(exportedCursor),'-desde-'+exportedCursor);exportedCursor=tr.cursor}});
  document.body.appendChild(chip);paint()};
 ui();
 };
 document.readyState==='loading'?document.addEventListener('DOMContentLoaded',start):start();
})(typeof window!=='undefined'?window:globalThis);
