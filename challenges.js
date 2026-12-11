/* Desafios semanais offline (queue desafios-semanais): one versioned, deterministic scenario per ISO week.
   - The scenario (an underdog real team against a stronger real team, both with their real top five in the data) and
     the match rng derive from a hash of version + week + decision, never from Math.random or the clock.
   - The player decides the tactic; the same code "v.week.tactic" reproduces the same match on any machine.
   - Separate save (its own localStorage key), never the career save. No server, no ranking, no prize, no personal data,
     no anti-cheat claim: the code proves nothing, it only replays the same scenario.
   Pure logic on the public NexusEngine API (E.squadMatch, E.rating, E.D). */
(function(g){
 'use strict';
 const E=g.NexusEngine;if(!E)return;
 const VERSION=1,R=['top','jungle','mid','adc','sup'];
 const TACTICS=['balanced','aggressive','objectives','split','scaling'];
 // the top tier of each region in 2026 (same list as the new-career selector)
 const TIER1=new Set(['Circuit Brazilian League of Legends','LoL Champions Korea','Tencent LoL Pro League','LoL EMEA Championship','League of Legends Championship Series','League of Legends Championship Pacific']);
 const fnv=str=>{let h=2166136261;for(const ch of String(str)){h^=ch.codePointAt(0);h=Math.imul(h,16777619)>>>0}return h>>>0};
 const rngOf=seed=>{let a=seed>>>0;return()=>{a=(a+0x6D2B79F5)>>>0;let t=a;t=Math.imul(t^(t>>>15),t|1);t^=t+Math.imul(t^(t>>>7),t|61);return((t^(t>>>14))>>>0)/4294967296}};
 // ISO week id (YYYY-Www) of a given date; the caller passes the date, the logic never reads the clock
 function weekId(date){const d=new Date(Date.UTC(date.getUTCFullYear(),date.getUTCMonth(),date.getUTCDate()));const day=d.getUTCDay()||7;d.setUTCDate(d.getUTCDate()+4-day);
  const y=d.getUTCFullYear(),w=Math.ceil(((d-Date.UTC(y,0,1))/864e5+1)/7);return y+'-W'+String(w).padStart(2,'0')}
 const WEEK=/^\d{4}-W(0[1-9]|[1-4]\d|5[0-3])$/;
 // teams whose real data has all five positions, with their best five (real players; ratings are simulated)
 let pool=null;
 function teams(){if(pool)return pool;const by={};for(const p of E.D.players||[])if(p&&p.team&&R.includes(p.role))(by[p.team]=by[p.team]||[]).push(p);
  pool=Object.entries(by).map(([id,ps])=>{const five={};for(const r of R){const b=ps.filter(p=>p.role===r).sort((a,b)=>E.rating(b)-E.rating(a)||String(a.id).localeCompare(String(b.id)))[0];if(b)five[r]=b}
   for(const r of R)if(five[r])five[r]={...five[r],role:r,overall:E.rating(five[r])};// the engine reads overall
   const lg={};for(const r of R)if(five[r]?.league)lg[five[r].league]=(lg[five[r].league]||0)+1;const league=Object.entries(lg).sort((a,b)=>b[1]-a[1])[0]?.[0]||null;
   if(!TIER1.has(league))return null;// top leagues of 2026 only: recognisable teams
   return R.every(r=>five[r])?{id,league,five,str:Math.round(R.reduce((n,r)=>n+E.rating(five[r]),0)/5)}:null}).filter(Boolean).sort((a,b)=>a.id.localeCompare(b.id));return pool}
 function scenario(week,version=VERSION){
  if(!WEEK.test(String(week)))return {error:'semana inválida'};if(version!==VERSION)return {error:'versão de desafio não suportada'};
  const T=teams();if(T.length<2)return {error:'dados sem equipes completas'};
  const rng=rngOf(fnv('desafio:'+version+':'+week));
  // the opponent is a strong team; the player's team is 3 to 8 points weaker (an underdog, never hopeless)
  // opponent from the strongest third; the player's team is 2 to 10 points weaker, or at least strictly weaker
  const cut=[...T].sort((a,b)=>b.str-a.str)[Math.max(0,Math.ceil(T.length/3)-1)].str;
  const strong=T.filter(t=>t.str>=cut&&T.some(x=>x.str<t.str));const opp=strong[Math.floor(rng()*strong.length)];
  let mine=T.filter(t=>opp.str-t.str>=2&&opp.str-t.str<=10);if(!mine.length)mine=T.filter(t=>t.str<opp.str);
  const own=mine[Math.floor(rng()*mine.length)];
  return {version,week,own:own.id,opp:opp.id,ownStr:own.str,oppStr:opp.str,lineup:Object.fromEntries(R.map(r=>[r,own.five[r].id])),oppLineup:Object.fromEntries(R.map(r=>[r,opp.five[r].id])),
   goal:`Vença com ${own.id} (força simulada ${own.str}) contra ${opp.id} (${opp.str}). Você escolhe a tática.`}}
 function play(scn,{tactic,coach}={}){
  if(!scn||scn.error)return {error:scn?.error||'cenário inválido'};if(!TACTICS.includes(tactic))return {error:'tática inválida'};
  const T=teams(),own=T.find(t=>t.id===scn.own),opp=T.find(t=>t.id===scn.opp);if(!own||!opp)return {error:'equipes do cenário fora dos dados atuais'};
  const g2=E.squadMatch({blue:own.five,red:opp.five,blueTactic:tactic,redTactic:'balanced',coachDecisions:(coach||[]).map(d=>({t:d.t,side:0,tactic:d.tactic}))},rngOf(fnv('jogo:'+scn.version+':'+scn.week+':'+tactic)));if(g2.error)return g2;
  return {win:!!g2.win,kills:g2.kills,enemy:g2.enemy,minutes:g2.minutes,report:g2.report,draft:g2.draft}}
 const code=(scn,tactic)=>scn&&!scn.error&&TACTICS.includes(tactic)?`${scn.version}.${scn.week}.${tactic}`:null;
 function parse(c){const m=/^(\d+)\.(\d{4}-W\d{2})\.([a-z]+)$/.exec(String(c||'').trim());if(!m)return {error:'código inválido'};
  const version=Number(m[1]);if(version!==VERSION)return {error:'versão de desafio não suportada'};if(!WEEK.test(m[2]))return {error:'semana inválida'};if(!TACTICS.includes(m[3]))return {error:'tática inválida'};
  return {version,week:m[2],tactic:m[3]}}
 // separate save: {v:1, attempts:{week:{tactic,win,kills,enemy}}}; tolerant of missing or corrupted data
 function migrate(x){const out={v:1,attempts:{}};if(!x||typeof x!=='object'||!x.attempts||typeof x.attempts!=='object')return out;
  for(const [w,a] of Object.entries(x.attempts))if(WEEK.test(w)&&a&&TACTICS.includes(a.tactic)&&typeof a.win==='boolean'&&Number.isFinite(a.kills)&&Number.isFinite(a.enemy))out.attempts[w]={tactic:a.tactic,win:a.win,kills:a.kills,enemy:a.enemy};
  return out}
 g.NexusChallenges={VERSION,TACTICS,weekId,scenario,play,code,parse,migrate,KEY:'nexus-desafios-v1'};
})(typeof window==='undefined'?globalThis:window);
