/* Desafios semanais (queue desafios-semanais): the week's scenario, the tactic choice, the result, a code that replays
   the same match on any machine, and the replay in the DOM Arena. Separate save (NexusChallenges.KEY), never the career;
   no server, no ranking, no prize. The current week comes from the browser clock here, never inside the logic. */
(()=>{
 const C=window.NexusChallenges,views=window.NEXUS_VIEWS=window.NEXUS_VIEWS||{};if(!C||!window.NexusEngine)return;
 const TACT={balanced:'Equilibrada',aggressive:'Agressiva',objectives:'Objetivos',split:'Pressão lateral',scaling:'Escalonamento'};
 const ROLE={top:'Topo',jungle:'Selva',mid:'Meio',adc:'Atirador',sup:'Suporte'};
 const P=id=>window.NexusEngine.P?.[id]||(window.NexusEngine.D.players||[]).find(p=>p.id===id)||null;
 const load=()=>{try{return C.migrate(JSON.parse(localStorage.getItem(C.KEY)||'null'))}catch(e){return C.migrate(null)}};
 const store=d=>{try{localStorage.setItem(C.KEY,JSON.stringify(d))}catch(e){}};
 let tactic='balanced',last=null,msg='',replay=null;
 function card(scn,title){return `<div class="ch-team"><small>${title}</small><b>${h(title==='Você'?scn.own:scn.opp)}</b><ul>${Object.entries(title==='Você'?scn.lineup:scn.oppLineup).map(([r,id])=>`<li><span>${ROLE[r]}</span>${h(P(id)?.name||id)}</li>`).join('')}</ul></div>`}
 views.challenges=function(){
  const week=replay?.week||C.weekId(new Date()),scn=C.scenario(week),save=load(),done=save.attempts[week];
  if(scn.error)return `<section class="hero"><h1>Desafio semanal</h1><p>${h(scn.error)}</p></section>`;
  const res=last&&last.week===week?last:null;
  return `<section class="hero ch-hero"><div class="eyebrow">Desafio semanal · ${h(week)}${replay?' · reprodução de código':''}</div><h1>Desafio da semana</h1><p>${h(scn.goal)}</p>
   <p class="muted">Offline e determinístico: o mesmo código reproduz a mesma partida em qualquer computador. Sem servidor, sem ranking e sem prêmio. Elencos reais; forças e resultado são simulações do jogo.</p></section>
   ${msg?`<p class="ch-msg" role="status">${h(msg)}</p>`:''}
   <section class="panel ch-board"><div class="ch-teams">${card(scn,'Você')}<span class="ch-vs">VS</span>${card(scn,'Adversário')}</div>
    <label>Sua tática <select id="chTactic">${C.TACTICS.map(t=>`<option value="${t}" ${t===tactic?'selected':''}>${TACT[t]}</option>`).join('')}</select></label>
    ${btn(replay?'Reproduzir esta partida':'Jogar o desafio','chplay','','primary')}
    ${done&&!replay?`<p class="muted">Sua tentativa desta semana: ${TACT[done.tactic]} · ${done.win?'vitória':'derrota'} ${done.kills} × ${done.enemy}.</p>`:''}</section>
   ${res?`<section class="panel ch-result"><h3>${res.win?'Vitória':'Derrota'} · ${res.kills} × ${res.enemy} · ${res.minutes} min</h3>
    <p>Código para reproduzir: <code id="chCode">${h(res.code)}</code></p><div class="actions">${btn('Assistir na DOM Arena','chwatch','','primary')}</div></section>`:''}
   <section class="panel ch-code"><h3>Reproduzir um código</h3><input id="chInput" placeholder="ex.: 1.2026-W49.aggressive" autocomplete="off"> ${btn('Reproduzir','chparse')}${replay?' '+btn('Voltar à semana atual','chnow'):''}</section>`;
 };
 if(typeof nav!=='undefined'&&Array.isArray(nav)&&!nav.some(x=>x[0]==='challenges'))nav.push(['challenges','★  Desafio semanal']);
 document.addEventListener('click',e=>{const b=e.target.closest('[data-a]');if(!b||!/^ch(play|watch|parse|now)$/.test(b.dataset.a))return;e.stopImmediatePropagation();const a=b.dataset.a;msg='';
  if(a==='chplay'){const week=replay?.week||C.weekId(new Date()),scn=C.scenario(week);tactic=document.getElementById('chTactic')?.value||tactic;
   const r=C.play(scn,{tactic});if(r.error){msg=r.error}else{last={...r,week,code:C.code(scn,tactic)};
    if(!replay){const d=load();if(!d.attempts[week]){d.attempts[week]={tactic,win:r.win,kills:r.kills,enemy:r.enemy};store(d)}}}}
  else if(a==='chwatch'&&last){const scn=C.scenario(last.week);
   if(!window.NexusArena?.openExternal({day:'desafio '+last.week,opponent:scn.opp,label:'DESAFIO SEMANAL · '+last.week,backLabel:'Voltar ao desafio',backPage:'challenges',win:last.win,kills:last.kills,enemy:last.enemy,minutes:last.minutes,report:last.report,draft:last.draft}))msg='Replay indisponível agora.';else{page='arena'}}
  else if(a==='chparse'){const p=C.parse(document.getElementById('chInput')?.value);if(p.error)msg=p.error;else{replay={week:p.week};tactic=p.tactic;last=null}}
  else if(a==='chnow'){replay=null;last=null}
  render()},true);
})();
