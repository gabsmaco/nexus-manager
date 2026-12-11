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
 // the fight comes first: open the arena with the CHALLENGE's two teams (never the career club); the result card only
 // appears when the match ends there, or when the player asks to see it without watching.
 // two instructions per challenge match, only while it is being watched for the first time
 function coach(scn,cur){const list=()=>cur.coach||[];return {
   state:()=>cur.seen?null:{used:list().length,max:2,gap:6,last:list().length?list()[list().length-1].t:0,tactic:list().length?list()[list().length-1].tactic:tactic},
   decide(t,tac){const next=[...list(),{t,tactic:tac}],r=C.play(scn,{tactic,coach:next});if(r.error)return r;Object.assign(cur,r,{coach:next});
    const d=load(),a=d.attempts[cur.week];if(a){Object.assign(a,{win:r.win,kills:r.kills,enemy:r.enemy});store(d)}
    return {game:{...r,report:{...r.report,teams:[scn.own,scn.opp]}}}}}}
 function watch(){const scn=C.scenario(last.week),cur=last;
  const ok=window.NexusArena?.openExternal({day:'desafio '+cur.week,opponent:scn.opp,label:'DESAFIO SEMANAL · '+cur.week,backLabel:'Voltar ao desafio',backPage:'challenges',coach:cur.seen||replay?null:coach(scn,cur),
   win:cur.win,kills:cur.kills,enemy:cur.enemy,minutes:cur.minutes,report:{...cur.report,teams:[scn.own,scn.opp]},draft:cur.draft,onEnd:()=>{cur.seen=true}});
  if(!ok){cur.seen=true;msg='Replay indisponível agora.';return false}page='arena';return true}
 views.challenges=function(){
  const week=replay?.week||C.weekId(new Date()),scn=C.scenario(week),save=load(),done=save.attempts[week];
  if(scn.error)return `<section class="hero"><h1>Desafio semanal</h1><p>${h(scn.error)}</p></section>`;
  const res=last&&last.week===week?last:null,hidden=!!res&&!res.seen;
  return `<section class="hero ch-hero"><div class="eyebrow">Desafio semanal · ${h(week)}${replay?' · reprodução de código':''}</div><h1>Desafio da semana</h1><p>${h(scn.goal)}</p>
   <p class="muted">O mesmo código gera a mesma partida. Forças e resultado são simulados.</p></section>
   ${msg?`<p class="ch-msg" role="status">${h(msg)}</p>`:''}
   <section class="panel ch-board"><div class="ch-teams">${card(scn,'Você')}<span class="ch-vs">VS</span>${card(scn,'Adversário')}</div>
    <label>Sua tática <select id="chTactic">${C.TACTICS.map(t=>`<option value="${t}" ${t===tactic?'selected':''}>${TACT[t]}</option>`).join('')}</select></label>
    ${btn(replay?'Reproduzir esta partida':'Jogar o desafio','chplay','','primary')}
    ${done&&!replay&&!hidden?`<p class="muted">Sua tentativa desta semana: ${TACT[done.tactic]} · ${done.win?'vitória':'derrota'} ${done.kills} × ${done.enemy}.</p>`:''}</section>
   ${hidden?`<section class="panel ch-pending"><h3>Partida em andamento</h3><p>O resultado aparece quando a luta terminar.</p><div class="actions">${btn('Assistir na DOM Arena','chwatch','','primary')}${btn('Ver resultado sem assistir','chreveal','','ghost')}</div></section>`:res?`<section class="panel ch-result"><h3>${res.win?'Vitória':'Derrota'} · ${res.kills} × ${res.enemy} · ${res.minutes} min</h3>
    <p>Código para reproduzir: <code id="chCode">${h(res.code)}</code></p><div class="actions">${btn('Assistir na DOM Arena','chwatch','','primary')}</div></section>`:''}
   <section class="panel ch-code"><h3>Reproduzir um código</h3><input id="chInput" placeholder="ex.: 1.2026-W49.aggressive" autocomplete="off"> ${btn('Reproduzir','chparse')}${replay?' '+btn('Voltar à semana atual','chnow'):''}</section>`;
 };
 if(typeof nav!=='undefined'&&Array.isArray(nav)&&!nav.some(x=>x[0]==='challenges'))nav.push(['challenges','★  Desafio semanal']);
 document.addEventListener('click',e=>{const b=e.target.closest('[data-a]');if(!b||!/^ch(play|watch|parse|now|reveal)$/.test(b.dataset.a))return;e.stopImmediatePropagation();const a=b.dataset.a;msg='';
  if(a==='chplay'){const week=replay?.week||C.weekId(new Date()),scn=C.scenario(week);tactic=document.getElementById('chTactic')?.value||tactic;
   const r=C.play(scn,{tactic});if(r.error){msg=r.error}else{last={...r,week,code:C.code(scn,tactic)};
    if(!replay){const d=load();if(!d.attempts[week]){d.attempts[week]={tactic,win:r.win,kills:r.kills,enemy:r.enemy};store(d)}}
    if(watch()){render();window.NexusArena.live?.();return}}}
  else if(a==='chwatch'&&last){if(watch()){render();window.NexusArena.live?.();return}}
  else if(a==='chreveal'&&last){last.seen=true}
  else if(a==='chparse'){const p=C.parse(document.getElementById('chInput')?.value);if(p.error)msg=p.error;else{replay={week:p.week};tactic=p.tactic;last=null}}
  else if(a==='chnow'){replay=null;last=null}
  render()},true);
})();
