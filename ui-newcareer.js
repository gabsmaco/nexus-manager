// Nova carreira (CHATGPT-REVIEW 7389029372, 7389062039): a first run with no valid save no longer starts at paiN.
// The player browses every team by region and league, opens a club sheet (real roster, real staff, real titles; ages
// from birthdate, never estimated; ratings and difficulty are simulated and say so) and only then confirms.
// Nothing is saved until the confirmation: the default state app.js creates is never persisted. An existing valid
// save, an import or a recovery from the IndexedDB mirror replace that default object and the selector disappears.
(()=>{
 if(typeof render!=='function'||typeof s==='undefined'||typeof store==='undefined')return;
 let raw=null;try{raw=localStorage.getItem(store)}catch(e){}
 let placeholder=s,active=!raw||!!window.NEXUS_SAVE_FUTURE,fromReset=false,pick=null,region='',league='',q='';
 const on=()=>active&&s===placeholder;
 window.NexusNewCareer={active:on};
 // League names that are the top tier of their region in 2026 (official structure: CBLOL, LCS, LEC, LCK, LPL, LCP).
 // Anything else is shown by its own name, never relabelled.
 const TIER1=new Set(['Circuit Brazilian League of Legends','LoL Champions Korea','Tencent LoL Pro League','LoL EMEA Championship','League of Legends Championship Series','League of Legends Championship Pacific']);
 const fold=t=>String(t||'').normalize('NFD').replace(/[̀-ͯ]/g,'').toLowerCase();
 const ROLE={top:'Topo',jungle:'Selva',mid:'Meio',adc:'Atirador',sup:'Suporte',coach:'Técnico'};
 const members=id=>D.players.filter(p=>p.team===id||(T[id]?.roster||[]).includes(p.id));
 // Tier 1 comes only from the official registration page (patch 43 of the chat Claude): a player's last league also counts
 // loans and former clubs, which had put a US college in the CBLOL
 const OFFICIAL={CBLOL:'Circuit Brazilian League of Legends',LCK:'LoL Champions Korea',LPL:'Tencent LoL Pro League',LEC:'LoL EMEA Championship',LCS:'League of Legends Championship Series',LCP:'League of Legends Championship Pacific','Circuito Desafiante':'Circuito Desafiante'};
 const LISTED=new Set(Object.values(OFFICIAL));// leagues with a registration page: membership never comes from the vote
 const leagueOf=id=>{const off=D.officialLeague?.[id];if(off)return OFFICIAL[off];const n={};for(const p of members(id))if(p.league&&!(D.officialLeague&&LISTED.has(p.league)))n[p.league]=(n[p.league]||0)+1;const top=Object.entries(n).sort((a,b)=>b[1]-a[1])[0];return top?top[0]:null};
 let cache=null;
 const teams=()=>cache||(cache=D.teams.map(t=>{const m=members(t.id).filter(p=>R.includes(p.role));const best=R.map(r=>m.filter(p=>p.role===r).map(p=>E.rating(p)).sort((a,b)=>b-a)[0]||0);
  return {t,league:leagueOf(t.id),players:m.length,roles:best.filter(Boolean).length,str:best.every(Boolean)?Math.round(best.reduce((a,b)=>a+b,0)/5):null}}).filter(x=>x.players>=1));
 // off-season data: many rosters are incomplete; the gap is shown (x/5 positions), never filled with invented players
 const staffOf=id=>(window.NexusStaff?.people?.()||[]).filter(p=>p.team===id);
 const age=p=>{try{const a=E.playerAge?.(p,s);return Number.isFinite(a)?Math.floor(a):null}catch(e){return null}};
 function difficulty(x){const same=teams().filter(y=>y.league===x.league&&y.str);if(!x.str||same.length<2)return null;
  const rank=same.filter(y=>y.str>x.str).length+1;return {rank,of:same.length,label:rank<=Math.ceil(same.length/3)?'Favorito':rank>same.length*2/3?'Desafio alto':'Intermediário'}}
 function sheet(x,ro=false){const t=x.t,m=members(t.id),play=m.filter(p=>R.includes(p.role)).sort((a,b)=>R.indexOf(a.role)-R.indexOf(b.role)||E.rating(b)-E.rating(a)),coaches=m.filter(p=>p.role==='coach'),st=staffOf(t.id),d=difficulty(x);
  const tv=!ro&&window.NexusTeamTheme?.enabled()?window.NexusTeamTheme.vars(t.name):null;
  return `<section class="nc-sheet${tv?' nc-themed':''}" aria-label="Ficha do clube"${tv?` style="--nc-accent:${tv['--br-1']};--dom-rubro-bright:${tv['--br-6']};--dom-orange:${tv['--br-2']}"`:''}>
  <header class="nc-sh">${logo(t.id)}<div><h2>${h(t.name)}</h2><small>${h(t.region||'Região não informada')} · ${x.league?h(x.league)+(TIER1.has(x.league)?' · Tier 1':''):'Liga não informada nos dados'}</small></div></header>
  <div class="nc-kv"><div><small>Força do elenco <em>simulada</em></small><b>${x.str??'—'}</b></div><div><small>Dificuldade <em>simulada</em></small><b>${d?`${d.label} (${d.rank}º de ${d.of})`:'—'}</b></div><div><small>Títulos (dados reais)</small><b>${(t.titles||[]).length}</b></div></div>
  ${(()=>{const names=(t.titles||[]).map(x=>Array.isArray(x)?x.join(' '):typeof x==='string'?x:x?.n||x?.name).filter(n=>typeof n==='string'&&n.trim()).slice(0,6);return names.length?`<p class="nc-titles">${names.map(h).join(' · ')}</p>`:''})()}
  <h3>Elenco</h3>${x.roles<5?`<p class="muted">Os dados atuais têm ${x.roles} de 5 posições preenchidas (período de transferências). As vagas abertas são preenchidas no Mercado depois de começar.</p>`:''}<ul class="nc-roster">${play.map(p=>`<li>${avatar(p)}<b>${h(p.name)}</b><span>${ROLE[p.role]||h(p.role)}</span><span>${age(p)??'—'}${age(p)!=null?' anos':''}</span><span title="Nota simulada">${E.rating(p)}</span></li>`).join('')}</ul>
  <h3>Comissão técnica</h3>${coaches.length||st.length?`<ul class="nc-staff">${coaches.map(p=>`<li><b>${h(p.name)}</b><span>Técnico</span></li>`).join('')}${st.filter(p=>!coaches.some(c=>fold(c.name)===fold(p.nick))).map(p=>`<li><b>${h(p.nick)}</b><span>${h((p.roles||[]).join(', ')||'função não informada')}</span></li>`).join('')}</ul>`:'<p class="muted">Sem comissão técnica registrada nos dados. Isso não significa que o clube não tenha técnico.</p>'}
  <p class="nc-note">Notas, força e dificuldade são simulações do jogo · dados: Leaguepedia (CC BY-SA).</p>
  ${tv&&!window.NexusTeamTheme.seen()?'<p class="nc-theme">O jogo usa as cores do seu clube; dá para desligar em Configurações.</p>':''}
  <div class="nc-act">${ro?btn('Fechar','close','','primary'):btn('Voltar','ncback','','ghost')+btn('Começar carreira no '+(t.short||t.name),'ncgo',t.id,'primary')}</div></section>`}
 // clube-ficha (7389625476): the same sheet, read-only, from the standings and the market; it never changes the career
 function openSheet(id){const m=document.getElementById('modal');if(!m||!T[id])return false;
  const x=teams().find(y=>y.t.id===id)||{t:T[id],league:leagueOf(id),players:0,roles:0,str:null};
  m.innerHTML=sheet(x,true);if(!m.open)m.showModal();m.querySelector('[data-a="close"]')?.focus();return true}
 window.NexusClubSheet={open:openSheet};
 document.addEventListener('click',e=>{const b=e.target.closest?.('[data-a="clubsheet"]');if(!b||on())return;e.stopImmediatePropagation();e.preventDefault();openSheet(b.dataset.id)},true);
 function list(){const all=teams(),regs=[...new Set(all.map(x=>x.t.region).filter(Boolean))].sort(),inReg=all.filter(x=>!region||x.t.region===region),leagues=[...new Set(inReg.map(x=>x.league).filter(Boolean))].sort();
  const f=fold(q),shown=inReg.filter(x=>(!league||x.league===league)&&(!f||fold(x.t.name+' '+(x.t.short||'')).includes(f))).sort((a,b)=>(TIER1.has(b.league)-TIER1.has(a.league))||String(a.league).localeCompare(String(b.league))||(b.str||0)-(a.str||0));
  return `<section class="nc-pick"><div class="nc-filters"><select id="ncregion" aria-label="Região"><option value="">Todas as regiões</option>${regs.map(r=>`<option ${r===region?'selected':''}>${h(r)}</option>`).join('')}</select>
  <select id="ncleague" aria-label="Liga"><option value="">Todas as ligas</option>${leagues.map(l=>`<option ${l===league?'selected':''} value="${h(l)}">${h(l)}${TIER1.has(l)?' (Tier 1)':''}</option>`).join('')}</select>
  <input id="ncsearch" placeholder="Buscar equipe" value="${h(q)}" aria-label="Buscar equipe"><small aria-live="polite">${shown.length} equipes</small></div>
  <ul class="nc-teams">${shown.map(x=>`<li><button data-a="ncteam" data-id="${h(x.t.id)}" class="${pick===x.t.id?'on':''}">${logo(x.t.id)}<b>${h(x.t.name)}</b><small>${x.league?h(x.league):'Liga não informada'}${x.roles<5?` · elenco ${x.roles}/5 nos dados`:''}</small><span title="${x.str?'Força simulada':'Elenco incompleto: força não calculada'}">${x.str??'—'}</span></button></li>`).join('')||'<li class="muted">Nenhuma equipe com esses filtros.</li>'}</ul></section>`}
 function paint(){const v=document.getElementById('view');if(!v)return;const t=document.getElementById('pageTitle');if(t)t.textContent='Nova carreira';
  const x=pick&&teams().find(y=>y.t.id===pick);
  v.innerHTML=`<div class="nc"><section class="nc-hero"><span class="nc-eyebrow">${window.NexusAccount?.name()?'Bem-vindo, '+h(window.NexusAccount.name()):'Bem-vindo ao DOM Esports Manager'}</span><h1>Escolha o clube da sua carreira</h1><p>Veja elenco, comissão técnica e contexto de cada equipe antes de assinar. Nada é salvo até você confirmar.</p>${fromReset?`<p class="muted">Sua carreira atual continua salva (e há uma cópia de segurança) até você confirmar.</p>${btn('Cancelar e voltar à carreira atual','nccancel','','ghost')}`:'<label class="nc-import">Já tem um save exportado? <input type="file" id="import" accept=".json"></label>'}</section>
  <div class="nc-body">${list()}${x?sheet(x):'<section class="nc-sheet nc-empty"><p>Selecione uma equipe para ver a ficha completa.</p></section>'}</div></div>`}
 // ?start=<team id>: explicit choice by URL (measurement tools and links); same path as the confirm button
 try{const id=new URLSearchParams(location.search).get('start');if(id&&T[id]&&on()){s=E.initial(id);active=false}}catch(e){}
 const baseRender=render;
 render=function(){if(on()&&!document.documentElement.dataset.boot){paint();return}return baseRender.apply(this,arguments)};
 const baseSave=save;
 save=function(){if(on())return true;return baseSave.apply(this,arguments)};// the default career is never written before a choice
 document.addEventListener('click',e=>{const rb=e.target.closest?.('[data-a="reset"]');
  if(rb&&rb.dataset.stbOk&&!on()){e.stopImmediatePropagation();e.preventDefault();if(!confirm('Escolher um clube para uma nova carreira? A carreira atual continua salva até você confirmar o novo clube.'))return;stop();placeholder=s;active=true;fromReset=true;pick=null;q='';region='';league='';go('home');return}
  if(!on())return;const b=e.target.closest?.('[data-a]');if(!b)return;const a=b.dataset.a;
  if(a==='ncteam'){e.stopImmediatePropagation();pick=b.dataset.id;paint();document.querySelector('.nc-sheet')?.scrollIntoView?.({block:'nearest'})}
  else if(a==='ncback'){e.stopImmediatePropagation();pick=null;paint()}
  else if(a==='nccancel'){e.stopImmediatePropagation();active=false;fromReset=false;go('settings')}
  else if(a==='ncgo'){e.stopImmediatePropagation();const id=b.dataset.id;if(!T[id])return;stop();if(window.NexusTeamTheme?.vars(T[id].name))window.NexusTeamTheme.markSeen();s=E.initial(id);active=false;fromReset=false;lastPack=[];save();go('home')}
  else if(!/^(dmhelp)$/.test(a)&&!b.closest('#nav')){e.stopImmediatePropagation()}},true);
 document.addEventListener('input',e=>{if(on()&&e.target?.id==='ncsearch'){q=e.target.value;const pos=e.target.selectionStart;paint();const i=document.getElementById('ncsearch');if(i){i.focus();i.setSelectionRange(pos,pos)}}},true);
 document.addEventListener('change',e=>{if(!on())return;const t=e.target;if(t?.id==='ncregion'){region=t.value;league='';paint()}else if(t?.id==='ncleague'){league=t.value;paint()}},true);
})();
