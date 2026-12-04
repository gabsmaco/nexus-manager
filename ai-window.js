// AI preseason transfer window (queue elenco-1-janela-ia, veredito 7399543277). Wraps the public NexusEngine API.
// Once per season, right after the season's AI market (E.newSeason), every AI club with an empty position tries to fill it:
//   1. its DOCUMENTED Academy (NexusLeagues.academyOf; same no-fee call-up rule the user has), best player of the role;
//   2. otherwise a free agent whose departure is DOCUMENTED (latest stint in history has an end date) and who is active.
// Contracts follow the user's rules (E.quote): the club offers the player's minimum weekly wage and must hold the fee
// plus one week in its AI budget; a club that cannot pay records a refusal. When several clubs want the same player in
// the same round, the player takes the highest offer (budget-limited, up to his reference wage); ties are broken by a
// hash of season and club ids, so the window is deterministic. A player ends with exactly one club (ownership map).
// Nothing is invented: no synthetic player, no estimated age. News is labelled SIMULADO.
// Save: s.career.aiWindow={version:1,lastSeason,history:[...last 100],refusals:[...last 50]}, migrated idempotently.
(function(g){
 'use strict';
 const E=g.NexusEngine;if(!E||E.aiWindow)return;
 const R=E.R||['top','jungle','mid','adc','sup'];
 const isObj=x=>x&&typeof x==='object'&&!Array.isArray(x),isDay=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&(t=>t===t&&new Date(t).toISOString().slice(0,10)===d)(Date.parse(d+'T00:00:00Z')); // a real calendar day (Gemini pilot 01 hypothesis, verified: '2098-13-45' was accepted)
 const own=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
 const hash=t=>{let h=2166136261;for(const ch of String(t)){h^=ch.charCodeAt(0);h=Math.imul(h,16777619)>>>0}return h};
 // documented departure: the most recent stint (by start date) has an end date
 function documentedExit(p){const h=(Array.isArray(p?.history)?p.history:[]).filter(x=>x&&isDay(x.from));if(!h.length)return false;
  const last=h.reduce((a,b)=>b.from>a.from?b:a);return isDay(last.to)}
 // pure planner. budgets is mutated (fee + one week debited); ownership is read through owner(), never written here.
 // returns {moves:[{id,from,to,role,fee,weekly,source}], refusals:[{club,role,reason}], disputes:[{id,clubs,winner}]}
 function plan({players,clubs,user,protectedIds,owner,budgets,rating,terms,academyOf,season}){
  const prot=new Set(protectedIds||[]),moved=new Map(),by=(a,b)=>rating(b)-rating(a)||String(a.id).localeCompare(String(b.id));
  const clubOf=p=>moved.has(p.id)?moved.get(p.id):owner(p);
  const members=players.filter(p=>p&&R.includes(p.role)&&!p.inactiveSince);
  const has=(club,role)=>members.some(p=>p.role===role&&clubOf(p)===club);
  const moves=[],refusals=[],disputes=[],tried=new Set();
  const cl=[...new Set(clubs)].filter(c=>c&&c!==user).sort();
  for(let round=0;round<R.length*8;round++){
   const bids=[],seen=tried.size;
   for(const club of cl)for(const role of R){
    if(has(club,role)||tried.has(club+'|'+role+'|done'))continue;
    const acs=academyOf(club)||[];
    const fromAcademy=acs.length?members.filter(p=>p.role===role&&acs.includes(clubOf(p))&&!prot.has(p.id)).sort(by):[];
    if(acs.length&&!fromAcademy.length&&!tried.has(club+'|'+role+'|ac')){tried.add(club+'|'+role+'|ac');refusals.push({club,role,reason:'Academy sem jogador elegível na posição'})}
    const pool=fromAcademy.length?fromAcademy.map(p=>({p,source:'academy'})):members.filter(p=>p.role===role&&clubOf(p)==null&&!prot.has(p.id)&&documentedExit(p)).sort(by).map(p=>({p,source:'livre'}));
    const x=pool.find(c=>!tried.has(club+'|'+c.p.id));
    if(!x){tried.add(club+'|'+role+'|done');refusals.push({club,role,reason:'nenhum candidato elegível (Academy documentada ou livre com saída documentada)'});continue}
    const q=terms(x.p);if(!q){tried.add(club+'|'+x.p.id);continue}
    const fee=x.source==='academy'?0:q.fee,budget=Number(budgets[club])||0,offer=Math.min(q.weekly,budget-fee);
    if(offer<q.minWeekly){tried.add(club+'|'+x.p.id);refusals.push({club,role,id:x.p.id,reason:'orçamento abaixo do salário mínimo pedido'});continue}
    bids.push({club,role,p:x.p,source:x.source,fee,weekly:offer});
   }
   if(!bids.length){if(tried.size===seen)break;continue}
   const byPlayer=new Map();for(const b of bids){if(!byPlayer.has(b.p.id))byPlayer.set(b.p.id,[]);byPlayer.get(b.p.id).push(b)}
   const takenClubRole=new Set();
   for(const [id,list] of [...byPlayer].sort((a,b)=>a[0].localeCompare(b[0]))){
    const open=list.filter(b=>!takenClubRole.has(b.club+'|'+b.role)&&!has(b.club,b.role));if(!open.length)continue;
    open.sort((a,b)=>b.weekly-a.weekly||hash(season+'|'+a.club+'|'+id)-hash(season+'|'+b.club+'|'+id)||a.club.localeCompare(b.club));
    const w=open[0];if(open.length>1)disputes.push({id,clubs:open.map(b=>b.club),winner:w.club});
    for(const b of open.slice(1))tried.add(b.club+'|'+id);
    const from=clubOf(w.p);budgets[w.club]=(Number(budgets[w.club])||0)-w.fee-w.weekly;if(from&&w.fee)budgets[from]=(Number(budgets[from])||0)+w.fee;
    moved.set(id,w.club);takenClubRole.add(w.club+'|'+w.role);
    moves.push({id,from:from||null,to:w.club,role:w.role,fee:w.fee,weekly:w.weekly,source:w.source});
   }
  }
  return {moves,refusals,disputes};
 }
 function migrateWindow(s){const c=E.migrateCareer(s);
  if(!isObj(c.aiWindow)||c.aiWindow.version!==1)c.aiWindow={version:1,lastSeason:0,history:[],refusals:[]};
  const w=c.aiWindow;if(!Number.isSafeInteger(w.lastSeason)||w.lastSeason<0)w.lastSeason=0;
  w.history=(Array.isArray(w.history)?w.history:[]).filter(x=>isObj(x)&&typeof x.id==='string'&&typeof x.to==='string').slice(0,100);
  w.refusals=(Array.isArray(w.refusals)?w.refusals:[]).filter(isObj).slice(0,50);return w}
 // runs the window for the current season once; returns the moves (empty when already run, season 1, or nothing to do)
 E.aiWindow=function(s){
  const w=migrateWindow(s),c=s.career,n=s.season?.number;
  if(!Number.isSafeInteger(n)||n<2||w.lastSeason>=n)return [];
  const T=Object.fromEntries((E.D.teams||[]).map(t=>[t.id,t]));
  const clubs=(s.season?.teams||[]).filter(id=>id!==s.team&&T[id]);
  if(!isObj(c.aiMarket))c.aiMarket={version:1,lastSeason:0,budgets:Object.create(null),history:[]};
  if(!isObj(c.aiMarket.budgets))c.aiMarket.budgets=Object.create(null);
  const budgets=c.aiMarket.budgets;for(const id of clubs)if(!Number.isFinite(budgets[id])||budgets[id]<0)budgets[id]=1000000;
  const owner=p=>own(c.ownership,p.id)?c.ownership[p.id]:p.team||null;
  const r=plan({players:E.D.players,clubs,user:s.team,protectedIds:s.roster,owner,budgets,rating:E.rating,season:n,
   terms:p=>{const q=E.quote(s,p.id);return q&&{fee:q.fee,weekly:q.weekly,minWeekly:q.minWeekly}},academyOf:id=>g.NexusLeagues?.academyOf?.(id)||[]});
  for(const m of r.moves)c.ownership[m.id]=m.to;
  w.lastSeason=n;
  w.history=[...r.moves.map(m=>({...m,season:n})),...w.history].slice(0,100);
  w.refusals=[...r.refusals.map(x=>({...x,season:n})),...w.refusals].slice(0,50);
  if(r.moves.length&&Array.isArray(s.log)){const name=id=>T[id]?.name||id;
   s.log.unshift('Janela da pré-temporada (SIMULADO): '+r.moves.map(m=>name(m.to)+' contratou '+m.id+(m.source==='academy'?' da Academy':' (agente livre)')).join('; '))}
  return r.moves;
 };
 E.aiWindowInfo=s=>{const w=migrateWindow(s);return {lastSeason:w.lastSeason,history:w.history.slice(),refusals:w.refusals.slice()}};
 E.planAiWindow=plan;E.documentedExit=documentedExit;E.migrateAiWindow=migrateWindow;
 const baseNew=E.newSeason;
 if(typeof baseNew==='function')E.newSeason=function(s){const err=baseNew.apply(this,arguments);if(!err)E.aiWindow(s);return err};
})(typeof window==='undefined'?globalThis:window);
