'use strict';
/* Takedown panel (painel-remocao-admin, MSG-130/131): HIDES content on request, never deletes anything. The list lives in Firestore (config/takedown, written only by the
   owner's account, see firebase/firestore.rules) and is applied to the in-memory game data at load, so one hidden item disappears from every screen that reads the data
   (market, roster, leagues, Ultimate Team, draft, Arena, search) and is replaced by a neutral label. Saves keep working: ids never change. Restoring brings the original back.
   HONEST LIMITS: hiding on screen does not delete the file from the server (a separate list of files is produced for the owner to order a removal); a hidden player keeps the
   rating and the id, so a save that already contains them still loads and the match still runs; league hiding is NOT implemented yet; the internal id (for many players equal to the old name) stays in the page code because ids are preserved for saves. */
(function(g){
 const KINDS={player:'Jogador (nome e foto)',photo:'Só a foto de um jogador',team:'Time (nome e escudo)',logo:'Só o escudo de um time'};
 const NEUTRAL={player:'Atleta oculto',team:'Time oculto'};
 const MAX_ITEMS=500,MAX_AUDIT=200,REASON_MAX=140;
 const clean=x=>String(x==null?'':x).replace(/[\u0000-\u001f<>]/g,' ').trim().slice(0,REASON_MAX);
 // pure: only well-formed items survive, no duplicates
 function normalize(list){
  const out=[],seen=new Set();
  for(const it of Array.isArray(list)?list:[]){
   if(!it||typeof it!=='object'||!KINDS[it.kind]||typeof it.id!=='string'||!it.id||it.id.length>120)continue;
   const k=it.kind+'|'+it.id;if(seen.has(k))continue;seen.add(k);
   out.push({kind:it.kind,id:it.id,at:Number.isFinite(it.at)?it.at:0,reason:clean(it.reason)});if(out.length>=MAX_ITEMS)break}
  return out;
 }
 const snap=new Map();// original values, so a restore (or a smaller list) brings them back without reloading
 const remember=(o,keys,tag)=>{const k=tag+'|'+o.id;if(!snap.has(k)){const v={};for(const f of keys)v[f]=o[f];snap.set(k,v)}return snap.get(k)};
 const scrubbed=[];// [object, field, original]: free-text copies of a hidden name in transfer/radar tables
 function collect(root,out=[],depth=0){if(!root||typeof root!=='object'||depth>8)return out;if(Array.isArray(root)){if(root.some(x=>x&&typeof x==='object'&&typeof x.player==='string'))out.push(root);else for(const x of root)collect(x,out,depth+1)}else for(const k of Object.keys(root))collect(root[k],out,depth+1);return out}
 function restoreAll(D){
  while(scrubbed.length){const [o,f,v]=scrubbed.pop();o[f]=v}
  for(const [k,v] of snap){const [tag,id]=[k.slice(0,k.indexOf('|')),k.slice(k.indexOf('|')+1)];
   const o=(tag==='p'?D.players:D.teams).find(x=>x.id===id);if(o)for(const f in v){if(v[f]===undefined)delete o[f];else o[f]=v[f]}}
 }
 // mutates the shared data objects (the engine's P and T point to the same objects): idempotent, restorable
 function apply(D,list,extras){
  const items=normalize(list);restoreAll(D);
  const P=new Map(D.players.map(p=>[p.id,p])),T=new Map(D.teams.map(t=>[t.id,t]));let n=0;
  for(const it of items){
   if(it.kind==='player'||it.kind==='photo'){const p=P.get(it.id);if(!p)continue;remember(p,['name','photo','photoLocal','photoLocalPath','nick'],'p');
    delete p.photo;delete p.photoLocal;delete p.photoLocalPath;if(it.kind==='player'){p.name=NEUTRAL.player;delete p.nick}n++}
   else{const t=T.get(it.id);if(!t)continue;remember(t,['name','short','logo','localLogoPath'],'t');
    t.logo=null;t.localLogoPath=null;if(it.kind==='team'){t.name=NEUTRAL.team;t.short='?'}n++}
  }
  // the same person appears as plain text in the radar and transfer tables: replace those copies too (restorable)
  const gone=new Set();for(const it of items)if(it.kind==='player'){const k='p|'+it.id,s=snap.get(k);if(s&&typeof s.name==='string')gone.add(s.name);gone.add(it.id)}
  if(gone.size)for(const arr of (extras||[]))for(const e of arr)if(e&&typeof e.player==='string'&&gone.has(e.player)){scrubbed.push([e,'player',e.player]);e.player=NEUTRAL.player}
  return {hidden:n,items};
 }
 // audit entry the owner's write carries (who/when/what/why); capped
 const auditEntry=(by,action,item,at)=>({by:String(by||'').slice(0,40),at,action,kind:item.kind,id:item.id,reason:clean(item.reason)});
 function change(doc,action,item,by,at){
  const items=normalize(doc&&doc.items),audit=(Array.isArray(doc&&doc.audit)?doc.audit:[]).slice(-(MAX_AUDIT-1));
  const it={kind:item.kind,id:String(item.id||'').trim(),at,reason:clean(item.reason)};
  if(!KINDS[it.kind]||!it.id)return {error:'Escolha o tipo e informe o identificador.'};
  if(action==='hide'){if(!it.reason)return {error:'Informe o motivo (pedido recebido).'};if(!items.some(x=>x.kind===it.kind&&x.id===it.id))items.push(it)}
  else if(action==='restore'){const k=items.findIndex(x=>x.kind===it.kind&&x.id===it.id);if(k<0)return {error:'Esse item não está oculto.'};items.splice(k,1)}
  else return {error:'Ação desconhecida.'};
  audit.push(auditEntry(by,action,it,at));
  return {doc:{items:normalize(items),audit,updatedAt:at}};
 }
 // list of server files that a removal would involve: only generated, never executed here
 function filesFor(D,list){
  const out=[],P=new Map(D.players.map(p=>[p.id,p])),T=new Map(D.teams.map(t=>[t.id,t]));
  for(const it of normalize(list)){const o=(it.kind==='player'||it.kind==='photo'?P:T).get(it.id);if(!o)continue;
   for(const f of ['photo','photoLocal','photoLocalPath','logo','localLogoPath'])if(typeof snap.get((it.kind==='player'||it.kind==='photo'?'p':'t')+'|'+it.id)?.[f]==='string')out.push(snap.get((it.kind==='player'||it.kind==='photo'?'p':'t')+'|'+it.id)[f])}
  return [...new Set(out)];
 }
 g.NexusTakedown={collect,KINDS,NEUTRAL,normalize,apply,change,filesFor,MAX_ITEMS};
})(typeof window!=='undefined'?window:globalThis);
