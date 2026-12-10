// DOM Premium V4 — Temporada. Same data (E.seasonInfo) and actions (newseason, go) as the classic view, own layout:
// stage with the campaign, standings with the playoff line, next rounds, playoff series, results and history.
(()=>{
const V=window.NEXUS_VIEWS=window.NEXUS_VIEWS||{};
const ini=t=>h(String(T[t]?.short||T[t]?.name||t||'?').replace(/[^A-Za-zÀ-ú0-9]/g,'').slice(0,2).toUpperCase());
const crest=t=>`<span class="lg-crest">${logo(t)||ini(t)}</span>`;
V.league=function(){
 const q=E.seasonInfo(s),me=q.standings.findIndex(t=>t.id===s.team),mine=q.standings[me]||{wins:0,losses:0};
 const phase=q.finished?'Temporada encerrada':q.phase==='playoffs'?(q.playoffs?.stage==='final'?'Final · MD5':'Semifinais · MD3'):`Rodada ${q.round} de ${q.total}`;
 const cta=q.finished?btn('Iniciar próxima temporada','newseason','','lg-gold'):btn('▷  Preparar partida','go','pickban','lg-gold');
 const cut=Math.min(4,q.standings.length);
 const table=q.standings.map((t,i)=>`<tr class="${t.id===s.team?'me':''}${i===cut-1?' cut':''}"><td class="pos">${i+1}</td><td class="tm"><span>${crest(t.id)}<button class="club-link" data-a="clubsheet" data-id="${h(t.id)}" title="Ficha do clube"><b>${team(t.id)}</b></button>${t.id===s.team?'<em>você</em>':''}</span></td><td>${t.wins}</td><td>${t.losses}</td><td>${t.wins+t.losses}</td></tr>`).join('');
 const next=q.remaining.slice(0,6).map((t,i)=>`<li class="${i===0&&!q.finished?'next':''}"><small>Rodada ${t.round}</small>${crest(t.opponent)}<b>${team(t.opponent)}</b>${i===0&&!q.finished?'<em>próxima</em>':''}</li>`).join('');
 const series=q.playoffs?q.playoffs.series.map(m=>`<li class="${m.winner?'done':''}"><small>${m.stage==='final'?'Final · MD5':'Semifinal · MD3'}</small><div><span class="${m.winner===m.a?'w':''}">${team(m.a)}</span><b>${m.scoreA} × ${m.scoreB}</b><span class="${m.winner===m.b?'w':''}">${team(m.b)}</span></div></li>`).join(''):'';
 const results=q.results.slice(-12).reverse().map(t=>`<li><small>R${t.round}</small><span class="${t.winner===t.a?'w':''}">${team(t.a)}${t.winner===t.a?'<em class="vt" title="Vencedor"> V</em>':''}</span><i>×</i><span class="${t.winner===t.b?'w':''}">${team(t.b)}${t.winner===t.b?'<em class="vt" title="Vencedor"> V</em>':''}</span>${t.a===s.team||t.b===s.team?`<small class="vd ${t.winner===s.team?'win':'loss'}">${t.winner===s.team?'Vitória':'Derrota'}</small>`:''}</li>`).join('');
 return `<div class="lg">
 <section class="lg-stage">
  <div><span class="lg-eyebrow">${q.league?h(q.league.name)+(q.league.tier===1?` · participantes documentados (base ${h(q.league.basis)}, não confirmado para 2027)`:` · simulada, sem acesso automático à liga principal`):h(q.region)+' · campeonato regional simulado'}</span><h1>Temporada ${q.number}</h1><p class="lg-phase">${phase}</p>${(()=>{const n=window.NexusRoundNote&&!q.finished?window.NexusRoundNote.text(q):'';return n?`<p class="muted" role="note">${h(n)}</p>`:''})()}${(()=>{const ap=window.NexusLeagues?.appearances?.(s.team)||[];return ap.length?`<p class="lg-intl" title="Participação documentada (Leaguepedia, CC BY-SA 3.0). Seeds, formatos e resultados não são simulados aqui.">Internacionais (documentado): ${ap.map(x=>h(x.event+" "+x.year+(x.stages[0]==="Evento"?"":" · "+x.stages.join("/")))).join(" · ")}</p>`:""})()}</div>
  <div class="lg-kvs"><div><small>Posição</small><b>${me>=0?me+1+'º':'—'}</b></div><div><small>Campanha</small><b>${mine.wins}V ${mine.losses}D</b></div><div><small>Equipes</small><b>${q.standings.length}</b></div><div class="lg-cta">${cta}</div></div>
 </section>
 <div class="lg-body">
  <section class="lg-card"><div class="lg-h"><h3>Classificação</h3><small>Linha vermelha: zona de playoffs</small></div>
   <div class="lg-tw"><table class="lg-table"><thead><tr><th>#</th><th>Equipe</th><th>V</th><th>D</th><th>J</th></tr></thead><tbody>${table}</tbody></table></div>
   <small class="lg-note">Desempate provisório por vitórias, derrotas e nome. Partidas adversárias simuladas por força de elenco.</small></section>
  <div class="lg-side">
   ${series?`<section class="lg-card"><div class="lg-h"><h3>Playoffs</h3>${q.playoffs.champion?`<small class="lg-champ">Campeão: ${team(q.playoffs.champion)}</small>`:''}</div><ul class="lg-series">${series}</ul></section>`:''}
   <section class="lg-card"><div class="lg-h"><h3>Próximas rodadas</h3></div>${next?`<ul class="lg-next">${next}</ul>`:'<p class="lg-empty">Calendário concluído.</p>'}</section>
   <section class="lg-card"><div class="lg-h"><h3>Resultados recentes</h3></div>${results?`<ul class="lg-res">${results}</ul>`:'<p class="lg-empty">Sem partidas.</p>'}</section>
   <section class="lg-card"><div class="lg-h"><h3>Histórico</h3></div>${q.archives.length?`<ul class="lg-res">${q.archives.map(t=>`<li><small>T${t.number}</small><span class="w">${t.champion?'Campeão: '+team(t.champion):'Líder: '+team(t.standings[0]?.id)}</span></li>`).join('')}</ul>`:'<p class="lg-empty">Nenhuma temporada concluída.</p>'}</section>
  </div>
 </div></div>`;
};
})();
