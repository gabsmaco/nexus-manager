'use strict';
/* Takedown list + owner panel (painel-remocao-admin). Applies the hidden list (takedown.js) to the game data when the page loads and shows the panel
   in Configurações ONLY to the owner's account (NexusOwner, document admins/<uid>). Builds without login keep everything as before.
   Nothing here deletes a file: hiding is on screen; "Gerar lista de arquivos" only prints the paths for the owner to order a removal. */
(function(){
 const X=window.NexusTakedown;if(!X)return;
 const KEY='nexus-takedown-cache',TTL=5*60*1000,gated=()=>!!window.NEXUS_LOGIN;
 const data=()=>window.NexusEngine&&window.NexusEngine.D;
 const h=v=>String(v==null?'':v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 let doc={items:[],audit:[]},msg='',picked=null,found=[];
 const readCache=()=>{try{const c=JSON.parse(localStorage.getItem(KEY)||'null');return c&&c.doc?c:null}catch(e){return null}};
 const writeCache=d=>{try{localStorage.setItem(KEY,JSON.stringify({at:Date.now(),doc:{items:X.normalize(d.items)}}))}catch(e){}};
 // redraws the screen only when the applied list CHANGED (render() recreates the panel, which would otherwise ask for a refresh again, forever)
 let appliedSig=null;
 function applyNow(){const D=data();if(!D)return 0;const sig=JSON.stringify(X.normalize(doc.items));const r=X.apply(D,doc.items,X.collect([window.NEXUS_ROSTER_DATA,window.NEXUS_TRANSFERS,D.changes,D.rumors]));if(sig!==appliedSig){appliedSig=sig;if(typeof render==='function')try{render()}catch(e){}}return r.hidden}
 async function refresh(force){
  if(!gated()||!window.NexusAuth||!NexusAuth.takedownGet)return;
  const c=readCache();if(!force&&c&&Date.now()-c.at<TTL)return;
  try{const d=await NexusAuth.takedownGet(!!(window.NexusOwner&&NexusOwner.is()));doc={items:X.normalize(d&&d.items),audit:Array.isArray(d&&d.audit)?d.audit:[]};writeCache(doc);applyNow()}catch(e){}
 }
 // search by name or id among players and teams
 function search(q){q=String(q||'').trim().toLowerCase();const D=data();if(!D||q.length<2)return [];const out=[];
  for(const p of D.players){if(out.length>=8)break;if(String(p.id).toLowerCase()===q||String(p.name).toLowerCase().includes(q))out.push({kind:'player',id:p.id,label:p.name+' · '+(p.team||p.teamLast||'sem time')+' · id '+p.id})}
  for(const t of D.teams){if(out.length>=12)break;if(String(t.id).toLowerCase()===q||String(t.name).toLowerCase().includes(q))out.push({kind:'team',id:t.id,label:t.name+' · time'})}
  return out}
 function panelHtml(){
  const D=data(),hidden=doc.items,audit=doc.audit.slice(-8).reverse();
  return `<h3>Pedidos de remoção (só o titular)</h3>
  <p class="muted">Ocultar tira o item das telas e o troca por um rótulo neutro. <b>Não apaga nada</b>: o arquivo continua no servidor até você mandar remover. Todo pedido fica registrado (quem, quando, motivo).</p>
  <div class="td-row"><input id="tdQ" placeholder="Nome ou id do jogador/time" aria-label="Buscar jogador ou time" maxlength="60"><button type="button" data-td="find">Buscar</button></div>
  ${found.length?`<ul class="td-found">${found.map((f,i)=>`<li><label><input type="radio" name="tdpick" data-td="pick" data-id="${i}"${picked===i?' checked':''}> ${h(f.label)}</label></li>`).join('')}</ul>`:''}
  <div class="td-row"><select id="tdKind" aria-label="O que ocultar">${Object.entries(X.KINDS).map(([k,v])=>`<option value="${k}">${h(v)}</option>`).join('')}</select><input id="tdWhy" placeholder="Motivo / pedido recebido" aria-label="Motivo" maxlength="140"><button type="button" class="danger" data-td="hide">Ocultar</button></div>
  ${msg?`<p class="td-msg" role="status">${h(msg)}</p>`:''}
  <h4>Ocultos agora (${hidden.length})</h4>
  ${hidden.length?`<ul class="td-list">${hidden.map(it=>`<li>${h(X.KINDS[it.kind])}: <b>${h(it.id)}</b> <small>${h(it.reason)}</small> <button type="button" data-td="restore" data-id="${h(it.kind+'|'+it.id)}">Restaurar</button></li>`).join('')}</ul>`:'<p class="muted">Nada oculto.</p>'}
  <button type="button" data-td="files">Gerar lista de arquivos do servidor (só texto)</button>
  <textarea id="tdFiles" rows="3" readonly hidden aria-label="Arquivos"></textarea>
  ${audit.length?`<h4>Últimos registros</h4><ul class="td-audit">${audit.map(a=>`<li>${h(new Date(a.at).toLocaleString('pt-BR'))} · ${a.action==='hide'?'ocultou':'restaurou'} ${h(a.kind)} ${h(a.id)} · ${h(a.reason)}</li>`).join('')}</ul>`:''}`;
 }
 function mount(){
  const box=document.getElementById('sandbox');const id='takedownPanel';let el=document.getElementById(id);
  const owner=window.NexusOwner&&NexusOwner.is();
  if(!box||!owner||!gated()){if(el)el.remove();return}
  if(!el){el=document.createElement('section');el.id=id;el.className='td-panel';// not 'panel': Configurações collapses every .panel
   const v=document.getElementById('view');if(v.firstElementChild)v.firstElementChild.after(el);else v.appendChild(el);// top of Configurações: groups below can be collapsed
   refresh(true).then(()=>{el.innerHTML=panelHtml()})}
  if(!el.dataset.ready){el.dataset.ready='1';el.innerHTML=panelHtml()}
 }
 const redraw=()=>{const el=document.getElementById('takedownPanel');if(el)el.innerHTML=panelHtml()};
 async function write(action,item){
  try{const cur=await NexusAuth.takedownGet(true),u=(NexusAuth.user&&NexusAuth.user())||(NexusAuth.init?await NexusAuth.init():null),r=X.change({items:cur&&cur.items,audit:cur&&cur.audit},action,item,u&&u.uid,Date.now());
   if(r.error){msg=r.error;return redraw()}
   await NexusAuth.takedownSet(r.doc);doc=r.doc;writeCache(doc);msg=action==='hide'?'Oculto. Vale para quem abrir o jogo depois (cache de até 5 min).':'Restaurado.';applyNow();redraw()}
  catch(e){msg='Não foi possível gravar (a regra só aceita a conta do titular).';redraw()}
 }
 document.addEventListener('click',e=>{const b=e.target.closest&&e.target.closest('#takedownPanel [data-td]');if(!b)return;const a='td'+b.dataset.td;
  if(a==='tdfind'){found=search(document.getElementById('tdQ').value);picked=null;msg=found.length?'':'Nada encontrado.';return redraw()}
  if(a==='tdpick'){picked=Number(b.dataset.id);const f=found[picked];if(f){const k=document.getElementById('tdKind');if(k&&f.kind==='team'&&!/team|logo/.test(k.value))k.value='team';if(k&&f.kind==='player'&&!/player|photo/.test(k.value))k.value='player'}return}
  if(a==='tdhide'){const f=found[picked];if(!f){msg='Busque e escolha o item primeiro.';return redraw()}write('hide',{kind:document.getElementById('tdKind').value,id:f.id,reason:document.getElementById('tdWhy').value})}
  if(a==='tdrestore'){const [k,...r]=b.dataset.id.split('|');write('restore',{kind:k,id:r.join('|')})}
  if(a==='tdfiles'){const t=document.getElementById('tdFiles');t.value=X.filesFor(data(),doc.items).join('\n')||'(nenhum arquivo ligado aos itens ocultos)';t.hidden=false}
 });
 function start(){
  const c=readCache();if(c&&gated()){doc={items:X.normalize(c.doc.items),audit:[]};applyNow()}
  const v=document.getElementById('view');if(v)new MutationObserver(mount).observe(v,{childList:true,subtree:true});
  if(window.NexusAuth&&NexusAuth.onChange)NexusAuth.onChange(()=>{setTimeout(()=>refresh(true),300)});
  setTimeout(()=>refresh(false),600);
 }
 window.NexusTakedownUI={refresh,apply:applyNow,get:()=>doc};
 if(document.readyState==='loading'||document.readyState==='interactive')document.addEventListener('DOMContentLoaded',start);else start();
})();
