/* DOM Arena replay model: pure functions, no DOM. Turns an engine match result into the timeline the
   renderer draws, so replay fidelity can be tested in Node. Nothing here invents state: every value comes
   from report.feed, report.snapshots or report.capped. */
(function(root){
 'use strict';
 const ROLES=['top','jungle','mid','adc','sup'];
 // Engine respawn rule, used only for old saved reports whose kill entries lack `ready`.
 const legacyRespawn=level=>Math.min(60,12+(level||6)*2);

 function deaths(feed,snaps){
  const out=[[],[],[],[],[],[],[],[],[],[]];
  for(const e of feed||[]){
   if(e.type!=='kill')continue;
   const side=1-e.side,v=side*5+e.victim;
   let until=Number.isFinite(e.ready)?e.ready:null,exact=until!==null;
   if(!exact){const lvl=(snaps||[])[Math.max(0,e.m-1)]?.positions?.[side]?.[e.victim]?.level;until=e.t+legacyRespawn(lvl)}
   out[v].push({t:e.t,until,exact});
  }
  return out;
 }
 const deadAt=(D,i,j,t)=>D[i*5+j].find(d=>t>=d.t&&t<d.until)||null;

 // K/D/A at second t, counted from the same kill feed that drives the scoreboard.
 function kdaAt(feed,i,j,t){
  let k=0,d=0,a=0;
  for(const e of feed||[]){
   if(e.type!=='kill'||e.t>t)continue;
   if(e.side===i&&e.killer===j)k++;
   if(e.side===i&&(e.assists||[]).includes(j))a++;
   if(e.side===1-i&&e.victim===j)d++;
  }
  return {k,d,a};
 }
 const killsAt=(feed,side,t)=>(feed||[]).filter(e=>e.type==='kill'&&e.side===side&&e.t<=t).length;

 // How the match ended. A capped match was decided by the 60-minute tiebreak: no Nexus fell.
 function outcome(r){
  const rep=r.report||{},capped=!!rep.capped,winner=r.win?0:1;
  const last=(rep.snapshots||[]).at(-1),hp=i=>last?.structures?.[i]?.nexus??2200;
  return {capped,winner,nexusDestroyed:!capped,
   nexusHp:[0,1].map(i=>!capped&&i!==winner?0:hp(i)),
   label:capped?`Decidido por desempate aos 60 min · ${winner?'vermelho':'azul'}`:`Nexus ${winner?'azul':'vermelho'} destruído`};
 }

 // Snapshot k holds the state at the end of engine minute k+1; clock t lies inside engine minute floor(t/60).
 function snapIndex(t,n){const m=Math.floor(t/60);const at=k=>k<0?-1:Math.min(n-1,k);return [at(m-2),at(m-1),(t%60)/60]}

 function duration(r){const n=(r.report?.snapshots||[]).length;return Math.max(120,((r.minutes||n)+1)*60)}

 // Item icon family from the item name (engine generic names or reference build names). Original glyphs
 // are drawn by the renderer; no third-party item art is used.
 const KINDS=[['boots',/bota|boot|greaves|grevas|passos|treads/i],['shield',/escudo|shield|égide|egide|aegis|guarda|placa|plate|armadura|armor|colete|malha|mail|situacional/i],
  ['staff',/cajado|staff|varinha|wand|tomo|tome|orbe|orb|chama|flame|capuz|cap|grimório|grimoire|ampulheta|hourglass|tiara|máscara|mask/i],
  ['bow',/arco|bow|canhão|cannon|furacão|hurricane|dente|fang|lança|lance|tiro|shot/i],
  ['blade',/lâmina|lamina|blade|espada|sword|machado|axe|cutelo|cleaver|gume|edge|faca|dagger|adaga|ofensivo|principal|avançado|final/i],
  ['support',/ward|sentinela|amuleto|amulet|medalhão|locket|redenção|redemption|bênção|ardente|censer|turíbulo/i]];
 function itemKind(name){const n=String(name||'');if(!n)return null;for(const [k,re] of KINDS)if(re.test(n))return k;
  let h=0;for(const ch of n)h=(Math.imul(h,31)+ch.charCodeAt(0))>>>0;return ['blade','staff','shield','support'][h%4]}
 // Combat pose at second t, from the kill feed only: 'attack' while the player takes part in a kill
 // (killer or assist), 'hit' for the victim right before falling. No pose without a real event.
 function actionAt(feed,i,j,t,win=1.2){
  for(const e of feed||[]){if(e.type!=='kill')continue;if(e.t>t+win)break;if(t-e.t>win)continue;
   if(e.side===i&&(e.killer===j||(e.assists||[]).includes(j)))return 'attack';
   if(e.side===1-i&&e.victim===j&&t<=e.t)return 'hit'}
  return null}

 // Broadcast timeline (V5 Arena pilot): markers come only from real engine events, kills from the feed with exact
 // seconds, structure falls from snapshot diffs and objectives from the engine's own log lines ("Dragão · Azul").
 // Kills of one side within 20 s merge into one marker (a fight), so the bar never turns into noise.
 const OBJ=[[/^Dragão Ancião · (Azul|Vermelho)$/,'elder','Dragão Ancião'],[/^Dragão · (Azul|Vermelho)$/,'dragon','Dragão'],[/^Barão · (Azul|Vermelho)$/,'baron','Barão'],[/^Arauto · (Azul|Vermelho)$/,'herald','Arauto'],
  [/^Inibidor (?:top|mid|bot) · (Azul|Vermelho)$/,'inhib','Inibidor'],[/^Inibidor restaurado · (Azul|Vermelho)\b/,'inhibBack','Inibidor restaurado']];
 // engine.js: objective lines name the team that took it; "Inibidor restaurado · X" names the team whose inhibitor came back.
 function objectiveOf(text){const t=String(text||'');for(const [re,kind,name] of OBJ){const m=re.exec(t);if(m)return {kind,name,side:m[1]==='Vermelho'?1:0}}return null}
 function timeline(events,falls,duration,{merge=20}={}){
  const out=[],D=Math.max(1,duration||1),pct=t=>Math.max(0,Math.min(100,Math.round(t/D*1000)/10));
  for(const e of events||[]){
   if(e.type==='kill'&&(e.side===0||e.side===1)){const last=out.findLast?.(x=>x.kind==='kill'&&x.side===e.side)||[...out].reverse().find(x=>x.kind==='kill'&&x.side===e.side);
    if(last&&e.t-last.end<=merge){last.n++;last.end=e.t;last.label=(e.side?'Vermelho':'Azul')+': '+last.n+' abates';continue}
    out.push({t:e.t,end:e.t,kind:'kill',side:e.side,n:1,label:(e.side?'Vermelho':'Azul')+': abate'});continue}
   if(e.type==='text'){const o=objectiveOf(e.text);if(o&&['elder','dragon','baron','herald'].includes(o.kind))out.push({t:e.t,kind:o.kind,side:o.side,label:o.name+' · '+(o.side?'Vermelho':'Azul')})}}
  // a fall of side i is a structure LOST by side i, so the marker belongs to the other team
  for(const f of falls||[])out.push({t:f.t,kind:f.kind,side:1-f.side,label:(f.kind==='inhib'?'Inibidor':'Torre')+' '+({top:'do topo',mid:'do meio',bot:'do bot'}[f.z]||'')+' · '+(f.side?'Azul derruba':'Vermelho derruba')});
  const rows=[-1e9,-1e9,-1e9],gap=1.6;
  return out.filter(x=>x.t>=0&&x.t<=D).sort((a,b)=>a.t-b.t).map(({end,...x})=>{const p=pct(x.t);let row=rows.findIndex(r=>p-r>=gap);if(row<0)row=rows.indexOf(Math.min(...rows));rows[row]=p;return {...x,pct:p,row}})}

 // Broadcast scoreboard (V5 pilot): everything from the engine snapshot at clock t and the engine's own log lines.
 // snap = state at the end of the last finished minute; buff timers are engine minutes (baronUntil etc.).
 function scoreAt(snap,events,t){const S=[0,1],pos=snap?.positions||[[],[]],st=snap?.structures||[];
  const gold=S.map(i=>(pos[i]||[]).reduce((n,p)=>n+(p?.gold||0),0));
  const lost=(i,k)=>['top','mid','bot'].reduce((n,z)=>{const l=st[i]?.lanes?.[z];return n+(k==='t'?(l?.towers||[]).filter(h=>h<=0).length:(l&&l.inhibitor<=0?1:0))},0);
  // engine log lines up to t only (no future data); seconds throughout; the function keeps no state, so any seek or
  // repeated call gives the same answer
  const n={elder:[0,0],baron:[0,0],inhib:[0,0]};for(const e of events||[]){if(e.type!=='text'||!(e.t<=t))continue;const o=objectiveOf(e.text);if(o&&n[o.kind])n[o.kind][o.side]++}
  const min=t/60,left=u=>u>min?Math.round((u-min)*60):0,b=snap?.buffs||[];
  // inhibitors regenerate in the engine (5 min): inhibsDown = enemy inhibitors down right now (snapshot), inhibs = total taken
  return {gold,lead:gold[0]-gold[1],towers:S.map(i=>lost(1-i,'t')),inhibsDown:S.map(i=>lost(1-i,'i')),inhibs:n.inhib,drakes:S.map(i=>b[i]?.dragonStacks||0),soul:S.map(i=>!!b[i]?.soul),
   barons:n.baron,elders:n.elder,baronLeft:S.map(i=>left(b[i]?.baronUntil||0)),elderLeft:S.map(i=>left(b[i]?.elderUntil||0))}}

 // Timeline jump rule (7384165240), pure so it can be tested with a simulated clock: land LEAD seconds before the
 // moment, clamped to [0,duration]; a paused or finished replay stays paused, a playing one keeps playing.
 // Returns null for a non-finite target (nothing changes).
 function jumpTo(target,{clock=0,duration=0,playing=false}={},lead=4){const t=Number(target);if(!Number.isFinite(t)||!Number.isFinite(duration))return null;
  const c=Math.max(0,Math.min(duration,t-lead)),keep=!!playing&&clock<duration;return {clock:c,playing:keep,done:c>=duration}}

 const api={ROLES,deaths,deadAt,kdaAt,killsAt,outcome,snapIndex,duration,legacyRespawn,itemKind,actionAt,timeline,scoreAt,objectiveOf,jumpTo};
 root.NexusArenaModel=api;
 if(typeof module!=='undefined'&&module.exports)module.exports=api;
})(typeof window!=='undefined'?window:globalThis);
