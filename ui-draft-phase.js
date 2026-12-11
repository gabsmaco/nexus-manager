/* NEXUS — broadcast-style alternating draft. Original UI module, registered via window.NEXUS_VIEWS.
   Player photos: authorized project archive. Champion art: champion-art.js (Data Dragon, browser-loaded). */
(function(){
 'use strict';
 if(!E.phaseStart)return;
 const views=window.NEXUS_VIEWS=window.NEXUS_VIEWS||{};
 nav.splice(nav.findIndex(x=>x[0]==='league'),0,['pickban','⚔  Partida']);
 {const k=nav.findIndex(x=>x[0]==='draft');if(k>=0)nav.splice(k,1)}
 const baseGo=go;go=function(p){return baseGo(p==='draft'?'pickban':p)};
 if(page==='draft')page='pickban';
 const ROLE_NAMES={top:'Topo',jungle:'Selva',mid:'Meio',adc:'Atirador',sup:'Suporte'};
 const STYLE={agressivo:'Agressivo',seguro:'Seguro',equilibrado:'Equilibrado'};
 const STEP_SECONDS=30;
 E.phasePaced=true;
 let searchTimer=0,roleSel=null,roleFilter='all',search='',timerOn=true,deadline=0,timerStep=-1,timerHandle=null;
 // Match flow: {key,stage:'live'|'post'} for the match just played from this screen. Old matches are replays only.
 // Persisted in the save as s.matchFlow so leaving, reloading or importing resumes the same step. Tolerant of old
 // saves (absent) and corrupted values (dropped). The match result itself lives in s.history and is written once.
 let flow=null,busy=false;
 const loadFlow=()=>{const f=s&&s.matchFlow;return f&&typeof f==='object'&&typeof f.key==='string'&&f.key&&(f.stage==='live'||f.stage==='post')?{key:f.key,stage:f.stage}:null};
 const storeFlow=()=>{const before=JSON.stringify(s.matchFlow??null),next=flow?{key:flow.key,stage:flow.stage}:null;
  if(next)s.matchFlow=next;else delete s.matchFlow;if(before!==JSON.stringify(next))try{save()}catch(e){}};
 const STEPS=['Pré-jogo','Draft','Partida','Pós-jogo'];
 const steps=n=>`<ol class="mf-steps" aria-label="Etapas da partida">${STEPS.map((x,k)=>`<li class="${k<n?'done':k===n?'on':''}">${k<n?(window.NexusIcons?.svg('check',{label:'concluída'})||''):k+1} ${x}</li>`).join('')}</ol>`;
 const champ=k=>D.champions.find(c=>c.key===k);
 const icon=k=>window.NexusChampionIcon?.(k);
 const splash=k=>window.NexusChampionSplash?.(k);
 const por=(k,cls='')=>{const u=icon(k);return `<span class="bd-por ${cls}">${u?`<img src="${h(u)}" alt="" loading="lazy" data-err="rm">`:''}<b>${h((champ(k)?.name||k||'?').slice(0,2))}</b></span>`};
 // one portrait for every screen (Bloco A, MSG-102): the shared avatar() carries the club kit over the photo, so the draft shows the same shirt as Central and Elenco
 const photo=p=>p?.photo&&typeof avatar==='function'?`<span class="bd-photo bd-kit">${avatar(p)}</span>`:p?.photo?`<img class="bd-photo" src="${h(p.photo)}" alt="" data-fb="bd-photo bd-nophoto" data-i="${h((p?.name||'?').slice(0,1))}" data-err="pf">`:`<span class="bd-photo bd-nophoto" title="Sem retrato autorizado">${h((p?.name||'?').slice(0,1))}</span>`;
 const crest=id=>T[id]?.logo?`<img class="bd-crest" src="${h(T[id].logo)}" alt="">`:`<span class="bd-crest">${h((T[id]?.name||'?').slice(0,3).toUpperCase())}</span>`;

 /* ---------- Last match (grades) ---------- */
 function lastMatch(){
  const r=s.history.find(x=>!x.card&&x.report?.grades);if(!r)return '';
  const g=r.report.grades,b=r.report.buffs||[];
  const side=(i,title)=>`<div><div class="eyebrow">${title}</div>${g[i].map(p=>`<div class="nx-grade" style="--g:${Math.max(0,Math.min(100,p.grade*10))}%"><span>${role(p.role)}</span><b>${h(p.name)}</b><small>${h(champ(p.champion)?.name||p.champion)} · ${STYLE[p.style]||''}</small><em class="${p.grade>=7.5?'hi':p.grade<5.5?'lo':''}">${p.grade.toFixed(1)}</em></div>`).join('')}</div>`;
  const obj=i=>[b[i]?.soul?'alma do dragão':'',b[i]?.elders?b[i].elders+'× Ancião':''].filter(Boolean).join(' · ');
  return `<section class="panel nx-last"><div class="row"><h3>Última partida · ${r.win?'Vitória':'Derrota'} ${r.kills} × ${r.enemy} contra ${h(r.opponent)}</h3><span class="spacer"></span>${window.NEXUS_VIEWS.arena&&r.report.feed?btn('Replay da partida (já disputada)','go','arena'):''}<span class="tag lime">MVP ${h(r.report.mvp)} · ${Number(r.report.mvpGrade).toFixed(1)}</span></div>
   <small class="muted">${r.minutes} min${obj(0)?' · Azul: '+obj(0):''}${obj(1)?' · Vermelho: '+obj(1):''} · notas simuladas de 0 a 10 (incluem um pequeno ajuste pelo resultado da partida)</small><div class="nx-grades">${side(0,team(s.team))}${side(1,h(r.opponent))}</div></section>`;
 }

 /* ---------- Series context ---------- */
 function series(){
  const q=E.seasonInfo?.(s);const m=q?.playoffs?.series?.find(x=>!x.winner&&[x.a,x.b].includes(s.team));
  if(m){const me=m.a===s.team;return {label:`${m.stage==='final'?'Grande final':'Semifinal'} · MD${m.bestOf}`,score:me?[m.scoreA,m.scoreB]:[m.scoreB,m.scoreA],bestOf:m.bestOf}}
  return {label:q?`Temporada ${q.number} · Rodada ${q.round}/${q.total} · MD1`:'Amistoso · MD1',score:null,bestOf:1};
 }

 /* ---------- Views ---------- */
 function lobby(){
  const opp=E.next(s),sr=series(),lineup=Object.fromEntries(E.lineup(s)),enemy=E.draftTools?.enemyPlayers?.(s)||{};
  const card=(p,r)=>`<div class="bd-lcard">${photo(p)}<div><small>${ROLE_NAMES[r]}</small><b>${h(p?.name||'Vaga')}</b></div></div>`;
  return `<section class="bd-shell bd-lobby"><div class="bd-top">${crest(s.team)}<div class="bd-tname blue">${team(s.team)}</div>
   <div class="bd-center-top"><div class="bd-series">${h(sr.label)}</div>${sr.score?`<div class="bd-sscore"><span class="blue">${sr.score[0]}</span>–<span class="red">${sr.score[1]}</span></div>`:'<div class="bd-vs">VS</div>'}${s.fearless?`<div class="bd-fearless">FEARLESS · ${(s.used||[]).length} bloqueados</div>`:''}</div>
   <div class="bd-tname red">${h(opp?.name||'Adversário')}</div>${crest(opp?.id)}</div>
   <div class="bd-lobbygrid"><div>${R.map(r=>card(lineup[r],r)).join('')}</div>
    <div class="bd-start"><div class="bd-duel" aria-hidden="true">${crest(s.team)}<span>VS</span>${crest(opp?.id)}</div><h2>Draft de torneio</h2><p>3 bans por lado, picks 1-2-2-1, mais 2 bans e os 4 últimos picks. A IA responde a cada escolha. Você tem ${STEP_SECONDS} s por decisão; ao zerar, o treinador escolhe por você.</p>
     <div class="actions">${btn('Lado azul','pbstart','blue','primary')}${btn('Lado vermelho','pbstart','red')}${btn('Modo rápido: draft automático e simular','pbquick','blue','ghost')}</div><p class="muted" id="pbSideNote">O lado vermelho muda só a ordem de bans e picks (a IA escolhe primeiro). Na DOM Arena e no relatório, o seu time continua aparecendo em azul.</p>${E.lineup(s).length<5?'<p class="muted">Complete as cinco posições no Elenco antes do draft.</p>':''}</div>
    <div>${R.map(r=>card(enemy[r]&&!String(enemy[r].id).startsWith('ai-')?{...enemy[r],photo:P[enemy[r].id]?.photo}:enemy[r],r)).join('')}</div></div></section>`+lastMatch();
 }
 function teamColumn(i,side){
  const mine=side===i.side,picks=i.picks[side],next=!i.done&&i.turn===side&&i.type==='pick';
  if(mine){const lineup=Object.fromEntries(E.lineup(s));
   return R.map(r=>{const p=picks.find(x=>x.role===r),pl=lineup[r],active=next&&roleSel===r&&!p;
    return `<div class="bd-slot ${side} ${p?'locked':''} ${active?'active':''}" style="${p&&splash(p.key)?`--splash:url('${h(splash(p.key))}')`:''}">${photo(pl)}<div class="bd-sinfo"><small>${ROLE_NAMES[r]}</small><b>${h(pl?.name||'Vaga')}</b><em>${p?h(champ(p.key)?.name):active?'Escolhendo…':''}</em></div></div>`}).join('');}
  const enemy=E.draftTools?.enemyPlayers?.(s)||{};
  // Opponent starters are public information: photos and names are shown from the start. Which champion
  // each of them will play stays hidden until the draft ends (pick slots below).
  const known=R.map(r=>enemy[r]).filter(Boolean).map(pl=>P[pl.id]?{...pl,photo:P[pl.id].photo}:pl);
  const strip=known.length&&!i.done?`<div class="bd-roster" aria-label="Titulares adversários">${known.map(pl=>`<span title="${h(pl.name)}">${photo(pl)}<b>${h(pl.name)}</b></span>`).join('')}</div>`:'';
  return strip+[0,1,2,3,4].map(n=>{const p=picks[n],pl=p&&i.done?enemy[p.role]:null,ph=pl&&P[pl.id]?{...pl,photo:P[pl.id].photo}:pl,active=next&&picks.length===n;
   return `<div class="bd-slot ${side} ${p?'locked':''} ${active?'active':''}" style="${p&&splash(p.key)?`--splash:url('${h(splash(p.key))}')`:''}">${i.done&&ph?photo(ph):`<span class="bd-photo bd-nophoto">${n+1}</span>`}<div class="bd-sinfo"><small>${p&&i.done?ROLE_NAMES[p.role]:'Pick '+(n+1)}</small><b>${h(i.done&&pl?pl.name:p?'Posição oculta':active?'Escolhendo…':'—')}</b><em>${p?h(champ(p.key)?.name):''}</em></div></div>`}).join('');
 }
 function bans(i,side){return `<div class="bd-banrow ${side}">${[0,1,2,3,4].map(n=>{const k=i.bans[side][n];return `<span class="bd-ban ${k?'on':''}">${k?por(k):''}</span>`}).join('')}</div>`}
 function analysisHtml(key){
  const a=E.phaseAnalyze(s,key);if(!a)return '<p class="muted">Passe o mouse sobre um campeão para ver counters e sinergias com este draft.</p>';
  const c=champ(key),tr=a.traits,top=Object.entries(tr).sort((x,y)=>y[1]-x[1]).slice(0,3).map(([k])=>k);
  return `<div class="bd-an-head">${por(key,'lg')}<div><b>${h(c.name)}</b><small>${a.roles.map(r=>ROLE_NAMES[r]).join(' / ')} · dano ${h(a.dmg||'misto')} · ${h(top.join(', '))}</small></div></div>
   <div class="bd-an-cols"><div><small>Contra os picks adversários</small>${a.vs.length?a.vs.map(v=>`<p>${h(champ(v.key)?.name)} ${v.edge===null?'<span class="muted">outra rota</span>':`<b class="${v.edge>.4?'up':v.edge<-.4?'down':''}">${v.edge>0?'+':''}${v.edge.toFixed(1)}</b>`}</p>`).join(''):'<p class="muted">ainda sem picks</p>'}</div>
   <div><small>Com os seus picks</small>${a.with.length?a.with.map(w=>`<p>${h(champ(w.key)?.name)} <b class="${w.synergy>.15?'up':''}">${w.synergy.toFixed(2)}</b></p>`).join(''):'<p class="muted">ainda sem picks</p>'}</div></div>`;
 }
 function board(i){
  const sr=series(),opp=E.next(s),recs=i.yourTurn?E.phaseRecommend(s,3):[],sug=recs[0]||null;
  // On every new step the selected role follows the top recommendation, so the highlighted tile is visible.
  if(i.type==='pick'&&i.yourTurn&&(board.step!==i.step||!roleSel||!i.openRoles.includes(roleSel)))roleSel=sug?.role||i.openRoles[0];
  board.step=i.step;
  const avail=new Set(i.available),q=search.toLowerCase(),used=new Set(s.fearless?s.used||[]:[]),taken=new Set([...i.bans.blue,...i.bans.red,...i.picks.blue.map(p=>p.key),...i.picks.red.map(p=>p.key)]);
  const filterRole=i.type==='pick'&&i.yourTurn?roleSel:roleFilter==='all'?null:roleFilter;
  const grid=D.champions.filter(c=>(!filterRole||c.roles.includes(filterRole))&&(!q||c.name.toLowerCase().includes(q))).sort((a,b)=>a.name.localeCompare(b.name)).map(c=>{
   const ok=avail.has(c.key),why=taken.has(c.key)?'escolhido ou banido':used.has(c.key)?'Fearless':'';
   return `<button class="nx-tile bd-tile ${sug?.key===c.key?'sug':''} ${ok?'':'off'}" data-a="pbpick" data-id="${h(c.key)}" ${i.yourTurn&&ok?'':'disabled'} title="${h(c.name+(why?' · '+why:''))}">${por(c.key)}<span>${h(c.name)}</span></button>`}).join('');
  const label=i.done?'DRAFT CONCLUÍDO':`${i.type==='ban'?'BAN':'PICK'} · ${i.turn==='blue'?'AZUL':'VERMELHO'}`;
  const tabs=i.type==='pick'&&i.yourTurn?i.openRoles.map(r=>btn(ROLE_NAMES[r],'pbrole',r,r===roleSel?'primary':'')).join(''):['all',...R].map(r=>btn(r==='all'?'Todas':ROLE_NAMES[r],'pbfilter',r,r===roleFilter?'primary':'')).join('');
  return `<section class="bd-shell">
   <div class="bd-top">${crest(i.side==='blue'?s.team:opp?.id)}<div class="bd-tname blue">${i.side==='blue'?team(s.team):h(opp?.name||'Adversário')}</div>
    <div class="bd-center-top"><div class="bd-series">${h(sr.label)}${sr.score?` · <span class="blue">${sr.score[0]}</span>–<span class="red">${sr.score[1]}</span>`:''}${s.fearless?' · FEARLESS':''}</div>
     <div class="bd-phase ${i.turn||''}" data-turn="${i.done?'done':i.yourTurn?'you':'ai'}">${label}</div>
     <div class="bd-timer ${i.yourTurn&&timerOn?'':'idle'}"><svg viewBox="0 0 36 36"><circle cx="18" cy="18" r="15.5"/><circle id="bdTimerArc" cx="18" cy="18" r="15.5" style="stroke-dasharray:97.4;stroke-dashoffset:0"/></svg><b id="bdTimer">${i.yourTurn&&timerOn?STEP_SECONDS:'—'}</b></div>
     <div class="bd-progress"><div style="width:${i.step/i.total*100}%"></div></div></div>
    <div class="bd-tname red">${i.side==='red'?team(s.team):h(opp?.name||'Adversário')}</div>${crest(i.side==='red'?s.team:opp?.id)}</div>
   <div class="bd-bans">${bans(i,'blue')}<small>BANS</small>${bans(i,'red')}</div>
   <div class="bd-main"><div class="bd-team">${teamColumn(i,'blue')}</div>
    <div class="bd-center">${i.done?`<div class="bd-done"><h2>Composições travadas</h2><p>Agora é com os jogadores.</p><div class="actions">${btn('▶ Jogar na DOM Arena','pbarena','','primary')}${btn('Simular sem assistir','play')}${btn('Cancelar draft','pbcancel')}</div></div>`:
     `<div class="bd-tools"><div class="bd-tabs">${tabs}</div><input id="pbsearch" placeholder="Buscar campeão" value="${h(search)}"></div><div class="nx-tiles bd-grid">${grid||'<p class="muted">Nenhum campeão com esse filtro.</p>'}</div>`}</div>
    <div class="bd-team">${teamColumn(i,'red')}</div></div>
   ${i.done?'':`<div class="bd-bottom"><div class="bd-box"><div class="eyebrow">RECOMENDAÇÕES DO TREINADOR</div>${i.yourTurn?recs.map(r=>`<div class="bd-rec">${por(r.key)}<div><b>${h(champ(r.key)?.name)}${r.role?` <small>${ROLE_NAMES[r.role]}</small>`:''}</b><small>${h(r.reasons.join(' · '))}</small></div>${btn(i.type==='ban'?'Banir':'Escolher','pbrec',r.key+(r.role?'|'+r.role:''))}</div>`).join(''):'<p class="muted">Adversário decidindo…</p>'}
     <div class="actions">${i.aiTurn?btn('Pular espera','pbskip'):''}${btn('Completar automaticamente','pbauto')}${btn(timerOn?'Pausar cronômetro':'Ligar cronômetro','pbtimer')}${btn('Cancelar draft','pbcancel')}</div></div>
    <div class="bd-box" id="bdAnalysis">${analysisHtml(sug?.key)}</div><div class="bd-box bd-scout" id="bdScout">${scoutHtml(i)}</div>
    <div class="bd-box bd-hist"><div class="eyebrow">HISTÓRICO DE ESCOLHAS</div>${i.log.slice().reverse().map(x=>`<p><em>${x.step+1}</em> ${x.side==='blue'?'<span class="blue">Azul</span>':'<span class="red">Vermelho</span>'} ${x.type==='ban'?'bane':'escolhe'} <b>${h(champ(x.key)?.name)}</b>${x.role?` · ${ROLE_NAMES[x.role]}`:''}</p>`).join('')||'<p class="muted">Nenhuma escolha ainda.</p>'}</div></div>`}
  </section>`+(i.done?lastMatch():'');
 }
 // the live match plays only in the DOM Arena (owner 7439052752): this screen never draws a second copy of it
 function liveView(){return steps(2)+`<section class="panel mf-live"><div class="eyebrow">Ao vivo</div><h2>A partida está acontecendo na DOM Arena</h2>
   <div class="actions">${btn('Assistir na DOM Arena','go','arena','primary')}${btn('Pular para o pós-jogo','mfpost')}</div></section>`}
 // "Por que perdi?" (plan 095-B): 2-3 sentences from the match numbers; hidden when the report is missing
 function whyBox(r){try{const o=window.NexusWhy&&window.NexusWhy.explain(r,s.team);if(!o)return '';
  return `<div class="mf-why" role="region" aria-label="${h(o.title)}"><h3>${h(o.title)}</h3><ul>${o.lines.map(l=>`<li>${h(l)}</li>`).join('')}</ul>${o.tip?`<p class="mf-tip"><b>O que mudar:</b> ${h(o.tip)}</p>`:''}<small class="muted">${h(o.note)}</small></div>`}catch(e){return ''}}
 function postView(){const r=s.history.find(x=>!x.card);if(!r)return lobby();
  return steps(3)+`<section class="panel mf-post ${r.win?'win':'lose'}"><div class="eyebrow">Pós-jogo</div><h2>${r.win?'Vitória':'Derrota'} · ${r.kills} × ${r.enemy}</h2><p class="muted">${team(s.team)} contra ${h(r.opponent)} · ${r.minutes} min</p>${whyBox(r)}
   <div class="actions">${btn('Próxima partida','mfnext','','primary')}${window.NexusArena&&r.report?.feed?btn('Rever esta partida','mfreplay'):''}${btn('Temporada','go','league')}</div></section>`+lastMatch();
 }
 views.pickban=function(){
  const i=E.phaseInfo(s);
  flow=loadFlow();
  if(flow){const r=window.NexusArena?.latest?.();if(!r||window.NexusArena.key(r)!==flow.key)flow=null;
   else{if(flow.stage==='live'&&window.__domArena?.done)flow.stage='post';
    // After a reload the playback state is gone: the live match restarts from its first minute.
    if(flow.stage==='live'&&!window.__domArena)window.NexusArena.live();
    storeFlow();armTimer(null);return flow.stage==='live'?liveView():postView()}}
  storeFlow();
  E.phasePaced=true;armTimer(i);armAI(i);return i?steps(1)+board(i):steps(0)+lobby()};

 /* ---------- Countdown: when it reaches zero the coach locks the top recommendation ---------- */
 function armTimer(i){
  if(!i||i.done||!i.yourTurn||!timerOn){deadline=0;return}
  if(timerStep!==i.step){timerStep=i.step;deadline=Date.now()+STEP_SECONDS*1000}
  if(!timerHandle)timerHandle=setInterval(tick,250);
 }

 /* ---------- Opponent's turn takes its time: ~8 s per ban, ~10 s per pick, with the commission's reading ---------- */
 const AI_WAIT={ban:8000,pick:10000};let aiHandle=0,aiTick=0,aiStep=-1,aiStart=0,aiLast=null;
 const THINK=['Lendo as composições travadas…','Cruzando com os campeões mais jogados de cada jogador…','Avaliando o que sobra para as posições abertas…','Fechando a decisão…'];
 function aiNote(x){if(!x)return '';const c=champ(x.key)?.name||x.key;
  return x.type==='ban'?`${x.side==='blue'?'Azul':'Vermelho'} baniu <b>${h(c)}</b>${x.why&&x.why.player?` · de olho em <b>${h(x.why.player)}</b> (${ROLE_NAMES[x.why.role]||''})`:''}`:`${x.side==='blue'?'Azul':'Vermelho'} escolheu <b>${h(c)}</b>${x.role?` · ${ROLE_NAMES[x.role]}`:''}`}
 function aiRun(){clearTimeout(aiHandle);clearInterval(aiTick);aiHandle=0;aiTick=0;aiStep=-1;
  if(page!=='pickban')return;const x=E.phaseAIStep(s);if(x){aiLast=aiNote(x);toast(aiLast.replace(/<[^>]+>/g,''))}render()}
 function armAI(i){
  if(!i||i.done||!i.aiTurn){clearTimeout(aiHandle);clearInterval(aiTick);aiHandle=0;aiTick=0;aiStep=-1;return}
  if(aiStep===i.step&&aiHandle)return;
  clearTimeout(aiHandle);clearInterval(aiTick);aiStep=i.step;aiStart=Date.now();const ms=AI_WAIT[i.type]||8000;
  aiHandle=setTimeout(aiRun,ms);
  aiTick=setInterval(()=>{const el=document.getElementById('bdThink');if(!el){if(page!=='pickban'){clearInterval(aiTick);aiTick=0}return}
   const e=Date.now()-aiStart,left=Math.max(0,Math.ceil((ms-e)/1000));el.textContent=THINK[Math.min(THINK.length-1,Math.floor(e/ms*THINK.length))]+' '+left+' s'},500);
 }
 function scoutHtml(i){
  const rows=E.phaseScout(s,'foe'),mine=E.phaseScout(s,'own');
  const line=r=>`<p><b>${h(r.player)}</b> <small>${ROLE_NAMES[r.role]||''}</small> ${r.top.length?r.top.map(t=>`<span class="${t.gone?'muted':''}" title="${t.n} jogos${t.wr===null?'':' · '+t.wr+'% vitórias'}">${t.gone?'<s>':''}${h(t.name)}${t.gone?'</s>':''} <small>${t.n}j${t.wr===null?'':' '+t.wr+'%'}</small></span>`).join(' · '):'<span class="muted">sem histórico de campeões</span>'}</p>`;
  return `<div class="eyebrow">COMISSÃO TÉCNICA · ANÁLISE</div>${i.aiTurn?`<p class="bd-think"><b>${i.turn==='blue'?'Azul':'Vermelho'} está decidindo</b> · <span id="bdThink">${THINK[0]}</span></p>`:''}${aiLast?`<p class="bd-last">${aiLast}</p>`:''}
   ${E.phaseComp(s).filter(c=>c.picks).map(c=>`<p class="bd-comp"><b>${c.yours?'Sua composição':'Adversário'}</b> ${[c.damage,c.missing.length?'falta '+c.missing.join(', '):c.picks>=3?'completa':''].filter(Boolean).join(' · ')}</p>`).join('')}
   <small>Mais jogados do adversário (candidatos a ban)</small>${rows.map(line).join('')||'<p class="muted">sem dados</p>'}<small>Os seus jogadores</small>${mine.map(line).join('')}`}
 function tick(){
  const el=document.getElementById('bdTimer');if(!el&&timerHandle&&page!=='pickban'){clearInterval(timerHandle);timerHandle=null}if(!el||!deadline)return;
  const left=Math.max(0,deadline-Date.now()),sec=Math.ceil(left/1000);el.textContent=sec;
  const arc=document.getElementById('bdTimerArc');if(arc)arc.style.strokeDashoffset=String(97.4*(1-left/(STEP_SECONDS*1000)));
  el.parentElement.classList.toggle('low',sec<=8);
  if(left<=0){deadline=0;const r=E.phaseRecommend(s,1)[0];if(r){const i=E.phaseInfo(s);const msg=E.phaseAct(s,r.key,i?.type==='pick'?r.role:undefined);toast(msg||'Tempo esgotado: o treinador escolheu '+(champ(r.key)?.name||r.key));render()}}
 }

 /* ---------- Actions ---------- */
 /* Coach pause in the career match: the match is already in the calendar, so an instruction restores the state from before
   it and plays it again with the same seed plus the instruction (identical until that minute). If ANYTHING else changed in
   the career since then, there is no pause: nothing the player did can be lost. */
function careerCoach(before){
 if(!before)return null;const decisions=[];let stamp=null;
 const print=()=>JSON.stringify(s);setTimeout(()=>{stamp=print()},0);
 const same=()=>stamp!==null&&print()===stamp;
 const restore=x=>{for(const k of Object.keys(s))delete s[k];Object.assign(s,structuredClone(x))};
 return {state:()=>same()?{used:decisions.length,max:2,gap:6,last:decisions.length?decisions[decisions.length-1].t:0,tactic:decisions.length?decisions[decisions.length-1].tactic:before.tactic}:null,
  decide(t,tactic){
   if(!same())return {error:'A carreira mudou depois do início da partida: a ordem não pode mais ser aplicada.'};
   const after=structuredClone(s),next=[...decisions,{t,side:0,tactic}];restore(before);s.coachDecisions=next;
   const h0=s.history.length,res=E.simulate(s);delete s.coachDecisions;
   if(res?.error||s.history.length<=h0){restore(after);return {error:res?.error||'Não foi possível aplicar a ordem.'}}
   decisions.push(next[next.length-1]);save();stamp=print();return {game:true}}}
}
document.addEventListener('click',e=>{
  const b=e.target.closest('[data-a]');if(!b)return;const a=b.dataset.a,id=b.dataset.id;
  if(!['pbstart','pbpick','pbrole','pbauto','pbcancel','pbarena','pbquick','pbfilter','pbrec','pbtimer','pbskip','mfpost','mfnext','mfreplay'].includes(a))return;
  e.stopImmediatePropagation();let msg='';flow=loadFlow();
  if(a==='pbarena'||a==='pbquick'){
   // Only a completed draft starts a match, once: a second click while simulating is ignored.
   if(busy)return;
   if(a==='pbquick'){if(E.lineup(s).length<5){toast('Complete as cinco posições no Elenco antes da partida.');return}if(!E.phaseInfo(s)){flow=null;storeFlow();E.phaseStart(s,id||'blue')}E.phaseAuto(s)}
   const i=E.phaseInfo(s);if(!i||!i.done){toast('Conclua o draft antes de iniciar a partida.');render();return}
   busy=true;try{const h0=s.history.length,before=a==='pbarena'?structuredClone(s):null,res=E.simulate(s);if(res?.error)toast(res.error);else if(s.history.length>h0){save(); /* no result toast: the score is revealed by the match itself */const r=window.NexusArena?.latest?.();
     if(r&&window.NEXUS_VIEWS.arena){flow={key:window.NexusArena.key(r),stage:a==='pbquick'?'post':'live'};if(a==='pbarena'){window.NexusArena.setCoach?.(careerCoach(before));window.NexusArena.live()}else window.NexusArena.setCoach?.(null)}}}finally{busy=false;storeFlow()}
   if(a==='pbquick'&&flow&&page!=='pickban'){go('pickban');return} // quick play from the Central shows the post-game
   if(a==='pbarena'&&flow&&flow.stage==='live'){go('arena');return} // the live match opens in the DOM Arena
   render();return}
  if(a==='mfpost'){if(flow){flow.stage='post';window.NexusArena?.stop()}storeFlow();if(page!=='pickban'){go('pickban');return}render();return}
  if(a==='mfreplay'){if(flow){flow.stage='live';window.NexusArena.live()}storeFlow();go('arena');return}
  if(a==='mfnext'){flow=null;storeFlow();render();return}
  if(a==='pbstart'){flow=null;storeFlow();msg=E.phaseStart(s,id);roleSel=null;search='';timerStep=-1}
  else if(a==='pbpick'){const i=E.phaseInfo(s);msg=E.phaseAct(s,id,i?.type==='pick'?roleSel:undefined);search=''}
  else if(a==='pbrec'){const [k,r]=String(id).split('|');msg=E.phaseAct(s,k,r||undefined);search=''}
  else if(a==='pbrole')roleSel=id;
  else if(a==='pbfilter')roleFilter=id;
  else if(a==='pbskip'){aiRun();return}
  else if(a==='pbtimer'){timerOn=!timerOn;timerStep=-1}
  else if(a==='pbauto')msg=E.phaseAuto(s);
  else if(a==='pbcancel')E.phaseCancel(s);
  if(msg)toast(msg);render();
 },true);
 document.addEventListener('mouseover',e=>{const t=e.target.closest('.bd-tile,.bd-rec');const box=document.getElementById('bdAnalysis');if(!t||!box)return;
  const key=t.classList.contains('bd-rec')?t.querySelector('[data-a="pbrec"]')?.dataset.id?.split('|')[0]:t.dataset.id;if(key&&box.dataset.key!==key){box.dataset.key=key;box.innerHTML=analysisHtml(key)}});
 document.addEventListener('input',e=>{if(e.target.id!=='pbsearch')return;search=e.target.value;const pos=e.target.selectionStart;
  // M9: one render per pause in typing (the screen has ~160 champion buttons), not one per key; focus and caret are restored after it
  clearTimeout(searchTimer);searchTimer=setTimeout(()=>{searchTimer=0;render();const el=document.getElementById('pbsearch');if(el){el.focus();el.setSelectionRange(pos,pos)}},150)});
 render();
})();
