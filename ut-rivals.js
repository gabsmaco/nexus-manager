/* Fictional rivals for the OFFLINE Ultimate cup (plan 100, item L; MSG-083). Only the cup: the weekly challenge keeps real teams.
   For each cup stage the AI squad keeps its engine data (so results never change), but what the player SEES is a made-up club:
   name, tag, a one-line story, a style, a crest of shapes + initials from the product colours, and five invented nicknames.
   Rules: names are invented and rejected when they collide (normalised) with any catalogue player, nickname or team; no real person,
   no third-party image; same seed = same rival (fnv hash, never Math.random); the match result is untouched (only display fields change);
   the real ids in the report are replaced so no real photo is resolved. Window API: NexusUtRivals.{club, apply, taken}. */
(function(g){
 'use strict';
 const ROLES=['top','jungle','mid','adc','sup'];
 const fnv=str=>{let h=2166136261;for(const ch of String(str)){h^=ch.codePointAt(0);h=Math.imul(h,16777619)>>>0}return h>>>0};
 const norm=s=>String(s||'').normalize('NFD').replace(/[̀-ͯ]/g,'').toLowerCase().replace(/[^a-z0-9]/g,'');
 const A=['Aurora','Ferro','Vento','Brasa','Nimbus','Corvo','Lume','Tundra','Quasar','Vértice','Cinza','Onda','Raio','Pedra','Névoa','Faísca','Bruma','Eclipse','Atlas','Cobre','Ágata','Duna','Fenda','Maré','Orla'];
 const B=['Esports','Gaming','Club','Legion','Forge','Pact','Wolves','Syndicate','Vanguard','Ascent','Hounds','Order'];
 const SY=['ka','ri','mo','zu','te','lo','vi','na','sho','dre','bax','pyl','quo','fen','gru','hix','jol','wex','yun','tor','mir','zek','fol','dun'];
 const STYLE=['agressivo no início','late game','troca de lutas','controle de objetivos','pressão de rotas','macro paciente'];
 const STORY=[
  ['revelação da divisão de acesso','vem de uma campanha invicta nos treinos'],
  ['vice-campeão da liga regional','perdeu a final do ano passado nos detalhes'],
  ['campeão da liga das cinzas','chega como favorito e sem nada a provar']];
 const REGION=['Costa Norte','Planalto','Litoral Sul','Ilhas do Leste','Vale Central'];
 let TAKEN=null;
 // everything real that a made-up name must not match: players, teams, plus their nicknames
 function taken(){
  if(TAKEN)return TAKEN;const E=g.NexusEngine,S=new Set();
  const add=x=>{const n=norm(x);if(n.length>=3)S.add(n)};
  try{for(const p of (E&&E.D&&E.D.players)||[])add(p.name);for(const t of (E&&E.D&&E.D.teams)||[]){add(t.name);add(t.id);add(t.short||t.tag)}
   for(const k in ((E&&E.P)||{}))add(E.P[k].name)}catch(e){}
  return TAKEN=S}
 const clash=(name,T)=>{const n=norm(name);if(n.length<3)return true;if(T.has(n))return true;return false};
 function nick(seed,k,T,used){
  for(let t=0;t<60;t++){const h=fnv(`${seed}|nick${k}|${t}`),a=SY[h%SY.length],b=SY[(h>>>8)%SY.length],c=(h>>>16)%4===0?SY[(h>>>20)%SY.length]:'';
   const w=(a+b+c);const nm=w[0].toUpperCase()+w.slice(1);if(!clash(nm,T)&&!used.has(norm(nm))){used.add(norm(nm));return nm}}
  const nm='Rival'+(k+1);used.add(norm(nm));return nm}
 // club(seed, stage): pure and deterministic
 function club(seed,stage=0){
  const T=taken();let name=null,i=0;
  for(;i<80&&!name;i++){const h=fnv(`${seed}|club|${i}`),n=A[h%A.length]+' '+B[(h>>>9)%B.length];if(!clash(n,T))name=n}
  if(!name)name='Clube Fictício '+(fnv(seed)%900+100);
  const h=fnv(seed+'|look'),words=name.split(' '),tag=(words[0].normalize('NFD').replace(/[̀-ͯ]/g,'').replace(/[^A-Za-z]/g,'').slice(0,3)).toUpperCase().padEnd(3,'X');
  const st=STORY[Math.max(0,Math.min(STORY.length-1,stage|0))],used=new Set();
  const nicks=ROLES.map((r,k)=>nick(seed,k,T,used));
  // crest: shapes + initials in the product tokens only (red/black family, never gold); `hue` picks a variant, `shape` the outline
  const SHAPES=['shield','circle','diamond','hex'];
  return{name,tag,region:REGION[(h>>>4)%REGION.length],style:STYLE[(h>>>10)%STYLE.length],story:st[0],blurb:`${name} · ${st[0]}: ${st[1]}.`,
   crest:{shape:SHAPES[(h>>>14)%SHAPES.length],initials:words.map(w=>w[0]).join('').slice(0,2).toUpperCase(),tone:(h>>>18)%3},
   nicks,fictional:true}}
 // apply(game, {cup, stage}): changes ONLY what is displayed on the red side; the engine already ran
 function apply(game,ctx){
  if(!game||game.error||!game.report||!Array.isArray(game.report.players)||!game.report.players[1])return game;
  const seed=`utrival|${ctx.cup}|${ctx.stage}`,c=club(seed,ctx.stage),red=game.report.players[1];
  const idx=r=>{const k=ROLES.indexOf(r);return k<0?0:k};
  const swap=new Map();
  red.forEach((p,j)=>{const k=ROLES.includes(p.role)?idx(p.role):j;swap.set(p.name,c.nicks[k]);p.name=c.nicks[k]});
  if(Array.isArray(game.report.playerIds)&&Array.isArray(game.report.playerIds[1]))game.report.playerIds[1]=game.report.playerIds[1].map((x,j)=>x?'fict:'+c.tag+':'+j:x);
  if(Array.isArray(game.report.teams))game.report.teams=[game.report.teams[0],c.name];
  // the MVP is stored as a plain name: if it is a red player, show the alias
  if(typeof game.report.mvp==='string'&&swap.has(game.report.mvp))game.report.mvp=swap.get(game.report.mvp);
  else if(game.report.mvp&&typeof game.report.mvp==='object'&&swap.has(game.report.mvp.name))game.report.mvp={...game.report.mvp,name:swap.get(game.report.mvp.name)};
  game.rival=c;return game}
 g.NexusUtRivals={club,apply,taken,norm};
})(typeof window!=='undefined'?window:globalThis);
