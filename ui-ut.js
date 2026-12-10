/* Ultimate Nexus, redesigned: lobby, squad builder on a lane map, collection with filters, and a pack opening with
   progressive reveal (click a card, "Revelar tudo" or skip; reduced motion respected). Same engine actions as before
   (pack, cardassign, cardplay): only presentation changes. Virtual coins only, no real purchases. */
(function(){
 'use strict';
 const views=window.NEXUS_VIEWS=window.NEXUS_VIEWS||{};
 const ORDER=['FLASH','ELITE','OURO','PRATA','BRONZE'],RANK=Object.fromEntries(ORDER.map((r,i)=>[r,5-i]));
 const RLABEL={FLASH:'Flash',ELITE:'Elite',OURO:'Ouro',PRATA:'Prata',BRONZE:'Bronze'};
 // each rarity also has its own shape, so it never depends on colour alone (ut-visual-cartas)
 const IC=(id,l)=>window.NexusIcons?.svg(id,{label:l})||'';const RGEM={FLASH:IC('rar-flash'),ELITE:IC('rar-elite'),OURO:IC('rar-ouro'),PRATA:IC('rar-prata'),BRONZE:IC('rar-bronze')},PAGE=40;let cPage=0;
 const ROLEICON={top:IC('role-top'),jungle:IC('role-jungle'),mid:IC('role-mid'),adc:IC('role-adc'),sup:IC('role-sup')};
 let tab='lobby',fRole='',fRar='',shown=null,revealed=new Set(),pick=null,cmp=null;
 // pack opening (owner 05-PROMPT-009): sealed pack -> shake -> flash -> cards dealt, flip with a rarity burst; the best card is announced.
 // Presentation only: the pack was already drawn by the engine; nothing here chooses, charges or changes a card. Reduced motion skips all of it.
 let stage='reveal',walkShown=false;
 const RCOL={FLASH:'#b89cff',ELITE:'#ec5065',OURO:'#f25a6f',PRATA:'#cfd8e3',BRONZE:'#c76370'};
 function flash(rar){if(reduce()||!document.body)return;const f=document.createElement('div');f.className='ut-flash';f.style.setProperty('--c',RCOL[rar]||'#fff');f.setAttribute('aria-hidden','true');
  f.addEventListener('animationend',()=>f.remove());document.body.appendChild(f);setTimeout(()=>f.remove(),900)}
 // The announcement of a great card appears when THAT card is turned, never before.
 function walkout(c){if(reduce())return;const host=document.querySelector('.ut-open');if(!host)return;const w=document.createElement('div');w.className='ut-walkout ut-'+c.rarity;w.style.setProperty('--c',RCOL[c.rarity]);w.setAttribute('aria-hidden','true');
  w.innerHTML='<b>'+RLABEL[c.rarity]+'</b><span>'+h(role(c.role))+' · '+h(teamTag(P[c.id]))+'</span>';host.appendChild(w);setTimeout(()=>w.remove(),2400)}
 function burst(el,rar){if(reduce()||RANK[rar]<3)return;const n=RANK[rar]>=4?16:9;
  for(let i=0;i<n;i++){const p=document.createElement('i');p.className='ut-spark';p.style.setProperty('--a',Math.round(i*360/n+Math.random()*12)+'deg');p.style.setProperty('--c',RCOL[rar]);p.setAttribute('aria-hidden','true');el.appendChild(p);setTimeout(()=>p.remove(),950)}}
 // the pack animation is on by default; the player chooses in Configurações (ui-packanim.js). Without that module: the system setting.
 const reduce=()=>window.NexusPackAnim?window.NexusPackAnim.skip():!!(window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches);
 // Avatar for a player without a portrait (owner 2026-12-09, 02-MSG-091/092): a neutral silhouette in the team shirt with the logo; a free agent uses the
 // LAST team, labelled as such. Never a random photo and never a generated face; when the photo arrives it replaces this by itself.
 const TMI=id=>id&&T[id]?T[id]:null;
 const utNote=p=>{if(!p||p.photo)return '';const cur=TMI(p.team),last=!cur&&TMI(p.teamLast);return 'Retrato indisponível · '+(cur?'avatar do time '+(cur.name||cur.id):'agente livre'+(last?' (último time: '+(last.name||last.id)+')':''))};
 const utBadge=p=>{if(!p||p.photo||TMI(p.team))return '';const last=TMI(p.teamLast);return '<small class="ut-free">Agente livre'+(last?' · ex-'+h(last.short||last.name||last.id):'')+'</small>'};
 function utAvatar(p){
  if(p&&p.photo)return avatar(p);
  const tm=TMI(p?.team)||TMI(p?.teamLast),k=tm&&window.nexusKit?window.nexusKit(tm.name||tm.id):null,note=utNote(p);
  const col=k&&k.from!=='generic'?` style="--k-a:${h(k.a)};--k-b:${h(k.b)};--k-c:${h(k.c)}"`:'';// no data: neutral grey, never a made-up club colour
  const logo=tm&&tm.logo?`<img class="ut-logo" src="${h(tm.logo)}" alt="" loading="lazy" data-err="rm">`:'';
  const sil='<svg class="ut-sil" viewBox="0 0 100 100" aria-hidden="true"><path class="sh" d="M14 100C14 70 32 61 50 61s36 9 36 39z"/><circle class="hd" cx="50" cy="38" r="17"/><path class="cl" d="M40 61q10 11 20 0"/></svg>';
  return `<span class="ut-ava${tm?'':' none'}" role="img" aria-label="${h(note)}" title="${h(note)}"${col}>${sil}${logo||(tm?'':`<span class="ut-pos">${ROLEICON[p?.role]||''}</span>`)}${logo?'':`<b class="ut-ini">${h(String(p?.name||'?').slice(0,2).toUpperCase())}</b>`}</span>`;
 }
 // a portrait that fails to load falls back to the same avatar (capture phase: image errors do not bubble)
 document.addEventListener('error',e=>{const i=e.target,b=i&&i.tagName==='IMG'&&i.closest&&i.closest('.ut-photo[data-pid]');if(!b)return;const q={...(realOf(b.dataset.pid)||{}),...(P[b.dataset.pid]||{})};q.photo=null;b.innerHTML=utAvatar(q)},true);
 const teamTag=p=>{const t=T[p?.team];return t?(t.short||t.name.split(' ').map(w=>w[0]).join('').slice(0,4).toUpperCase()):'LIVRE'};
 function card(c,{flip=false,idx=0,act=''}={}){
  const p={...(realOf(c.id)||{}),...(P[c.id]||{})},rar=ORDER.includes(c.rarity)?c.rarity:'BRONZE';
  const face=`<div class="ut-face"><div class="ut-top"><b class="ut-ovr">${c.rating}</b><span class="ut-role" title="${h(role(c.role))}">${ROLEICON[c.role]||'•'}<small>${({top:"TOP",jungle:"JGL",mid:"MID",adc:"ADC",sup:"SUP"})[c.role]||h(String(c.role).toUpperCase())}</small></span></div>
   <div class="ut-photo" data-pid="${h(c.id)}">${utAvatar(p)}</div><div class="ut-name">${h(p.name||c.id)}</div><div class="ut-meta"><span>${h(teamTag(p))}</span><span class="ut-rar"><i class="ut-gem" aria-hidden="true">${RGEM[rar]}</i>${RLABEL[rar]}</span></div>${utBadge(p)}${act}</div>`;
  return flip?`<button class="ut-card ut-${rar} ut-flip ${revealed.has(c.uid)?'open':''}" data-a="utreveal" data-id="${h(c.uid)}" style="--i:${idx}"><div class="ut-inner"><div class="ut-back"><span>DOM</span></div>${face}</div></button>`
   :`<div class="ut-card ut-${rar}"${c.uid?` data-uid="${h(c.uid)}" role="button" tabindex="0" aria-label="Abrir ficha de ${h(p.name||c.id)}"`:''}>${face}</div>`;
 }
 const squadCards=()=>R.map(r=>s.cards.find(c=>c.uid===s.squad?.[r])||null);
 const ovr=()=>{const xs=squadCards().filter(Boolean).map(c=>c.rating);return xs.length?Math.round(xs.reduce((a,b)=>a+b,0)/xs.length):0};
 function lobby(){
  const sq=squadCards(),best=[...s.cards].sort((a,b)=>b.rating-a.rating||RANK[b.rarity]-RANK[a.rarity])[0];
  const counts=ORDER.map(r=>[r,s.cards.filter(c=>c.rarity===r).length]);
  return `<section class="ut-hero"><div class="ut-hero-txt"><div class="eyebrow">Ultimate Nexus · modo separado da carreira</div><h1>Seu time. Suas lendas.</h1>
   <p>Abra pacotes com moedas ganhas jogando, monte cinco titulares e desafie a IA. Sem compras reais.</p>
   <div class="ut-actions">${btn(s.sandbox?'Abrir pacote (sandbox)':'Abrir pacote · 500 moedas','pack','','primary')}${btn('Montar squad','utab','squad','')}${btn('Coleção','utab','collection','')}${btn('Batalha contra IA','cardplay','',sq.filter(Boolean).length===5?'':'ghost')}</div></div>
   <div class="ut-hero-card">${best?card(best):'<div class="ut-empty-card">Abra seu primeiro pacote</div>'}</div></section>
   ${photoNote()}${rescueBox()}<div class="ut-stats"><div><small>Overall do squad</small><b>${ovr()||'—'}</b></div><div><small>Coleção</small><b>${s.cards.length}</b></div><div><small>Batalhas</small><b>${s.cardWins||0}V · ${s.cardLosses||0}D</b></div><div><small>Moedas</small><b>${s.sandbox?'∞':num(s.coins)}</b></div></div>
   ${extras()}
   <section class="panel ut-rar"><h3>Raridades</h3><div class="ut-rar-row">${counts.map(([r,n])=>`<div class="ut-chip ut-${r}"><b>${RLABEL[r]}</b><span>${n}</span></div>`).join('')}</div>
   <p class="muted">Flash: versão especial (+8 sobre a avaliação simulada, 3,5% por carta). Elite ≥ 85, Ouro ≥ 75, Prata ≥ 65, Bronze abaixo disso. Avaliações são simuladas.</p></section>`;
 }
 // chemistry explanation + offline cup (ut-cup.js); hidden if the module is absent
 function extras(){
  const U=window.DomUtCup;if(!U)return '';
  const ch=U.chem(s),c=U.migrate(s),st=U.stages(),last=c.results[0];
  const chem=`<section class="panel ut-chem"><h3>Química do squad <small>teto +3 de overall na partida</small></h3>
   <div class="ut-chem-bar"><i style="width:${ch.score}%"></i></div><p><b>${ch.score}</b>/100 (${ch.points??0} de ${ch.max??80} pontos possíveis) · bônus <b>+${ch.bonus}</b>${ch.complete?'':' · complete as cinco posições'}</p>
   <ul class="ut-chem-list">${ch.parts.length?ch.parts.map(x=>`<li><span>${h(x.label)}</span><b>+${x.pts}</b></li>`).join(''):'<li class="muted">Sem ligações: jogadores na posição de origem, do mesmo time, com passado em comum ou da mesma região somam química.</li>'}</ul></section>`;
  const steps=st.map((x,i)=>{const r=c.results.find(y=>y.cup===c.cup&&y.stage===i);return `<li class="${r?(r.win?'won':'lost'):i===c.stage&&!c.done?'next':''}"><b>${h(x.name)}</b><small>IA de dificuldade ${x.ovr} · vitória +${x.win}</small>${r?`<em>${r.win?'Vitória':'Derrota'} ${r.kills}×${r.enemy}</em>`:''}</li>`}).join('');
  const cup=`<section class="panel ut-cup"><h3>Copa offline nº ${c.cup} <small>contra a IA · motor da carreira · recompensa única por etapa</small></h3><ol class="ut-cup-steps">${steps}</ol>
   <div class="ut-actions">${c.pending?`<p class="ut-pending"><b>${h(c.pending.res.name)}</b> já disputada: o resultado aparece no fim da partida na DOM Arena.</p>${btn('▶ Assistir na DOM Arena','dcupwatch','','primary')}${btn('Pular e revelar o resultado','dcupreveal','','')}`:c.done?btn('Nova copa','dcupnew','','primary'):btn('Jogar '+st[c.stage].name+' na DOM Arena','dcup','',ch.complete?'primary':'ghost')}</div>
   ${last&&last.cup===c.cup?`<p class="muted">Última: ${h(last.name)} · ${last.win?'vitória':'derrota'} ${last.kills}×${last.enemy} · +${last.reward} moedas ${last.inp?btn('Rever','dcupreplay',last.id,''):''}</p>`:''}</section>`;
  const o=U.odds(),q=U.quote(s),pct=x=>x>=1?x.toFixed(1).replace('.',','):x.toFixed(2).replace('.',',');
  const odds=`<section class="panel ut-odds"><h3>Probabilidades do pacote <small>por carta · calculadas do sorteio real (${o.pool} jogadores)</small></h3>
   <table><tbody>${['FLASH','ELITE','OURO','PRATA','BRONZE'].map(k=>`<tr><td><span class="ut-chip ut-${k}">${RLABEL[k]}</span></td><td>${pct(o.perCard[k])}%</td></tr>`).join('')}</tbody></table></section>`;
  const rec=`<section class="panel ut-rec"><h3>Cartas repetidas <small>a melhor cópia e as do squad ficam</small></h3>
   ${q.cards.length?(window.__dRecPrep===q.sig?`<p>Reciclar <b>${q.cards.length}</b> carta(s) por <b>${num(q.coins)}</b> moedas?</p><div class="ut-actions">${btn('Confirmar reciclagem','drecgo',q.sig,'primary')}${btn('Cancelar','drecno','','')}</div>`
    :`<p>${q.cards.length} repetida(s) · valem <b>${num(q.coins)}</b> moedas</p><div class="ut-actions">${btn('Ver e reciclar','drecprep',q.sig,'')}</div>`)
    :'<p class="muted">Nenhuma carta repetida.</p>'}</section>`;
  return `<div class="ut-extras">${chem}${cup}</div><div class="ut-extras ut-extras2">${odds}${rec}</div>`;
 }
 const photoNote=()=>s.utNotice&&squadCards().some(c=>!c)?'<div class="panel ut-rescue" role="status"><p><b>Alguns jogadores saíram do Ultimate</b> (sem foto). Monte o squad de novo.</p></div>':(s.utNotice=false,'');
 const rescueBox=()=>{const m=window.DomUtCup?DomUtCup.missing(s):[];return m.length?`<div class="panel ut-rescue" role="status"><p><b>Sem carta de ${m.map(r=>h(role(r))).join(', ')}</b> e sem moedas para um pacote. Receba uma carta básica por posição, de graça (uma vez, sem valor de reciclagem).</p>${btn('Completar elenco de graça','drescue','','primary')}</div>`:''};
 function squad(){
  const sq=squadCards(),pos={top:[16,22],jungle:[30,60],mid:[52,40],adc:[83,74],sup:[62,76]};
  const options=pick?s.cards.filter(c=>c.role===pick).sort((a,b)=>b.rating-a.rating||RANK[b.rarity]-RANK[a.rarity]).slice(0,18):[];
  return rescueBox()+`<div class="ut-squad"><section class="ut-map"><svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path d="M8 92 L8 8 L92 8" class="lane"/><path d="M8 92 L92 8" class="lane"/><path d="M8 92 L92 92 L92 8" class="lane"/><path d="M20 30 Q35 55 50 50 T80 70" class="river"/></svg>
   ${R.map((r,i)=>{const c=sq[i],[x,y]=pos[r]||[50,50];return `<div class="ut-slot ${pick===r?'on':''}" style="left:${x}%;top:${y}%"><button data-a="utpick" data-id="${r}" title="Escolher ${h(role(r))}">${c?card(c):`<div class="ut-empty"><i class="ut-emblem">${ROLEICON[r]}</i><small>${h(role(r))}</small></div>`}</button></div>`}).join('')}
   <div class="ut-ovr-badge"><small>Overall</small><b>${ovr()||'—'}</b></div></section>
   <section class="panel ut-pick"><h3>${pick?`Escolher ${h(role(pick))}`:'Toque numa posição'}</h3>${btn('Escalar os melhores','utauto','','primary')}
   <div class="ut-grid small">${options.map(c=>card(c,{act:btn(s.squad?.[c.role]===c.uid?'Titular':'Escalar','cardassign',c.uid,s.squad?.[c.role]===c.uid?'ghost':'')})).join('')||(pick?'<p class="muted">Nenhuma carta desta posição. Abra pacotes.</p>':'')}</div></section></div>`;
 }
 function collection(){
  const list=s.cards.filter(c=>(!fRole||c.role===fRole)&&(!fRar||c.rarity===fRar)).sort((a,b)=>b.rating-a.rating||RANK[b.rarity]-RANK[a.rarity]);
  const dup={};for(const c of s.cards)dup[c.id]=(dup[c.id]||0)+1;
  const chip=(k,v,cur,l)=>`<button class="ut-f ${cur===v?'on':''}" data-a="${k}" data-id="${v}">${l}</button>`;
  return `<section class="panel"><div class="ut-filters">${chip('utrole','',fRole,'Todas')}${R.map(r=>chip('utrole',r,fRole,role(r))).join('')}<span class="spacer"></span>${chip('utrar','',fRar,'Todas')}${ORDER.map(r=>chip('utrar',r,fRar,RLABEL[r])).join('')}</div>
   ${(()=>{const pages=Math.max(1,Math.ceil(list.length/PAGE));cPage=Math.min(Math.max(0,cPage),pages-1);const a=cPage*PAGE;
    return `<div class="ut-pager"><p class="muted">${list.length} de ${s.cards.length} cartas${list.length>PAGE?` · mostrando ${a+1}–${Math.min(a+PAGE,list.length)}`:''}</p>${pages>1?`${btn('‹ Anterior','utpage',String(cPage-1),cPage?'':'ghost')}<span class="ut-pg">página ${cPage+1} de ${pages}</span>${btn('Próxima ›','utpage',String(cPage+1),cPage<pages-1?'':'ghost')}`:''}</div>`})()}<div class="ut-grid">${list.slice(cPage*PAGE,cPage*PAGE+PAGE).map(c=>card(c,{act:`${dup[c.id]>1?`<i class="ut-dup">×${dup[c.id]}</i>`:''}${btn(s.squad?.[c.role]===c.uid?'Titular':'Escalar','cardassign',c.uid,s.squad?.[c.role]===c.uid?'ghost':'')}`})).join('')||'<p class="muted">Nenhuma carta com esses filtros.</p>'}</div></section>`;
 }
 function opening(){
  const hv=u=>{let x=0;for(const ch of String(u))x=(x*31+ch.charCodeAt(0))>>>0;return x};// closed cards must not tell the order of quality: a fixed shuffle, not sorted by rating
  const cs=[...lastPack].sort((a,b)=>hv(a.uid)-hv(b.uid)||(a.uid<b.uid?-1:1));const all=cs.every(c=>revealed.has(c.uid)),best=cs.reduce((m,c)=>c.rating>m.rating?c:m,cs[0]);
  if(stage!=='reveal'&&!reduce())return `<section class="ut-open ut-stage-${stage}" ><div class="eyebrow">${stage==='shake'?'Abrindo…':'Pacote fechado'}</div><h2>${stage==='shake'?'Segure firme':'Toque no pacote para abrir'}</h2>
   <button class="ut-sealed ${stage==='shake'?'shaking':''}" data-a="utbreak" aria-label="Abrir pacote" ${stage==='shake'?'disabled':''}><span class="ut-seal-logo">DOM</span><span class="ut-seal-t">Ultimate Nexus</span><span class="ut-seal-n">${lastPack.length} cartas</span><i class="ut-seal-glow" aria-hidden="true"></i></button>
   <div class="ut-actions">${btn('Pular animação','utrevealall','','ghost')}</div><p class="sr-only" role="status" aria-live="polite">${stage==='shake'?'Abrindo o pacote':'Pacote fechado'}</p></section>`;
  const walk='';
  return `<section class="ut-open ${reduce()?'still':''}"><div class="eyebrow">Pacote aberto</div><h2>${all?`Melhor carta: ${h(P[best.id]?.name||'')} · ${best.rating}`:'Toque nas cartas para revelar'}</h2>
   ${walk}<div class="ut-pack">${cs.map((c,i)=>card(c,{flip:true,idx:i})).join('')}</div>
   <div class="ut-actions">${all?btn('Abrir outro','pack','','primary')+btn('Ir para o squad','utab','squad','')+btn('Fechar','utclose','',''):btn('Revelar tudo','utrevealall','','primary')+btn('Pular','utrevealall','','ghost')}</div></section>`;
 }
 views.cards=function(){
  window.DomUtCup?.photoSync(s);
  if(lastPack.length&&shown!==lastPack[0].uid){shown=lastPack[0].uid;revealed=new Set();stage=reduce()?'reveal':'sealed';walkShown=false;if(reduce())for(const c of lastPack)revealed.add(c.uid)}
  const tabs=[['lobby','Lobby'],['squad','Squad'],['collection','Coleção']];
  const body=lastPack.length&&shown===lastPack[0].uid&&tab!=='closed-pack'?opening():tab==='squad'?squad():tab==='collection'?collection():lobby();
  return `<div class="ut-v4"><nav class="ut-tabs">${tabs.map(([k,l])=>`<button class="${tab===k&&!lastPack.length?'on':''}" data-a="utab" data-id="${k}">${l}</button>`).join('')}</nav>${body}</div>`;
 };
 // Card sheet (UT instance): read-only, from the card and the player data; simulated values say so, missing ones stay blank.
 // The engine player may be a trimmed copy: complete it with the real-data record of the same id (read-only).
 let realMap=null;function realOf(id){try{if(!realMap){realMap=new Map();for(const r of (window.NEXUS_REAL?.players||[]))realMap.set(r.id,r)}return realMap.get(id)}catch(e){return null}}
 // Player sheet in tabs (owner 09/12, 02-MSG-088/089): Resumo | História | Estatísticas | Campeões, with História first. The producers (the career profile and the
 // Ultimate sheet) emit flat sections; this regroups them by heading, drops what repeats and never invents data: an empty tab says so.
 let tabSeq=0;
 const TABS=[['resumo','Resumo'],['historia','História'],['stats','Estatísticas'],['campeoes','Campeões']];
 const grpOf=t=>/história real|clubes|campeonatos|títulos|movimentações/i.test(t)?'historia':/champion pool|campeões/i.test(t)?'campeoes':/histórico competitivo|desempenho|carreira|posições documentadas/i.test(t)?'stats':/perfil|avaliação|atributos|química/i.test(t)?'resumo':null;
 function tabify(root,headN){
  if(!root||root.querySelector(':scope > .pl-tabs'))return;
  const rest=[...root.children].slice(headN);if(!rest.length)return;
  const flat=[];for(const n of rest){if(n.tagName==='SECTION'&&!n.classList.contains('panel')){flat.push(...n.children);n.remove()}else flat.push(n)}
  const g={resumo:[],historia:[],stats:[],campeoes:[]},srcs=[];let cur='resumo';const isH=n=>n.tagName==='H2'||n.tagName==='H3';
  const hasPool=flat.some(n=>isH(n)&&/champion pool/i.test(n.textContent));
  for(let i=0;i<flat.length;i++){const n=flat[i],tx=n.textContent.trim();
   if(isH(n)){
    if(hasPool&&/campeões mais usados/i.test(tx)){let j=i+1;while(j<flat.length&&!isH(flat[j])&&flat[j].tagName!=='SMALL'){flat[j].remove();j++}n.remove();i=j-1;continue}// repeated by the Champion pool block
    const k=grpOf(tx);if(k)cur=k;g[cur].push(n);continue}
   if(n.tagName==='SMALL'&&/CC BY/i.test(tx)){srcs.push(n);n.remove();continue}
   // raw "team · from a to" lines repeat the Clubes timeline: dropped; the documented moves ("date · Entrada · team") stay
   if(n.tagName==='P'&&!n.className&&/ · [\d—-][^·]* a [^·]+$/.test(tx)&&!/ · (Entrada|Saída|Movimentação) /.test(tx)){n.remove();continue}
   g[cur].push(n)}
  const id='pl'+(++tabSeq),empty={resumo:'Sem resumo registrado.',historia:'Sem histórico registrado.',stats:'Sem estatísticas registradas.',campeoes:'Sem campeões registrados.'};
  const wrap=document.createElement('div');wrap.className='pl-tabs';
  wrap.innerHTML='<div class="pl-tl" role="tablist" aria-label="Seções da ficha">'+TABS.map(([k,l])=>'<button type="button" role="tab" id="'+id+'-t-'+k+'" aria-controls="'+id+'-p-'+k+'" aria-selected="'+(k==='historia')+'" tabindex="'+(k==='historia'?0:-1)+'" data-pltab="'+k+'">'+l+'</button>').join('')+'</div>'
   +TABS.map(([k])=>'<div class="pl-pane" role="tabpanel" id="'+id+'-p-'+k+'" aria-labelledby="'+id+'-t-'+k+'" tabindex="0"'+(k==='historia'?'':' hidden')+'></div>').join('');
  for(const [k] of TABS){const pane=wrap.querySelector('#'+id+'-p-'+k);if(g[k].length)g[k].forEach(n=>pane.appendChild(n));else pane.innerHTML='<p class="muted">'+empty[k]+'</p>'}
  const link=srcs.map(x=>x.querySelector('a[href]')).find(Boolean);
  const foot=document.createElement('small');foot.className='pl-src muted';
  foot.innerHTML='Fonte dos fatos: Leaguepedia (CC BY-SA 3.0)'+(link?' · <a href="'+h(link.getAttribute('href'))+'" target="_blank" rel="noopener noreferrer">página do jogador</a>':'')+'. Nota, potencial e atributos são estimativas simuladas do jogo.';
  root.appendChild(wrap);root.appendChild(foot);
 }
 function plAct(t){const box=t.closest('.pl-tabs');if(!box)return;box.querySelectorAll('[role="tab"]').forEach(b=>{const on=b===t;b.setAttribute('aria-selected',String(on));b.tabIndex=on?0:-1});
  box.querySelectorAll('.pl-pane').forEach(p=>{p.hidden=p.getAttribute('aria-labelledby')!==t.id})}
 document.addEventListener('click',e=>{const t=e.target.closest&&e.target.closest('[data-pltab]');if(t)plAct(t)},true);
 document.addEventListener('keydown',e=>{const t=e.target.closest&&e.target.closest('[data-pltab]');if(!t)return;const tabs=[...t.parentElement.querySelectorAll('[role="tab"]')];let i=tabs.indexOf(t);
  if(e.key==='ArrowRight')i=(i+1)%tabs.length;else if(e.key==='ArrowLeft')i=(i-1+tabs.length)%tabs.length;else if(e.key==='Home')i=0;else if(e.key==='End')i=tabs.length-1;else return;
  e.preventDefault();tabs[i].focus();plAct(tabs[i])});
 function careerHtml(p){
  const pct=(w,g)=>g>0?Math.round(w/g*100)+'%':'—',ym=d=>d?String(d).slice(0,7).replace('-','/'):'';
  const out=[],c=p.career,born=p.birthdate?String(p.birthdate).slice(0,10):'';
  const facts=[born?`Nascimento <b>${h(born)}</b>`:'',p.country?`País <b>${h(p.country)}</b>`:'',p.residency?`Região de residência <b>${h(p.residency)}</b>`:'',p.league?`Liga atual <b>${h(p.league)}</b>`:'',(p.contractEnd?`Contrato até <b>${h(p.contractEnd)}</b>`:'')].filter(Boolean);
  if(facts.length)out.push(`<h3>Perfil</h3><p class="ut-facts">${facts.map(x=>`<span>${x}</span>`).join('')}</p>`);
  if(c&&Number.isFinite(c.games))out.push(`<h3>Carreira</h3><p class="ut-stats"><span>${c.games} jogos${c.since?' desde '+h(c.since):''}</span>${Number.isFinite(c.wr)?`<span>${Math.round(c.wr*100)}% de vitórias</span>`:''}${Number.isFinite(c.kda)?`<span>KDA ${c.kda.toFixed(2)}</span>`:''}</p>`);
  const hist=Array.isArray(p.history)?p.history.filter(x=>x&&x.team):[];
  if(hist.length)out.push(`<h3>Clubes</h3><ol class="ut-tl">${hist.slice(0,10).map(x=>`<li><b>${h(x.team)}</b> <span class="muted">${h(ym(x.from))} → ${x.to?h(ym(x.to)):'atual'}</span></li>`).join('')}</ol>`);
  const traj=Array.isArray(p.traj)?[...p.traj].sort((a,b)=>(b[1]||0)-(a[1]||0)||(b[2]||0)-(a[2]||0)).slice(0,8):[];
  if(traj.length)out.push(`<h3>Campeonatos</h3><ul class="ut-tl">${traj.map(([n,y,g,w])=>`<li><b>${h(n)}</b> <span class="muted">${h(y)} · ${g} jogos · ${pct(w,g)} de vitórias</span></li>`).join('')}</ul>`);
  const pool=Array.isArray(p.pool)?p.pool.slice(0,5):[];
  if(pool.length)out.push(`<h3>Campeões mais usados</h3><p class="ut-stats">${pool.map(([n,g,w,k])=>`<span>${h(n)} · ${g} jogos${Number.isFinite(k)?' · KDA '+k.toFixed(1):''}</span>`).join('')}</p>`);
  const t=p.titles;
  if(t&&t.total>0){const L=Array.isArray(t.list)?t.list.slice(0,6).map(x=>typeof x==='string'?x:(x&&(x.name||x.event||x.tournament||x.title))||'').filter(Boolean):[];
   out.push(`<h3>Títulos</h3><p class="ut-stats"><span>${t.total} no total</span>${t.intl?`<span>${t.intl} internacionais</span>`:''}</p>${L.length?`<ul class="ut-tl">${L.map(x=>`<li>${h(x)}</li>`).join('')}</ul>`:''}`)}
  return out.length?`<section class="ut-career">${out.join('')}<small class="muted">Fonte: Leaguepedia (CC BY-SA).</small></section>`:''}
 // The same real story in the career's player profile (owner, 08/12). It is the person's real trajectory, so it keeps
 // that title there: moves made inside the simulated career do not change it.
 window.NexusPlayerStory=id=>careerHtml({...(realOf(id)||{}),...(P[id]||{})});
 if(typeof profile==='function'){const baseProfile=profile;profile=function(id){baseProfile(id);const m=document.getElementById('modal');
  if(!m||!m.open||m.querySelector('.pl-tabs'))return;const story=window.NexusPlayerStory(id);
  // owner 09/12 (02-MSG-063): the real story comes first, right under the name and country line, not at the end of the modal
  if(story)m.insertAdjacentHTML('beforeend','<h2 class="pl-story">História real</h2>'+story);
  tabify(m,2)}}
 // Ultimate Nexus (owner 09/12, 02-MSG-062): tapping a player's photo or name in the squad or in the pick list opens the same
 // real story, first thing in the modal. Picking a position (utpick) and Escalar/Titular stay as they were: only the photo and
 // the name are taken. It is a plain listener, not a data-a action, because the handler below swallows every "ut…" action.
 const storySheet=uid=>{const c=(s.cards||[]).find(x=>x.uid===uid),m=document.getElementById('modal');if(!c||!m)return;
  const p={...(realOf(c.id)||{}),...(P[c.id]||{})},st=window.NexusPlayerStory(c.id);
  m.innerHTML=`<div class="row">${avatar(p)}<h2>${h(p.name||c.id)}</h2><span class="spacer"></span>${btn('Fechar','close')}</div><p>${h(p.team?team(p.team):'Sem clube nos dados')} · ${h(p.country||'País não informado')} · ${h(role(c.role))} · nota da carta <b>${c.rating}</b> <em class="muted">(simulada)</em></p><h2 class="pl-story">História real</h2>${st||'<p class="muted">Sem história registrada nos dados para este jogador.</p>'}`;
  if(!m.open)m.showModal();m.querySelector('[data-a="close"]')?.focus()};
 // A card opens its full sheet (the real story first, in tabs). In the squad only the photo and the name do it, so tapping elsewhere on a slot still picks the
 // position; everywhere else (collection, lobby) the whole card does, except its own buttons. Enter/Space work on a focused card.
 const openCard=(card,e)=>{if(!card||card.closest('#modal'))return false;e.stopImmediatePropagation();e.preventDefault();detail(card.dataset.uid);return true};
 document.addEventListener('click',e=>{const card=e.target.closest&&e.target.closest('.ut-card[data-uid]');if(!card)return;const inner=e.target.closest('button,a,input,select,textarea,[data-a]');if(inner&&card.contains(inner))return;
  if(card.closest('.ut-squad')&&!e.target.closest('.ut-photo,.ut-name'))return;openCard(card,e)},true);
 document.addEventListener('keydown',e=>{if(e.key!=='Enter'&&e.key!==' ')return;const card=e.target.classList&&e.target.classList.contains('ut-card')&&e.target.dataset.uid?e.target:null;if(card)openCard(card,e)},true);
 function detail(uid){const c=lastPack.find(x=>x.uid===uid)||(s.cards||[]).find(x=>x.uid===uid);const m=document.getElementById('modal');if(!c||!m)return;
  const p={...(realOf(c.id)||{}),...(P[c.id]||{})},rar=ORDER.includes(c.rarity)?c.rarity:'BRONZE',st=p.stats,age=(()=>{try{const a=E.playerAge?.(p,s);return Number.isFinite(a)?Math.floor(a):null}catch(e){return null}})();
  const inSquad=Object.values(s.squad||{}).includes(uid),fmt=(v,d=1)=>Number.isFinite(v)?v.toFixed(d):'—';
  m.innerHTML=`<div class="ut-sheet" role="document"><div class="row">${card(c)}<div class="ut-sheet-id"><h2>${h(p.name||c.id)}</h2><p>${h(role(c.role))} · ${RLABEL[rar]} · nota da carta <b>${c.rating}</b> <em class="muted">(simulada)</em></p>
   <p>${h(p.team?team(p.team):'Sem clube nos dados')} · ${h(p.country||'País não informado')}${age!=null?' · '+age+' anos':''}</p><p>${inSquad?'No seu squad':'Fora do squad'}</p>${p.photo?'':`<p class="muted">${h(utNote(p))}</p>`}<p class="ut-cmpbar">${inSquad?btn('Tirar do squad','utunassign',uid,'ghost'):btn('Escalar','utassign',uid,'primary')}</p></div><span class="spacer"></span>${btn('Fechar','close')}</div>
   ${st?`<h3>Desempenho real recente</h3><p class="ut-stats"><span>KDA ${fmt(st.kda,2)}</span><span>CS/min ${fmt(st.csm)}</span><span>Ouro/min ${fmt(st.gpm,0)}</span><span>Dano/min ${fmt(st.dpm,0)}</span><span>${st.games??'—'} jogos</span></p><small class="muted">Estatísticas reais (Leaguepedia, CC BY-SA). A nota da carta é uma simulação do jogo.</small>`:'<p class="muted">Sem estatísticas reais recentes nos dados.</p>'}</div>`;
  // attributes by lane with the source of the rating (ut-visual-cartas): the NEXUS heuristic from real stats,
  // normalised against the same position; shown with confidence and sample size, labelled as simulated
  const ev=(()=>{try{return window.NexusRatings?.model?.evaluate({...p,role:c.role,originalRole:p.originalRole||c.role})}catch(e){return null}})();
  if(ev&&Array.isArray(ev.attributes))m.querySelector('.ut-sheet')?.insertAdjacentHTML('beforeend',`<h3>Atributos por posição <em class="muted">(estimativa do jogo)</em></h3><p class="ut-attrs">${ev.attributes.map(([k,v])=>`<span><small>${h(k)}</small><b>${v}</b></span>`).join('')}</p><small class="muted">Fonte da nota: estatísticas reais comparadas com jogadores da mesma posição (${h(role(c.role))}) · amostra de ${ev.games} jogos · confiança ${ev.confidence}%. Não é medição oficial nem certeza da habilidade real.</small>`);
  // Career sheet (owner 05-PROMPT-026): the player's whole real trajectory from the data already in the game (Leaguepedia, CC BY-SA).
  // Every block is shown only when the data exists; nothing is invented, and gaps stay out instead of being filled.
  m.querySelector('.ut-sheet')?.insertAdjacentHTML('beforeend',careerHtml(p));
  // comparison (ut-visual-cartas): mark one card, open another and compare side by side
  const other=cmp&&cmp!==uid?(s.cards||[]).find(x=>x.uid===cmp)||lastPack.find(x=>x.uid===cmp):null;
  m.querySelector('.ut-sheet-id')?.insertAdjacentHTML('beforeend',`<p class="ut-cmpbar">${btn(cmp===uid?'Marcada para comparar':'Marcar para comparar','utcmp',uid,cmp===uid?'ghost':'')}${other?btn('Comparar com '+(P[other.id]?.name||other.id),'utcmpgo',uid,'primary'):''}</p>`);
  tabify(m.querySelector('.ut-sheet'),1);
  if(!m.open)m.showModal();m.querySelector('[data-a="close"]')?.focus()}
 // rows of a two-card comparison: card values and real recent stats; the better side is marked, missing data stays '—'
 function compareRows(a,b){const pa=P[a.id]||{},pb=P[b.id]||{},sa=pa.stats||{},sb=pb.stats||{};
  const rows=[['Nota da carta (simulada)',a.rating,b.rating,0],['Raridade',RANK[a.rarity]||0,RANK[b.rarity]||0,0,x=>RLABEL[ORDER[5-x]]||'—'],['KDA',sa.kda,sb.kda,2],['CS/min',sa.csm,sb.csm,1],['Ouro/min',sa.gpm,sb.gpm,0],['Dano/min',sa.dpm,sb.dpm,0],['Jogos na amostra',sa.games,sb.games,0]];
  return rows.map(([k,x,y,d,f])=>{const ok=v=>Number.isFinite(v),fx=v=>ok(v)?(f?f(v):v.toFixed(d)):'—';return {k,a:fx(x),b:fx(y),best:ok(x)&&ok(y)&&x!==y?(x>y?'a':'b'):null}})}
 function compare(ua,ub){const all=[...(s.cards||[]),...lastPack],a=all.find(x=>x.uid===ua),b=all.find(x=>x.uid===ub),m=document.getElementById('modal');if(!a||!b||!m)return;
  const rows=compareRows(a,b),same=a.role===b.role?'':`<p class="muted">Posições diferentes (${h(role(a.role))} × ${h(role(b.role))}): compare com cautela.</p>`;
  m.innerHTML=`<div class="ut-sheet ut-cmp" role="document"><div class="row">${card(a)}<span class="spacer"></span>${card(b)}</div>${same}
   <table class="ut-cmpt"><thead><tr><th>${h(P[a.id]?.name||a.id)}</th><th></th><th>${h(P[b.id]?.name||b.id)}</th></tr></thead><tbody>${rows.map(r=>`<tr><td class="${r.best==='a'?'best':''}">${r.a}</td><th>${h(r.k)}</th><td class="${r.best==='b'?'best':''}">${r.b}</td></tr>`).join('')}</tbody></table>
   <small class="muted">Fonte: Leaguepedia (CC BY-SA) · nota simulada.</small><p>${btn('Fechar','close')}</p></div>`;
  if(!m.open)m.showModal();m.querySelector('[data-a="close"]')?.focus()}
 document.addEventListener('click',e=>{const b=e.target.closest('[data-a]');if(!b)return;const a=b.dataset.a,id=b.dataset.id;
  if(a==='pack'&&page==='cards'){tab='lobby';return} // app handles the pack; the view then shows the opening
  if(!/^ut/.test(a))return;e.stopImmediatePropagation();
  if(a==='utab'){tab=id;lastPack.length=0;pick=tab==='squad'?pick:null}
  else if(a==='utclose'){lastPack.length=0}
  else if(a==='utreveal'){if(revealed.has(id)){detail(id);return}// 7389329074: a revealed card opens its sheet; nothing is drawn, charged or changed
   revealed.add(id);b.classList.add('open');b.setAttribute('aria-label','Ver ficha da carta');const rc=lastPack.find(c=>c.uid===id);if(rc){burst(b,rc.rarity);if(RANK[rc.rarity]>=4){flash(rc.rarity);walkout(rc)}}
   if(lastPack.every(c=>revealed.has(c.uid)))render();return}
  else if(a==='utbreak'){if(stage!=='sealed')return;stage='shake';render();
   setTimeout(()=>{flash(null);stage='reveal';render()},900);return}
  else if(a==='utdetail'){detail(id);return}
  else if(a==='utassign'){const c=(s.cards||[]).find(x=>x.uid===id);if(c){s.squad=s.squad||{};s.squad[c.role]=id;save();toast('Escalado: '+(P[c.id]?.name||c.id));detail(id)}return}
  else if(a==='utunassign'){const c=(s.cards||[]).find(x=>x.uid===id);if(c&&s.squad&&s.squad[c.role]===id){delete s.squad[c.role];save();toast('Fora do squad');detail(id)}return}
  else if(a==='utcmp'){cmp=id;toast('Carta marcada: abra outra para comparar');detail(id);return}
  else if(a==='utcmpgo'){compare(cmp,id);return}
  else if(a==='utrevealall'){stage='reveal';walkShown=true;for(const c of lastPack)revealed.add(c.uid)}
  else if(a==='utpick'){pick=id}
  else if(a==='utrole'){fRole=id;cPage=0}
  else if(a==='utrar'){fRar=id;cPage=0}
  else if(a==='utpage'){cPage=Number(id)||0}
  else if(a==='utauto'){s.squad=s.squad||{};for(const r of R){const c=s.cards.filter(x=>x.role===r).sort((x,y)=>y.rating-x.rating||RANK[y.rarity]-RANK[x.rarity])[0];if(c)s.squad[r]=c.uid}toast('Melhores cartas escaladas')}
  render();
 },true);
 window.DomUT={compareRows,tab:()=>tab,revealedAll:()=>lastPack.every(c=>revealed.has(c.uid))};
})();

// offline cup actions (capture phase, own handler)
document.addEventListener('click',e=>{const b=e.target.closest&&e.target.closest('[data-a="drescue"],[data-a="dcup"],[data-a="dcupwatch"],[data-a="dcupreveal"],[data-a="dcupreplay"],[data-a="dcupnew"],[data-a="drecprep"],[data-a="drecgo"],[data-a="drecno"]');if(!b||!window.DomUtCup)return;
 e.preventDefault();e.stopImmediatePropagation();
 const a=b.dataset.a;
 if(a==='drescue'){const x=DomUtCup.rescue(s);toast(x.error||`${x.given.length} carta(s) gratuita(s) no seu squad`);if(typeof save==='function')save();if(typeof render==='function')render();return}
 if(a==='drecprep'||a==='drecno'){window.__dRecPrep=a==='drecprep'?b.dataset.id:null;if(typeof render==='function')render();return}
 if(a==='drecgo'){const x=DomUtCup.recycle(s,b.dataset.id);window.__dRecPrep=null;toast(x.error||`${x.recycled} carta(s) reciclada(s) · +${x.coins} moedas`);if(typeof save==='function')save();if(typeof render==='function')render();return}
 const done=()=>{if(typeof save==='function')save();if(typeof render==='function')render()};
 const shown=r=>toast(`${r.name}: ${r.win?'vitória':'derrota'} ${r.kills}×${r.enemy} · +${r.reward} moedas${r.champion?' · CAMPEÃO!':''}`);
 const reveal=()=>{const r=DomUtCup.reveal(s);if(!r.error&&!r.already)shown(r);done();return r};
 // the DOM Arena plays the real engine report; its end (or 'pular') reveals and pays once
 const watch=x=>{if(x.error){toast(x.error);done();return}
  const g=x.game,ok=window.NexusArena?.openExternal({day:'copa',opponent:x.rival?x.rival.name:'IA',label:x.rival?`COPA UT · ${x.name} · contra ${x.rival.name} (clube fictício, ${x.rival.story}) · força ${x.rivalOvr}`:`COPA UT · ${x.name} · contra IA de dificuldade ${x.rivalOvr}`,backLabel:'Voltar ao Ultimate Nexus',backPage:'cards',
   win:g.win,kills:g.kills,enemy:g.enemy,minutes:g.minutes,report:g.report,draft:g.draft,coach:x.pending===false?null:{state:()=>DomUtCup.coachState(s),decide:(t,tac)=>{const d=DomUtCup.decide(s,t,tac);if(!d.error&&typeof save==='function')save();return d}},onEnd:x.pending===false?null:()=>{const r=DomUtCup.reveal(s);if(!r.error&&!r.already)shown(r);if(typeof save==='function')save()}});
  if(!ok){toast('DOM Arena indisponível: resultado revelado aqui.');if(x.pending!==false)reveal();else done();return}
  if(typeof save==='function')save();page='arena';if(typeof render==='function')render()};
 if(a==='dcup'){const x=DomUtCup.start(s);if(!x.error&&typeof save==='function')save();watch(x);return}
 if(a==='dcupwatch'){watch(DomUtCup.replay(s));return}
 if(a==='dcupreplay'){watch({...DomUtCup.replay(s,b.dataset.id),pending:false});return}
 if(a==='dcupreveal'){reveal();return}
 const r=DomUtCup.next(s);if(r.error)toast(r.error);
 if(typeof save==='function')save();if(typeof render==='function')render()},true);

// ut-live-battle: "Batalha contra IA" plays the real engine report in the DOM Arena (it used to show only a toast).
// The match is simulated once by the engine, exactly as before; the Arena only shows it, and the result is announced
// when the replay ends or is skipped. Without the Arena, the previous toast stays.
document.addEventListener('click',e=>{const b=e.target.closest&&e.target.closest('[data-a="cardplay"]');if(!b||!window.NexusArena?.openExternal||typeof E==='undefined')return;
 e.preventDefault();e.stopImmediatePropagation();
 const r=E.simulate(s,true);if(r.error){toast(r.error);return}
 const say=()=>toast((r.win?'Vitória':'Derrota')+' · '+r.kills+' : '+r.enemy);
 const ok=window.NexusArena.openExternal({day:'ut',opponent:'IA',label:'ULTIMATE TEAM · batalha contra IA (amistoso offline)',backLabel:'Voltar ao Ultimate Nexus',backPage:'cards',
  win:r.win,kills:r.kills,enemy:r.enemy,minutes:r.minutes,report:r.report,draft:r.draft||null,tv:true,autoplay:true,onEnd:say});
 if(typeof save==='function')save();
 if(!ok){say();if(typeof render==='function')render();return}
 page='arena';if(typeof render==='function')render();
},true);
