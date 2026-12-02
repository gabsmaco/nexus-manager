// DOM Premium V4 — Mercado. Own layout with the same controls as the classic view (#search, #filter, search, prev,
// more, profile, sign), so negotiations, saves and tests keep working; ui-talks.js still inserts #talksPanel.
// Side column: the real CBLOL 2027 transfer radar (roster-data.js via NexusRosters), always labelled and never
// applied to the career, plus the fictional AI-team moves.
(()=>{
const V=window.NEXUS_VIEWS=window.NEXUS_VIEWS||{};
const ROLE={top:'Topo',jungle:'Selva',mid:'Meio',adc:'Atirador',sup:'Suporte'},rn=r=>ROLE[r]||role(r);
const ST={CONFIRMADO:'Confirmado',REPORTADO:'Reportado',RUMOR:'Rumor',NAO_VERIFICADO:'Não verificado'};
const PAGE=50;
const fmtDay=d=>{const m=String(d||'').match(/^(\d{4})-(\d{2})-(\d{2})/);return m?`${m[3]}/${m[2]}`:''};
function radar(){
 const N=window.NexusRosters;if(!N)return '';
 const list=N.entries('2027','Brazil').filter(e=>e&&e.status!=='CONFIRMADO').slice().reverse().slice(0,10);
 if(!list.length)return '';
 return `<section class="mk-side-card"><div class="mk-side-h"><b>Radar CBLOL 2027</b><span class="mk-badge nv">Dados reais · não verificados</span></div>
 <ul class="mk-radar">${list.map(e=>`<li><span class="mk-dir ${e.direction==='saida'?'out':'in'}">${e.direction==='saida'?'Saída':'Entrada'}</span><div><b>${h(e.player)}</b><small>${h(e.team)}${e.role&&ROLE[e.role]?' · '+ROLE[e.role]:''} · ${fmtDay(e.effective)}</small></div><a href="${h(e.source?.url||'#')}" target="_blank" rel="noopener" title="${h(e.source?.name||'')}">${h(ST[e.status]||e.status)}</a></li>`).join('')}</ul>
 <small class="mk-note">Fonte: Leaguepedia (CC BY-SA). Não altera sua carreira; só conta como confirmado com anúncio oficial do clube ou da liga.</small></section>`;
}
function aiMoves(){
 const news=E.marketNews(s)||[];
 return `<section class="mk-side-card"><div class="mk-side-h"><b>Equipes IA</b><span class="mk-badge sim">Fictício</span></div>
 ${news.length?`<ul class="mk-moves">${news.slice(0,8).map(x=>`<li><b>${h(P[x.id]?.name||x.id)}</b><small>${x.from?team(x.from):'Agente livre'} → ${team(x.to)} · ${money(x.fee)}</small></li>`).join('')}</ul>`:'<p class="mk-empty">Nenhuma movimentação até agora. As equipes IA negociam na virada de temporada.</p>'}
 <small class="mk-note">Movimentações simuladas; não são notícias reais.</small></section>`;
}
function row(p){
 const fee=E.quote(s,p.id)?.fee||0,club=E.clubOf(s,p.id);
 return `<li class="mk-row"><span class="mk-ph">${avatar(p)}</span><div class="mk-id"><b>${h(p.name)}</b><small>${rn(p.role)} · ${club?team(club):'Agente livre'}</small></div><span class="mk-ovr">${E.rating(p)}</span><span class="mk-fee"><small>Custo simulado</small>${fee?money(fee):'Sem taxa'}</span><span class="mk-act">${btn('Perfil','profile',p.id)}${btn('Negociar','sign',p.id,'mk-go')}</span></li>`;
}
V.market=function(){
 const q=String(query||'').toLowerCase();
 const a=D.players.filter(p=>R.includes(p.role)&&(!filter||p.role===filter)&&!s.roster.includes(p.id)&&(!q||[p.name,p.team,p.teamLast,p.country].join(' ').toLowerCase().includes(q))).sort((x,y)=>E.rating(y)-E.rating(x));
 const fin=E.finances(s),open=R.filter(r=>!E.player(s,s.lineup[r])).length;
 return `<div class="mk">
 <section class="mk-stage">
  <div class="mk-title"><span class="mk-eyebrow">Janela de transferências · valores simulados</span><h1>Mercado</h1></div>
  <div class="mk-kvs"><div><small>Caixa</small><b>${s.sandbox?'∞':money(s.money)}</b></div><div><small>Folha semanal</small><b>${money(fin.weekly)}</b></div><div class="${open?'warn':''}"><small>Vagas na escalação</small><b>${open}</b></div><div><small>Disponíveis</small><b>${a.length}</b></div></div>
  <div class="mk-search"><input id="search" placeholder="Buscar jogador, equipe ou país" value="${h(query||'')}" aria-label="Buscar no mercado"><select id="filter" aria-label="Posição"><option value="">Todas as posições</option>${sel('',filter)}</select>${btn('Buscar','search','','mk-gold')}</div>
 </section>
 <div class="mk-body">
  <section class="mk-list-wrap"><div class="mk-sec"><h3>Mercado global</h3><small>${a.length?`${offset+1}–${Math.min(offset+PAGE,a.length)} de ${a.length}`:'Nenhum resultado'}</small></div>
   <ul class="mk-list">${a.slice(offset,offset+PAGE).map(row).join('')||'<li class="mk-empty">Nenhum jogador encontrado com esses filtros.</li>'}</ul>
   <div class="mk-pager">${offset>0?btn('Anterior','prev'):''}${offset+PAGE<a.length?btn('Próxima','more'):''}</div></section>
  <div class="mk-side">${radar()}${aiMoves()}</div>
 </div></div>`;
};
})();
