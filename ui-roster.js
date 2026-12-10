// DOM Premium V4 — Elenco. Own layout (squad board, lane cards, player cards) with the same controls as the classic
// view, so every action, save field and test keeps working: autoline, #training, train, profile, assign, renew,
// release, paydebt. Ratings are simulated by the game and the screen says so.
(()=>{
const V=window.NEXUS_VIEWS=window.NEXUS_VIEWS||{};
const ROLE={top:'Topo',jungle:'Selva',mid:'Meio',adc:'Atirador',sup:'Suporte'},rn=r=>ROLE[r]||role(r);
const pct=v=>Math.max(0,Math.min(100,Math.round(+v||0)));
const bar=(v,cls)=>`<span class="er-bar ${cls||''}"><i style="width:${pct(v)}%"></i></span>`;
const kv=(k,v,warn)=>`<div class="er-kv${warn?' warn':''}"><small>${k}</small><b>${v}</b></div>`;
function lane(r){
 const p=E.player(s,s.lineup[r]);
 if(!p)return `<div class="er-lane ghost"><small>${rn(r)}</small><span class="er-sil" aria-hidden="true"></span><b>Vaga aberta</b><em>Use “Titular” num jogador ou a auto escalação</em></div>`;
 return `<button class="er-lane" data-a="profile" data-id="${h(p.id)}" title="Abrir perfil"><small>${rn(r)}</small><span class="er-ph">${avatar(p)}</span><span class="er-ovr">${h(Math.round(+p.overall)||0)}</span><b>${h(p.name)}</b><span class="er-prof">Adaptação ${pct(p.prof)}% ${bar(p.prof,'teal')}</span></button>`;
}
function card(p,starter){
 const age=p.age==null?'':` · ${h(p.age)} anos`;
 const expiring=(p.daysLeft??999)<=30;
 return `<article class="er-card${starter?' on':''}">
  <div class="er-head"><span class="er-mini">${avatar(p)}</span><div class="er-id"><b>${h(p.name)}</b><small>${rn(p.role)}${age}${starter?' · <em>titular</em>':''}</small></div><span class="er-big">${h(Math.round(+p.overall)||0)}<small>OVR</small></span></div>
  <div class="er-stats">
   <label>Potencial <b>${p.potential}</b>${bar(p.potential,'gold')}</label>
   <label>Adaptação <b>${pct(p.prof)}%</b>${bar(p.prof,'teal')}</label>
   <label>Moral <b>${p.morale}</b>${bar(p.morale)}</label>
   <label>Fadiga <b>${p.fatigue}</b>${bar(p.fatigue,'mag')}</label>
  </div>
  <div class="er-contract${expiring?' warn':''}">${p.daysLeft} dias de contrato · ${money(p.contract?.weekly||0)}/sem</div>
  <div class="er-actions">${btn('Perfil / editar','profile',p.id)}${btn('Titular','assign',p.id,starter?'ghosted':'')}${btn('Renovar','renew',p.id)}${btn('Rescindir','release',p.id,'danger')}</div>
 </article>`;
}
V.roster=function(){
 const q=E.finances(s),ps=s.roster.map(id=>E.player(s,id)).filter(Boolean).sort((a,b)=>b.overall-a.overall);
 const on=new Set(R.map(r=>s.lineup[r]).filter(Boolean)),filled=R.filter(r=>E.player(s,s.lineup[r])).length;
 const avg=ps.length?Math.round(ps.reduce((a,p)=>a+p.overall,0)/ps.length):0;
 const opt=(v,t)=>`<option value="${v}" ${(s.training||'balanced')===v?'selected':''}>${t}</option>`;
 return `<div class="er">
 <section class="er-stage">
  <div class="er-title"><span class="er-eyebrow">${team(s.team)} · elenco profissional</span><h1>Elenco</h1>
   <div class="er-kvs">${kv('Titulares',filled+'/5',filled<5)}${kv('Média OVR',avg)}${kv('Jogadores',ps.length)}${kv('Folha semanal',money(q.weekly))}${kv('Vencem em 30 dias',q.expiring,q.expiring>0)}${q.debt?kv('Dívida salarial',money(q.debt),true):''}</div>
   <div class="er-tools">${btn('Auto escalação','autoline','','er-gold')}<select id="training" aria-label="Plano de treino">${opt('balanced','Treino equilibrado')}${opt('role','Adaptação de posição')}${opt('mechanics','Mecânica')}${opt('rest','Descanso e recuperação')}</select>${btn('Treinar + 1 dia','train')}${q.debt?btn('Pagar dívida','paydebt'):''}</div>
  </div>
  <div class="er-board">${R.map(lane).join('')}</div>
 </section>
 <div class="er-sec"><h3>Jogadores contratados</h3><small>Notas, potencial e moral são simulados pelo jogo.</small></div>
 <div class="er-grid">${ps.map(p=>card(p,on.has(p.id))).join('')||'<p class="muted">Nenhum jogador contratado. Procure no Mercado.</p>'}</div>
 <details class="er-fin"><summary>Finanças e contratos</summary><div class="er-fin-body">${financePanel()}</div></details>
 </div>`;
};
})();
