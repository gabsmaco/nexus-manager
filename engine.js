/* Original simulation engine. No TransferLoL executable code. */
(function(g){'use strict';const D=g.NEXUS_DATA,R=['top','jungle','mid','adc','sup'], P=Object.fromEntries(D.players.map(p=>[p.id,p])),T=Object.fromEntries(D.teams.map(t=>[t.id,t])),cl=(n,a=0,b=99)=>Math.max(a,Math.min(b,n)),avg=a=>a.length?a.reduce((s,x)=>s+x,0)/a.length:0;
// club of a player in THIS career: the career's own ownership map (transfers, Academy, dated base) wins over the catalogue
const clubOf=(s,p)=>{const o=s&&s.career&&s.career.ownership;return o&&Object.prototype.hasOwnProperty.call(o,p.id)?o[p.id]:p.team};
function rating(p){if(D.mode==='real'&&g.NexusRatings)return g.NexusRatings.model.evaluate(p).rating;const s=p.stats||p.career||{}, games=s.games||0, wr=s.wr??.5, kda=s.kda??2.5;return Math.round(cl(62+Math.min(8,Math.log1p(games)*1.5)+(wr-.5)*35+Math.min(10,kda*1.3)+(p.region==='Korea'?2:0),45,94));}
function initial(id=T['paiN Gaming']?'paiN Gaming':D.teams[0].id){const t=T[id],all=D.players.filter(p=>R.includes(p.role)), own=all.filter(p=>p.team===id||t.roster?.includes(p.id)), roster=own.map(p=>p.id), lineup={};for(const r of R){let x=own.filter(p=>p.role===r).sort((a,b)=>rating(b)-rating(a))[0];if(x)lineup[r]=x.id;}return {v:2,team:id,day:1,money:2500000,coins:1500,roster,lineup,edits:{},roles:{},wins:0,losses:0,fixtures:[],history:[],cards:[],squad:{},cardWins:0,cardLosses:0,sandbox:false, tactic:'balanced',auto:false, draft:{},bans:[],fearless:false,used:[],form:{},log:[],training:'balanced'};}
function player(s,id){const p=P[id];if(!p)return null;const o=s.edits[id]||{},role=s.roles[id]?.role||p.role,base=o.rating??rating(p),prof=s.roles[id]?.prof??100;return {...p,role,originalRole:p.role,rating:base,prof,overall:Math.round(base*(.65+.35*prof/100)),potential:o.potential??cl(base+6,45,99),morale:o.morale??75,form:s.form[id]||0};}
function lineup(s){return R.map(r=>[r,player(s,s.lineup[r])]).filter(([r,p])=>p&&p.role===r);}
function assign(s,id){const p=player(s,id);if(!p||!s.roster.includes(id)||!R.includes(p.role))return;for(const r of R)if(s.lineup[r]===id)delete s.lineup[r];s.lineup[p.role]=id;}
function swap(s,id,role,instant=false){if(!s.roster.includes(id)||!R.includes(role))return;const p=player(s,id);if(p.role===role)return;for(const r of R)if(s.lineup[r]===id)delete s.lineup[r];s.roles[id]={role,prof:role===p.originalRole||instant&&s.sandbox?100:(g.NexusLeaguepedia?.proficiency(p,role)??45)};assign(s,id);}
function price(p){return Math.round((rating(p)-40)**2*220/1000)*1000;}
function sign(s,id){const p=P[id];if(!p||!R.includes(p.role)||s.roster.includes(id))return 'Jogador indisponível';const cost=p.team?price(p):Math.round(price(p)*.25);if(!s.sandbox&&s.money<cost)return 'Orçamento insuficiente';if(!s.sandbox)s.money-=cost;s.roster.push(id);if(!s.lineup[p.role])assign(s,id);s.log.unshift('Contratação: '+p.name);return '';}
function autoLine(s){for(const r of R){let a=s.roster.map(id=>player(s,id)).filter(p=>p.role===r).sort((a,b)=>b.overall-a.overall);if(!a.length){const p=D.players.filter(p=>R.includes(p.role)&&p.role===r&&!p.team&&!s.roster.includes(p.id)).sort((a,b)=>rating(b)-rating(a)).find(p=>s.sandbox||s.money>=Math.round(price(p)*.25));if(p){sign(s,p.id);a=[player(s,p.id)];}}if(a.length)s.lineup[r]=a[0].id;}}
function chem(ps){if(ps.length<2)return 0;let sum=0,n=0;for(let i=0;i<ps.length;i++)for(let j=i+1;j<ps.length;j++){let a=ps[i],b=ps[j],hist=new Set((a.history||[]).map(h=>h.team));sum+=35+(a.residency&&a.residency===b.residency?15:0)+(a.country&&a.country===b.country?10:0)+(a.team&&a.team===b.team?20:0)+((b.history||[]).some(h=>hist.has(h.team))?15:0);n++;}return Math.round(sum/n);}
function opponents(s){if(T[s.team]?.primary)return D.teams.filter(t=>t.primary&&t.id!==s.team).sort((a,b)=>a.name.localeCompare(b.name));let reg=T[s.team]?.region;let ts=D.teams.filter(t=>t.id!==s.team&&t.region===reg&&D.players.filter(p=>clubOf(s,p)===t.id&&R.includes(p.role)).length>=3);if(ts.length<2)ts=D.teams.filter(t=>t.id!==s.team&&t.region===reg);return ts.sort((a,b)=>a.name.localeCompare(b.name));}
function next(s){const ts=opponents(s);return ts[(s.wins+s.losses)%Math.max(1,ts.length)]||D.teams.find(t=>t.id!==s.team);}
function draft(s){let taken=new Set([...s.bans,...(s.fearless?s.used:[])]);s.draft={};for(const [r,p] of lineup(s)){const options=D.champions.filter(c=>c.roles.includes(r)&&!taken.has(c.key));const pool=new Map((p.pool||[]).map(x=>[x[0],x[1]]));options.sort((a,b)=>(pool.get(b.name)||0)-(pool.get(a.name)||0)+(b.traits?.engage||0)*.05-(a.traits?.engage||0)*.05);if(options[0]){s.draft[r]=options[0].key;taken.add(options[0].key);}}}
function train(s){for(const id of s.roster){if(s.roles[id])s.roles[id].prof=cl(s.roles[id].prof+(s.training==='role'?8:3),0,100);}s.day++;}
function draftProfile(s){const picks=R.map(r=>D.champions.find(c=>c.key===s.draft[r])).filter(Boolean), avgTrait=k=>avg(picks.map(c=>c.traits?.[k]||0)), scores={balanced:avgTrait('frontline')+avgTrait('cc')+avgTrait('dps'), engage:avgTrait('engage')+avgTrait('cc')+avgTrait('burst'), poke:avgTrait('poke')+avgTrait('waveclear')+avgTrait('dps'), split:avgTrait('splitpush')+avgTrait('mobility')+avgTrait('dps'), late:avgTrait('dps')+avgTrait('peel')+avgTrait('frontline')};let style=Object.keys(scores).sort((a,b)=>scores[b]-scores[a])[0];return {count:picks.length,style,scores,mixed:picks.some(c=>c.dmg==='AP')&&picks.some(c=>c.dmg==='AD'),frontline:avgTrait('frontline'),engage:avgTrait('engage'),dps:avgTrait('dps')};}
function forecast(s){const ps=lineup(s).map(x=>x[1]),opp=next(s),op=D.players.filter(p=>clubOf(s,p)===opp?.id&&R.includes(p.role)),oppPower=avg(R.map(r=>Math.max(65,...op.filter(p=>p.role===r).map(rating))));const chemistry=chem(ps),own=avg(ps.map(p=>p.overall))+(chemistry-50)*.09,profile=draftProfile(s);let bonus=0;if(profile.count===5){bonus=avg(R.map(r=>{let p=player(s,s.lineup[r]),c=D.champions.find(x=>x.key===s.draft[r]);return Math.min(3,((p?.pool||[]).find(x=>x[0]===c?.name)?.[1]||0)*.12)+(c?.roles.includes(r)?1:-3);}));bonus+=(profile.mixed?1:-1.5)+(profile.frontline>=3?.6:-.6)+(profile.engage>=3?.6:-.6);}return {prob:ps.length===5?1/(1+Math.exp(-(own+bonus-oppPower)/9)):null,profile,oppPower,own,bonus};}
function simulate(s,card=false,rng=Math.random){const rnd=n=>Math.floor(rng()*n);let ps=card?R.map(r=>s.cards.find(c=>c.uid===s.squad[r])).filter(Boolean).map(c=>({...P[c.id],overall:c.rating})):lineup(s).map(x=>x[1]);if(ps.length!==5)return {error:'Complete as cinco posições antes de jogar.'};if(!card){const picks=R.map(r=>s.draft[r]);if(picks.some(x=>!x)||new Set(picks).size!==5)return {error:'Complete o draft com cinco campeões diferentes.'};if(R.some(r=>!D.champions.some(c=>c.key===s.draft[r]&&c.roles.includes(r))||s.bans.includes(s.draft[r])||(s.fearless&&s.used.includes(s.draft[r]))))return {error:'Draft inválido: confira posições, bans e Fearless.'};}const opp=card?{name:'Nexus Rivals (IA)',id:'ai'}:next(s);const op=D.players.filter(p=>clubOf(s,p)===opp.id&&R.includes(p.role));const oppPower=card?72+rnd(16):avg(R.map(r=>Math.max(65,...op.filter(p=>p.role===r).map(rating))));const chemistry=chem(ps), own=avg(ps.map(p=>p.overall))+(chemistry-50)*.09;const bonus=card?0:avg(R.map(r=>{let p=player(s,s.lineup[r]),c=D.champions.find(x=>x.key===s.draft[r]);return Math.min(3,((p.pool||[]).find(x=>x[0]===c?.name)?.[1]||0)*.12)+(c?.roles.includes(r)?1:-3); }));const prob=card?1/(1+Math.exp(-(own+bonus-oppPower)/9)):forecast(s).prob;let win=rng()<prob;let kills=win?18+rnd(13):5+rnd(12), enemy=win?5+rnd(12):18+rnd(13);let result={day:s.day,opponent:opp.name,win,kills,enemy,minutes:25+rnd(16),chem:chemistry,prob:Math.round(prob*100),card,events:['Fase de rotas','Primeiro dragão','Disputa pelo Barão',win?'Nexus inimigo destruído':'Nexus aliado destruído']};if(card){s.cardWins+=+win;s.cardLosses+=+!win;s.coins+=win?350:120;}else{s.wins+=+win;s.losses+=+!win;if(!s.sandbox)s.money+=win?140000:50000;s.coins+=win?100:40;for(const p of ps)s.form[p.id]=cl((s.form[p.id]||0)+(win?1:-1),-5,5);if(s.fearless)s.used=[...new Set([...s.used,...Object.values(s.draft)])];if((s.wins+s.losses)%3===0)s.used=[];s.draft={};s.bans=[];train(s);}s.history.unshift(result);return result;}
// Rarity bands follow the real rating spread of the catalogue (ratings sit in a narrow range, so fixed cut-offs left Elite and Bronze at 0%).
// Target share of the non-Flash draw: Elite ~7%, Ouro ~18%, Prata ~35%, Bronze ~40%; each cut-off is the whole rating whose cumulative share is closest.
let _rb=null;function rarityBands(){const pl=D.players.filter(p=>R.includes(p.role)),sig=pl.length+':'+(pl[0]?.id||'');if(_rb&&_rb.sig===sig)return _rb;const rs=pl.map(p=>cl(rating(p),40,99)),n=rs.length||1,cut=f=>{let best=null,bd=9;for(const t of [...new Set(rs)].sort((a,b)=>b-a)){const share=rs.filter(x=>x>=t).length/n,d=Math.abs(share-f);if(d<bd){bd=d;best=t}}return best??99};_rb={sig,elite:cut(.07),ouro:cut(.25),prata:cut(.60)};return _rb}
function rarityOf(r){const b=rarityBands();return r>=b.elite?'ELITE':r>=b.ouro?'OURO':r>=b.prata?'PRATA':'BRONZE'}
function pack(s,rng=Math.random){const rnd=n=>Math.floor(rng()*n);if(!s.sandbox&&s.coins<500)return null;if(!s.sandbox)s.coins-=500;const pool=utPool(R),first=!(s.cards&&s.cards.length);let out=[];for(let i=0;i<5;i++){// P1-2: the first pack of a collection has one card per position (top, jungle, mid, adc, sup), so the automatic lineup can always be filled; later packs stay uniform
 let sub=first?pool.filter(x=>x.role===R[i]):pool;if(!sub.length)sub=pool;let p=sub[rnd(sub.length)],base=rating(p), roll=rng(),special=roll<.035, r=cl(base+(special?8:0),40,99);let c={uid:(s.cardSeq=(Number(s.cardSeq)||0)+1).toString(36)+'-'+rnd(1e9),id:p.id,role:p.role,rating:r,rarity:special?'FLASH':rarityOf(r)};s.cards.push(c);out.push(c);}return out;}
// Ultimate Team pool (owner 2026-12-09, 02-MSG-091/092): a player enters with a photo; OR without photo but with a current team that has a logo (shirt avatar);
// OR a free agent (no team) with a recorded history. Out: no photo and no team logo/history. With no photo hosted anywhere (tests, neutral build) the rule is off.
const hasHist=p=>!!(p&&((Array.isArray(p.history)&&p.history.length)||(Array.isArray(p.traj)&&p.traj.length)||(p.titles&&(Array.isArray(p.titles)?p.titles.length:typeof p.titles==='object'&&Object.keys(p.titles).length>0))));
const utEligible=p=>{if(!p)return false;if(p.photo)return true;const t=p.team?T[p.team]:null;return t?!!t.logo:hasHist(p)};
const utPool=roles=>{const ps=D.players.filter(p=>roles.includes(p.role));return D.players.some(p=>p.photo)?ps.filter(utEligible):ps};
g.NexusEngine={utPool,utEligible,D,R,P,T,clubOf,rating,rarityOf,rarityBands,initial,player,lineup,assign,swap,price,sign,autoLine,chem,next,draft,train,simulate,pack,opponents,draftProfile,forecast};})(typeof window==='undefined'?globalThis:window);

/* NEXUS 0.4.2 — original, abstract event simulator; no third-party bundles. */
(function install(g){
  "use strict";
  const E=g.NexusEngine,{D,R}=E, oldSim=E.simulate, oldForecast=E.forecast;
  const C=new Map(D.champions.map(c=>[c.key,c]));
  // Optional user-owned local reference data. Never execute imported content.
  let reference=null;
  const sourceRole=r=>r==="sup"?"support":r;
  const obj=v=>v&&typeof v==="object"&&!Array.isArray(v);
  const validNum=(v,lo,hi)=>typeof v==="number"&&Number.isFinite(v)&&v>=lo&&v<=hi;
  const boundedString=(v,n)=>typeof v==="string"&&v.length>0&&v.length<=n;
  const refFor=c=>reference?.champions?.get(c?.name)||reference?.champions?.get(c?.key);
  E.setReferenceData=function(data){
    if(data===null){reference=null;return E.referenceSummary()}
    if(!obj(data)||!obj(data.champions?.champions)||!obj(data.kits?.kits)||!obj(data.items?.items))throw Error("Acervo incompleto: champions.json, kits.json e items.json");
    const ch=new Map(),kits=new Map(),items=new Map(),matchups=new Map(),pairs=new Map();
    for(const [name,v] of Object.entries(data.items.items).slice(0,4000)){
      if(!/^\d{1,8}$/.test(name)||!Array.isArray(v)||!boundedString(v[0],100)||!validNum(v[1],1,10000))continue;
      items.set(name,{name:v[0],cost:Math.round(v[1])});
    }
    for(const [name,c] of Object.entries(data.champions.champions).slice(0,500)){
      if(!boundedString(name,100)||!obj(c)||!obj(c.roles))continue;
      const roles=new Map();
      for(const [r,v] of Object.entries(c.roles)){
        if(!["top","jungle","mid","adc","support"].includes(r)||!obj(v))continue;
        const build=v.build||{},ids=[build.boots,...(Array.isArray(build.core)?build.core.slice(0,3):[]),...(Array.isArray(build.late)?build.late.slice(0,3):[])].map(String).filter(id=>items.has(id));
        const scale=Array.isArray(v.scale)&&v.scale.length===5&&v.scale.every(x=>validNum(x,0,1))?v.scale.slice():null;
        roles.set(r,{build:[...new Set(ids)].slice(0,6),scale});
      }
      ch.set(name,{roles});
    }
    for(const [name,v] of Object.entries(data.kits.kits).slice(0,500)){
      if(!boundedString(name,100)||!Array.isArray(v))continue;
      const slots=new Map();
      for(const a of v.slice(0,4)){
        if(!obj(a)||!["Q","W","E","R"].includes(a.k)||!validNum(a.cd,.1,600)||!validNum(a.rng,0,30000)||!boundedString(a.n,120)||!["cc","aoe","shot","shield","dash","buff","global"].includes(a.t))continue;
        slots.set(a.k,{name:a.n,cd:Math.max(1,a.cd),range:a.rng,type:a.t});
      }
      if(slots.size)kits.set(name,slots);
    }
    const putPairs=(src,dst,allowed)=>{
      if(!obj(src))return;
      for(const [r,table] of Object.entries(src)){
        if(!allowed.includes(r)||!obj(table))continue;
        for(const [a,vs] of Object.entries(table).slice(0,500)){
          if(!ch.has(a)||!obj(vs))continue;
          for(const [b,v] of Object.entries(vs).slice(0,500)){
            if(!ch.has(b)||!Array.isArray(v)||!validNum(v[0],1,10000000)||!validNum(v[1],0,1))continue;
            dst.set(JSON.stringify([r,a,b]),{n:v[0],wr:v[1]});
          }
        }
      }
    };
    putPairs(data.champions.matchups,matchups,["top","jungle","mid","adc","support"]);
    putPairs(data.champions.synergy,pairs,["adc|support","jungle|mid","jungle|top","jungle|support","mid|support"]);
    if(!ch.size||!kits.size||!items.size)throw Error("Não há registros válidos nos três arquivos.");
    reference={champions:ch,kits,items,matchups,pairs,patch:boundedString(data.champions.patch,32)?data.champions.patch:"não informado"};
    return E.referenceSummary()
  };
  E.referenceSummary=()=>reference?{active:true,patch:reference.patch,champions:reference.champions.size,kits:reference.kits.size,items:reference.items.size,matchups:reference.matchups.size,synergies:reference.pairs.size}:{active:false};
  const shrink=row=>row?(row.wr-.5)*row.n/(row.n+200):0;
  function historicalEdge(a,b,r){
    if(!reference||!a||!b||!r)return 0;
    const role=sourceRole(r),direct=reference.matchups.get(JSON.stringify([role,a.name,b.name])),reverse=reference.matchups.get(JSON.stringify([role,b.name,a.name]));
    return direct&&reverse?(shrink(direct)-shrink(reverse))/2:direct?shrink(direct):-shrink(reverse);
  }
  function historicalPair(a,b,ra,rb){
    if(!reference||!a||!b)return 0;
    ra=sourceRole(ra);rb=sourceRole(rb);
    const direct=reference.pairs.get(JSON.stringify([ra+"|"+rb,a.name,b.name]));
    const reverse=reference.pairs.get(JSON.stringify([rb+"|"+ra,b.name,a.name]));
    return shrink(direct||reverse);
  }
  function scaleAt(c,r,m){const a=refFor(c)?.roles.get(sourceRole(r))?.scale;return a? (a[Math.min(4,Math.floor(m/9))]-.5):0}
  function skillAt(c,k){
    return reference?.kits.get(c?.name)?.get(["Q","W","E","R"][k])||null
  }
  function buildAt(c,r){const ids=refFor(c)?.roles.get(sourceRole(r))?.build||[];return ids.map(id=>reference.items.get(id)).filter(Boolean)}

  const cap=(x,a,b)=>Math.max(a,Math.min(b,x)), mean=a=>a.length?a.reduce((s,x)=>s+x,0)/a.length:0;
  const trait=(c,k)=>Number(c?.traits?.[k])||0;
  const sig=x=>1/(1+Math.exp(-x));
  const familiarity=(p,c)=>{const row=(p?.pool||[]).find(x=>x[0]===c.name||x[0]===c.key);return Math.min(5,Math.log1p(Math.max(0,Number(row?.[1])||0))*1.1)};
  const enemyTeam=s=>E.next(s);
  // M4 (audit P1-4): PURE. It no longer hires the free agent that fills a vacancy (that write happened on every render of the draft/lobby);
  // it computes the same hire (E.vacancyMoves) and overlays it, so what the draft shows is exactly what E.simulate will field after it commits (E.coverVacancies).
  function enemyPlayers(s){const op=enemyTeam(s);const hired=new Set((op&&E.vacancyMoves?E.vacancyMoves(s,op.id):[]).map(m=>m.id));
 // no synthetic filler (elenco-2-sem-reserva-ia): an empty position is simply absent; the season layer postpones the match
 return Object.fromEntries(R.map(r=>{const p=D.players.filter(x=>(hired.has(x.id)||E.clubOf(s,x)===op?.id)&&x.role===r).sort((a,b)=>E.rating(b)-E.rating(a))[0];return [r,p?{...p,overall:E.rating(p)}:null]}).filter(([,p])=>p))}
  // positions the next opponent still cannot field after trying a real free agent (E.coverVacancies)
  E.opponentGaps=function(s){const op=enemyTeam(s);if(!op)return [];const have=enemyPlayers(s);return R.filter(r=>!have[r])};
  function synergy(c,other){return (trait(c,"engage")*trait(other,"burst")+trait(c,"peel")*trait(other,"dps")+trait(c,"cc")*trait(other,"poke"))/120}
  function laneEdge(a,b,r){if(!a||!b)return 0;return cap(historicalEdge(a,b,r)*12+(trait(a,"poke")+trait(a,"sustain")+trait(a,"burst")+trait(a,"waveclear")-trait(b,"poke")-trait(b,"sustain")-trait(b,"burst")-trait(b,"waveclear"))/8,-3,3)}
  function choose(players,excluded,against={},fixed={}){
    const out={...fixed},taken=new Set([...excluded,...Object.values(fixed)]), todo=R.filter(r=>!out[r]);
    // Most constrained role first; backtracking ensures legal flex assignments.
    const options=r=>D.champions.filter(c=>c.roles.includes(r)&&!taken.has(c.key)).map(c=>({c,score:familiarity(players[r],c)+laneEdge(c,C.get(against[r]),r)+mean(Object.entries(out).map(([otherRole,k])=>synergy(c,C.get(k))+historicalPair(c,C.get(k),r,otherRole)*10))+0.14*(trait(c,"engage")+trait(c,"dps"))+(Object.values(out).length&&Object.values(out).every(k=>C.get(k)?.dmg===c.dmg)?-.5:0)})).sort((a,b)=>b.score-a.score||a.c.key.localeCompare(b.c.key));
    function search(left){if(!left.length)return true;const r=[...left].sort((a,b)=>options(a).length-options(b).length)[0];for(const {c} of options(r)){out[r]=c.key;taken.add(c.key);if(search(left.filter(x=>x!==r)))return true;taken.delete(c.key);delete out[r]}return false}
    return search(todo)?out:null;
  }
  function plan(players,excluded,against={},tactic="balanced"){
    return g.NexusDraft?.choose({roles:R,champions:D.champions,players,excluded,against,tactic,edge:laneEdge,pair:(a,b,r,q)=>(synergy(a,b)+synergy(b,a))/2+historicalPair(a,b,r,q)*10})||choose(players,excluded,against);
  }
  const blocked=s=>new Set([...(s.bans||[]),...(s.fearless?(s.used||[]):[])]);
  // Read-only helpers for draft modules (draft-phase.js). Same functions the planner uses.
  E.draftTools={laneEdge,synergy,historicalPair,enemyPlayers,enemyTeam,pair:(a,b,r,q)=>(synergy(a,b)+synergy(b,a))/2+historicalPair(a,b,r,q)*10};
  E.enemyDraft=function(s){return plan(enemyPlayers(s),new Set([...blocked(s),...Object.values(s.draft||{}).filter(Boolean)]),s.draft||{})||{}};
  E.draft=function(s){const players=Object.fromEntries(E.lineup(s));const excluded=blocked(s);const candidate=plan(players,excluded,{},s.tactic);if(!candidate)return false;
    const other=plan(enemyPlayers(s),new Set([...excluded,...Object.values(candidate)]),candidate);
    if(!other)return false;
    // Re-evaluate own draft against a legal provisional enemy composition.
    const refined=plan(players,new Set([...excluded,...Object.values(other)]),other,s.tactic);
    s.draft=refined||candidate;return true};
  function comp(picks,players){
    const cs=R.map(r=>C.get(picks[r])).filter(Boolean),t=k=>mean(cs.map(c=>trait(c,k)));
    const power=mean(R.map(r=>Number(players[r]?.overall)||65));
    const comfort=mean(R.map(r=>C.has(picks[r])?familiarity(players[r],C.get(picks[r])):0));
    const mix=cs.some(c=>c.dmg==="AP")&&cs.some(c=>c.dmg==="AD");
    const pair=mean(R.flatMap(r=>R.filter(q=>q!==r&&C.has(picks[r])&&C.has(picks[q])).map(q=>synergy(C.get(picks[r]),C.get(picks[q]))+historicalPair(C.get(picks[r]),C.get(picks[q]),r,q)*10)));
    return {power,comfort,mix,pair,early:(t("poke")+t("burst")+t("waveclear"))/3,mid:(t("engage")+t("cc")+t("mobility"))/3,late:(t("dps")+t("peel")+t("frontline"))/3,objective:(t("dps")+t("sustain")+t("cc"))/3};
  }
  function context(s){
    const own=Object.fromEntries(E.lineup(s)),opp=enemyPlayers(s),red=E.enemyDraft(s),blue=s.draft||{},a=comp(blue,own),b=comp(red,opp);
    const diff=(a.power-b.power)*.085+(a.comfort-b.comfort)*.14+(a.pair-b.pair)*.20+(Number(a.mix)-Number(b.mix))*.12+(E.chem(Object.values(own))-E.chem(Object.values(opp)))*.005;
    return {own,opp,red,blue,a,b,diff};
  }
  E.forecast=function(s){const base=oldForecast(s),x=context(s);if(R.some(r=>!x.own[r]||!x.blue[r]||!x.red[r]))return {...base,prob:null,enemyDraft:x.red};
    const strength=x.diff+.07*(x.a.early+x.a.mid+x.a.late-x.b.early-x.b.mid-x.b.late);
    return {...base,prob:cap(sig(strength),.05,.95),enemyDraft:x.red,own:x.a.power,oppPower:x.b.power,bonus:strength*9}};
function match(s,x,rng){
 const scores=[0,1].map(()=>({kills:0,gold:2500,towers:0,dragons:0,barons:0,heralds:0,vision:0,inhibitors:0,ganks:0,invasions:0,rotations:0,retreats:0,recalls:0,contests:0,structureDamage:0,minionsSpawned:0,minionsLost:0,physicalDamage:0,magicDamage:0,mitigated:0}));
 const teams=[x.own,x.opp],picks=[x.blue,x.red],events=[],timeline=[];
 const tactics={balanced:{fight:1,vision:1,objective:1,push:1},aggressive:{fight:1.22,vision:.9,objective:.95,push:1},objectives:{fight:.97,vision:1.18,objective:1.3,push:1},split:{fight:.83,vision:1.02,objective:.92,push:1.04},scaling:{fight:.82,vision:1.04,objective:.98,push:.92}};
 const tacs=[s.tactic,s.redTactic];// current tactic of each side; redTactic: only squadMatch sets it. Coach decisions (s.coachDecisions) change it from a given minute on
 const strat=[tactics[tacs[0]]||tactics.balanced,tactics[tacs[1]]||tactics.balanced];
 const coachDec=(Array.isArray(s.coachDecisions)?s.coachDecisions:[]).filter(d=>d&&Number.isInteger(d.t)&&d.t>=1&&d.t<=60&&(d.side===0||d.side===1)&&tactics[d.tactic]).sort((a,b)=>a.t-b.t||a.side-b.side),coachApplied=[];
 const roles=R;
 const rows=teams.map((ps,i)=>roles.map(r=>{
  const c=C.get(picks[i][r]),p=ps[r];
  const st=p.stats||{},agg=((Number(st.k)||2.5)/2.5+(Number(st.d)||2.6)/2.6)/2+((Number(st.kp)||.6)-.6)*.5,style=!p.stats?"equilibrado":agg>1.12?"agressivo":agg<.88?"seguro":"equilibrado";
  return {style,role:r,name:p.name,champion:c.key,kills:0,deaths:0,assists:0,cs:0,gold:500,spent:0,level:1,xp:0,damage:0,damageTaken:0,wards:0,casts:0,items:[],rating:p.overall,ready:0,cd:[0,0,0,0],hp:1000,shield:0,shieldUntil:0,controlledUntil:0,spellCounts:[0,0,0,0],healing:0,shielding:0,gear:[],zone:({top:"top",jungle:i?"redJungle":"blueJungle",mid:"mid",adc:"bot",sup:"bot"})[r],roams:0,gankKills:0,retreats:0,recalls:0,missedSpells:0,blockedSpells:0,focus:0,returning:false,towerDamageTaken:0,structureDamage:0,physicalDamage:0,magicDamage:0,mitigated:0,lifestealHealing:0,itemEffects:[]};
 }));
 const champions=rows.map(side=>side.map(p=>C.get(p.champion)));
 const feed=[];
 // E10 (MSG-110): text events also carry `at` (absolute seconds, the engine clock of the minute step that produced them) so "Por que perdi?" can say how long after a fight an objective fell. Only a new field: nothing reads it yet in the engine, no rng is touched, results are identical.
 let tNow=0;
 const log=(m,t)=>{events.push(`${m} min · ${t}`);feed.push({m,text:t,at:Math.round(tNow)})};
 const money=(i,j,n)=>{n=Math.max(0,Math.round(n));rows[i][j].gold+=n;scores[i].gold+=n};
 const award=(i,n)=>{let q=Math.floor(n/5);for(let j=0;j<5;j++)money(i,j,q+(j===0?n-q*5:0))};
 const random=(a,b)=>a+rng()*(b-a);
 const alive=(i,t)=>rows[i].map((p,j)=>{if(p.ready>t)return -1;if(p.hp<=0)p.hp=1000+p.level*60;return j}).filter(j=>j>=0);
 const sample=(arr,w)=>{if(!arr.length)return null;let weights=arr.map(j=>Math.max(.01,w(j))),r=rng()*weights.reduce((a,b)=>a+b,0);for(let k=0;k<arr.length;k++){r-=weights[k];if(r<=0)return arr[k]}return arr[arr.length-1]};
 const tstat=(i,j,k)=>trait(champions[i][j],k);
 const zones=["top","mid","bot","blueJungle","redJungle","riverTop","riverBot","blueBase","redBase"];
 const adjacent={top:["riverTop","blueJungle","redJungle"],mid:["riverTop","riverBot","blueJungle","redJungle"],bot:["riverBot","blueJungle","redJungle"],blueJungle:["top","mid","bot","riverTop","riverBot","blueBase"],redJungle:["top","mid","bot","riverTop","riverBot","redBase"],riverTop:["top","mid","blueJungle","redJungle"],riverBot:["bot","mid","blueJungle","redJungle"],blueBase:["blueJungle"],redBase:["redJungle"]};
 const snapshots=[],wards=[{},{}];
 const lanes=["top","mid","bot"];
 // Each structure belongs to its defending team. Waves are aggregate troop counts.
 const structures=[0,1].map(()=>({lanes:Object.fromEntries(lanes.map(z=>[z,{towers:[1100,1350,1550],inhibitor:1150,respawn:0}])),baseTowers:[1600,1600],nexus:2200}));
 const waves=[0,1].map(()=>Object.fromEntries(lanes.map(z=>[z,0])));
 const buffs=[0,1].map(()=>({baronUntil:0,heraldUntil:0,dragonStacks:0,soul:false,elderUntil:0,elders:0}));
 const activeBuff=(i,m)=>buffs[i].baronUntil>m;
 const maxHP=p=>1000+p.level*60;
 function structureSummary(){return structures.map(q=>({lanes:Object.fromEntries(lanes.map(z=>[z,{towers:[...q.lanes[z].towers],inhibitor:q.lanes[z].inhibitor,respawn:q.lanes[z].respawn}])),baseTowers:[...q.baseTowers],nexus:q.nexus}))}
 function waveStep(m){
  for(let i=0;i<2;i++)for(const z of lanes){
   const enemy=structures[1-i].lanes[z];
   const n=12+(m%3===0?2:0)+(enemy.inhibitor===0?4:0);
   waves[i][z]+=n;scores[i].minionsSpawned+=n;
   if(waves[i][z]>36){scores[i].minionsLost+=waves[i][z]-36;waves[i][z]=36}
  }
  for(const z of lanes){
   const clash=Math.min(waves[0][z],waves[1][z],7);
   for(let i=0;i<2;i++){waves[i][z]-=clash;scores[i].minionsLost+=clash}
  }
 }
 function siege(m,t){
  // Lane towers must fall in order, then inhibitors, then the two Nexus towers.
  for(let i=0;i<2;i++)for(const z of lanes){
   const target=structures[1-i].lanes[z];
   if(target.inhibitor===0&&target.respawn<=m){target.inhibitor=1150;target.respawn=0;log(m,"Inibidor restaurado · "+(i?"Azul":"Vermelho")+" "+z)}
  }
  const attackers=[0,1].map(i=>alive(i,t).filter(j=>!rows[i][j].returning&&!rows[i][j].zone.endsWith("Base")));
  function strike(i,z,arr,defenders,holder,key){
   if(!arr.length||!waves[i][z]||holder[key]<=0)return false;
   const q=scores[i],b=buffs[i],def=defenders.length;
   const wave=waves[i][z],strength=arr.reduce((v,j)=>{const p=rows[i][j];return v+95+p.level*8+itemPower(p,"attack")*3+tstat(i,j,"splitpush")*9},0);
   const power=Math.round((strength+wave*17)*(activeBuff(i,m)?1.40:1)*(b.heraldUntil>m?1.32:1)*strat[i].push*random(.85,1.15)/(1+def*.39));
   const hit=Math.min(holder[key],Math.max(0,power));holder[key]-=hit;q.structureDamage+=hit;
   const share=Math.floor(hit/arr.length);arr.forEach((j,k)=>rows[i][j].structureDamage+=share+(k===0?hit-share*arr.length:0));
   const loss=Math.min(waves[i][z],3+def*2+(holder[key]>0?3:0));waves[i][z]-=loss;q.minionsLost+=loss;
   // Defensive tower fire is absorbed by a wave first; surviving splash is nonlethal in this abstraction.
   if(wave<8&&arr.length&&holder[key]>0){
    const p=rows[i][arr[0]],dmg=Math.min(Math.max(0,p.hp-1),Math.round(65+def*12));p.hp-=dmg;p.towerDamageTaken+=dmg
   }
   return holder[key]===0
  }
  if(m<6)return -1;
  for(const z of lanes)for(let i=0;i<2;i++){
   const arr=attackers[i].filter(j=>rows[i][j].zone===z);
   const defenders=attackers[1-i].filter(j=>rows[1-i][j].zone===z);
   const q=structures[1-i].lanes[z],k=q.towers.findIndex(hp=>hp>0);
   if(k>=0){if(strike(i,z,arr,defenders,q.towers,k)){scores[i].towers++;award(i,500);log(m,"Torre "+(k+1)+" "+z+" · "+(i?"Vermelho":"Azul"))}}
   else if(q.inhibitor>0&&strike(i,z,arr,defenders,q,"inhibitor")){q.respawn=m+5;scores[i].inhibitors++;award(i,150);log(m,"Inibidor "+z+" · "+(i?"Vermelho":"Azul"))}
  }
  // Base attack requires at least one currently down inhibitor and its lane wave.
  if(m>=18)for(const i of (m%2?[0,1]:[1,0])){
   const target=structures[1-i],z=lanes.filter(z=>target.lanes[z].inhibitor===0&&waves[i][z]>0).sort((a,b)=>waves[i][b]-waves[i][a])[0];if(!z)continue;
   const arr=attackers[i].filter(j=>rows[i][j].zone===z||near(rows[i][j].zone,z));
   const def=attackers[1-i].filter(j=>near(rows[1-i][j].zone,z));
   if(arr.length<2)continue;
   const k=target.baseTowers.findIndex(hp=>hp>0);
   if(k>=0){if(strike(i,z,arr,def,target.baseTowers,k)){scores[i].towers++;award(i,500);log(m,"Torre do Nexus · "+(i?"Vermelho":"Azul"))}}
   else if(strike(i,z,arr,def,target,"nexus"))return i;
  }
  return -1
 }

 const home=i=>i?"redBase":"blueBase",jungle=i=>i?"redJungle":"blueJungle";
 const near=(a,b)=>a===b||(adjacent[a]||[]).includes(b);
 const move=(i,p,goal)=>{if(p.zone===goal)return;const q=[[p.zone]],seen=new Set([p.zone]);while(q.length){const path=q.shift(),z=path.at(-1);if(z===goal){p.zone=path[1];p.roams++;scores[i].rotations++;return}for(const n of adjacent[z]||[])if(!seen.has(n)){seen.add(n);q.push([...path,n])}}};
 const laneFor=r=>r==="adc"||r==="sup"?"bot":r;
 const laneLead=(i,z)=>{const ps=rows[i].filter(p=>p.role!=="jungle"&&laneFor(p.role)===z),op=rows[1-i].filter(p=>p.role!=="jungle"&&laneFor(p.role)===z);return mean(ps.map(p=>p.gold))-mean(op.map(p=>p.gold))};
 function rotate(m,t){
  for(let i=0;i<2;i++){
   const jg=rows[i][1],dragonDue=m>=5&&m-lastDragon>=(buffs.some(b=>b.soul)?6:4),baronDue=m>=20&&m-lastBaron>=5;
   const obj=baronDue?"riverTop":dragonDue?"riverBot":null;
   const tactic=i?(tacs[1]||"balanced"):tacs[0];
   const gankLane=["top","mid","bot"].map(z=>({z,v:laneLead(i,z)*.001+(rng()-.5)*1.8-(wards[1-i][z]>m?.5:0)})).sort((a,b)=>b.v-a.v)[0].z;
   let jungleGoal=jungle(i),gank=false,invade=false;
   if(obj&&rng()<(tactic==="objectives"?.92:.72))jungleGoal=obj;
   else if(m>=3&&rng()<(tactic==="aggressive"?.66:.49)){jungleGoal=gankLane;gank=true}
   else if(m>=4&&rng()<.20&&laneLead(i,"mid")>=-800){jungleGoal=jungle(1-i);invade=true}
   for(let j=0;j<5;j++){
    const p=rows[i][j];if(p.ready>t){p.zone=home(i);p.returning=false;continue}
    let goal=p.role==="jungle"?jungleGoal:laneFor(p.role);
    if(p.hp<Math.max(240,(1000+p.level*60)*(p.style==="agressivo"?.16:p.style==="seguro"?.32:.24))&&m>3||p.returning){goal=home(i);if(!p.returning){p.returning=true;p.retreats++;scores[i].retreats++}}
    else if(p.role!=="jungle"&&obj&&m>=5&&rng()<(tactic==="objectives"?.74:p.role==="sup"?.66:m>=15?.54:.24))goal=obj;
    else if(p.role==="sup"&&m>=7&&rng()<.30)goal="mid";
    else if(m>=15&&p.role!=="jungle"&&tactic!=="split"&&rng()<.40){const target=structures[1-i].lanes;goal=lanes.slice().sort((a,b)=>(target[a].towers.reduce((n,h)=>n+h,0)+target[a].inhibitor)-(target[b].towers.reduce((n,h)=>n+h,0)+target[b].inhibitor))[0]}
    move(i,p,goal);
    if(p.zone===home(i)&&p.ready<=t){p.hp=1000+p.level*60;if(p.returning){p.recalls++;scores[i].recalls++;p.returning=false}purchase(p)}
   }
   if(jg.ready<=t&&gank&&jg.zone===gankLane&&rows[1-i].some(p=>p.zone===gankLane&&p.ready<=t)){
     scores[i].ganks++;if(rng()<.35)log(m,"Gank "+gankLane+" · "+(i?"Vermelho":"Azul"))
   }
   if(jg.ready<=t&&invade&&jg.zone===jungle(1-i)){scores[i].invasions++;money(i,1,65);if(rng()<.35)log(m,"Invasão · "+(i?"Vermelho":"Azul"))}
  }
 }
 function snap(m,t){snapshots.push({minute:m,blue:scores[0].gold,red:scores[1].gold,kills:[scores[0].kills,scores[1].kills],towers:[scores[0].towers,scores[1].towers],positions:rows.map(side=>side.map(p=>({role:p.role,zone:p.zone,hp:Math.max(0,Math.round(p.hp)),maxHp:1000+p.level*60,alive:p.ready<=t,respawn:p.ready>t?Math.ceil(p.ready-t):0,level:p.level,gold:Math.round(p.gold),k:p.kills,d:p.deaths,a:p.assists,items:p.items.slice(-6)}))),structures:structureSummary(),waves:waves.map(x=>({...x})),buffs:buffs.map(x=>({...x}))})}

 // Independent abstract gear effects. Named reference builds provide names/prices only.
 const gear=[
 {name:"Botas",cost:300,attack:0,armor:0,magicResist:0,penetration:0,haste:2,sustain:0,effect:"mobilidade"},
 {name:"Componente ofensivo",cost:850,attack:3,armor:2,magicResist:2,penetration:0,haste:0,sustain:0,effect:"dano"},
 {name:"Item principal",cost:2400,attack:7,armor:4,magicResist:4,penetration:3,haste:5,sustain:0,effect:"núcleo ofensivo"},
 {name:"Item avançado",cost:2900,attack:8,armor:5,magicResist:5,penetration:4,haste:5,sustain:0,effect:"dano"},
 {name:"Item final",cost:3100,attack:9,armor:6,magicResist:6,penetration:5,haste:5,sustain:0,effect:"dano"},
 {name:"Item situacional",cost:2500,attack:5,armor:7,magicResist:7,penetration:0,haste:5,sustain:.03,effect:"equilibrado"}
 ];
 const alternatives=[
 {name:"Proteção física",cost:2500,attack:3,armor:29,magicResist:3,penetration:0,haste:3,sustain:0,effect:"armadura"},
 {name:"Proteção mágica",cost:2500,attack:3,armor:3,magicResist:29,penetration:0,haste:3,sustain:0,effect:"resistência mágica"},
 {name:"Penetração",cost:2700,attack:7,armor:0,magicResist:0,penetration:20,haste:4,sustain:0,effect:"penetração"},
 {name:"Sustentação",cost:2600,attack:5,armor:4,magicResist:4,penetration:0,haste:3,sustain:.08,effect:"cura por dano"},
 {name:"Recarga e utilidade",cost:2400,attack:3,armor:7,magicResist:7,penetration:0,haste:20,sustain:0,effect:"aceleração"}
 ];
 const damageMix=c=>c?.dmg==="AP"?.25:c?.dmg==="AD"?.82:.55;
 function itemPower(p,key){return p.gear.reduce((a,b)=>a+(Number(b[key])||0),0)}
 function purchase(p){
  const k=p.items.length;if(k>=6)return;
  const side=rows[0].includes(p)?0:1,enemy=rows[1-side],own=rows[side],c=C.get(p.champion);
  const physical=mean(champions[1-side].map(damageMix));
  const enemyArmor=mean(enemy.map(q=>itemPower(q,damageMix(c)>.5?"armor":"magicResist")));
  const enemyFront=mean(champions[1-side].map(q=>trait(q,"frontline")));
  const roleTank=p.role==="sup"||trait(c,"frontline")>=6;
  const options=alternatives.map(q=>({q,score:q.effect==="armadura"?(physical-.5)*5+(roleTank?1.3:0):q.effect==="resistência mágica"?(.5-physical)*5+(roleTank?1.3:0):q.effect==="penetração"?enemyArmor/13+enemyFront*.22:q.effect==="cura por dano"?1.3+(p.deaths>2?.6:0)+trait(c,"dps")*.09:q.effect==="aceleração"?(p.role==="sup"?2.3:1)+trait(c,"cc")*.09:0})).filter(o=>!p.gear.some(q=>q.effect===o.q.effect)).sort((a,b)=>b.score-a.score);
  let item=gear[k];
  if(k>=2&&options[0]&&options[0].score>1.45)item=options[0].q;
  const named=buildAt(c,p.role)[k];
  // A reference name is not a verified effect: show the modeled effect separately.
  if(named&&item===gear[k])item={...item,name:named.name,cost:named.cost};
  if(p.gold-p.spent>=item.cost){p.items.push(item.name);p.gear.push({...item});p.itemEffects.push(item.effect);p.spent+=item.cost}
 }
 function resistance(p,key,c){return 22+p.level*1.8+trait(c,"frontline")*2+itemPower(p,key)}
 function reduceDamage(raw,attacker,defender,ac,dc){
  const mix=damageMix(ac),pen=itemPower(attacker,"penetration");
  const armor=Math.max(0,resistance(defender,"armor",dc)-pen),mr=Math.max(0,resistance(defender,"magicResist",dc)-pen);
  return [Math.round(raw*mix*100/(100+armor)),Math.round(raw*(1-mix)*100/(100+mr))];
 }
 // calibration (owner 7450186628, ChatGPT 7450261129): the team gap weighs .15 per fight (was .75). Dozens of fights per
 // game turned a 2-3 point gap into 75% wins and 8 points into 98%; now the simulated rate follows the engine forecast
 // (logistic, /9): 3 pts ~60%, 8 pts ~77%, 12 pts ~85% (96 games per gap, seeds fixed). Saves and stored results unchanged.
 function pressure(m,extra=0){let phase=m<15?"early":m<26?"mid":"late";let vision=cap((scores[0].vision-scores[1].vision)*.018,-.3,.3);let form=mean(Object.values(x.own).map(p=>p.form||0))*.025;const paceOf=tc=>tc==="scaling"?(m<15?-.12:.15):0;let pace=paceOf(tacs[0])-paceOf(tacs[1]);return cap(sig(x.diff*.15+(x.a[phase]-x.b[phase])*.15+cap((scores[0].gold-scores[1].gold)/10000,-.52,.52)+vision+form+pace+extra),.18,.82)}
 function fight(m,t,kind){
  let aa=alive(0,t),bb=alive(1,t);if(!aa.length||!bb.length)return;const areas=zones.filter(z=>!z.endsWith("Base")&&((aa.some(j=>rows[0][j].zone===z)&&bb.some(j=>near(rows[1][j].zone,z)&&!rows[1][j].zone.endsWith("Base")))||(bb.some(j=>rows[1][j].zone===z)&&aa.some(j=>near(rows[0][j].zone,z)&&!rows[0][j].zone.endsWith("Base")))));if(!areas.length)return;const zone=areas[Math.floor(rng()*areas.length)];aa=aa.filter(j=>near(rows[0][j].zone,zone)&&!rows[0][j].zone.endsWith("Base"));bb=bb.filter(j=>near(rows[1][j].zone,zone)&&!rows[1][j].zone.endsWith("Base"));if(!aa.length||!bb.length)return;
  let pool=[aa,bb],edge=pressure(m,(Math.log(strat[0].fight)-Math.log(strat[1].fight))*.35+mean(R.map(r=>scaleAt(C.get(x.blue[r]),r,m)-scaleAt(C.get(x.red[r]),r,m)))*1.5);
  const side=rng()<edge?0:1,other=1-side;
  const available=pool[side].filter(j=>rows[side][j].controlledUntil<=t&&!rows[side][j].returning);if(!available.length)return;const atk=sample(available,j=>{const p=rows[side][j];return (p.rating/70)*(p.style==="agressivo"?1.2:p.style==="seguro"?.85:1)*(1+tstat(side,j,"burst")*.09+tstat(side,j,"dps")*.09)*(1+p.items.length*.10)});
  const def=sample(pool[other],j=>{const p=rows[other][j],a=rows[side][atk],distance=p.zone===a.zone?1:.55;const vulnerable=1+1.8*(1-cap(p.hp/(1000+p.level*60),0,1));const carry=p.role==="adc"||p.role==="mid"?1.3:1;const frontline=1+tstat(other,j,"frontline")*.08+tstat(other,j,"mobility")*.05+p.items.length*.06;const screen=pool[other].some(k=>k!==j&&rows[other][k].zone===p.zone&&tstat(other,k,"peel")>=6)?1.25:1;return distance*vulnerable*carry/(frontline*screen)});
  const a=rows[side][atk],d=rows[other][def];a.focus++;const distance=a.zone===d.zone?350:900;
  // Original ability archetypes, not champion-specific spell formulas.
  let damage=70+a.level*13+itemPower(a,"attack")*8+tstat(side,atk,"dps")*10;
  for(let k=0;k<4;k++){
   if(a.cd[k]>t||k===3&&a.level<6||k===1&&a.level<2||k===2&&a.level<3)continue;
   const traitKey=["burst","cc","mobility","engage"][k];
   const ability=skillAt(champions[side][atk],k);
   const type0=ability?.type;const defensive=type0==="shield"||type0==="buff";if(ability&&!defensive&&type0!=="global"&&type0!=="dash"&&ability.range>0&&ability.range<distance){a.blockedSpells++;continue}
   const accuracy=cap(.69+(a.rating-70)*.006+tstat(side,atk,"cc")*.012-tstat(other,def,"mobility")*.018,.38,.94);
   if(rng()<.82){const amount=30+a.level*7+tstat(side,atk,traitKey)*11;
     const type=ability?.type;
     // The source type is an approximate classifier, not a complete LoL spell definition.
     if(type==="shield"){a.shield=Math.max(a.shield,Math.round(amount));a.shieldUntil=t+8;a.shielding+=Math.round(amount)}
     else if(type==="buff"){const heal=Math.max(0,Math.min(Math.round(amount*.65),1000+a.level*60-a.hp));a.hp+=heal;a.healing+=heal;damage+=amount*.2}
     else if(rng()<accuracy||type==="global"){damage+=amount*(type==="aoe"?1.15:type==="dash"?.75:1);if(type==="cc")d.controlledUntil=Math.max(d.controlledUntil,t+8)}else a.missedSpells++;
     a.casts++;a.spellCounts[k]++;a.cd[k]=t+(ability?.cd??[8,12,10,85][k])*100/(100+itemPower(a,"haste"))
   }
  }
  damage=Math.round(damage*random(.78,1.22)*(1+Math.min(4,buffs[side].dragonStacks)*.035)*(buffs[side].soul?1.08:1)*(buffs[side].elderUntil>m?1.2:1)*(activeBuff(side,m)?1.12:1));
  const hit=(q,raw)=>{
   const [ad,ap]=reduceDamage(raw,q,d,C.get(q.champion),C.get(d.champion)),total=ad+ap;
   const mitigation=Math.max(0,raw-total);d.mitigated+=mitigation;scores[other].mitigated+=mitigation;
   const absorbed=d.shieldUntil>=t?Math.min(d.shield,total):0;d.shield=Math.max(0,d.shield-absorbed);
   const actual=Math.max(0,Math.min(Math.max(0,d.hp),total-absorbed)),physical=total?Math.round(actual*ad/total):0,magic=actual-physical;
   q.damage+=actual;q.physicalDamage+=physical;q.magicDamage+=magic;scores[side].physicalDamage+=physical;scores[side].magicDamage+=magic;
   d.damageTaken+=actual;d.hp-=actual;
   const heal=Math.max(0,Math.min(Math.round(actual*itemPower(q,"sustain")),maxHP(q)-q.hp));q.hp+=heal;q.healing+=heal;q.lifestealHealing+=heal;
   return actual
  };
  let finisher=atk;const firstHit=hit(a,damage);
  // Teammate contributions during a skirmish; assist eligibility follows actual contributions.
  const participants=[];
  for(const j of pool[side])if(j!==atk&&d.hp>0&&!rows[side][j].returning&&rows[side][j].controlledUntil<=t&&near(rows[side][j].zone,d.zone)&&rng()<(kind==="teamfight"?.72:.32)){
   const q=rows[side][j],v=Math.round((45+q.level*8+tstat(side,j,"poke")*6)*random(.8,1.2));
   if(hit(q,v)>0){participants.push(j);if(d.hp<=0)finisher=j}
  }
  if(d.hp<=0){const killer=rows[side][finisher];killer.kills++;d.deaths++;scores[side].kills++;money(side,finisher,300);const helpers=[...new Set([...(firstHit>0?[atk]:[]),...participants])].filter(j=>j!==finisher);for(const j of helpers){rows[side][j].assists++;money(side,j,Math.round(150/helpers.length))}if(m<15&&["top","mid","bot"].includes(zone)&&rows[side][1].zone===zone&&[finisher,...helpers].includes(1))rows[side][1].gankKills++;
   d.ready=t+Math.min(60,12+d.level*2);
   feed.push({m,t,type:"kill",side,killer:finisher,victim:def,assists:helpers.slice(),zone,kind,level:d.level,ready:d.ready});d.hp=0;d.shield=0;d.controlledUntil=0;d.zone=home(other);d.returning=false;
   if(scores[0].kills+scores[1].kills===1)log(m,`First blood · ${side?"Vermelho":"Azul"} · ${killer.name}`);
   if(kind==="teamfight"&&rng()<.25)log(m,`Luta · ${killer.name} elimina ${d.name}`);
  }
 }
 function objective(m,t,type,amount){const z=type==="dragons"?"riverBot":"riverTop";const local=i=>alive(i,t).filter(j=>near(rows[i][j].zone,z)&&!rows[i][j].zone.endsWith("Base")).length;const a=local(0),b=local(1);if(!a&&!b)return false;if(a&&b){scores[0].contests++;scores[1].contests++}let p=pressure(m,(x.a.objective-x.b.objective)*.10+(a-b)*.25+((wards[0][z]>m?1:0)-(wards[1][z]>m?1:0))*.25+(Math.log(strat[0].objective)-Math.log(strat[1].objective))*.5);const i=!b?0:!a?1:rng()<p?0:1;scores[i][type]++;if(type==="dragons"){if(buffs.some(b=>b.soul)){buffs[i].elderUntil=m+3;buffs[i].elders++;log(m,`Dragão Ancião · ${i?"Vermelho":"Azul"}`)}else{buffs[i].dragonStacks++;if(buffs[i].dragonStacks>=4){buffs[i].soul=true;log(m,`Alma do dragão · ${i?"Vermelho":"Azul"}`)}}}else if(type==="barons")buffs[i].baronUntil=m+4;else if(type==="heralds")buffs[i].heraldUntil=m+3;award(i,amount);log(m,`${{dragons:"Dragão",barons:"Barão",heralds:"Arauto"}[type]} · ${i?"Vermelho":"Azul"}`);return true}
 let win=-1,minutes=60,lastDragon=0,lastBaron=0;
 for(let m=1;m<=60;m++){
  let t=m*60;tNow=t;for(const d of coachDec)if(d.t===m){tacs[d.side]=d.tactic;strat[d.side]=tactics[d.tactic];coachApplied.push({t:d.t,side:d.side,tactic:d.tactic})}waveStep(m);
  for(let i=0;i<2;i++)for(let j=0;j<5;j++){
   let p=rows[i][j],c=champions[i][j];if(p.ready<=t&&p.hp<=0)p.hp=1000+p.level*60;
   let base=p.role==="sup"?1.5:p.role==="jungle"?5.5:6.8;
   let lane=laneEdge(c,champions[1-i][j],p.role);
   let n=cap(Math.round(base+(p.rating-70)*.05+lane*.25+random(-1.6,1.6)),0,11);
   if(p.ready>t||p.zone.endsWith("Base")||p.returning)n=0;else if(p.role!=="jungle"&&p.zone!==laneFor(p.role))n=Math.floor(n*.45);
   if(p.role!=="jungle"&&["top","mid","bot"].includes(p.zone)){n=Math.min(n,waves[1-i][p.zone]);waves[1-i][p.zone]-=n;scores[1-i].minionsLost+=n}p.cs+=n;money(i,j,115+n*20);
   p.xp+=(p.ready>t?0:Math.round((p.returning?.45:1)*(100+n*48)));p.level=cap(1+Math.floor(p.xp/560),1,18);
   if(m%3===0&&p.ready<=t)purchase(p);
   if(p.ready<=t){p.hp=Math.min(1000+p.level*60,p.hp+140+tstat(i,j,"sustain")*20);if(rng()<(.25+(p.role==="sup"?.46:p.role==="jungle"?.15:0))*strat[i].vision){p.wards++;scores[i].vision++;wards[i][p.zone]=m+2}}
  }
  rotate(m,t);
  if(m>=3){let rounds=m<14?5:m<24?6:7;for(let k=0;k<rounds;k++)if(rng()<.89)fight(m,t+k*7,m<15?"skirmish":"teamfight")}
  tNow=t+55;// objectives and sieges resolve at the end of the minute step
  // Elemental dragons until a soul; afterwards only the Elder spawns (every 6 minutes).
  if(m>=5&&m-lastDragon>=(buffs.some(b=>b.soul)?6:5)&&rng()<.66&&objective(m,t+55,"dragons",350))lastDragon=m;
  if(m===15)objective(m,t+55,"heralds",450);
  if(m>=20&&m-lastBaron>=6&&rng()<.35&&objective(m,t+55,"barons",1250))lastBaron=m;
  const siegeWinner=siege(m,t+55);
  snap(m,t+55);
  if(m%5===0)timeline.push({minute:m,blue:scores[0].gold,red:scores[1].gold});
  if(siegeWinner>=0){win=siegeWinner;minutes=m;break}

 }
 const capped=win<0;if(capped)win=rng()<pressure(60)?0:1;
 log(minutes,capped?`Limite de simulação · desempate ${win?"vermelho":"azul"}`:`Nexus ${win?"azul":"vermelho"} destruído`);
 if(timeline.at(-1)?.minute!==minutes)timeline.push({minute:minutes,blue:scores[0].gold,red:scores[1].gold});
 const mvp=rows[win].reduce((a,b)=>a.kills*3+a.assists-a.deaths+a.damage/250>b.kills*3+b.assists-b.deaths+b.damage/250?a:b).name;
 const clean=rows.map(side=>side.map(q=>{const armor=Math.round(resistance(q,"armor",C.get(q.champion))),magicResist=Math.round(resistance(q,"magicResist",C.get(q.champion)));const {ready,cd,hp,rating,xp,gear,shield,shieldUntil,controlledUntil,returning,...p}=q;return {...p,armor,magicResist}}));
 return {win:win===0,kills:scores[0].kills,enemy:scores[1].kills,minutes,events,report:{...(coachApplied.length?{coach:coachApplied}:{}),blue:scores[0],red:scores[1],players:clean,timeline,enemyDraft:{...x.red},capped,mvp,tactic:s.tactic||"balanced",model:7,reference:E.referenceSummary(),snapshots,structures:structureSummary(),waves:waves.map(x=>({...x})),buffs:buffs.map(x=>({...x})),feed}};
}
  E.simulate=function(s,card=false,rng=Math.random){
    if(card)return cardBattle(s,rng);
    // M5 (audit P1-6): with no rng supplied the match no longer uses Math.random. The seed comes from the career state (team, day, record, number of matches played, opponent),
    // is stored in the save before the match and cleared after it, so reloading and replaying the same match gives the same result. The draft is NOT part of the seed (changing picks does not re-roll luck).
    if(rng===Math.random){const seed=matchSeed(s);s.matchSeed=seed;rng=seededRng(seed)}
    {const op=enemyTeam(s);if(op&&E.coverVacancies)E.coverVacancies(s,op.id)}// M4: the opponent's vacancy is filled here (a real match), never by looking at the draft screen
    const x=context(s),picks=R.map(r=>x.blue[r]),excluded=blocked(s);
    if(R.some(r=>!x.own[r]))return {error:"Complete as cinco posições antes de jogar."};
    if(picks.some(k=>!k)||new Set(picks).size!==5||R.some(r=>!C.get(x.blue[r])?.roles.includes(r)||excluded.has(x.blue[r])))return {error:"Draft inválido: confira posições, bans e Fearless."};
    if(R.some(r=>!x.red[r]))return {error:"A IA não tem cinco campeões elegíveis. Revise bans ou Fearless."};
    const prob=E.forecast(s).prob,game=match(s,x,rng),win=game.win;
    const result={day:s.day,opponent:enemyTeam(s)?.name||"Adversário IA",...game,chem:E.chem(Object.values(x.own)),prob:Math.round(prob*100),card:false};
    s.wins+=+win;s.losses+=+!win;if(!s.sandbox)s.money+=win?140000:50000;s.coins+=win?100:40;
    for(const p of Object.values(x.own))s.form[p.id]=cap((s.form[p.id]||0)+(win?1:-1),-5,5);
    if(s.fearless)s.used=[...new Set([...(s.used||[]),...picks,...Object.values(x.red)])];
    if((s.wins+s.losses)%3===0)s.used=[];
    s.draft={};s.bans=[];E.train(s);s.history.unshift(result);s.matchSeed=null;return result;
  };
  // FNV-1a over the identifying state, then mulberry32. A seed already stored for THIS match (same day and match count) is reused.
  function matchSeed(s){const n=(s.history||[]).length,key=[s.team,s.day,s.wins,s.losses,n,enemyTeam(s)?.id||''].join('|');
   const m=s.matchSeed;if(m&&typeof m==='object'&&m.key===key&&Number.isFinite(m.v))return m;
   let h=2166136261;for(let i=0;i<key.length;i++){h^=key.charCodeAt(i);h=Math.imul(h,16777619)>>>0}return {key,v:h>>>0}}
  E.matchRng=function(s){const seed=matchSeed(s);s.matchSeed=seed;return seededRng(seed)};
  function seededRng(seed){let a=seed.v|0;return()=>{a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
  // Card battle against the AI on the shared engine (veredito 7396740069): the squad's cards (rating as overall) vs an
  // AI squad of real players drawn by rng, with the same difficulty range as before (72-87). Same rewards and counters.
  function cardBattle(s,rng){
    const chemBonus=E.utChem?E.utChem(s).bonus:0;// squad chemistry, ceiling +3 (ut-cup.js)
    const own=Object.fromEntries(R.map(r=>{const c=(s.cards||[]).find(x=>x.uid===s.squad?.[r]);const p=c&&D.players.find(x=>x.id===c.id)||null;return [r,c&&p?{...p,role:r,overall:c.rating+chemBonus}:null]}));
    if(R.some(r=>!own[r]))return {error:"Complete as cinco posições antes de jogar."};
    const used=new Set(R.map(r=>own[r].id));
    const ai=Object.fromEntries(R.map(r=>{const pool=D.players.filter(p=>p.role===r&&!used.has(p.id));const p=pool[Math.floor(rng()*pool.length)];return [r,{...p,role:r,overall:72+Math.floor(rng()*16)}]}));
    const game=E.squadMatch({blue:own,red:ai,blueTactic:s.tactic||"balanced"},rng);if(game.error)return game;
    const result={day:s.day,opponent:"Nexus Rivals (IA)",win:game.win,kills:game.kills,enemy:game.enemy,minutes:game.minutes,events:game.events,report:game.report,chem:E.chem(Object.values(own)),prob:null,card:true,engine:"shared"};
    s.cardWins=(s.cardWins||0)+ +game.win;s.cardLosses=(s.cardLosses||0)+ +!game.win;s.coins=(s.coins||0)+(game.win?350:120);
    s.history.unshift(result);return result;
  }
  // Shared engine for the card mode and, later, the authoritative server: two squads {role: player}, the same draft
  // planner and the same match() as the career. Pure (no save touched) and deterministic for a given rng.
  E.squadMatch=function({blue,red,blueTactic="balanced",redTactic="balanced",coachDecisions}={},rng){
    if(typeof rng!=="function")return {error:"rng obrigatório (partida determinística)."};
    if(R.some(r=>!blue?.[r]||!red?.[r]))return {error:"Complete as cinco posições antes de jogar."};
    const cand=plan(blue,new Set(),{},blueTactic);if(!cand)return {error:"Sem draft possível para o azul."};
    const rp=plan(red,new Set(Object.values(cand)),cand,redTactic);if(!rp)return {error:"Sem draft possível para o vermelho."};
    const bp=plan(blue,new Set(Object.values(rp)),rp,blueTactic)||cand;
    const a=comp(bp,blue),b=comp(rp,red);
    const diff=(a.power-b.power)*.085+(a.comfort-b.comfort)*.14+(a.pair-b.pair)*.20+(Number(a.mix)-Number(b.mix))*.12+(E.chem(Object.values(blue))-E.chem(Object.values(red)))*.005;
    const game=match({tactic:blueTactic,redTactic,coachDecisions},{own:blue,opp:red,blue:bp,red:rp,a,b,diff},rng);
    return {...game,draft:{blue:{...bp},red:{...rp}}};
  };
})(typeof window==='undefined'?globalThis:window);

/* Career extension — original local economy. */
(function career(g){
 "use strict";
 const E=g.NexusEngine,{D,R,P}=E,initial=E.initial,player=E.player,train=E.train,simulate=E.simulate;
 const cap=(x,a,b)=>Math.max(a,Math.min(b,x)), round=n=>Math.round(n/100)*100;
 const own=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
 const isObj=o=>o&&typeof o==="object"&&!Array.isArray(o);
 const wage=p=>Math.max(1000,round(1400+(E.rating(p)-40)**2*5));
 // accepts a player id or a player object: callers pass both, and an object used as a key made every opponent look
 // empty (null club), so matches were filled with "Reserva IA" (fixed 2026-12-04; no roster-list inference)
 function club(s,id){if(id&&typeof id==='object')id=id.id;return own(s.career.ownership,id)?s.career.ownership[id]:P[id]?.team||null}
 function entry(s,label,amount){s.career.ledger.unshift({day:s.day,label,amount});if(s.career.ledger.length>150)s.career.ledger.length=150}
 function contract(p,day,days=180,salary=wage(p)){return {until:day+days,weekly:salary,signed:day}}
 function migrate(s){
  if(!isObj(s.career)||s.career.version!==1)s.career={version:1,contracts:{},ownership:{},ledger:[],debt:0,payDay:s.day+7,earned:0,spent:0};
  const c=s.career;
  for(const k of ["contracts","ownership"])if(!isObj(c[k]))c[k]={};
  if(!Array.isArray(c.ledger))c.ledger=[];
  for(const k of ["debt","earned","spent"])if(!Number.isFinite(c[k])||c[k]<0)c[k]=0;
  if(!Number.isInteger(c.payDay)||c.payDay<1)c.payDay=s.day+7;
  for(const id of s.roster){if(!P[id])continue;if(!own(c.contracts,id)||!Number.isInteger(c.contracts[id]?.until)||!Number.isFinite(c.contracts[id]?.weekly)||c.contracts[id].weekly<0)c.contracts[id]=contract(P[id],s.day);if(club(s,id)!==s.team)c.ownership[id]=s.team}
  return c
 }
 E.migrateCareer=migrate;
 E.initial=function(id){const s=initial(id);migrate(s);return s};
 E.clubOf=function(s,id){migrate(s);return club(s,id)};
 E.player=function(s,id){const p=player(s,id);if(!p)return null;const c=migrate(s),ct=own(c.contracts,id)?c.contracts[id]:null;
  const morale=cap(Number.isFinite(Number(p.morale))?Number(p.morale):75,0,100),fatigue=cap(Number(s.edits[id]?.fatigue)||0,0,100);
  return {...p,team:club(s,id),contract:ct,daysLeft:ct?Math.max(0,ct.until-s.day):null,morale,fatigue,overall:cap(Math.round(p.overall+(morale-75)*.06-fatigue*.045),1,99)}
 };
 E.lineup=s=>R.map(r=>[r,s.roster.includes(s.lineup[r])?E.player(s,s.lineup[r]):null]).filter(([r,p])=>p&&p.role===r);
 E.assign=(s,id)=>{const p=E.player(s,id);if(!p||!s.roster.includes(id)||!R.includes(p.role))return;for(const r of R)if(s.lineup[r]===id)delete s.lineup[r];s.lineup[p.role]=id};
 E.quote=function(s,id){const c=migrate(s),p=P[id];if(!p||!R.includes(p.role)||s.roster.includes(id))return null;
  const team=club(s,id),free=!team,fee=free?0:Math.round(E.price(p)*(.85+E.rating(p)/300)/1000)*1000;
  return {id,team,fee,weekly:wage(p),days:180,minFee:Math.round(fee*.9/100)*100,minWeekly:Math.round(wage(p)*.95/100)*100}
 };
 const valid=(n,a,b)=>Number.isSafeInteger(n)&&n>=a&&n<=b;
 function debit(s,label,n){if(s.sandbox)return;s.money-=n;s.career.spent+=n;entry(s,label,-n)}
 E.negotiate=function(s,id,fee,weekly,days=180){
  const q=E.quote(s,id);if(!q)return "Jogador indisponível.";
  if(!valid(fee,0,100000000)||!valid(weekly,100,1000000)||![90,180,360].includes(days))return "Proposta inválida.";
  if(!s.sandbox&&(fee<q.minFee||weekly<q.minWeekly))return "Proposta recusada: aumente a taxa ou o salário.";
  if(!s.sandbox&&(s.career.debt>0||s.money<fee+weekly))return "Saldo insuficiente para taxa e reserva de uma semana, ou dívida salarial pendente.";
  debit(s,"Transferência: "+P[id].name,fee);
  s.career.ownership[id]=s.team;s.career.contracts[id]=contract(P[id],s.day,days,weekly);s.roster.push(id);
  s.edits[id]={...s.edits[id],morale:78,fatigue:0};
  if(!s.lineup[P[id].role])E.assign(s,id);s.log.unshift("Contratação: "+P[id].name);return ""
 };
 E.sign=(s,id)=>{const q=E.quote(s,id);return q?E.negotiate(s,id,q.fee,q.weekly,q.days):"Jogador indisponível."};
 E.renew=function(s,id,weekly,days){migrate(s);const ct=s.career.contracts[id];if(!s.roster.includes(id)||!ct||!valid(weekly,100,1000000)||![90,180,360].includes(days))return "Renovação inválida.";
  if(!s.sandbox&&(weekly<Math.round(wage(P[id])*.95/100)*100||s.career.debt||s.money<weekly))return "Renovação recusada: salário ou saldo insuficiente.";
  s.career.contracts[id]={...ct,until:Math.max(ct.until,s.day)+days,weekly};s.log.unshift("Renovação: "+P[id].name);return ""
 };
 function remove(s,id){s.roster=s.roster.filter(x=>x!==id);for(const r of R)if(s.lineup[r]===id)delete s.lineup[r];delete s.career.contracts[id];s.career.ownership[id]=null}
 E.release=function(s,id){migrate(s);if(!s.roster.includes(id))return "Jogador indisponível.";const ct=s.career.contracts[id];const cost=ct?Math.min(4,Math.ceil(Math.max(0,ct.until-s.day)/7))*ct.weekly:0;
  if(!s.sandbox&&s.money<cost)return "Saldo insuficiente para rescisão.";
  debit(s,"Rescisão: "+P[id].name,cost);remove(s,id);s.log.unshift("Liberado: "+P[id].name);return ""
 };
 // Sale of one of OUR players to another club (player-sales.js decides who offers what). The buying club pays the contract off, so there is no release cost.
 E.sellPlayer=function(s,id,club,fee){migrate(s);if(!s.roster.includes(id))return "Jogador indisponível.";if(s.roster.length<=5)return "Elenco mínimo: mantenha ao menos cinco jogadores.";
  if(!E.T||!E.T[club]||club===s.team)return "Clube comprador inválido.";if(!valid(fee,0,100000000))return "Valor inválido.";
  remove(s,id);s.career.ownership[id]=club;if(!s.sandbox){s.money+=fee;s.career.earned+=fee;entry(s,"Venda: "+P[id].name,fee)}
  s.log.unshift("Venda: "+P[id].name+" para "+(E.T[club].name||club));return ""};
 E.autoLine=function(s){migrate(s);for(const r of R){let best=s.roster.map(id=>E.player(s,id)).filter(p=>p?.role===r).sort((a,b)=>b.overall-a.overall)[0];if(!best){const pool=D.players.filter(p=>p.role===r&&!s.roster.includes(p.id)&&!club(s,p.id)).sort((a,b)=>E.rating(b)-E.rating(a));for(const p of pool){if(!E.sign(s,p.id)){best=E.player(s,p.id);break}}}if(best)E.assign(s,best.id)}};
 E.finances=function(s){const c=migrate(s);return {weekly:s.roster.reduce((sum,id)=>sum+(c.contracts[id]?.weekly||0),0),debt:c.debt,payDay:c.payDay,earned:c.earned,spent:c.spent,expiring:s.roster.filter(id=>c.contracts[id]?.until-s.day<=30).length,ledger:c.ledger}};
 E.payDebt=function(s){migrate(s);if(s.sandbox)return "Dívida não é cobrada no sandbox.";if(!s.career.debt)return "Sem dívida pendente.";const n=Math.min(Math.max(0,s.money),s.career.debt);if(!n)return "Saldo insuficiente.";debit(s,"Pagamento de dívida salarial",n);s.career.debt-=n;return ""};
 E.train=function(s){
  const c=migrate(s),before=s.day,starters=new Set(Object.values(s.lineup));const played=c.justPlayed;delete c.justPlayed;
  train(s);
  for(const id of s.roster){if(!P[id])continue;const p=player(s,id),old=s.edits[id]||{},fatigue=cap((old.fatigue||0)+(played&&starters.has(id)?11:s.training==="rest"?-16:s.training==="mechanics"?5:-5),0,100),morale=cap((p.morale??75)+(played&&starters.has(id)?(played==="win"?3:-4):s.training==="rest"?2:0),0,100);s.edits[id]={...old,morale,fatigue}}
  // Each weekly payroll is processed once; balance cannot become negative through payroll.
  while(c.payDay<=s.day){const salary=s.roster.reduce((n,id)=>n+(c.contracts[id]?.weekly||0),0);if(!s.sandbox){const paid=Math.min(Math.max(0,s.money),salary);debit(s,"Folha salarial semanal",paid);c.debt+=salary-paid;if(salary>paid)s.log.unshift("Folha pendente: "+(salary-paid))}c.payDay+=7}
  for(const id of [...s.roster])if(c.contracts[id]?.until<=s.day){remove(s,id);s.log.unshift("Contrato expirado: "+P[id].name)}
  return s.day-before
 };
 E.simulate=function(s,card=false,rng=Math.random){
  const c=migrate(s),before=s.money,history=s.history.length,day=s.day;
  const result=simulate(s,card,rng);
  if(result.error||card)return result;
  // Match engine called E.train before returning: apply match-specific morale/fatigue to players who participated.
  for(const p of result.report?.players?.[0]||[]){const id=Object.values(s.lineup).find(id=>P[id]?.name===p.name&&E.player(s,id)?.role===p.role);if(!id)continue;const old=s.edits[id]||{};s.edits[id]={...old,morale:cap((old.morale??75)+(result.win?3:-4),0,100),fatigue:cap((old.fatigue||0)+11,0,100)}}
  if(!s.sandbox){const reward=result.win?140000:50000;c.earned+=reward;entry(s,"Premiação de partida",reward)}
  return result
 };
})(typeof window==='undefined'?globalThis:window);

/* Original regional regular season. */
(function leagueInstall(g){
 const clubOf=(s,p)=>g.NexusEngine.clubOf(s,p);
 "use strict";
 const E=g.NexusEngine,{D,T,R}=E,initial=E.initial,migrate=E.migrateCareer,next=E.next,simulate=E.simulate;
 const rosterPower=(s,id)=>{const own=id===s.team;if(own){const list=E.lineup(s).map(x=>x[1].overall);return list.length?list.reduce((a,b)=>a+b,0)/list.length:60}
 const ps=D.players.filter(p=>p.role&&R.includes(p.role)&&E.clubOf(s,p)===id);
 return R.reduce((a,r)=>a+Math.max(60,...ps.filter(p=>p.role===r).map(E.rating)),0)/5};
 function schedule(ids){
  const arr=ids.slice();if(arr.length%2)arr.push(null);
  const rounds=[];for(let r=0;r<arr.length-1;r++){const pairs=[];for(let i=0;i<arr.length/2;i++){const a=arr[i],b=arr[arr.length-1-i];if(a&&b)pairs.push(r%2?[b,a]:[a,b])}rounds.push(pairs);arr.splice(1,0,arr.pop())}
  return [...rounds,...rounds.map(row=>row.map(([a,b])=>[b,a]))];
 }
 function make(s,number){
  const region=T[s.team]?.region,eligible=D.teams.filter(t=>t.id!==s.team&&t.region===region&&R.every(r=>D.players.some(p=>clubOf(s,p)===t.id&&p.role===r))).sort((a,b)=>a.name.localeCompare(b.name));
  // League participation (league-base.js): Tier 1 teams meet only documented participants; others play a labelled
  // simulated access division. Without data for the region, the previous selection stays.
  const G=typeof window!=="undefined"?window:globalThis,partial=D.teams.filter(t=>t.id!==s.team&&t.region===region&&R.some(r=>D.players.some(p=>clubOf(s,p)===t.id&&p.role===r))).sort((a,b)=>a.name.localeCompare(b.name)).map(t=>t.id),lg=G.NexusLeagues?.pick?.(region,s.team,eligible.map(t=>t.id),partial)||null;
  const ids=[s.team,...(lg?lg.teams:eligible.slice(0,7).map(t=>t.id))];
  if(ids.length<2){const fallback=D.teams.filter(t=>t.id!==s.team&&R.every(r=>D.players.some(p=>clubOf(s,p)===t.id&&p.role===r)));if(fallback.length)ids.push(fallback[0].id)}
  return {version:1,number,region:region||"Mista",league:lg?{name:lg.league,tier:lg.tier,basis:lg.basis,status:lg.status,absent:lg.absent||[]}:null,teams:ids,round:0,rounds:schedule(ids),table:Object.fromEntries(ids.map(id=>[id,{wins:0,losses:0}])),results:[],finished:false,phase:"regular",playoffs:null,archives:[]};
 }
 function ensure(s){migrate(s);if(!s.season||s.season.version!==1||!Array.isArray(s.season.teams)||!s.season.teams.includes(s.team)||!Array.isArray(s.season.rounds)||!s.season.table)s.season=make(s,1);return s.season}
 function record(q,a,b,winner){const loser=winner===a?b:a;q.table[winner].wins++;q.table[loser].losses++;q.results.push({round:q.round+1,a,b,winner})}
 // AI vs AI: each side first tries a real free agent for an empty position; a side still incomplete does not play:
 // the fixture is cancelled with no result and no points (elenco-2-sem-reserva-ia), never filled with a synthetic player.
 function gapsOf(s,id){const c=s.career||{},own=c.ownership&&typeof c.ownership==='object'?c.ownership:{},club=p=>Object.prototype.hasOwnProperty.call(own,p.id)?own[p.id]:p.team;
  return R.filter(r=>!D.players.some(p=>p.role===r&&club(p)===id))}
 function cancel(s,q,a,b,why){if(!Array.isArray(q.cancelled))q.cancelled=[];q.cancelled.push({round:q.round+1,a,b,reason:why});q.cancelled=q.cancelled.slice(-60);
  if(Array.isArray(s.log))s.log.unshift('Partida cancelada sem resultado nem pontos (rodada '+(q.round+1)+'): '+(T[a]?.name||a)+' × '+(T[b]?.name||b)+' · '+why)}
 function ai(s,q,a,b,rng){
  for(const id of [a,b])if(gapsOf(s,id).length&&E.coverVacancies)E.coverVacancies(s,id);
  const short=[a,b].map(id=>[id,gapsOf(s,id)]).filter(([,g])=>g.length);
  if(short.length){cancel(s,q,a,b,short.map(([id,g])=>(T[id]?.name||id)+' sem '+g.join('/')).join('; '));return}
  const p=1/(1+Math.exp(-(rosterPower(s,a)-rosterPower(s,b))/8));record(q,a,b,rng()<p?a:b)}
 // user fixture: an opponent with an empty position postpones the match (no result, no points, no advance), up to
 // POSTPONE_LIMIT attempts per fixture; at the limit a regular-season fixture is cancelled and the round advances.
 const POSTPONE_LIMIT=3,ROLE_PT={top:'topo',jungle:'selva',mid:'meio',adc:'atirador',sup:'suporte'};
 function postpone(s,q,op,key){const gaps=E.opponentGaps?E.opponentGaps(s):[];if(!gaps.length)return null;
  if(!q.postponed||typeof q.postponed!=='object'||Array.isArray(q.postponed))q.postponed={};
  const n=(Number.isSafeInteger(q.postponed[key])&&q.postponed[key]>0?q.postponed[key]:0)+1;q.postponed[key]=n;
  return {gaps,n,name:T[op]?.name||op,roles:gaps.map(r=>ROLE_PT[r]||r).join(', ')}}
 function advanceBye(s,q,rng){while(q.round<q.rounds.length&&!q.rounds[q.round].some(pair=>pair.includes(s.team))){for(const [a,b] of q.rounds[q.round])ai(s,q,a,b,rng);q.round++}if(q.round>=q.rounds.length)startPlayoffs(s,q,rng)}
 function standings(q){return q.teams.map(id=>({id,...q.table[id]})).sort((a,b)=>b.wins-a.wins||a.losses-b.losses||a.id.localeCompare(b.id))}
 function series(a,b,stage){return {a,b,stage,bestOf:stage==="final"?5:3,scoreA:0,scoreB:0,winner:null}}
 function winGame(m,id){if(m.winner||![m.a,m.b].includes(id))throw Error("Invalid playoff result");if(id===m.a)m.scoreA++;else m.scoreB++;if(Math.max(m.scoreA,m.scoreB)>m.bestOf/2)m.winner=id}
 function settle(s,q,rng){
  const p=q.playoffs;
  for(const m of p.series){if(m.winner||[m.a,m.b].includes(s.team))continue;
   const chance=1/(1+Math.exp(-(rosterPower(s,m.a)-rosterPower(s,m.b))/8));
   while(!m.winner)winGame(m,rng()<chance?m.a:m.b);
  }
  if(p.series.some(m=>!m.winner))return;
  if(p.stage==="semifinal"){const [a,b]=p.series.map(m=>m.winner);p.stage="final";p.series.push(series(a,b,"final"));settle(s,q,rng);return}
  p.champion=p.series.find(m=>m.stage==="final").winner;q.phase="finished";q.finished=true;
 }
 function startPlayoffs(s,q,rng){
  if(q.phase==="playoffs"||q.finished)return;
  const ranked=standings(q).map(x=>x.id);
  if(ranked.length<2){q.finished=true;q.phase="finished";return}
  const top=ranked.slice(0,ranked.length>=4?4:2);
  q.phase="playoffs";q.playoffs={stage:top.length===4?"semifinal":"final",qualified:top,series:top.length===4?[series(top[0],top[3],"semifinal"),series(top[1],top[2],"semifinal")]:[series(top[0],top[1],"final")],champion:null};
  // Fearless eligibility is series-local in the playoffs.
  s.used=[];s.draft={};s.bans=[];settle(s,q,rng)
 }
 function activeSeries(s,q){return q.playoffs?.series.find(m=>!m.winner&&[m.a,m.b].includes(s.team))}
 E.seasonInfo=function(s){const q=ensure(s);return {phase:q.phase||(q.finished?"finished":"regular"),playoffs:q.playoffs||null,number:q.number,region:q.region,league:q.league||null,round:Math.min(q.round+1,q.rounds.length),total:q.rounds.length,finished:q.finished,standings:standings(q),results:q.results.slice(),archives:q.archives||[],byes:q.rounds.slice(0,Math.min(q.round+1,q.rounds.length)).map((pairs,i)=>pairs.some(p=>p.includes(s.team))?0:i+1).filter(Boolean),remaining:q.rounds.slice(q.round).flatMap((pairs,i)=>pairs.filter(p=>p.includes(s.team)).map(p=>({round:q.round+i+1,opponent:p.find(id=>id!==s.team)})))}};
 E.initial=function(id){const s=initial(id);ensure(s);return s};
 E.next=function(s){const q=ensure(s);const m=activeSeries(s,q);if(m)return T[m.a===s.team?m.b:m.a];const pair=q.rounds.slice(q.round).flatMap(row=>row.filter(p=>p.includes(s.team)))[0];const id=pair?.find(id=>id!==s.team);return id?T[id]:next(s)};
 E.simulate=function(s,card=false,rng=Math.random){
  if(card)return simulate(s,true,rng);
  if(rng===Math.random&&E.matchRng)rng=E.matchRng(s);// M5: the season also plays the round's AI fixtures with this rng, so it is seeded here, before anything changes
  const q=ensure(s);if(q.finished)return {error:"Temporada encerrada. Inicie a próxima temporada na aba Temporada."};
  if(q.phase==="playoffs"){
   const m=activeSeries(s,q);if(!m)return {error:"Não há série pendente."};
   const op=m.a===s.team?m.b:m.a,priorUsed=[...(s.used||[])],picks=Object.values(s.draft||{});
   // playoffs: postponement only (cancelling a series would decide it). Owner decision 7452903207: follow each league's
   // official rules; none is verified yet, so at the limit the game says the rule is missing and decides nothing.
   const pp=postpone(s,q,op,'p'+m.stage+':'+op);
   if(pp&&pp.n>=POSTPONE_LIMIT)return {error:`Série de playoff parada: ${pp.name} não tem jogador elegível em ${pp.roles} após ${pp.n} tentativas. Falta uma regra oficial verificada desta liga para este caso; sem W.O. e sem resultado. Você pode seguir avançando o treino até o mercado preencher a vaga.`,postponed:true,ruleMissing:true,attempt:pp.n,limit:null,missing:pp.gaps};
   if(pp)return {error:`Partida de playoff adiada: ${pp.name} não tem jogador elegível em ${pp.roles}. Sem resultado. Tentativa ${pp.n}: avance o treino para o mercado preencher a vaga.`,postponed:true,attempt:pp.n,limit:null,missing:pp.gaps};
   const result=simulate(s,false,rng);if(result.error)return result;
   if(s.fearless)s.used=[...new Set([...priorUsed,...picks,...Object.values(result.report?.enemyDraft||{})])];
   winGame(m,result.win?s.team:op);result.season=q.number;result.stage=m.stage;result.seriesScore=[m.scoreA,m.scoreB];
   if(m.winner){s.used=[];s.draft={};s.bans=[];settle(s,q,rng)}return result;
  }
  const pair=q.rounds.slice(q.round).flatMap(row=>row.filter(p=>p.includes(s.team)))[0];
  if(!pair)return {error:"Calendário sem partida válida."};
  const [a,b]=pair,op=pair.find(id=>id!==s.team);
  const pp=postpone(s,q,op,'r'+q.round+':'+op);
  if(pp&&pp.n<POSTPONE_LIMIT)return {error:`Partida adiada: ${pp.name} não tem jogador elegível em ${pp.roles}. Sem resultado nem pontos. Tentativa ${pp.n} de ${POSTPONE_LIMIT}: avance o treino (o mercado pode preencher a vaga) e tente de novo.`,postponed:true,attempt:pp.n,limit:POSTPONE_LIMIT,missing:pp.gaps};
  if(pp){cancel(s,q,a,b,pp.name+' sem '+pp.gaps.join('/')+' após '+POSTPONE_LIMIT+' tentativas');
   for(const [x,y] of q.rounds[q.round])if(x!==s.team&&y!==s.team)ai(s,q,x,y,rng);q.round++;advanceBye(s,q,rng);
   return {error:`Partida cancelada sem resultado nem pontos: ${pp.name} seguiu sem jogador elegível em ${pp.roles} após ${POSTPONE_LIMIT} tentativas. A rodada avançou.`,cancelled:true,missing:pp.gaps}}
  const result=simulate(s,false,rng);if(result.error)return result;
  advanceBye(s,q,rng);
  record(q,a,b,result.win?s.team:op);
  for(const [a,b] of q.rounds[q.round])if(a!==s.team&&b!==s.team)ai(s,q,a,b,rng);
  result.season=q.number;result.round=q.round+1;q.round++;advanceBye(s,q,rng);
  return result
 };
 E.newSeason=function(s){const q=ensure(s);if(!q.finished)return "Conclua a temporada atual.";
  const final=E.seasonInfo(s).standings;
  const a=[...(q.archives||[]),{number:q.number,standings:final,champion:q.playoffs?.champion||null,playoffs:q.playoffs||null}].slice(-12);
  s.season=make(s,q.number+1);s.season.archives=a;s.draft={};s.bans=[];s.used=[];return ""
 };
})(typeof window==='undefined'?globalThis:window);

/* Original AI offseason market; isolated simulated budgets, no changes to source records. */
(function(g){
 "use strict";
 const E=g.NexusEngine,{D,R,P,T}=E,newSeason=E.newSeason;
 const owns=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
 function plan({players,clubs,user,protectedIds,ownership,budgets,rating,price}){
  const teams=new Set(clubs.filter(t=>t!==user)), protectedSet=new Set(protectedIds), moved=new Set(), moves=[];
  const members=players.filter(p=>R.includes(p.role));
  const owner=p=>owns(ownership,p.id)?ownership[p.id]:p.team||null;
  const roster=(team,role)=>members.filter(p=>owner(p)===team&&(!role||p.role===role));
  const sorted=(a,b)=>rating(b)-rating(a)||String(a.id).localeCompare(String(b.id));
  for(const to of [...teams].sort()){
   let count=0;
   const needs=R.map(role=>({role,best:roster(to,role).sort(sorted)[0]})).sort((a,b)=>(a.best?rating(a.best):0)-(b.best?rating(b.best):0));
   for(const {role,best} of needs){
    if(count>=2)break;
    const current=best?rating(best):0;
    const candidates=members.filter(p=>{
     if(p.role!==role||protectedSet.has(p.id)||moved.has(p.id)||rating(p)<current+4)return false;
     const from=owner(p);
     if(from===to||from===user)return false;
     if(!from)return true;
     if(!teams.has(from))return false;
     // Only surplus: keep the seller's strongest player in this role.
     const same=roster(from,role).sort(sorted);
     return same.length>1&&same[0].id!==p.id;
    }).map(p=>({p,from:owner(p),fee:owner(p)?Math.max(0,Math.round(price(p))):0,bonus:owner(p)?0:25000}))
    .filter(x=>x.fee+x.bonus<=budgets[to]).sort((a,b)=>sorted(a.p,b.p)||a.fee-b.fee);
    const x=candidates[0];if(!x)continue;
    budgets[to]-=x.fee+x.bonus;
    if(x.from)budgets[x.from]+=x.fee;
    ownership[x.p.id]=to;moved.add(x.p.id);count++;
    moves.push({id:x.p.id,from:x.from,to,role,fee:x.fee,bonus:x.bonus});
   }
  }
  return moves;
 }
 E.planAiMarket=plan;
 E.aiMarket=function(s,seasonNumber){
  const c=E.migrateCareer(s),clubs=(s.season?.teams||[]).filter(id=>id!==s.team&&T[id]);
  if(!c.aiMarket||c.aiMarket.version!==1)c.aiMarket={version:1,lastSeason:0,budgets:Object.create(null),history:[]};
  const m=c.aiMarket;
  if(!m.budgets||typeof m.budgets!=="object"||Array.isArray(m.budgets))m.budgets=Object.create(null);
  if(!Array.isArray(m.history))m.history=[];
  if(!Number.isSafeInteger(seasonNumber)||seasonNumber<2||m.lastSeason>=seasonNumber)return [];
  for(const id of clubs){const n=owns(m.budgets,id)?m.budgets[id]:null;Object.defineProperty(m.budgets,id,{value:Number.isFinite(n)&&n>=0?Math.min(3000000,n+500000):1000000,writable:true,enumerable:true,configurable:true})}
  const moves=plan({players:D.players,clubs,user:s.team,protectedIds:s.roster,ownership:c.ownership,budgets:m.budgets,rating:E.rating,price:E.price});
  m.lastSeason=seasonNumber;
  m.history=[...moves.map(x=>({...x,season:seasonNumber})),...m.history].slice(0,100);
  if(moves.length)s.log.unshift("Mercado IA: "+moves.length+" contratações na temporada "+seasonNumber);
  return moves;
 };
 // Vacancy cover (queue adversario-incompleto; lineup integrity 7398812487): before its match, a club with an empty
 // role signs the best REAL, active free agent of that role (own region first), by the AI market's own rules. Never a
 // synthetic player. Recorded in the save's ownership and in aiMarket.history (kind "vaga"), shown as simulated news.
 // Idempotent: once the role is filled nothing else happens; deterministic: rating, then id.
 const REG={Brazil:'Brasil',EMEA:'Europa','North America':'América do Norte',Korea:'Coreia',China:'China','Asia Pacific':'Pacífico'};
 // M4: the free agents a team WOULD hire for its empty positions. Reads only; the same rule coverVacancies applies.
 E.vacancyMoves=function(s,teamId){
  if(!s||!teamId||teamId===s.team||!T[teamId])return [];
  const own=s.career&&s.career.ownership&&typeof s.career.ownership==='object'?s.career.ownership:{};
  const club=p=>owns(own,p.id)?own[p.id]:p.team,mine=new Set(s.roster||[]),reg=REG[T[teamId].region],moves=[];
  for(const role of R){
   if(D.players.some(p=>p.role===role&&club(p)===teamId))continue;
   const pool=D.players.filter(p=>p.role===role&&!p.inactiveSince&&!mine.has(p.id)&&club(p)==null),local=pool.filter(p=>p.region===reg);
   const pick=(local.length?local:pool).sort((a,b)=>E.rating(b)-E.rating(a)||String(a.id).localeCompare(String(b.id)))[0];
   if(!pick)continue;
   moves.push({id:pick.id,from:null,to:teamId,role,fee:0,bonus:0,kind:'vaga',season:s.season?.number||1});
  }
  return moves;
 };
 E.coverVacancies=function(s,teamId){
  if(!s||!teamId||teamId===s.team||!T[teamId])return [];
  const c=E.migrateCareer(s);
  if(!c.aiMarket||c.aiMarket.version!==1)c.aiMarket={version:1,lastSeason:0,budgets:Object.create(null),history:[]};
  const m=c.aiMarket;if(!Array.isArray(m.history))m.history=[];
  const moves=E.vacancyMoves(s,teamId);for(const mv of moves)c.ownership[mv.id]=teamId;
  if(moves.length){m.history=[...moves,...m.history].slice(0,100);if(Array.isArray(s.log))s.log.unshift('Mercado IA (simulado): '+(T[teamId].name||teamId)+' contratou '+moves.map(x=>x.id).join(', ')+' para posição vaga')}
  return moves;
 };
 E.marketNews=function(s){return E.migrateCareer(s).aiMarket?.history||[]};
 E.newSeason=function(s){const err=newSeason(s);if(err)return err;E.aiMarket(s,s.season.number);return ""};
})(typeof window==="undefined"?globalThis:window);

/* Fearless capacity guard: a full series needs, per role, one champion for each side in every game. */
(function(g){
 "use strict";
 const E=g.NexusEngine,{D,R}=E;
 E.fearlessCapacity=function(s,bestOf){
  const info=E.seasonInfo?E.seasonInfo(s):null;
  const m=info?.playoffs?.series?.find(x=>!x.winner&&[x.a,x.b].includes(s.team));
  const n=bestOf||m?.bestOf||3, need=2*n;
  const perRole=Object.fromEntries(R.map(r=>[r,D.champions.filter(c=>c.roles.includes(r)).length]));
  const short=R.filter(r=>perRole[r]<need);
  return {ok:short.length===0&&D.champions.length>=10*n,bestOf:n,needPerRole:need,perRole,short,total:D.champions.length};
 };
})(typeof window==='undefined'?globalThis:window);
