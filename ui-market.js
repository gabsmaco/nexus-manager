// DOM Premium V4 — Mercado. Own layout with the same controls as the classic view (#search, #filter, search, prev,
// more, profile, sign), so negotiations, saves and tests keep working; ui-talks.js still inserts #talksPanel.
// Side column: the real CBLOL 2027 transfer radar (roster-data.js via NexusRosters), always labelled and never
// applied to the career, plus the fictional AI-team moves.
(()=>{
const V=window.NEXUS_VIEWS=window.NEXUS_VIEWS||{};
const ROLE={top:'Topo',jungle:'Selva',mid:'Meio',adc:'Atirador',sup:'Suporte'},rn=r=>ROLE[r]||role(r);
// press reports (status IMPRENSA) are shown as 'não confirmado', with a validity date (30 days after publication) and WITHOUT the journalist's name (owner order via MSG-137 Lote C; the name stays in the data for traceability)
const pressValid=e=>{const d=String(e.source?.published||'');if(!/^\d{4}-\d{2}-\d{2}$/.test(d))return '';const t=new Date(d+'T00:00:00Z');t.setUTCDate(t.getUTCDate()+30);const iso=t.toISOString().slice(0,10);return ' · válido até '+iso.slice(8,10)+'/'+iso.slice(5,7)+'/'+iso.slice(0,4)};
const ST={CONFIRMADO:'Confirmado',IMPRENSA:'Não confirmado',REPORTADO:'Reportado',RUMOR:'Rumor',NAO_VERIFICADO:'Não verificado'};
const PAGE=50;
// Reactive search (7389087781): filters as you type, accent/case-insensitive, AND with position, situation and region;
// only the list is redrawn, so the input keeps focus and cursor. Situation: "livre" = no club in this career
// (E.clubOf); a player missing from the data is never turned into a free agent.
const fold=t=>String(t||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
let mkStatus='',mkRegion='',mkF={};
const F=()=>window.NexusFilters;
// batch 2 context: computed only when a batch-2 filter or a non-default sort is active (keeps typing fast)
function ctxOf(p){const v=E.player(s,p.id)||p,q=E.quote(s,p.id);return {age:v.age??null,ovr:E.rating(p),pot:v.potential??E.rating(p),fee:q?.fee||0,wage:q?.weekly||0,days:F().daysUntil(p.contractEnd,E.gameDate?E.gameDate(s):null)}}
const regions=()=>[...new Set(D.players.map(p=>p.region).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'pt'));
function results(){const q=fold(query).trim(),words=q?q.split(/\s+/):[];
 return D.players.filter(p=>R.includes(p.role)&&(!filter||p.role===filter)&&!s.roster.includes(p.id)&&(!mkRegion||p.region===mkRegion)
  &&(!mkStatus||(mkStatus==='livre')===!E.clubOf(s,p.id))&&(!words.length||(t=>words.every(w=>t.includes(w)))(fold([p.name,p.team,p.teamLast,p.country,p.region,p.league].join(' ')))))
  .sort((x,y)=>E.rating(y)-E.rating(x))}
function resultsAll(){const a=results(),pf=l=>F()&&F().photoFirst&&F().clean(mkF).sort==='ovr'?F().photoFirst(l,p=>!!p.photo):l;if(!F()||(!F().active(mkF)&&F().clean(mkF).sort==='ovr'))return pf(a);return pf(F().apply(a.map(p=>({p,ctx:ctxOf(p)})),mkF).map(x=>x.p))}
function listPart(a){return `<div class="mk-sec"><h3>Mercado global</h3><small aria-live="polite">${a.length?`${offset+1}–${Math.min(offset+PAGE,a.length)} de ${a.length}`:'Nenhum resultado'}</small></div>
   <ul class="mk-list">${a.slice(offset,offset+PAGE).map(row).join('')||`<li class="mk-empty">Nenhum jogador encontrado com esses filtros.${query||filter||mkStatus||mkRegion||F()?.active(mkF)?' '+btn('Limpar filtros','mkclear'):''}</li>`}</ul>
   <div class="mk-pager">${offset>0?btn('Anterior','prev'):''}${offset+PAGE<a.length?btn('Próxima','more'):''}</div>`}
function refreshList(){const a=resultsAll(),w=document.querySelector('.mk-list-wrap');if(!w)return false;w.innerHTML=listPart(a);const n=document.querySelector('[data-mk-count]');if(n)n.textContent=a.length;return true}
document.addEventListener('input',e=>{if(page!=='market'||e.target?.id!=='search')return;query=e.target.value;offset=0;refreshList()},true);
document.addEventListener('change',e=>{if(page!=='market')return;const t=e.target;if(!t)return;
 if(t.dataset?.mkf){e.stopImmediatePropagation();mkF={...mkF,[t.dataset.mkf]:t.value};offset=0;refreshList();return}
 if(t.id==='mkstatus'||t.id==='mkregion'||t.id==='filter'){e.stopImmediatePropagation();if(t.id==='mkstatus')mkStatus=t.value;else if(t.id==='mkregion')mkRegion=t.value;else filter=t.value;offset=0;refreshList()}},true);
document.addEventListener('click',e=>{const b=e.target.closest?.('[data-a="mkclear"]');if(!b)return;e.stopImmediatePropagation();query='';filter='';mkStatus='';mkRegion='';mkF={};offset=0;render()},true);
const fmtDay=d=>{const m=String(d||'').match(/^(\d{4})-(\d{2})-(\d{2})/);return m?`${m[3]}/${m[2]}`:''};
function radar(){
 const N=window.NexusRosters;if(!N)return '';
 const list=N.entries('2027','Brazil').filter(e=>e&&e.status!=='CONFIRMADO').slice().reverse().slice(0,10);
 if(!list.length)return '';
 return `<section class="mk-side-card"><div class="mk-side-h"><b>Radar CBLOL 2027</b><span class="mk-badge nv">Dados reais · não verificados</span></div>
 <ul class="mk-radar">${list.map(e=>`<li><span class="mk-dir ${e.direction==='saida'?'out':'in'}">${e.direction==='saida'?'Saída':'Entrada'}</span><div><b>${h(e.player)}</b><small>${h(e.team)}${e.role&&ROLE[e.role]?' · '+ROLE[e.role]:''}${e.effective?' · '+fmtDay(e.effective):''}${/^Leaguepedia/.test(e.source?.name||'')?'':' · Fonte: '+(e.status==='IMPRENSA'?'imprensa, não confirmado'+h(pressValid(e)):h(String(e.source?.name||'não informada').split(/[,(]/)[0].trim()))}</small></div>${e.source?.url?`<a href="${h(e.source.url)}" target="_blank" rel="noopener" title="${h(e.status==='IMPRENSA'?'Relato de imprensa, não confirmado oficialmente':e.source?.name||'')}">${h(ST[e.status]||e.status)}</a>`:`<span class="mk-st" title="${h(e.status==='IMPRENSA'?'Relato de imprensa, não confirmado oficialmente':e.source?.name||'')}">${h(ST[e.status]||e.status)}</span>`}</li>`).join('')}</ul>
 <small class="mk-note">Fontes: Leaguepedia (CC BY-SA) e imprensa identificada (rumor, rotulado). Não altera sua carreira; só conta como confirmado com anúncio oficial do clube ou da liga.</small></section>`;
}
function aiMoves(){
 const news=E.marketNews(s)||[];
 return `<section class="mk-side-card"><div class="mk-side-h"><b>Equipes IA</b><span class="mk-badge sim">Fictício</span></div>
 ${news.length?`<ul class="mk-moves">${news.slice(0,8).map(x=>`<li><b>${h(P[x.id]?.name||x.id)}</b><small>${x.from?team(x.from):'Agente livre'} → ${team(x.to)} · ${money(x.fee)}</small></li>`).join('')}</ul>`:'<p class="mk-empty">Nenhuma movimentação até agora. As equipes IA negociam na virada de temporada.</p>'}
 <small class="mk-note">Movimentações simuladas; não são notícias reais.</small></section>`;
}
function row(p){
 const fee=E.quote(s,p.id)?.fee||0,club=E.clubOf(s,p.id);
 return `<li class="mk-row"><span class="mk-ph">${avatar(p)}</span><div class="mk-id"><b>${h(p.name)}</b><small>${rn(p.role)} · ${club?`<button class="club-link" data-a="clubsheet" data-id="${h(club)}" title="Ficha do clube">${team(club)}</button>`:'Agente livre'}</small></div><span class="mk-ovr">${E.rating(p)}</span><span class="mk-fee"><small>Custo simulado</small>${fee?money(fee):'Sem taxa'}</span><span class="mk-act">${btn('Perfil','profile',p.id)}${btn('Negociar','sign',p.id,'mk-go')}</span></li>`;
}
V.market=function(){window.__mkResults=resultsAll;
 const a=resultsAll();
 const fin=E.finances(s),open=R.filter(r=>!E.player(s,s.lineup[r])).length;
 return `<div class="mk">
 <section class="mk-stage">
  <div class="mk-title"><span class="mk-eyebrow">Janela de transferências · valores simulados</span><h1>Mercado</h1></div>
  <div class="mk-kvs"><div><small>Caixa</small><b>${s.sandbox?'∞':money(s.money)}</b></div><div><small>Folha semanal</small><b>${money(fin.weekly)}</b></div><div class="${open?'warn':''}"><small>Vagas na escalação</small><b>${open}</b></div><div><small>Resultados</small><b data-mk-count>${a.length}</b></div></div>
  <div class="mk-search"><input id="search" placeholder="Buscar jogador, equipe ou país" value="${h(query||'')}" aria-label="Buscar no mercado"><select id="filter" aria-label="Posição"><option value="">Todas as posições</option>${sel('',filter)}</select><select id="mkstatus" aria-label="Situação"><option value="">Todas as situações</option><option value="livre" ${mkStatus==='livre'?'selected':''}>Agentes livres</option><option value="clube" ${mkStatus==='clube'?'selected':''}>Com clube</option></select><select id="mkregion" aria-label="Região"><option value="">Todas as regiões</option>${regions().map(x=>`<option ${x===mkRegion?'selected':''}>${h(x)}</option>`).join('')}</select>${btn('Limpar','mkclear','','ghost')}</div>
  <div class="mk-search mk-f2"><select data-mkf="age" aria-label="Idade"><option value="" ${String(mkF.age??'')===''?'selected':''}>Qualquer idade</option><option value="u21" ${String(mkF.age??'')==='u21'?'selected':''}>Até 20 anos</option><option value="21-24" ${String(mkF.age??'')==='21-24'?'selected':''}>21–24 anos</option><option value="25-28" ${String(mkF.age??'')==='25-28'?'selected':''}>25–28 anos</option><option value="29+" ${String(mkF.age??'')==='29+'?'selected':''}>29 anos ou mais</option></select><select data-mkf="minOvr" aria-label="Overall mínimo"><option value="" ${String(mkF.minOvr??'')===''?'selected':''}>Overall: qualquer</option><option value="70" ${String(mkF.minOvr??'')==='70'?'selected':''}>Overall 70+</option><option value="75" ${String(mkF.minOvr??'')==='75'?'selected':''}>Overall 75+</option><option value="80" ${String(mkF.minOvr??'')==='80'?'selected':''}>Overall 80+</option><option value="85" ${String(mkF.minOvr??'')==='85'?'selected':''}>Overall 85+</option></select><select data-mkf="minPot" aria-label="Potencial mínimo"><option value="" ${String(mkF.minPot??'')===''?'selected':''}>Potencial: qualquer</option><option value="75" ${String(mkF.minPot??'')==='75'?'selected':''}>Potencial 75+</option><option value="80" ${String(mkF.minPot??'')==='80'?'selected':''}>Potencial 80+</option><option value="85" ${String(mkF.minPot??'')==='85'?'selected':''}>Potencial 85+</option><option value="90" ${String(mkF.minPot??'')==='90'?'selected':''}>Potencial 90+</option></select><select data-mkf="maxFee" aria-label="Taxa máxima"><option value="" ${String(mkF.maxFee??'')===''?'selected':''}>Taxa: qualquer</option><option value="0" ${String(mkF.maxFee??'')==='0'?'selected':''}>Sem taxa</option><option value="500000" ${String(mkF.maxFee??'')==='500000'?'selected':''}>Taxa até 500 mil</option><option value="2000000" ${String(mkF.maxFee??'')==='2000000'?'selected':''}>Taxa até 2 mi</option><option value="5000000" ${String(mkF.maxFee??'')==='5000000'?'selected':''}>Taxa até 5 mi</option></select><select data-mkf="maxWage" aria-label="Salário semanal máximo"><option value="" ${String(mkF.maxWage??'')===''?'selected':''}>Salário: qualquer</option><option value="5000" ${String(mkF.maxWage??'')==='5000'?'selected':''}>Até 5 mil/sem</option><option value="10000" ${String(mkF.maxWage??'')==='10000'?'selected':''}>Até 10 mil/sem</option><option value="20000" ${String(mkF.maxWage??'')==='20000'?'selected':''}>Até 20 mil/sem</option></select><select data-mkf="expiring" aria-label="Contrato a expirar"><option value="" ${String(mkF.expiring??'')===''?'selected':''}>Contrato: qualquer</option><option value="180" ${String(mkF.expiring??'')==='180'?'selected':''}>Expira em 6 meses</option><option value="365" ${String(mkF.expiring??'')==='365'?'selected':''}>Expira em 12 meses</option></select><select data-mkf="sort" aria-label="Ordenar por"><option value="ovr" ${String(mkF.sort??'')==='ovr'?'selected':''}>Ordenar: overall</option><option value="pot" ${String(mkF.sort??'')==='pot'?'selected':''}>Ordenar: potencial</option><option value="young" ${String(mkF.sort??'')==='young'?'selected':''}>Ordenar: mais jovens</option><option value="fee" ${String(mkF.sort??'')==='fee'?'selected':''}>Ordenar: menor taxa</option><option value="wage" ${String(mkF.sort??'')==='wage'?'selected':''}>Ordenar: menor salário</option><option value="expiry" ${String(mkF.sort??'')==='expiry'?'selected':''}>Ordenar: contrato mais curto</option></select></div><small class="mk-note mk-f2-note">Idade só com data de nascimento conhecida; contrato só com término registrado na fonte (sem dado não entra no filtro). Overall, potencial, taxa e salário são simulados.</small>
 </section>
 <div class="mk-body">
  <section class="mk-list-wrap">${listPart(a)}</section>
  <div class="mk-side">${radar()}${aiMoves()}</div>
 </div></div>`;
};
})();
