/* Original simulation engine. No TransferLoL executable code. */
(function(g){'use strict';const D=g.NEXUS_DATA,R=['top','jungle','mid','adc','sup'], P=Object.fromEntries(D.players.map(p=>[p.id,p])),T=Object.fromEntries(D.teams.map(t=>[t.id,t])),cl=(n,a=0,b=99)=>Math.max(a,Math.min(b,n)),rnd=n=>Math.floor(Math.random()*n), avg=a=>a.length?a.reduce((s,x)=>s+x,0)/a.length:0;
function rating(p){const s=p.stats||p.career||{}, games=s.games||0, wr=s.wr??.5, kda=s.kda??2.5;return Math.round(cl(62+Math.min(8,Math.log1p(games)*1.5)+(wr-.5)*35+Math.min(10,kda*1.3)+(p.region==='Korea'?2:0),45,94));}
function initial(id=T['paiN Gaming']?'paiN Gaming':D.teams[0].id){const t=T[id],all=D.players.filter(p=>R.includes(p.role)), own=all.filter(p=>p.team===id||t.roster?.includes(p.id)), roster=own.map(p=>p.id), lineup={};for(const r of R){let x=own.filter(p=>p.role===r).sort((a,b)=>rating(b)-rating(a))[0];if(x)lineup[r]=x.id;}return {v:1,team:id,day:1,money:2500000,coins:1500,roster,lineup,edits:{},roles:{},wins:0,losses:0,fixtures:[],history:[],cards:[],squad:{},cardWins:0,cardLosses:0,sandbox:false, tactic:'balanced',auto:false, draft:{},bans:[],fearless:false,used:[],form:{},log:[],training:'balanced'};}
function player(s,id){const p=P[id];if(!p)return null;const o=s.edits[id]||{},role=s.roles[id]?.role||p.role,base=o.rating??rating(p),prof=s.roles[id]?.prof??100;return {...p,role,originalRole:p.role,rating:base,prof,overall:Math.round(base*(.65+.35*prof/100)),potential:o.potential??cl(base+6,45,99),morale:o.morale??75,form:s.form[id]||0};}
function lineup(s){return R.map(r=>[r,player(s,s.lineup[r])]).filter(([r,p])=>p&&p.role===r);}
function assign(s,id){const p=player(s,id);if(!p||!s.roster.includes(id)||!R.includes(p.role))return;for(const r of R)if(s.lineup[r]===id)delete s.lineup[r];s.lineup[p.role]=id;}
function swap(s,id,role,instant=false){if(!s.roster.includes(id)||!R.includes(role))return;const p=player(s,id);if(p.role===role)return;for(const r of R)if(s.lineup[r]===id)delete s.lineup[r];s.roles[id]={role,prof:role===p.originalRole||instant&&s.sandbox?100:(g.NexusLeaguepedia?.proficiency(p,role)??45)};assign(s,id);}
function price(p){return Math.round((rating(p)-40)**2*220/1000)*1000;}
function sign(s,id){const p=P[id];if(!p||!R.includes(p.role)||s.roster.includes(id))return 'Jogador indisponível';const cost=p.team?price(p):Math.round(price(p)*.25);if(!s.sandbox&&s.money<cost)return 'Orçamento insuficiente';if(!s.sandbox)s.money-=cost;s.roster.push(id);if(!s.lineup[p.role])assign(s,id);s.log.unshift('Contratação: '+p.name);return '';}
function autoLine(s){for(const r of R){let a=s.roster.map(id=>player(s,id)).filter(p=>p.role===r).sort((a,b)=>b.overall-a.overall);if(!a.length){const p=D.players.filter(p=>R.includes(p.role)&&p.role===r&&!p.team&&!s.roster.includes(p.id)).sort((a,b)=>rating(b)-rating(a)).find(p=>s.sandbox||s.money>=Math.round(price(p)*.25));if(p){sign(s,p.id);a=[player(s,p.id)];}}if(a.length)s.lineup[r]=a[0].id;}}
function chem(ps){if(ps.length<2)return 0;let sum=0,n=0;for(let i=0;i<ps.length;i++)for(let j=i+1;j<ps.length;j++){let a=ps[i],b=ps[j],hist=new Set((a.history||[]).map(h=>h.team));sum+=35+(a.residency&&a.residency===b.residency?15:0)+(a.country&&a.country===b.country?10:0)+(a.team&&a.team===b.team?20:0)+((b.history||[]).some(h=>hist.has(h.team))?15:0);n++;}return Math.round(sum/n);}
function opponents(s){if(T[s.team]?.primary)return D.teams.filter(t=>t.primary&&t.id!==s.team).sort((a,b)=>a.name.localeCompare(b.name));let reg=T[s.team]?.region;let ts=D.teams.filter(t=>t.id!==s.team&&t.region===reg&&D.players.filter(p=>p.team===t.id&&R.includes(p.role)).length>=3);if(ts.length<2)ts=D.teams.filter(t=>t.id!==s.team&&t.region===reg);return ts.sort((a,b)=>a.name.localeCompare(b.name));}
function next(s){const ts=opponents(s);return ts[(s.wins+s.losses)%Math.max(1,ts.length)]||D.teams.find(t=>t.id!==s.team);}
function draft(s){let taken=new Set([...s.bans,...(s.fearless?s.used:[])]);s.draft={};for(const [r,p] of lineup(s)){const options=D.champions.filter(c=>c.roles.includes(r)&&!taken.has(c.key));const pool=new Map((p.pool||[]).map(x=>[x[0],x[1]]));options.sort((a,b)=>(pool.get(b.name)||0)-(pool.get(a.name)||0)+(b.traits?.engage||0)*.05-(a.traits?.engage||0)*.05);if(options[0]){s.draft[r]=options[0].key;taken.add(options[0].key);}}}
function train(s){for(const id of s.roster){if(s.roles[id])s.roles[id].prof=cl(s.roles[id].prof+(s.training==='role'?8:3),0,100);if(s.training==='mechanics'){const p=player(s,id);if(p.rating<p.potential&&Math.random()<.18)s.edits[id]={...s.edits[id],rating:p.rating+1};}}s.day++;}
function draftProfile(s){const picks=R.map(r=>D.champions.find(c=>c.key===s.draft[r])).filter(Boolean), avgTrait=k=>avg(picks.map(c=>c.traits?.[k]||0)), scores={balanced:avgTrait('frontline')+avgTrait('cc')+avgTrait('dps'), engage:avgTrait('engage')+avgTrait('cc')+avgTrait('burst'), poke:avgTrait('poke')+avgTrait('waveclear')+avgTrait('dps'), split:avgTrait('splitpush')+avgTrait('mobility')+avgTrait('dps'), late:avgTrait('dps')+avgTrait('peel')+avgTrait('frontline')};let style=Object.keys(scores).sort((a,b)=>scores[b]-scores[a])[0];return {count:picks.length,style,scores,mixed:picks.some(c=>c.dmg==='AP')&&picks.some(c=>c.dmg==='AD'),frontline:avgTrait('frontline'),engage:avgTrait('engage'),dps:avgTrait('dps')};}
function forecast(s){const ps=lineup(s).map(x=>x[1]),opp=next(s),op=D.players.filter(p=>p.team===opp?.id&&R.includes(p.role)),oppPower=avg(R.map(r=>Math.max(65,...op.filter(p=>p.role===r).map(rating))));const chemistry=chem(ps),own=avg(ps.map(p=>p.overall))+(chemistry-50)*.09,profile=draftProfile(s);let bonus=0;if(profile.count===5){bonus=avg(R.map(r=>{let p=player(s,s.lineup[r]),c=D.champions.find(x=>x.key===s.draft[r]);return Math.min(3,((p?.pool||[]).find(x=>x[0]===c?.name)?.[1]||0)*.12)+(c?.roles.includes(r)?1:-3);}));bonus+=(profile.mixed?1:-1.5)+(profile.frontline>=3?.6:-.6)+(profile.engage>=3?.6:-.6);}return {prob:ps.length===5?1/(1+Math.exp(-(own+bonus-oppPower)/9)):null,profile,oppPower,own,bonus};}
function simulate(s,card=false){let ps=card?R.map(r=>s.cards.find(c=>c.uid===s.squad[r])).filter(Boolean).map(c=>({...P[c.id],overall:c.rating})):lineup(s).map(x=>x[1]);if(ps.length!==5)return {error:'Complete as cinco posições antes de jogar.'};if(!card){const picks=R.map(r=>s.draft[r]);if(picks.some(x=>!x)||new Set(picks).size!==5)return {error:'Complete o draft com cinco campeões diferentes.'};if(R.some(r=>!D.champions.some(c=>c.key===s.draft[r]&&c.roles.includes(r))||s.bans.includes(s.draft[r])||(s.fearless&&s.used.includes(s.draft[r]))))return {error:'Draft inválido: confira posições, bans e Fearless.'};}const opp=card?{name:'Nexus Rivals (IA)',id:'ai'}:next(s);const op=D.players.filter(p=>p.team===opp.id&&R.includes(p.role));const oppPower=card?72+rnd(16):avg(R.map(r=>Math.max(65,...op.filter(p=>p.role===r).map(rating))));const chemistry=chem(ps), own=avg(ps.map(p=>p.overall))+(chemistry-50)*.09;const bonus=card?0:avg(R.map(r=>{let p=player(s,s.lineup[r]),c=D.champions.find(x=>x.key===s.draft[r]);return Math.min(3,((p.pool||[]).find(x=>x[0]===c?.name)?.[1]||0)*.12)+(c?.roles.includes(r)?1:-3); }));const prob=card?1/(1+Math.exp(-(own+bonus-oppPower)/9)):forecast(s).prob;let win=Math.random()<prob;let kills=win?18+rnd(13):5+rnd(12), enemy=win?5+rnd(12):18+rnd(13);let result={day:s.day,opponent:opp.name,win,kills,enemy,minutes:25+rnd(16),chem:chemistry,prob:Math.round(prob*100),card,events:['Fase de rotas','Primeiro dragão','Disputa pelo Barão',win?'Nexus inimigo destruído':'Nexus aliado destruído']};if(card){s.cardWins+=+win;s.cardLosses+=+!win;s.coins+=win?350:120;}else{s.wins+=+win;s.losses+=+!win;if(!s.sandbox)s.money+=win?140000:50000;s.coins+=win?100:40;for(const p of ps)s.form[p.id]=cl((s.form[p.id]||0)+(win?1:-1),-5,5);if(s.fearless)s.used=[...new Set([...s.used,...Object.values(s.draft)])];if((s.wins+s.losses)%3===0)s.used=[];s.draft={};s.bans=[];train(s);}s.history.unshift(result);return result;}
function pack(s){if(!s.sandbox&&s.coins<500)return null;if(!s.sandbox)s.coins-=500;const pool=D.players.filter(p=>R.includes(p.role));let out=[];for(let i=0;i<5;i++){let p=pool[rnd(pool.length)],base=rating(p), roll=Math.random(),special=roll<.035, r=cl(base+(special?8:0),40,99);let c={uid:Date.now().toString(36)+'-'+rnd(1e9),id:p.id,role:p.role,rating:r,rarity:special?'FLASH':r>=85?'ELITE':r>=75?'OURO':r>=65?'PRATA':'BRONZE'};s.cards.push(c);out.push(c);}return out;}
g.NexusEngine={D,R,P,T,rating,initial,player,lineup,assign,swap,price,sign,autoLine,chem,next,draft,train,simulate,pack,opponents,draftProfile,forecast};})(typeof window==='undefined'?globalThis:window);

/* NEXUS 0.4.2 — original, abstract event simulator; no third-party bundles. */
(function install(g){
  "use strict";
  const E=g.NexusEngine,{D,R}=E, oldSim=E.simulate, oldForecast=E.forecast;
  const C=new Map(D.champions.map(c=>[c.key,c]));
  const cap=(x,a,b)=>Math.max(a,Math.min(b,x)), mean=a=>a.length?a.reduce((s,x)=>s+x,0)/a.length:0;
  const trait=(c,k)=>Number(c?.traits?.[k])||0;
  const sig=x=>1/(1+Math.exp(-x));
  const familiarity=(p,c)=>{const row=(p?.pool||[]).find(x=>x[0]===c.name||x[0]===c.key);return Math.min(5,Math.log1p(Math.max(0,Number(row?.[1])||0))*1.1)};
  const enemyTeam=s=>E.next(s);
  function enemyPlayers(s){const op=enemyTeam(s);return Object.fromEntries(R.map(r=>{const p=D.players.filter(x=>x.team===op?.id&&x.role===r).sort((a,b)=>E.rating(b)-E.rating(a))[0];return [r,p?{...p,overall:E.rating(p)}:{id:`ai-${r}`,name:"Reserva IA",role:r,overall:65,pool:[]}]}))}
  function synergy(c,other){return (trait(c,"engage")*trait(other,"burst")+trait(c,"peel")*trait(other,"dps")+trait(c,"cc")*trait(other,"poke"))/120}
  function laneEdge(a,b){if(!a||!b)return 0;return cap((trait(a,"poke")+trait(a,"sustain")+trait(a,"burst")+trait(a,"waveclear")-trait(b,"poke")-trait(b,"sustain")-trait(b,"burst")-trait(b,"waveclear"))/8,-3,3)}
  function choose(players,excluded,against={},fixed={}){
    const out={...fixed},taken=new Set([...excluded,...Object.values(fixed)]), todo=R.filter(r=>!out[r]);
    // Most constrained role first; backtracking ensures legal flex assignments.
    const options=r=>D.champions.filter(c=>c.roles.includes(r)&&!taken.has(c.key)).map(c=>({c,score:familiarity(players[r],c)+laneEdge(c,C.get(against[r]))+mean(Object.values(out).map(k=>synergy(c,C.get(k))))+0.14*(trait(c,"engage")+trait(c,"dps"))+(Object.values(out).length&&Object.values(out).every(k=>C.get(k)?.dmg===c.dmg)?-.5:0)})).sort((a,b)=>b.score-a.score||a.c.key.localeCompare(b.c.key));
    function search(left){if(!left.length)return true;const r=[...left].sort((a,b)=>options(a).length-options(b).length)[0];for(const {c} of options(r)){out[r]=c.key;taken.add(c.key);if(search(left.filter(x=>x!==r)))return true;taken.delete(c.key);delete out[r]}return false}
    return search(todo)?out:null;
  }
  const blocked=s=>new Set([...(s.bans||[]),...(s.fearless?(s.used||[]):[])]);
  E.enemyDraft=function(s){return choose(enemyPlayers(s),new Set([...blocked(s),...Object.values(s.draft||{}).filter(Boolean)]),s.draft||{})||{}};
  E.draft=function(s){const players=Object.fromEntries(E.lineup(s));const excluded=blocked(s);const candidate=choose(players,excluded);if(!candidate)return false;
    const other=choose(enemyPlayers(s),new Set([...excluded,...Object.values(candidate)]),candidate);
    if(!other)return false;
    // Re-evaluate own draft against a legal provisional enemy composition.
    const refined=choose(players,new Set([...excluded,...Object.values(other)]),other);
    s.draft=refined||candidate;return true};
  function comp(picks,players){
    const cs=R.map(r=>C.get(picks[r])).filter(Boolean),t=k=>mean(cs.map(c=>trait(c,k)));
    const power=mean(R.map(r=>Number(players[r]?.overall)||65));
    const comfort=mean(R.map(r=>C.has(picks[r])?familiarity(players[r],C.get(picks[r])):0));
    const mix=cs.some(c=>c.dmg==="AP")&&cs.some(c=>c.dmg==="AD");
    const pair=mean(cs.flatMap((a,i)=>cs.filter((_,j)=>j!==i).map(b=>synergy(a,b))));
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
    const scores=[{kills:0,gold:2500,towers:0,dragons:0,barons:0,heralds:0},{kills:0,gold:2500,towers:0,dragons:0,barons:0,heralds:0}];
    const rows=[x.own,x.opp].map((ps,i)=>R.map(r=>({role:r,name:ps[r].name,champion:(i?x.red:x.blue)[r],kills:0,deaths:0,assists:0,cs:0,gold:500})));
    const events=[],timeline=[], log=(m,t)=>events.push(`${m} min · ${t}`);
    const pick=a=>Math.floor(rng()*a);
    const weight=(m,extra=0)=>{const phase=m<15?"early":m<26?"mid":"late";return cap(sig(x.diff+(x.a[phase]-x.b[phase])*.20+cap((scores[0].gold-scores[1].gold)/6500,-.65,.65)+extra),.14,.86)};
    const winner=p=>rng()<p?0:1;
    const award=(i,amount)=>{scores[i].gold+=amount;const q=Math.floor(amount/5);rows[i].forEach((p,j)=>p.gold+=q+(j===0?amount-q*5:0))};
    function fight(m){let i=winner(weight(m)),j=1-i;let kill=pick(5),dead=pick(5);rows[i][kill].kills++;rows[j][dead].deaths++;scores[i].kills++;let assists=0;for(let k=0;k<5;k++)if(k!==kill&&rng()<.42){rows[i][k].assists++;assists++}const bonus=300+assists*45;scores[i].gold+=bonus;rows[i][kill].gold+=bonus;if(scores[0].kills+scores[1].kills===1)log(m,`First blood · ${i?"Vermelho":"Azul"}`)}
    function objective(m,type,amount){let i=winner(weight(m,(x.a.objective-x.b.objective)*.12));scores[i][type]++;award(i,amount);const title={dragons:"Dragão",barons:"Barão",heralds:"Arauto"}[type];log(m,`${title} · ${i?"Vermelho":"Azul"}`)}
    let win=-1,minutes=60,lastDragon=0,lastBaron=0;
    for(let m=1;m<=60;m++){
      for(let i=0;i<2;i++)for(let j=0;j<5;j++){
        const q=rows[i][j],p=(i?x.opp:x.own)[q.role],edge=i?-1:1;
        const c=cap(Math.round((q.role==="sup"?1.6:q.role==="jungle"?5.4:6.7)+(p.overall-70)*.045+(rng()-.5)*3+edge*(weight(m)-.5)*2),0,11);
        q.cs+=c;let income=122+c*20;q.gold+=income;scores[i].gold+=income;
      }
      if(m>=3){const count=(rng()<(m<14?.47:.78)?1:0)+(m>=12&&rng()<.26?1:0)+(m>=25&&rng()<.20?1:0);for(let i=0;i<count;i++)fight(m)}
      if(m>=5&&m-lastDragon>=5&&rng()<.62&&scores[0].dragons<4&&scores[1].dragons<4){objective(m,"dragons",350);lastDragon=m}
      if(m===15)objective(m,"heralds",450);
      if(m>=20&&m-lastBaron>=6&&rng()<.35){objective(m,"barons",1250);lastBaron=m}
      if(m>=10&&rng()<(m<20?.42:.78)){
        const i=winner(weight(m)),q=scores[i];if(q.towers<11){q.towers++;award(i,500);if(q.towers===1||q.towers===6||q.towers===9)log(m,`Torre ${q.towers} · ${i?"Vermelho":"Azul"}`)}
      }
      if(m%5===0)timeline.push({minute:m,blue:scores[0].gold,red:scores[1].gold});
      if(m>=24){for(let i=0;i<2;i++){const q=scores[i],o=scores[1-i];if(q.towers>=8&&(q.gold-o.gold>2200||q.towers>=10)&&rng()<.27){win=i;break}}if(win>=0){minutes=m;break}}
    }
    const capped=win<0;if(capped)win=winner(weight(60));log(minutes,capped?`Limite de simulação · desempate ${win?"vermelho":"azul"}`:`Nexus ${win?"azul":"vermelho"} destruído`);
    if(timeline.at(-1)?.minute!==minutes)timeline.push({minute:minutes,blue:scores[0].gold,red:scores[1].gold});
    return {win:win===0,kills:scores[0].kills,enemy:scores[1].kills,minutes,events,report:{blue:scores[0],red:scores[1],players:rows,timeline,enemyDraft:{...x.red},capped}};
  }
  E.simulate=function(s,card=false,rng=Math.random){
    if(card)return oldSim(s,true);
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
    s.draft={};s.bans=[];E.train(s);s.history.unshift(result);return result;
  };
})(typeof window==='undefined'?globalThis:window);
