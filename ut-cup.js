/* Ultimate Nexus batch (queue ut-lote-alto-impacto; 7387779684, GEMINI-UT-01):
   - squad chemistry by position and synergy, with an explanation and a LOW ceiling (at most +3 overall in matches);
   - offline cup against the AI in three stages, played on the shared engine (E.squadMatch), deterministic: the rng
     and the AI squad derive from a hash of the cup number, the stage and the squad, never from Math.random;
   - one reward per stage, keyed by id: replaying, reloading or a second click never pays twice.
   Pure logic on the public NexusEngine API; prototype economy only (virtual coins), never official. */
(function(g){
 'use strict';
 const E=g.NexusEngine;if(!E)return;
 const R=['top','jungle','mid','adc','sup'];
 const STAGES=[{name:'Quartas',ovr:74,win:300},{name:'Semifinal',ovr:79,win:500},{name:'Final',ovr:84,win:900}],LOSS=100;
 const fnv=str=>{let h=2166136261;for(const ch of String(str)){h^=ch.codePointAt(0);h=Math.imul(h,16777619)>>>0}return h>>>0};
 const rngOf=seed=>{let a=seed>>>0;return()=>{a=(a+0x6D2B79F5)>>>0;let t=a;t=Math.imul(t^(t>>>15),t|1);t^=t+Math.imul(t^(t>>>7),t|61);return((t^(t>>>14))>>>0)/4294967296}};
 const P=id=>E.P&&E.P[id]||(E.D.players||[]).find(p=>p.id===id)||null;
 const squad=s=>R.map(r=>{const c=(s.cards||[]).find(x=>x&&x.uid===s.squad?.[r]);const p=c&&P(c.id);return c&&p?{slot:r,card:c,p}:null});
 // Chemistry: position fit + real links between the five players (current team, shared history, region).
 // CHATGPT-REVIEW 7426378831: "jogaram juntos" is a fact about real people, so it needs overlapping periods at the same
 // club (history from/to, to=null = still there); a shared club without a proven overlap is only "passaram pelo mesmo
 // clube". The score is normalised to the real maximum (5x4 + 10 pairs x 6 = 80 points), so a perfect squad reaches the
 // advertised +3 (before: floor(80/30) = +2 at most).
 const MAXPTS=80,day=d=>{const t=Date.parse(d);return Number.isFinite(t)?t:null};
 function together(a,b){
  for(const x of a.history||[])for(const y of b.history||[]){if(!x?.team||x.team!==y?.team)continue;
   const a0=day(x.from),b0=day(y.from);if(a0==null||b0==null)continue;
   const a1=x.to==null?Infinity:day(x.to),b1=y.to==null?Infinity:day(y.to);if(a1==null||b1==null)continue;
   if(a0<b1&&b0<a1)return {team:x.team,overlap:true}}
  const ha=new Set((a.history||[]).map(h=>h?.team).filter(Boolean));const sh=(b.history||[]).find(h=>h?.team&&ha.has(h.team));
  return sh?{team:sh.team,overlap:false}:null}
 function chem(s){
  const sq=squad(s).filter(Boolean),parts=[],links=[];let pts=0;
  const fit=sq.filter(x=>x.p.role===x.slot).length;if(fit){pts+=fit*4;parts.push({k:'posicao',label:`${fit} na posição de origem`,pts:fit*4})}
  let team=0,hist=0,club=0,reg=0;
  for(let i=0;i<sq.length;i++)for(let j=i+1;j<sq.length;j++){const a=sq[i].p,b=sq[j].p;
   if(a.team&&a.team===b.team){team++;links.push([sq[i].slot,sq[j].slot,'mesmo time: '+a.team]);continue}
   const tg=together(a,b);
   if(tg?.overlap){hist++;links.push([sq[i].slot,sq[j].slot,'jogaram juntos: '+tg.team]);continue}
   if(tg){club++;links.push([sq[i].slot,sq[j].slot,'passaram pelo mesmo clube (em épocas diferentes ou sem data): '+tg.team]);continue}
   if(a.region&&a.region===b.region){reg++;links.push([sq[i].slot,sq[j].slot,'mesma região: '+a.region])}}
  if(team){pts+=team*6;parts.push({k:'time',label:`${team} dupla(s) do mesmo time`,pts:team*6})}
  if(hist){pts+=hist*3;parts.push({k:'historico',label:`${hist} dupla(s) com passado em comum`,pts:hist*3})}
  if(club){pts+=club;parts.push({k:'clube',label:`${club} dupla(s) que passaram pelo mesmo clube em épocas diferentes`,pts:club})}
  if(reg){pts+=reg*2;parts.push({k:'regiao',label:`${reg} dupla(s) da mesma região`,pts:reg*2})}
  const score=Math.min(100,Math.round(pts*100/MAXPTS));return {score,bonus:Math.min(3,Math.floor(score/30)),parts,links,complete:sq.length===5,points:pts,max:MAXPTS};
 }
 // Ultimate Team eligibility (E.utEligible: photo, or team logo, or free agent with history; owner 2026-12-09). A saved card whose player is not eligible leaves the collection and
 // the squad but is NOT deleted: it waits in s.utNoPhoto and returns by itself when the photo arrives. Coins are not refunded.
 // With no photo hosted anywhere (tests, neutral build) nothing is hidden. Idempotent; tolerates saves without the field.
 function photoSync(s){
  if(!s||typeof s!=='object'||!Array.isArray(s.cards)||!(E.D.players||[]).some(p=>p.photo))return {hidden:0};
  const ok=c=>{const p=c&&c.id!=null&&(E.P&&E.P[c.id]||(E.D.players||[]).find(x=>x.id===c.id));return !!(p&&E.utEligible(p))};
  const away=(Array.isArray(s.utNoPhoto)?s.utNoPhoto:[]).filter(c=>c&&typeof c==='object'&&c.uid!=null),have=new Set(s.cards.filter(c=>c&&c.uid!=null).map(c=>c.uid));
  const back=away.filter(c=>ok(c)&&!have.has(c.uid)),stay=away.filter(c=>!ok(c)),gone=s.cards.filter(c=>c&&!ok(c));
  if(!back.length&&!gone.length)return {hidden:stay.length};
  s.cards=[...s.cards.filter(c=>c&&ok(c)),...back];
  const seen=new Set();s.utNoPhoto=[...stay,...gone].filter(c=>c.uid!=null&&!seen.has(c.uid)&&seen.add(c.uid)).slice(-5000);
  if(!s.squad||typeof s.squad!=='object')s.squad={};const live=new Set(s.cards.map(c=>c.uid));let cleared=0;
  for(const r of R)if(s.squad[r]!=null&&!live.has(s.squad[r])){delete s.squad[r];cleared++}
  if(cleared)s.utNotice=true;
  return {hidden:s.utNoPhoto.length,cleared};
 }
 function migrate(s){
  photoSync(s);
  let c=s&&s.utCup;
  if(!c||typeof c!=='object'||Array.isArray(c)||c.version!==1)c={version:1,cup:1,stage:0,done:false,results:[],paid:[]};
  if(!Number.isSafeInteger(c.cup)||c.cup<1)c.cup=1;
  if(!Number.isSafeInteger(c.stage)||c.stage<0||c.stage>STAGES.length)c.stage=0;
  if(typeof c.done!=='boolean')c.done=c.stage>=STAGES.length;
  if(!Array.isArray(c.results))c.results=[];c.results=c.results.filter(x=>x&&typeof x==='object').slice(0,30);
  if(!Array.isArray(c.paid))c.paid=[];c.paid=[...new Set(c.paid.filter(x=>typeof x==='string'))].slice(-200);
  // ut-arena-copa: a started stage waits in 'pending' until it is watched or revealed; 'credited' makes the reveal pay once.
  // Saves from before this field: every paid stage was already credited (the old flow paid at once).
  if(!Array.isArray(c.credited))c.credited=[...c.paid];c.credited=[...new Set(c.credited.filter(x=>typeof x==='string'))].slice(-200);
  const p=c.pending;if(p!=null&&!(p&&typeof p==='object'&&typeof p.id==='string'&&p.inp&&typeof p.inp==='object'&&p.res&&typeof p.res==='object'&&c.paid.includes(p.id)&&!c.credited.includes(p.id)))c.pending=null;
  if(c.pending===undefined)c.pending=null;
  s.utCup=c;return c;
 }
 // AI squad of real players for a stage: deterministic pick per role, overall fixed by the stage.
 function rival(cupNo,stage,exclude){
  return Object.fromEntries(R.map(r=>{const pool=E.utPool([r]).filter(p=>!exclude.has(p.id)).sort((a,b)=>String(a.id).localeCompare(String(b.id)));
   const p=pool[fnv(`utcup|${cupNo}|${stage}|${r}`)%pool.length];return [r,{...p,role:r,overall:STAGES[stage].ovr}]}));
 }
 function compute(inp){
  const own=Object.fromEntries(R.map(r=>{const x=inp.own?.[r],p=x&&P(x.id);return [r,p?{...p,role:r,overall:x.overall}:null]}));
  if(R.some(r=>!own[r]))return {error:'Jogador do squad ausente do catálogo atual.'};
  const game=E.squadMatch({blue:own,red:rival(inp.cup,inp.stage,new Set(R.map(r=>inp.own[r].id))),blueTactic:inp.tactic||'balanced',coachDecisions:(Array.isArray(inp.coach)?inp.coach:[]).map(d=>({t:d.t,side:0,tactic:d.tactic}))},rngOf(inp.seed));
  // item L: the rival is shown as a made-up club (display only; the engine already ran, so the result never changes). Absent module = old behaviour.
  return g.NexusUtRivals&&game&&!game.error?g.NexusUtRivals.apply(game,{cup:inp.cup,stage:inp.stage}):game;
 }
 // start: decides the stage once (no re-roll: the id goes to 'paid'), keeps it pending and returns the full engine game
 // for the DOM Arena; nothing about the outcome (coins, stage) changes until reveal().
 function start(s){
  const c=migrate(s);if(c.pending)return {error:'Há uma partida da copa esperando: assista ou revele o resultado.',pending:c.pending.id};
  if(c.done)return {error:'Copa encerrada: comece uma nova copa.'};
  const sq=squad(s);if(sq.some(x=>!x))return {error:'Complete as cinco posições antes de jogar.'};
  const id=`cup${c.cup}-s${c.stage}`;if(c.paid.includes(id))return {error:'Etapa já disputada.'};
  const ch=chem(s),inp={cup:c.cup,stage:c.stage,tactic:s.tactic||'balanced',seed:fnv(`utcup|${s.team}|${c.cup}|${c.stage}|${sq.map(x=>x.card.uid).join(',')}`),
   own:Object.fromEntries(sq.map(x=>[x.slot,{id:x.p.id,overall:x.card.rating+ch.bonus}]))};
  const game=compute(inp);if(game.error)return game;
  const st=STAGES[c.stage],res={id,cup:c.cup,stage:c.stage,name:st.name,win:game.win,kills:game.kills,enemy:game.enemy,minutes:game.minutes,reward:game.win?st.win:LOSS,chem:ch.score,seed:inp.seed,rivalOvr:st.ovr};
  c.paid.push(id);c.pending={id,inp,res};
  return {id,name:st.name,rivalOvr:st.ovr,rival:game.rival||null,game};
 }
 // reveal: credits once (credited), records the result and advances the cup; repeating it changes nothing
 function reveal(s){
  const c=migrate(s),p=c.pending;if(!p)return {error:'Nenhuma partida da copa para revelar.'};
  const res=p.res;c.pending=null;
  if(c.credited.includes(res.id))return {...res,already:true};
  c.credited.push(res.id);if(!s.sandbox)s.coins=(s.coins||0)+res.reward;
  c.results.unshift({...res,inp:p.inp});c.results=c.results.slice(0,30);
  if(res.win&&res.stage<STAGES.length-1)c.stage=res.stage+1;else{c.stage=res.win?STAGES.length:res.stage;c.done=true}
  return {...res,champion:res.win&&c.done};
 }
 // replay of the pending match or of a recorded one: rebuilt and checked against the stored result (an engine or
 // catalogue change since then is reported, never shown as if it were the same match)
 function replay(s,id){
  const c=migrate(s),src=c.pending&&(!id||c.pending.id===id)?c.pending:c.results.find(x=>x.id===id&&x.inp)&&{inp:c.results.find(x=>x.id===id).inp,res:c.results.find(x=>x.id===id)};
  if(!src)return {error:'Replay indisponível para esta partida.'};
  const g=compute(src.inp);if(g.error)return g;
  if(g.win!==src.res.win||g.kills!==src.res.kills||g.enemy!==src.res.enemy)return {error:'O motor ou o catálogo mudou desde esta partida: o replay não seria a mesma partida.'};
  return {id:src.res.id,name:src.res.name,rivalOvr:src.res.rivalOvr??STAGES[src.res.stage]?.ovr,rival:g.rival||null,game:g,pending:!!(c.pending&&c.pending.id===src.res.id)};
 }
 // Coach pauses (pausa-coach, UT slice): up to 2 per match, at minute >= 8 and at least 6 minutes apart. A decision recomputes the SAME match from the same seed
 // with the posture changed from that minute on (the engine guarantees nothing before it changes). It is stored in the pending match, so reloading never undoes it
 // and it cannot be re-rolled: one decision per pause. The pending result (win, score, reward) is updated; nothing is paid until reveal().
 const COACH_MIN=8,COACH_GAP=6,COACH_MAX=2,COACH_TACTICS=['balanced','aggressive','objectives','split','scaling'];
 function decide(s,t,tactic){
  const c=migrate(s),p=c.pending;if(!p)return {error:'Não há partida da copa em andamento para dar instruções.'};
  const used=Array.isArray(p.inp.coach)?p.inp.coach:[];
  if(used.length>=COACH_MAX)return {error:'As duas pausas desta partida já foram usadas.'};
  if(!COACH_TACTICS.includes(tactic))return {error:'Postura desconhecida.'};
  if(!Number.isInteger(t)||t<COACH_MIN||t>60)return {error:'A pausa só vale a partir do minuto '+COACH_MIN+'.'};
  if(used.length&&t<used[used.length-1].t+COACH_GAP)return {error:'Espere ao menos '+COACH_GAP+' minutos desde a última pausa.'};
  const inp2={...p.inp,coach:[...used,{t,tactic}]},game=compute(inp2);if(game.error)return game;
  const st=STAGES[p.res.stage];
  p.inp=inp2;p.res={...p.res,win:game.win,kills:game.kills,enemy:game.enemy,minutes:game.minutes,reward:game.win?st.win:LOSS};
  return {id:p.res.id,name:p.res.name,rivalOvr:p.res.rivalOvr,rival:game.rival||null,game,pending:true,used:inp2.coach.length};
 }
 const coachState=s=>{const p=migrate(s).pending;return p?{used:(p.inp.coach||[]).length,max:COACH_MAX,min:COACH_MIN,gap:COACH_GAP,last:(p.inp.coach||[]).slice(-1)[0]?.t||0,tactic:(p.inp.coach||[]).slice(-1)[0]?.tactic||p.inp.tactic||'balanced'}:null};
 // play = start + reveal at once (programmatic use and older callers)
 function play(s){const a=start(s);if(a.error)return a;return reveal(s)}
 function next(s){const c=migrate(s);if(!c.done)return {error:'A copa atual ainda está em andamento.'};c.cup++;c.stage=0;c.done=false;return {cup:c.cup}}
 // Pack odds computed from the real draw (E.pack): a uniform pick among catalogue players with a position, 3.5% Flash
 // (+8), otherwise the rarity follows the rating bands. Per card, in percent; recomputed from the live catalogue.
 const FLASH=.035,band=r=>E.rarityOf(r);
 function odds(){
  const pool=E.utPool(R),n=pool.length||1,c={FLASH:0,ELITE:0,OURO:0,PRATA:0,BRONZE:0};
  for(const p of pool)c[band(Math.max(40,Math.min(99,E.rating(p))))]++;
  const out={FLASH:FLASH*100};for(const k of ['ELITE','OURO','PRATA','BRONZE'])out[k]=(1-FLASH)*c[k]/n*100;
  return {perCard:out,pool:pool.length,cards:5};
 }
 // Duplicates: extra copies of the same player. The best copy and any card in the squad are always kept. The value is
 // shown before confirming; the confirmation must carry the quote's signature, so a stale quote never recycles.
 const VALUE={BRONZE:20,PRATA:40,OURO:80,ELITE:150,FLASH:300};
 function quote(s){
  const inSquad=new Set(Object.values(s.squad||{})),byPlayer=new Map();
  for(const c of s.cards||[])if(c&&c.id){const l=byPlayer.get(c.id)||[];l.push(c);byPlayer.set(c.id,l)}
  const list=[];
  for(const l of byPlayer.values()){if(l.length<2)continue;const keep=[...l].sort((a,b)=>b.rating-a.rating||String(a.uid).localeCompare(String(b.uid)))[0];// best copy always kept; squad cards are never recycled either
   for(const c of l)if(c!==keep&&!c.free&&!inSquad.has(c.uid))list.push(c)}
  const coins=list.reduce((a,c)=>a+(VALUE[c.rarity]||20),0);
  return {cards:list.map(c=>({uid:c.uid,id:c.id,rarity:c.rarity,rating:c.rating})),coins,sig:list.map(c=>c.uid).sort().join(',')};
 }
 // recovery (owner report 2026-12-06): a position with no card and not enough coins for a pack left UT with no way to play.
 // One free basic card per missing position (the lowest rated player of that position, no randomness). It stays in the
 // collection, so a position is never granted twice, and it is never recycled into coins.
 const POS=['top','jungle','mid','adc','sup'],PACK=500;
 const roleOf=c=>c.role||E.D.players.find(p=>p.id===c.id)?.role;
 function missing(s){if(!s||s.sandbox||(Number(s.coins)||0)>=PACK)return [];
  const have=new Set((Array.isArray(s.cards)?s.cards:[]).filter(c=>c&&c.id).map(c=>roleOf(c)));return POS.filter(r=>!have.has(r))}
 function rescue(s){const need=missing(s);if(!need.length)return {error:'Seu elenco não precisa de carta gratuita agora.'};
  if(!Array.isArray(s.cards))s.cards=[];if(!s.squad||typeof s.squad!=='object')s.squad={};const given=[];
  for(const r of need){const p=E.utPool([r]).map(x=>[E.rating(x),String(x.id),x]).sort((a,b)=>a[0]-b[0]||(a[1]<b[1]?-1:1))[0];if(!p)continue;
   const rating=p[0],c={uid:'free-'+r,id:p[2].id,role:r,rating,rarity:E.rarityOf(rating),free:true};
   s.cards.push(c);s.squad[r]=c.uid;given.push(c)}
  return {given}}
 function recycle(s,sig){
  const q=quote(s);if(!q.cards.length)return {error:'Nenhuma carta repetida para reciclar.'};
  if(sig!==q.sig)return {error:'A coleção mudou: confira o valor de novo antes de confirmar.'};
  const drop=new Set(q.cards.map(c=>c.uid));s.cards=s.cards.filter(c=>!drop.has(c.uid));if(!s.sandbox)s.coins=(s.coins||0)+q.coins;
  return {recycled:q.cards.length,coins:q.coins};
 }
 E.utChem=chem;
 g.DomUtCup={photoSync,together,chem,migrate,start,reveal,replay,play,decide,coachState,next,odds,quote,recycle,values:()=>({...VALUE}),missing,rescue,stages:()=>STAGES.map(x=>({...x})),loss:LOSS};
})(typeof window==='undefined'?globalThis:window);
