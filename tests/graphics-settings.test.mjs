// Graphics settings (CHATGPT-REVIEW 7429870876, owner request): presets, conservative Auto, kept apart from the save,
// tolerant to corrupt values, and PRESENTATION ONLY (the module never touches the engine, RNG, clock or result).
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const mem=()=>{const m=new Map();return {getItem:k=>m.has(k)?m.get(k):null,setItem:(k,v)=>m.set(k,String(v)),m}};
globalThis.localStorage=mem();
const G=require('../graphics-settings.js');

// 1. presets as they exist today
assert.deepEqual(G.PRESETS,['auto','economico','baixo','medio','alto']);
assert.equal(G.DEF.economico.three,false,'Econômico = 2D only, Three.js never loaded');
assert.equal(G.DEF.baixo.models,false,'Baixo = original figures, no model download');
assert.ok(G.DEF.baixo.dprMax<=1&&!G.DEF.baixo.antialias&&G.DEF.baixo.fpsCap===30);
assert.ok(G.DEF.alto.dprMax>G.DEF.medio.dprMax&&G.DEF.alto.antialias);

// 2. Auto is conservative: no WebGL -> 2D; unknown capabilities never raise it above Médio
assert.equal(G.autoPick({webgl:false,memoryGB:32,cores:16}),'economico');
assert.equal(G.autoPick({webgl:true}),'medio');
assert.equal(G.autoPick({webgl:true,memoryGB:4,cores:8}),'baixo');
assert.equal(G.autoPick({webgl:true,cores:2}),'baixo');
assert.equal(G.autoPick({webgl:true,reducedMotion:true,memoryGB:16,cores:16}),'baixo');
assert.equal(G.autoPick({webgl:true,memoryGB:8,cores:8}),'alto');
assert.equal(G.autoPick({webgl:true,memoryGB:16}),'medio','cores unknown: not Alto');

// 3. stored apart from the save, corrupt values fall back to Auto, overrides are kept
const st=mem();assert.equal(G.read(st).preset,'auto');
st.setItem(G.KEY,'{nao é json');assert.equal(G.read(st).preset,'auto');
st.setItem(G.KEY,JSON.stringify({preset:'ultra',fpsCap:144}));assert.deepEqual(G.read(st),{preset:'auto',fpsCap:null,reducedMotion:null});
const r=G.save({preset:'baixo'},st);assert.equal(r.effective,'baixo');assert.equal(JSON.parse(st.getItem('nexus.gfx')).preset,'baixo');
assert.equal(G.resolve({preset:'baixo',fpsCap:60,reducedMotion:null},{webgl:true}).fpsCap,60,'owner override of the FPS cap');
assert.equal(G.resolve({preset:'auto',fpsCap:null,reducedMotion:null},{webgl:false}).label,'Auto → Econômico (mapa 2D leve)');
assert.deepEqual([...st.m.keys()],['nexus.gfx'],'only its own key: the save is never written');

// 4. presentation only: the module has no reference to the engine, RNG, clock or saves
const src=readFileSync(new URL('../graphics-settings.js',import.meta.url),'utf8').replace(/\/\*[\s\S]*?\*\//g,'');
for(const w of ['NexusEngine','Math.random','squadMatch','simulate','nexus-save','rng'])assert.ok(!src.includes(w),'graphics-settings.js must not touch '+w);

// 5. the same match is shown at every preset: the animation timeline depends only on the report
const ctx={};globalThis.window=undefined;
const AM={deaths:(feed)=>Array.from({length:10},()=>[]),objectiveOf:()=>null};globalThis.NexusArenaModel=AM;
const A=require('../anim-timeline.js');
const report={feed:[{type:'kill',t:300,side:0,killer:1,victim:2,assists:[0],kind:'skirmish'},{type:'kill',t:900,side:1,killer:3,victim:4,assists:[],kind:'teamfight',zone:'drag'}],snapshots:[]};
const before=JSON.stringify(report),t1=JSON.stringify(A.build(report));
for(const p of G.PRESETS){G.save({preset:p},st);assert.equal(JSON.stringify(A.build(report)),t1,'timeline identical at '+p)}
assert.equal(JSON.stringify(report),before,'report never modified');

// 6. the UI wiring: Econômico hides the 3D button and closes an open 3D view; the 3D view honours the preset
const arena=readFileSync(new URL('../dom-arena.js',import.meta.url),'utf8'),v3=readFileSync(new URL('../ui-anim3d.js',import.meta.url),'utf8');
assert.match(arena,/!window\.NexusGfx\.current\(\)\.three\?' hidden':''/);assert.match(arena,/if\(b3\)b3\.hidden=!g\.three/);assert.match(arena,/if\(!g\.three&&window\.NexusAnim3D\?\.active\(\)\)window\.NexusAnim3D\.unmount\(\)/);
assert.match(v3,/if\(!G\.three\)/);assert.match(v3,/if\(G\.models\)await loadManifest\(\)/);assert.match(v3,/antialias:!!G\.antialias/);assert.match(v3,/Math\.min\(G\.dprMax\|\|1/);
// 7. performance: capabilities probed ONCE per page and the probe context released (a context per call made the arena
//    run at 3 FPS: each redraw asked for the preset)
{let made=0,lost=0;const doc={createElement:()=>({getContext:()=>{made++;return {getExtension:()=>({loseContext:()=>lost++})}}})};
 globalThis.document=doc;const G2=(delete require.cache[require.resolve('../graphics-settings.js')],require('../graphics-settings.js'));
 for(let i=0;i<50;i++)G2.current();assert.equal(made,1,'one probe context for 50 calls');assert.equal(lost,1,'probe context released');delete globalThis.document}
console.log('graphics-settings ok: 5 presets, Auto conservador, guardado fora do save, valores corrompidos tolerados, só apresentação (mesma partida em todos)');
// 8. idle frames skip only the MAP drawing: the HUD (post-game panel, MVP) and the state keep updating. A match ending
//    inside the HUD's 200 ms throttle otherwise never showed its post-game (CI of 9add154, Live Demo "notas e MVP").
{const a=readFileSync(new URL('../dom-arena.js',import.meta.url),'utf8').replace(/\r\n/g,'\n');const i=a.indexOf('if(!idle){'),h=a.indexOf('if(now-(frame.hud||0)>200)'),close=a.lastIndexOf('\n  }\n',h);
 assert.ok(i>0&&h>i&&close>i,'HUD update after the idle-guarded draw block');assert.doesNotMatch(a.slice(a.indexOf('const idle='),h),/requestAnimationFrame\(frame\);return/,'no early return that skips the HUD');
 console.log('graphics-settings ok: quadro parado não desenha o mapa, mas o HUD e o estado continuam')}
// 9. 3D view ownership (CHATGPT-REVIEW 7431866784): a mount writes only to its own instance after the first await, so a
//    closed or rebuilt view never touches a newer one; a cancelled mount releases what it created; GLB clones share the
//    loader cache and are never disposed; release runs once and disposes each owned resource once.
{const a=readFileSync(new URL('../ui-anim3d.js',import.meta.url),'utf8').replace(/\r\n/g,'\n');
 const m=a.slice(a.indexOf('async function mount('),a.indexOf('\n function release('));const after=m.slice(m.indexOf('await libs()'));
 assert.doesNotMatch(after,/\bst\.[a-zA-Z]/,'no write or read through the global st after the first await');
 assert.ok((after.match(/if\(gone\(\)\)/g)||[]).length>=4,'cancellation checked after each await');
 assert.match(after,/if\(gone\(\)\)\{release\(me\);return/,'a cancelled mount releases its own resources');
 assert.match(m,/sharedResources=true/,'GLB clones are marked as sharing the cache');
 const r=a.slice(a.indexOf('function release('),a.indexOf('\n function unmount('));
 assert.match(r,/if\(!s\|\|s\.released\)return;s\.released=true/,'release is idempotent');
 assert.match(r,/seen\.has\(r\)/,'each owned resource disposed once');assert.doesNotMatch(r,/traverse/,'no traversal disposing shared GLB geometry');
 assert.match(a,/function figureKit\(/,'original figures share one geometry/material kit per mount');
 console.log('graphics-settings ok: visão 3D com montagem cancelável e posse dos recursos')}
