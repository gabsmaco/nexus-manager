/* NEXUS — graphics settings for the DOM Arena / UT LIVE BATTLE (owner request via CHATGPT-REVIEW 7429870876:
   "opção para reduzir gráficos em PCs fracos"). PRESENTATION ONLY: nothing here reads or changes the engine, the RNG,
   the match clock, events, decision windows or rewards; the same report is shown at every preset.
   Kept in localStorage 'nexus.gfx', apart from the save (a corrupt value falls back to Auto). Auto is conservative and
   decides locally from what the browser exposes (WebGL available, reduced-motion preference, device memory and CPU
   count when the browser reports them); nothing is sent anywhere.
   Presets as they exist TODAY (no 2.5D sprites yet, so 'baixo' is the 3D view with the original figures):
     economico  2D map only; the 3D view is not offered and Three.js is never downloaded
     baixo      3D with the original figures only (no model download), resolution 1x, no antialiasing, 30 FPS
     medio      3D with private models when available, resolution up to 1.25x, no antialiasing, 60 FPS
     alto       3D with models, resolution up to 2x, antialiasing, no FPS cap */
(function(root){
 'use strict';
 const KEY='nexus.gfx',PRESETS=['auto','economico','baixo','medio','alto'];
 const DEF={
  economico:{three:false,models:false,dprMax:1,antialias:false,fpsCap:30,label:'Econômico (mapa 2D leve)'},
  baixo:{three:true,models:false,dprMax:1,antialias:false,fpsCap:30,label:'Baixo (3D com figuras simples)'},
  medio:{three:true,models:true,dprMax:1.25,antialias:false,fpsCap:60,label:'Médio (3D reduzido)'},
  alto:{three:true,models:true,dprMax:2,antialias:true,fpsCap:0,label:'Alto (3D completo)'}};
 // Auto: the lightest preset that the reported capabilities justify; unknown values never raise the preset
 function autoPick(c={}){
  if(!c.webgl)return 'economico';
  if(c.reducedMotion)return 'baixo';
  if((Number.isFinite(c.memoryGB)&&c.memoryGB<=4)||(Number.isFinite(c.cores)&&c.cores<=2))return 'baixo';
  if(Number.isFinite(c.memoryGB)&&c.memoryGB>=8&&Number.isFinite(c.cores)&&c.cores>=8)return 'alto';
  return 'medio'}
 // capabilities are detected ONCE per page: creating a WebGL context on every call (the arena asks on each redraw)
 // cost ~0.7 s per frame and exhausts the browser's context limit (measured: 3 FPS instead of 124)
 let capsCache=null;
 function caps(){if(capsCache)return capsCache;const w=root;let webgl=false;
  // one probe context, released at once
  try{const d2=w.document?.createElement('canvas');const gl=d2&&(d2.getContext('webgl2')||d2.getContext('webgl'));webgl=!!gl;gl?.getExtension?.('WEBGL_lose_context')?.loseContext()}catch{}
  capsCache={webgl,reducedMotion:!!w.matchMedia?.('(prefers-reduced-motion: reduce)').matches,memoryGB:w.navigator?.deviceMemory,cores:w.navigator?.hardwareConcurrency};return capsCache}
 function read(store=root.localStorage){let v=null;try{v=JSON.parse(store?.getItem(KEY)||'null')}catch{}
  const preset=PRESETS.includes(v?.preset)?v.preset:'auto';
  const fpsCap=[0,30,60].includes(v?.fpsCap)?v.fpsCap:null,reducedMotion=typeof v?.reducedMotion==='boolean'?v.reducedMotion:null;
  return {preset,fpsCap,reducedMotion}}
 // the effective settings: the chosen preset (or Auto's pick) plus the owner's own overrides
 function resolve(s=read(),c=null){const pick=s.preset==='auto'?autoPick(c||caps()):s.preset,d=DEF[pick];
  return {preset:s.preset,effective:pick,label:(s.preset==='auto'?'Auto → ':'')+d.label,three:d.three,models:d.models,dprMax:d.dprMax,antialias:d.antialias,
   fpsCap:s.fpsCap??d.fpsCap,reducedMotion:s.reducedMotion??!!(c||caps()).reducedMotion}}
 function save(patch,store=root.localStorage){const cur=read(store),next={...cur,...patch};if(!PRESETS.includes(next.preset))next.preset='auto';
  try{store?.setItem(KEY,JSON.stringify(next))}catch{}
  try{root.dispatchEvent?.(new root.CustomEvent('nexus-gfx',{detail:resolve(next)}))}catch{}
  return resolve(next)}
 const current=()=>resolve();
 root.NexusGfx={PRESETS,DEF,autoPick,caps,read,resolve,save,current,KEY};
 if(typeof module!=='undefined'&&module.exports)module.exports=root.NexusGfx;
})(typeof window!=='undefined'?window:globalThis);
