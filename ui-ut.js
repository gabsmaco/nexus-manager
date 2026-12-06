/* Ultimate Team, redesigned: lobby, squad builder on a lane map, collection with filters, and a pack opening with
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
 const reduce=()=>window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches;
 const teamTag=p=>{const t=T[p?.team];return t?(t.short||t.name.split(' ').map(w=>w[0]).join('').slice(0,4).toUpperCase()):'LIVRE'};
 function card(c,{flip=false,idx=0,act=''}={}){
  const p=P[c.id]||{},rar=ORDER.includes(c.rarity)?c.rarity:'BRONZE';
  const face=`<div class="ut-face"><div class="ut-top"><b class="ut-ovr">${c.rating}</b><span class="ut-role" title="${h(role(c.role))}">${ROLEICON[c.role]||'•'}<small>${({top:"TOP",jungle:"JGL",mid:"MID",adc:"ADC",sup:"SUP"})[c.role]||h(String(c.role).toUpperCase())}</small></span></div>
   <div class="ut-photo">${avatar(p)}</div><div class="ut-name">${h(p.name||c.id)}</div><div class="ut-meta"><span>${c.loan?'EMPRÉSTIMO':h(teamTag(p))}</span><span class="ut-rar"><i class="ut-gem" aria-hidden="true">${RGEM[rar]}</i>${RLABEL[rar]}</span></div>${act}</div>`;
  return flip?`<button class="ut-card ut-${rar} ut-flip ${revealed.has(c.uid)?'open':''}" data-a="utreveal" data-id="${h(c.uid)}" style="--i:${idx}"><div class="ut-inner"><div class="ut-back"><span>DOM</span></div>${face}</div></button>`
   :`<div class="ut-card ut-${rar}">${face}</div>`;
 }
 const permanentCards=()=>{window.DomUtCup?.migrateLoans?.(s);return (s.cards||[]).filter(c=>c&&!c.loan)};
 const squadCards=()=>{const all=[...permanentCards(),...(s.utLoans||[])];return R.map(r=>all.find(c=>c.uid===s.squad?.[r])||null)};
 // Persistence is part of the transaction: restore every UT field the action touched only when the state was
 // truly not persisted. save()=false with NexusStore where:'mirror-pending' is outcome-unknown (the IndexedDB
 // mirror may still land and recover() would resurrect it after a rollback), so await the mirror settle first:
 // confirmed in the mirror = persisted, no rollback; settled elsewhere = roll back.
 const utSnapshot=()=>JSON.parse(JSON.stringify({coins:s.coins,cards:s.cards||[],squad:s.squad||{},utLoans:s.utLoans||[],utRecovery:s.utRecovery||null}));
 const utRestore=x=>{s.coins=x.coins;s.cards=x.cards;s.squad=x.squad;s.utLoans=x.utLoans;if(x.utRecovery)s.utRecovery=x.utRecovery;else delete s.utRecovery};
 let utBusy=false;
 const utPersist=async before=>{if(typeof save!=='function')return true;let res;try{res=await save()}catch(e){res=false}
  if(res===true||(res&&res.ok))return true;
  const st=window.NexusStore;
  if(res===false&&st&&st.status&&(st.status().where==='mirror-pending'||st.status().where==='mirror')){
   if(st.status().where==='mirror-pending'){try{await st.pending}catch(e){}}
   if(st.status().where==='mirror')return true}
  utRestore(before);return false};
 // Concurrent mutations beyond utBusy (another tab, autosave, cup/recycle): when the store transaction is
 // available the mutation runs on a draft re-read under the per-save Web Lock and is confirmed before the
 // lock is released; on non-persistence s becomes the committed state (no coins/cards lost or duplicated).
 // Without it (legacy/no store) the snapshot + utPersist rollback path above is kept.
 const NO_LOCK='Operação econômica bloqueada: sem Web Locks não há exclusão comprovada entre abas.';
 const utTransact=async(mutate,{economic=true}={})=>{
  const st=window.NexusStore;
  if(st&&typeof st.transact==='function'&&typeof store!=='undefined'){
   let x;const tx=await st.transact(store,draft=>{x=mutate(draft);return x},economic?{requireLock:true}:undefined);
   if(tx.where==='no-lock')return {x:{error:NO_LOCK},persisted:false,tx};
   if(tx.state)s=tx.state;
   return {x:tx.result!==undefined&&tx.result!==null?tx.result:x,persisted:!!tx.ok,tx};
  }
  if(economic)return {x:{error:NO_LOCK},persisted:false,tx:null};// no store = no proven cross-tab exclusion
  const before=utSnapshot(),x=mutate(s);
  return {x,persisted:await utPersist(before),tx:null};
 };
 // Live Trace: capture this click's token (trace listens on window capture, before these handlers);
 // economic success is confirmed only after persistence, refusals/errors settle the same token.
 const traceTok=()=>window.NexusTrace?.lastToken?.()||null;
 const traceDone=(tok,persisted,x,refusedReason)=>{if(!tok)return;
  if(persisted&&x&&!x.error)window.NexusTrace?.confirmOutcome?.(tok,'ok','none');
  else if(persisted&&refusedReason)window.NexusTrace?.confirmOutcome?.(tok,'refused',refusedReason);
  else window.NexusTrace?.confirmOutcome?.(tok,'error','unknown')};
 const ovr=()=>{const xs=squadCards().filter(Boolean).map(c=>c.rating);return xs.length?Math.round(xs.reduce((a,b)=>a+b,0)/xs.length):0};
 function lobby(){
  const sq=squadCards(),cards=permanentCards(),recClaimed=!!s.utRecovery?.paid?.includes('rec-day-'+(Number.isSafeInteger(s.day)?s.day:1)),best=[...cards].sort((a,b)=>b.rating-a.rating||RANK[b.rarity]-RANK[a.rarity])[0];
  const counts=ORDER.map(r=>[r,cards.filter(c=>c.rarity===r).length]);
  // Softlock microcopy: ONE objective cause line ABOVE the CTAs, then the recovery subtitle in two states.
  // Truthful split (3d6c51f): the permanent card for missing positions is ALWAYS guaranteed; only the
  // recovery COINS are 1x/day — so the subtitle never claims the card itself is daily-limited.
  const missing=R.filter((r,i)=>!sq[i]),hasLoan=sq.some(c=>c&&c.loan);
  const cause=missing.length?`Elenco incompleto: faltam ${missing.map(r=>role(r)).join(', ')}${s.coins<500?` e você tem ${num(s.coins)} moedas (pacote custa 500)`:''}.`
   :hasLoan?'Elenco temporário completo: jogue a partida de recuperação para converter os empréstimos em cartas permanentes.'
   :s.coins<500?`Saldo insuficiente para um pacote: você tem ${num(s.coins)} moedas (pacote custa 500). A partida de recuperação rende moedas sem gastar nada.`:'';
  const status=cause?`<p class="muted" role="status">${cause}<br>${recClaimed?'Elenco temporário · Moedas de recuperação já recebidas hoje (limite diário só das moedas); a carta permanente das posições faltantes continua garantida':'Elenco temporário · Garante carta básica permanente das posições faltantes; só as moedas têm limite diário'}</p>`:'';
  return `<section class="ut-hero"><div class="ut-hero-txt"><div class="eyebrow">Ultimate Team · modo separado da carreira</div><h1>Seu time. Suas lendas.</h1>
   <p>Abra pacotes com moedas ganhas jogando, monte cinco titulares e desafie a IA. Sem compras reais.</p>
   ${status}
   <div class="ut-actions">${btn(s.sandbox?'Abrir pacote (sandbox)':'Abrir pacote · 500 moedas','pack','','primary')}${btn('Montar squad','utab','squad','')}${btn('Coleção','utab','collection','')}${btn('Batalha contra IA','cardplay','',sq.filter(Boolean).length===5?'':'ghost')}${sq.filter(Boolean).length<5?btn('Completar elenco gratuitamente','utcomplete','','primary'):''}${sq.filter(Boolean).length<5||s.coins<500||sq.some(c=>c&&c.loan)?btn('Partida de recuperação','utrecovery','',''):''}</div></div>
   <div class="ut-hero-card">${best?card(best):'<div class="ut-empty-card">Abra seu primeiro pacote</div>'}</div></section>
   <div class="ut-stats"><div><small>Overall do squad</small><b>${ovr()||'—'}</b></div><div><small>Coleção</small><b>${cards.length}</b></div><div><small>Batalhas</small><b>${s.cardWins||0}V · ${s.cardLosses||0}D</b></div><div><small>Moedas</small><b>${s.sandbox?'∞':num(s.coins)}</b></div></div>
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
  const steps=st.map((x,i)=>{const r=c.results.find(y=>y.cup===c.cup&&y.stage===i);return `<li class="${r?(r.win?'won':'lost'):i===c.stage&&!c.done?'next':''}"><b>${h(x.name)}</b><small>IA de dificuldade sintética ${x.ovr} · vitória +${x.win}</small>${r?`<em>${r.win?'Vitória':'Derrota'} ${r.kills}×${r.enemy}</em>`:''}</li>`}).join('');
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
 function squad(){
  const sq=squadCards(),pos={top:[16,22],jungle:[30,60],mid:[52,40],adc:[83,74],sup:[62,76]};
  const options=pick?permanentCards().filter(c=>c.role===pick).sort((a,b)=>b.rating-a.rating||RANK[b.rarity]-RANK[a.rarity]).slice(0,18):[];
  return `<div class="ut-squad"><section class="ut-map"><svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path d="M8 92 L8 8 L92 8" class="lane"/><path d="M8 92 L92 8" class="lane"/><path d="M8 92 L92 92 L92 8" class="lane"/><path d="M20 30 Q35 55 50 50 T80 70" class="river"/></svg>
   ${R.map((r,i)=>{const c=sq[i],[x,y]=pos[r]||[50,50];return `<div class="ut-slot ${pick===r?'on':''}" style="left:${x}%;top:${y}%"><button data-a="utpick" data-id="${r}" title="Escolher ${h(role(r))}">${c?card(c):`<div class="ut-empty">${ROLEICON[r]}<small>${h(role(r))}</small></div>`}</button></div>`}).join('')}
   <div class="ut-ovr-badge"><small>Overall</small><b>${ovr()||'—'}</b></div></section>
   <section class="panel ut-pick"><h3>${pick?`Escolher ${h(role(pick))}`:'Toque numa posição'}</h3>${btn('Escalar os melhores','utauto','','primary')}
   <div class="ut-grid small">${options.map(c=>card(c,{act:btn(s.squad?.[c.role]===c.uid?'Titular':'Escalar','cardassign',c.uid,s.squad?.[c.role]===c.uid?'ghost':'')})).join('')||(pick?'<p class="muted">Nenhuma carta desta posição. Abra pacotes.</p>':'')}</div></section></div>`;
 }
 function collection(){
  const cards=permanentCards(),list=cards.filter(c=>(!fRole||c.role===fRole)&&(!fRar||c.rarity===fRar)).sort((a,b)=>b.rating-a.rating||RANK[b.rarity]-RANK[a.rarity]);
  const dup={};for(const c of cards)dup[c.id]=(dup[c.id]||0)+1;
  const chip=(k,v,cur,l)=>`<button class="ut-f ${cur===v?'on':''}" data-a="${k}" data-id="${v}">${l}</button>`;
  return `<section class="panel"><div class="ut-filters">${chip('utrole','',fRole,'Todas')}${R.map(r=>chip('utrole',r,fRole,role(r))).join('')}<span class="spacer"></span>${chip('utrar','',fRar,'Todas')}${ORDER.map(r=>chip('utrar',r,fRar,RLABEL[r])).join('')}</div>
   ${(()=>{const pages=Math.max(1,Math.ceil(list.length/PAGE));cPage=Math.min(Math.max(0,cPage),pages-1);const a=cPage*PAGE;
    return `<div class="ut-pager"><p class="muted">${list.length} de ${cards.length} cartas${list.length>PAGE?` · mostrando ${a+1}–${Math.min(a+PAGE,list.length)}`:''}</p>${pages>1?`${btn('‹ Anterior','utpage',String(cPage-1),cPage?'':'ghost')}<span class="ut-pg">página ${cPage+1} de ${pages}</span>${btn('Próxima ›','utpage',String(cPage+1),cPage<pages-1?'':'ghost')}`:''}</div>`})()}<div class="ut-grid">${list.slice(cPage*PAGE,cPage*PAGE+PAGE).map(c=>card(c,{act:`${dup[c.id]>1?`<i class="ut-dup">×${dup[c.id]}</i>`:''}${btn(s.squad?.[c.role]===c.uid?'Titular':'Escalar','cardassign',c.uid,s.squad?.[c.role]===c.uid?'ghost':'')}`})).join('')||'<p class="muted">Nenhuma carta com esses filtros.</p>'}</div></section>`;
 }
 function opening(){
  const cs=[...lastPack].sort((a,b)=>a.rating-b.rating);const all=cs.every(c=>revealed.has(c.uid)),best=cs[cs.length-1];
  return `<section class="ut-open ${reduce()?'still':''}"><div class="eyebrow">Pacote aberto</div><h2>${all?`Melhor carta: ${h(P[best.id]?.name||'')} · ${best.rating}`:'Toque nas cartas para revelar'}</h2>
   <div class="ut-pack">${cs.map((c,i)=>card(c,{flip:true,idx:i})).join('')}</div>
   <div class="ut-actions">${all?btn('Abrir outro','pack','','primary')+btn('Ir para o squad','utab','squad','')+btn('Fechar','utclose','',''):btn('Revelar tudo','utrevealall','','primary')+btn('Pular','utrevealall','','ghost')}</div></section>`;
 }
 views.cards=function(){
  if(lastPack.length&&shown!==lastPack[0].uid){shown=lastPack[0].uid;revealed=new Set();if(reduce())for(const c of lastPack)revealed.add(c.uid)}
  const tabs=[['lobby','Lobby'],['squad','Squad'],['collection','Coleção']];
  const body=lastPack.length&&shown===lastPack[0].uid&&tab!=='closed-pack'?opening():tab==='squad'?squad():tab==='collection'?collection():lobby();
  return `<div class="ut-v4"><nav class="ut-tabs">${tabs.map(([k,l])=>`<button class="${tab===k&&!lastPack.length?'on':''}" data-a="utab" data-id="${k}">${l}</button>`).join('')}</nav>${body}</div>`;
 };
 // Card sheet (UT instance): read-only, from the card and the player data; simulated values say so, missing ones stay blank.
 function detail(uid){const c=lastPack.find(x=>x.uid===uid)||[...permanentCards(),...(s.utLoans||[])].find(x=>x.uid===uid);const m=document.getElementById('modal');if(!c||!m)return;
  const p=P[c.id]||{},rar=ORDER.includes(c.rarity)?c.rarity:'BRONZE',st=p.stats,age=(()=>{try{const a=E.playerAge?.(p,s);return Number.isFinite(a)&&a>=0?Math.floor(a):null}catch(e){return null}})();
  const inSquad=Object.values(s.squad||{}).includes(uid),fmt=(v,d=1)=>Number.isFinite(v)?v.toFixed(d):'—';
  m.innerHTML=`<div class="ut-sheet" role="document"><div class="row">${card(c)}<div class="ut-sheet-id"><h2>${h(p.name||c.id)}</h2><p>${h(role(c.role))} · ${RLABEL[rar]} · nota da carta <b>${c.rating}</b> <em class="muted">(simulada)</em></p>
   <p>${h(p.team?team(p.team):'Sem clube nos dados')} · ${h(p.country||'País não informado')}${age!=null?' · '+age+' anos':''}</p><p>${inSquad?'No seu squad':'Fora do squad'}</p></div><span class="spacer"></span>${btn('Fechar','close')}</div>
   ${st?`<h3>Desempenho real recente</h3><p class="ut-stats"><span>KDA ${fmt(st.kda,2)}</span><span>CS/min ${fmt(st.csm)}</span><span>Ouro/min ${fmt(st.gpm,0)}</span><span>Dano/min ${fmt(st.dpm,0)}</span><span>${st.games??'—'} jogos</span></p><small class="muted">Estatísticas reais (Leaguepedia, CC BY-SA). A nota da carta é uma simulação do jogo.</small>`:'<p class="muted">Sem estatísticas reais recentes nos dados.</p>'}</div>`;
  // attributes by lane with the source of the rating (ut-visual-cartas): the NEXUS heuristic from real stats,
  // normalised against the same position; shown with confidence and sample size, labelled as simulated
  const ev=(()=>{try{return window.NexusRatings?.model?.evaluate({...p,role:c.role,originalRole:p.originalRole||c.role})}catch(e){return null}})();
  if(ev&&Array.isArray(ev.attributes))m.querySelector('.ut-sheet')?.insertAdjacentHTML('beforeend',`<h3>Atributos por posição <em class="muted">(estimativa do jogo)</em></h3><p class="ut-attrs">${ev.attributes.map(([k,v])=>`<span><small>${h(k)}</small><b>${v}</b></span>`).join('')}</p><small class="muted">Fonte da nota: estatísticas reais comparadas com jogadores da mesma posição (${h(role(c.role))}) · amostra de ${ev.games} jogos · confiança ${ev.confidence}%. Não é medição oficial nem certeza da habilidade real.</small>`);
  // comparison (ut-visual-cartas): mark one card, open another and compare side by side
  const other=cmp&&cmp!==uid?permanentCards().find(x=>x.uid===cmp)||lastPack.find(x=>x.uid===cmp):null;
  m.querySelector('.ut-sheet-id')?.insertAdjacentHTML('beforeend',`<p class="ut-cmpbar">${btn(cmp===uid?'Marcada para comparar':'Marcar para comparar','utcmp',uid,cmp===uid?'ghost':'')}${other?btn('Comparar com '+(P[other.id]?.name||other.id),'utcmpgo',uid,'primary'):''}</p>`);
  if(!m.open)m.showModal();m.querySelector('[data-a="close"]')?.focus()}
 // rows of a two-card comparison: card values and real recent stats; the better side is marked, missing data stays '—'
 function compareRows(a,b){const pa=P[a.id]||{},pb=P[b.id]||{},sa=pa.stats||{},sb=pb.stats||{};
  const rows=[['Nota da carta (simulada)',a.rating,b.rating,0],['Raridade',RANK[a.rarity]||0,RANK[b.rarity]||0,0,x=>RLABEL[ORDER[5-x]]||'—'],['KDA',sa.kda,sb.kda,2],['CS/min',sa.csm,sb.csm,1],['Ouro/min',sa.gpm,sb.gpm,0],['Dano/min',sa.dpm,sb.dpm,0],['Jogos na amostra',sa.games,sb.games,0]];
  return rows.map(([k,x,y,d,f])=>{const ok=v=>Number.isFinite(v),fx=v=>ok(v)?(f?f(v):v.toFixed(d)):'—';return {k,a:fx(x),b:fx(y),best:ok(x)&&ok(y)&&x!==y?(x>y?'a':'b'):null}})}
 function compare(ua,ub){const all=[...permanentCards(),...lastPack],a=all.find(x=>x.uid===ua),b=all.find(x=>x.uid===ub),m=document.getElementById('modal');if(!a||!b||!m)return;
  const rows=compareRows(a,b),same=a.role===b.role?'':`<p class="muted">Posições diferentes (${h(role(a.role))} × ${h(role(b.role))}): compare com cautela.</p>`;
  m.innerHTML=`<div class="ut-sheet ut-cmp" role="document"><div class="row">${card(a)}<span class="spacer"></span>${card(b)}</div>${same}
   <table class="ut-cmpt"><thead><tr><th>${h(P[a.id]?.name||a.id)}</th><th></th><th>${h(P[b.id]?.name||b.id)}</th></tr></thead><tbody>${rows.map(r=>`<tr><td class="${r.best==='a'?'best':''}">${r.a}</td><th>${h(r.k)}</th><td class="${r.best==='b'?'best':''}">${r.b}</td></tr>`).join('')}</tbody></table>
   <small class="muted">Estatísticas reais (Leaguepedia, CC BY-SA) quando existem; a nota da carta é simulada. Destaque = valor maior.</small><p>${btn('Fechar','close')}</p></div>`;
  if(!m.open)m.showModal();m.querySelector('[data-a="close"]')?.focus()}
 document.addEventListener('click',e=>{const b=e.target.closest('[data-a]');if(!b)return;const a=b.dataset.a,id=b.dataset.id;
  if(a==='pack'&&page==='cards'){e.stopImmediatePropagation();tab='lobby';if(utBusy)return;utBusy=true;const tok=traceTok();
   // pack spends coins and grants cards: same economic transaction (Web Lock required) as recovery/recycle
   (async()=>{try{const {x,persisted}=await utTransact(d=>E.pack(d));
    traceDone(tok,persisted,x,'insufficient-coins');
    if(!persisted)toast(x?.error||'Falha ao salvar: pacote não foi aberto');
    else if(x)lastPack=x;else toast('Moedas insuficientes')}
   finally{utBusy=false;render()}})();return}
  if(!/^ut/.test(a))return;e.stopImmediatePropagation();
  if(a==='utab'){tab=id;lastPack.length=0;pick=tab==='squad'?pick:null}
  else if(a==='utclose'){lastPack.length=0}
  else if(a==='utreveal'){if(revealed.has(id)){detail(id);return}// 7389329074: a revealed card opens its sheet; nothing is drawn, charged or changed
   revealed.add(id);b.classList.add('open');b.setAttribute('aria-label','Ver ficha da carta');if(lastPack.every(c=>revealed.has(c.uid)))render();return}
  else if(a==='utdetail'){detail(id);return}
  else if(a==='utcmp'){cmp=id;toast('Carta marcada: abra outra para comparar');detail(id);return}
  else if(a==='utcmpgo'){compare(cmp,id);return}
  else if(a==='utrevealall'){for(const c of lastPack)revealed.add(c.uid)}
  else if(a==='utpick'){pick=id}
  else if(a==='utrole'){fRole=id;cPage=0}
  else if(a==='utrar'){fRar=id;cPage=0}
  else if(a==='utpage'){cPage=Number(id)||0}
  else if(a==='utcomplete'||a==='utrecovery'){if(utBusy)return;utBusy=true;const tok=traceTok();
   // render() saves: defer it until persistence settles, or it would write the pre-rollback state again
   (async()=>{try{const {x,persisted}=await utTransact(d=>a==='utcomplete'?window.DomUtCup?.completeSquad(d):window.DomUtCup?.recovery(d));
    traceDone(tok,persisted,a==='utcomplete'?(x?.complete?x:{error:1}):x);
    if(!persisted)toast(x?.error||(a==='utcomplete'?'Falha ao salvar: elenco não foi alterado':'Falha ao salvar: recuperação não foi creditada'));
    else if(a==='utcomplete'){toast(x?.complete?(()=>{const lr=R.filter(r=>(s.utLoans||[]).some(c=>c.uid===s.squad?.[r]));return lr.length?`Elenco completado: empréstimo 65 em ${lr.map(r=>role(r)).join(', ')}`:'Elenco completado gratuitamente'})():'Não foi possível completar o elenco')}
    else{toast(x?.error||`Recuperação: ${x.win?'vitória':'derrota'} ${x.kills}×${x.enemy} · +${x.reward} moedas${x.granted?.length?` · carta permanente: ${x.granted.map(r=>role(r)).join(', ')}`:''}`)}}
   finally{utBusy=false;render()}})();return}
  else if(a==='utauto'){if(utBusy)return;utBusy=true;const tok=traceTok();
   (async()=>{try{const {x,persisted}=await utTransact(d=>{d.squad=d.squad||{};const cards=(d.cards||[]).filter(c=>c&&!c.loan);
     for(const r of R){const c=cards.filter(x=>x.role===r).sort((x,y)=>y.rating-x.rating||RANK[y.rarity]-RANK[x.rarity])[0];if(c)d.squad[r]=c.uid}
     return {}},{economic:false});traceDone(tok,persisted,x);toast(persisted?'Melhores cartas escaladas':'Falha ao salvar: escalação não foi gravada')}finally{utBusy=false;render()}})();return}
  render();
 },true);
 window.DomUT={compareRows,tab:()=>tab,revealedAll:()=>lastPack.every(c=>revealed.has(c.uid)),transact:utTransact};
})();

// offline cup actions (capture phase, own handler)
document.addEventListener('click',e=>{const b=e.target.closest&&e.target.closest('[data-a="dcup"],[data-a="dcupwatch"],[data-a="dcupreveal"],[data-a="dcupreplay"],[data-a="dcupnew"],[data-a="drecprep"],[data-a="drecgo"],[data-a="drecno"]');if(!b||!window.DomUtCup)return;
 e.preventDefault();e.stopImmediatePropagation();
 const a=b.dataset.a,tok=window.NexusTrace?.lastToken?.()||null;
 const done2=(persisted,x)=>{if(tok)window.NexusTrace?.confirmOutcome?.(tok,persisted&&x&&!x.error?'ok':'error',persisted&&x&&!x.error?'none':'unknown')};
 if(a==='drecprep'||a==='drecno'){window.__dRecPrep=a==='drecprep'?b.dataset.id:null;if(typeof render==='function')render();return}
 if(a==='drecgo'){(async()=>{const {x,persisted}=await window.DomUT.transact(d=>DomUtCup.recycle(d,b.dataset.id));done2(persisted,x);window.__dRecPrep=null;
   toast(!persisted?(x?.error||'Falha ao salvar: reciclagem não foi creditada'):x.error||`${x.recycled} carta(s) reciclada(s) · +${x.coins} moedas`);
   if(typeof render==='function')render()})();return}
 const done=()=>{if(typeof render==='function')render()};// persistence already confirmed inside utTransact
 const shown=r=>toast(`${r.name}: ${r.win?'vitória':'derrota'} ${r.kills}×${r.enemy} · +${r.reward} moedas${r.champion?' · CAMPEÃO!':''}`);
 const reveal=async()=>{const {x:r,persisted}=await window.DomUT.transact(d=>DomUtCup.reveal(d));done2(persisted,r);
  if(!persisted)toast(r?.error||'Falha ao salvar: resultado não foi creditado');else if(!r.error&&!r.already)shown(r);done();return r};
 // the DOM Arena plays the real engine report; its end (or 'pular') reveals and pays once
 const watch=x=>{if(x.error){toast(x.error);done();return}
  const g=x.game,ok=window.NexusArena?.openExternal({day:'copa',opponent:'IA',label:`COPA UT · ${x.name} · contra IA de dificuldade sintética ${x.rivalOvr}`,backLabel:'Voltar ao Ultimate Team',backPage:'cards',
   win:g.win,kills:g.kills,enemy:g.enemy,minutes:g.minutes,report:g.report,draft:g.draft,onEnd:x.pending===false?null:()=>{reveal()}});
  if(!ok){toast('DOM Arena indisponível: resultado revelado aqui.');if(x.pending!==false)reveal();else done();return}
  page='arena';if(typeof render==='function')render()};
 if(a==='dcup'){(async()=>{const {x,persisted}=await window.DomUT.transact(d=>DomUtCup.start(d));done2(persisted,x);
   if(!persisted){toast(x?.error||'Falha ao salvar: copa não foi iniciada');if(typeof render==='function')render();return}watch(x)})();return}
 if(a==='dcupwatch'){watch(DomUtCup.replay(s));return}
 if(a==='dcupreplay'){watch({...DomUtCup.replay(s,b.dataset.id),pending:false});return}
 if(a==='dcupreveal'){reveal();return}
 (async()=>{const {x:r,persisted}=await window.DomUT.transact(d=>DomUtCup.next(d));done2(persisted,r);
  if(!persisted)toast(r?.error||'Falha ao salvar: copa não foi alterada');else if(r.error)toast(r.error);
  if(typeof render==='function')render()})()},true);

// ut-live-battle: "Batalha contra IA" plays the real engine report in the DOM Arena (it used to show only a toast).
// The match is simulated once by the engine, exactly as before; the Arena only shows it, and the result is announced
// when the replay ends or is skipped. Without the Arena, the previous toast stays.
document.addEventListener('click',async e=>{const b=e.target.closest&&e.target.closest('[data-a="cardplay"]');if(!b||typeof E==='undefined'||!window.DomUT)return;
 e.preventDefault();e.stopImmediatePropagation();
 if(window.__utCardBusy)return;window.__utCardBusy=true;const tok=window.NexusTrace?.lastToken?.()||null;
 try{
  // Battle Gate (battle-gate.js): cobertura do elenco próprio ANTES da batalha. O cardplay legado
  // não tem draft inimigo nem executor COL na UI — o gate só anuncia o fallback explícito e
  // registra no trace; não simula nada e não substitui campeão. A partida continua sendo uma só:
  // a da transação abaixo, com o resultado do motor legado.
  try{
   if(window.DomBattleGate){
    const taken=new Set(),roster=[];
    for(const r of R){const c=(s.cards||[]).find(x=>x.uid===s.squad?.[r]);if(!c)continue;
     const champ=window.DomBattleGate.signatureChampion(P[c.id],E.D&&E.D.champions,r,taken);if(champ)taken.add(champ);
     roster.push({side:'blue',role:r,playerId:r,championId:champ||'',overall:c.rating})}
    window.DomBattleGate.announce(window.DomBattleGate.check({mode:'ut-offline',page:'cards',matchId:'ut-'+(s.day||1),seed:Number.isInteger(s.day)?s.day:1,roster,partial:true,E}));
   }
  }catch(err){}
  // cardplay pays coins: simulate on the transaction draft (Web Lock required), never mutate s directly
  const {x:r,persisted}=await window.DomUT.transact(d=>E.simulate(d,true));
  if(tok)window.NexusTrace?.confirmOutcome?.(tok,persisted&&r&&!r.error?'ok':'error',persisted&&r&&!r.error?'none':'unknown');
  if(!persisted){toast(r?.error||'Falha ao salvar a batalha');if(typeof render==='function')render();return}
  if(r.error){toast(r.error);if(typeof render==='function')render();return}
  const say=()=>toast((r.win?'Vitória':'Derrota')+' · '+r.kills+' : '+r.enemy);
  const ok=window.NexusArena?.openExternal({day:'ut',opponent:'IA',label:'ULTIMATE TEAM · batalha contra IA (amistoso offline)',backLabel:'Voltar ao Ultimate Team',backPage:'cards',
   win:r.win,kills:r.kills,enemy:r.enemy,minutes:r.minutes,report:r.report,draft:r.draft||null,onEnd:say});
  if(!ok){say();if(typeof render==='function')render();return}
  page='arena';if(typeof render==='function')render();
 }finally{window.__utCardBusy=false}
},true);
