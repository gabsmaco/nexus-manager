/* Staff delegation and long simulation screen. Runs E.advanceStepper one match per tick, so the page stays
   responsive, shows progress, autosaves and can be cancelled at any moment. */
(function(){
 'use strict';
 if(!E.advanceStepper)return;
 const views=window.NEXUS_VIEWS=window.NEXUS_VIEWS||{};
 nav.splice(Math.max(0,nav.findIndex(x=>x[0]==='draft')),0,['staff','◷  Comissão e simulação']);
 const MODES=[['match','Próxima partida'],['week','1 semana'],['month','1 mês'],['season','Temporada'],['y1','1 ano'],['y5','5 anos'],['y10','10 anos'],['y20','20 anos']];
 const FOCUS={rest:'Descanso',role:'Treino de posição',mechanics:'Treino de mecânica'};
 let run=null,last=null;

 function planOf(id){return id[0]==='y'?{mode:'years',years:+id.slice(1)}:{mode:id}}
 function progressBar(){const st=run.st.state(),p=Math.round(run.st.progress()*100);
  return `<div class="sm-run"><div class="sm-bar"><i style="width:${p}%"></i></div><p><b>${h(run.label)}</b> · ${st.played} partida(s) · ${st.wins}V ${st.losses}D${st.seasons?` · ${st.seasons} temporada(s)`:''}</p>${btn('Cancelar','smcancel','','')}</div>`}
 function paint(){const el=document.getElementById('smRun');if(el&&run)el.innerHTML=progressBar();const g=document.getElementById('smGlobal');if(g)g.innerHTML=run?`◷ ${h(run.label)} · ${run.st.state().played} partida(s) <button data-a="smcancel">Cancelar</button>`:'';if(g)g.hidden=!run}
 function loop(){
  if(!run)return;
  let done=false;try{done=run.st.tick()}catch(e){run.st.cancel();run.st.state().detail=String(e.message||e);done=true}
  if(++run.n%5===0)save();
  if(done){last=run.st.state();last.label=run.label;run=null;save();paint();render();toast(`${last.label}: ${last.reason}`);return}
  paint();setTimeout(loop,0);
 }
 function start(id){if(run)return;const label=MODES.find(m=>m[0]===id)[1];run={st:E.advanceStepper(s,planOf(id),Math.random),label,n:0};render();setTimeout(loop,0)}

 function staffPanel(){
  if(!E.staffInfo)return '';
  const q=E.staffInfo(s),fmt=n=>'R$ '+Math.round(n).toLocaleString('pt-BR');
  const hired=Object.keys(E.staffRoles).map(r=>{const m=q.hired[r];return m?`<li class="sm-st on"><div><b>${h(m.name)} <small class="sm-tag">fictício</small></b><span>${h(m.label)} · nível ${m.skill} · ${fmt(m.weekly)}/sem · até o dia ${m.until}</span><em>${h(m.effect)}</em></div>${btn('Dispensar','smfire',r,'ghost')}</li>`:`<li class="sm-st"><div><b>${h(E.staffRoles[r])}</b><span>Vaga aberta</span></div></li>`}).join('');
  const market=q.market.map(m=>`<li class="sm-st"><div><b>${h(m.name)} <small class="sm-tag">fictício</small></b><span>${h(m.label)} · nível ${m.skill} · ${fmt(m.weekly)}/sem · luvas ${fmt(m.fee)}</span><em>${h(m.effect)}</em></div>${btn('Contratar','smhire',m.id,q.hired[m.role]?'ghost':'primary')}</li>`).join('');
  return `<section class="panel sm-card" id="staffPanel"><div class="eyebrow">Comissão técnica</div><h3>Contratados · ${fmt(q.weekly)} por semana</h3><ul class="sm-staff">${hired}</ul>
   <div class="eyebrow" style="margin-top:10px">Disponíveis até o dia ${q.nextRefresh}</div><ul class="sm-staff">${market||'<li class="muted">Nenhum candidato neste período.</li>'}</ul>
   <p class="muted sm-hint">Profissionais fictícios gerados pelo jogo. Contrato de 180 dias, luvas de 2 semanas, rescisão de 4 semanas; com 2 semanas de salário atrasado, o profissional sai.</p></section>`;
 }
 views.staff=function(){
  const q=E.migrateDelegation(s),f=E.staffFocus(s),seg=(area)=>['manual','staff'].map(m=>`<button class="sm-seg ${q.areas[area]===m?'on':''}" data-a="smdel" data-id="${area}|${m}">${m==='manual'?'Eu decido':'Comissão técnica'}</button>`).join('');
  const stops=Object.entries(E.delegationStops).filter(([k])=>k!=='error').map(([k,v])=>`<label class="sm-chk"><input type="checkbox" data-a="smstop" data-id="${k}" ${q.stopOn[k]?'checked':''}> ${h(v)}</label>`).join('');
  const sum=last?`<section class="panel sm-card"><div class="eyebrow">Última simulação · ${h(last.label)}</div><h3>${h(last.reason)}${last.detail?': '+h(last.detail):''}</h3><p class="muted">${last.played} partida(s) · ${last.wins} vitórias · ${last.losses} derrotas · ${last.days||0} dias${last.seasons?` · ${last.seasons} temporada(s) concluída(s)`:''}</p><ul class="sm-log">${last.log.slice(-8).reverse().map(x=>`<li>${h(x)}</li>`).join('')}</ul>${last.stopped==='choices'?btn('Responder mensagens','go','inbox','primary'):last.stopped==='sponsor'?btn('Ver proposta','go','sponsors','primary'):last.stopped==='seasonEnd'?btn('Ir para a temporada','go','league','primary'):''}</section>`:'';
  return `<div class="sm-grid">
   <section class="panel sm-card"><div class="eyebrow">Responsabilidades</div><h3>Quem cuida de cada área</h3>
    <div class="sm-row"><b>Treino</b><div class="sm-segs">${seg('training')}</div></div>
    <p class="muted sm-hint">${q.areas.training==='staff'?`A comissão treina um dia antes de cada partida. Agora: <b>${h(FOCUS[f.focus])}</b> — ${h(f.reason)}`:'Você treina quando quiser na tela Elenco. O treino nunca é obrigatório.'}</p>
    <div class="sm-row"><b>Escalação</b><div class="sm-segs">${seg('lineup')}</div></div>
    <p class="muted sm-hint">${q.areas.lineup==='staff'?'A comissão escala os melhores de cada posição antes de cada partida.':'Sua escalação é mantida; só vagas abertas são preenchidas automaticamente.'}</p>
    <p class="muted sm-hint">O draft é montado pelo planejador do motor em toda simulação, como no piloto automático.</p></section>
   <section class="panel sm-card"><div class="eyebrow">Simular</div><h3>Avançar no calendário</h3>
    <div class="sm-modes">${MODES.map(([k,v])=>`<button class="${k==='match'?'primary':''}" data-a="smgo" data-id="${k}" ${run?'disabled':''}>${v}</button>`).join('')}</div>
    <div id="smRun">${run?progressBar():''}</div>
    <div class="eyebrow" style="margin-top:14px">Parar quando houver</div><div class="sm-stops">${stops}</div>
    <p class="muted sm-hint">Cada partida é jogada de verdade pelo motor (sem pular datas). Progresso salvo a cada 5 partidas.</p></section>
   ${staffPanel()}${sum}</div>`;
 };

 document.addEventListener('click',e=>{const b=e.target.closest('[data-a]');if(!b)return;const a=b.dataset.a,id=b.dataset.id;
  if(!/^sm/.test(a))return;e.stopImmediatePropagation();
  if(a==='smdel'){const [area,m]=id.split('|');E.delegate(s,area,m);save();render()}
  else if(a==='smstop'){E.setStop(s,id,b.checked);save()}
  else if(a==='smgo')start(id);
  else if(a==='smhire'||a==='smfire'){const err=a==='smhire'?E.hireStaff(s,id):E.fireStaff(s,id);toast(err||(a==='smhire'?'Profissional contratado':'Profissional dispensado'));if(!err)save();render()}
  else if(a==='smcancel'&&run){run.st.cancel();last=run.st.state();last.label=run.label;run=null;save();paint();render()}
 },true);
 // Global progress chip so a long run stays visible on any screen.
 const chip=document.createElement('div');chip.id='smGlobal';chip.hidden=true;document.body.appendChild(chip);
 window.DomSim={running:()=>!!run,last:()=>last&&{...last}};
})();
