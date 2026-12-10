/* NEXUS — DOM ANIMATION ENGINE, timeline layer (owner mission P1 2026-12-04 "DOM ANIMATION ENGINE / KHADA").
   Pure and deterministic: given the engine report it says, for any second t, which animation each of the 10 champions
   plays. Every action comes from the report: kills/assists at their exact second (feed), deaths and respawns from the
   same rule the DOM Arena uses (NexusArenaModel.deaths), objectives from the engine's own lines. Nothing here changes a
   result, invents an event or uses Math.random.
   What the engine does NOT record is shown as such: it logs THAT a champion scored a kill, not WHICH ability did it,
   so the ability clip is chosen by a stable hash and labelled "ilustrativa" in the interface.
   Model sources are pluggable (NexusAnim.sources): a private local cache of authorised models, then an original
   fallback that needs no third-party asset. Rendering lives in ui-anim3d.js (feature flag). */
(function(root){
 'use strict';
 const AM=()=>root.NexusArenaModel;
 const ABILITY_WIN=[0.9,0.6],ATTACK_WIN=[1.0,0.4],DEATH_HOLD=1.6;
 const h32=s=>{let h=2166136261;for(const c of String(s)){h^=c.charCodeAt(0);h=Math.imul(h,16777619)}return h>>>0};
 // slot actions from the kill feed, with the window the clip needs around the exact second
 function build(report){
  const feed=report?.feed||[],snaps=report?.snapshots||[];
  const D=AM()?AM().deaths(feed,snaps):Array.from({length:10},()=>[]);
  const acts=Array.from({length:10},()=>[]);const fights=new Map();
  for(const e of feed){if(e.type!=='kill'||!Number.isFinite(e.t))continue;
   const tf=e.kind==='teamfight',key=e.side+':'+(tf?e.zone:'');
   // a team fight: the first kill of each killer in it uses the ultimate (spell4); the rest, a stable choice of 1-3
   const firstInFight=tf&&!(fights.get(key)||[]).includes(e.killer);if(tf)fights.set(key,[...(fights.get(key)||[]),e.killer]);
   const spell=firstInFight?4:1+h32(e.t+':'+e.side+':'+e.killer)%3;
   acts[e.side*5+e.killer].push({t:e.t,a:'ability',spell,victim:e.victim,from:e.t-ABILITY_WIN[0],to:e.t+ABILITY_WIN[1],kind:e.kind||null});
   for(const j of e.assists||[])acts[e.side*5+j].push({t:e.t,a:'attack',n:1+h32(e.t+':'+j)%2,from:e.t-ATTACK_WIN[0],to:e.t+ATTACK_WIN[1]});
  }
  for(const a of acts)a.sort((x,y)=>x.from-y.from);
  const objectives=[];for(const e of feed){const o=AM()?.objectiveOf?.(e.text);const tt=Number.isFinite(e.at)?e.at:e.t;if(o&&Number.isFinite(tt))objectives.push({t:tt,...o})}
  return {acts,deaths:D,objectives};
 }
 // what slot (i side, j role) plays at second t; 'move' is decided by the renderer from the DOM Arena position
 function clipAt(T,i,j,t){
  const d=T.deaths[i*5+j].find(x=>t>=x.t&&t<x.until);
  if(d)return {clip:'death',since:d.t,until:d.until,hold:t-d.t>DEATH_HOLD};
  const back=T.deaths[i*5+j].find(x=>t>=x.until&&t<x.until+1.5);
  const a=T.acts[i*5+j].find(x=>t>=x.from&&t<x.to);
  if(a)return a.a==='ability'?{clip:'spell'+a.spell,since:a.from,label:'habilidade ilustrativa (o motor registra o abate, não qual habilidade)',victim:a.victim}:{clip:'attack'+a.n,since:a.from};
  if(back)return {clip:'respawn',since:back.until};
  return {clip:'idle',since:0};
 }
 // model sources, tried in order; each resolves a champion key to a model description or null
 const sources=[];
 function register(src){if(src&&typeof src.resolve==='function'&&!sources.some(s=>s.id===src.id))sources.push(src);return sources.length}
 function resolve(champ){for(const s of sources){const m=s.resolve(champ);if(m)return {...m,source:s.id,licence:s.licence}}return {kind:'original',source:'original',licence:'próprio do DOM'}}
 // clip names in a GLB (e.g. diana_spell1.anm, zyra_attack2) -> our names; the first match wins
 const CLIP_RE=[['idle',/_idle1(\.anm)?$/i],['run',/_run(\.anm)?$/i],['attack1',/_attack1(\.anm)?$/i],['attack2',/_attack2(\.anm)?$/i],['spell1',/_spell1(\.anm)?$/i],['spell2',/_spell2(\.anm)?$/i],['spell3',/_spell3(\.anm)?$/i],['spell4',/_spell4(\.anm)?$/i],['death',/_death(\.anm)?$/i],['channel',/_channel(\.anm)?$/i]];
 function mapClips(names){const out={};for(const [k,re] of CLIP_RE){const n=(names||[]).find(x=>re.test(x));if(n)out[k]=n}
  // missing pieces fall back to what the model has, never to an invented motion
  if(!out.attack2&&out.attack1)out.attack2=out.attack1;for(const k of ['spell1','spell2','spell3','spell4'])if(!out[k])out[k]=out.attack1||out.idle;
  if(!out.respawn)out.respawn=out.idle;return out}
 const key=name=>String(name||'').toLowerCase().replace(/[^a-z0-9]/g,'');
 root.NexusAnim={build,clipAt,register,resolve,sources,mapClips,key,h32};
 if(typeof module!=='undefined'&&module.exports)module.exports=root.NexusAnim;
})(typeof window!=='undefined'?window:globalThis);
