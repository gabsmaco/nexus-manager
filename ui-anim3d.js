/* NEXUS — DOM ANIMATION ENGINE, 3D view (prototype behind a flag: the "Visão 3D (protótipo)" button of the DOM Arena).
   An alternative view of the SAME match the 2D map shows: the clock and every position come from NexusArena.scene(),
   the clip of each champion from NexusAnim (engine events only). It never advances the match, never changes a result.
   - Three.js r171 (MIT, vendor/three), loaded on demand the first time the view opens; nothing loads otherwise.
   - Models: NexusAnim sources. 'private-models/manifest.json' exists only in the owner's private demo (Riot assets are
     private use only: IP-INVENTORY); without it every champion uses the ORIGINAL figure (own geometry, own motion),
     labelled as such. One GLB is loaded once and cloned per champion (SkeletonUtils), cached for the session.
   - Light by design: pixel ratio <= 1.5, no shadows, rendering paused while the tab is hidden, closes cleanly
     (geometry, textures and renderer disposed). Failure to load anything falls back to the 2D map with a message. */
(function(){
 'use strict';
 let st=null;// {host,root,renderer,scene,camera,actors,raf,getScene,T,report,stats}
 const V='vendor/three/';
 const A=()=>window.NexusAnim;
 const active=()=>!!st;
 let manifest=null,manifestTried=false;
 // only the owner's private demo has the models and marks its own index.html; the public build and the CI never
 // request the manifest (a 404 would be a page error, and there is nothing to find)
 const hasPrivate=()=>!!(document.querySelector('meta[name="nexus-private-models"]')||window.NEXUS_PRIVATE_MODELS);
 async function loadManifest(){if(manifestTried)return manifest;manifestTried=true;if(!hasPrivate())return null;
  try{const r=await fetch('private-models/manifest.json',{cache:'no-store'});if(r.ok){manifest=await r.json();
   A()?.register({id:'privado-local',licence:'modelos da Riot Games: uso privado (não publicar; ver IP-INVENTORY)',resolve:c=>{const m=manifest?.models?.[A().key(c)];return m?{kind:'glb',url:'private-models/'+m.file,name:m.name||c}:null}})}}catch{}
   // performance test only: every champion gets one of the available models (labelled; never the normal view)
   if(manifest&&localStorage.getItem('nexus.anim3d.repeat')==='1'){const ks=Object.keys(manifest.models||{});if(ks.length)A()?.register({id:'teste-repeticao',licence:'TESTE DE DESEMPENHO: modelos repetidos, não representam os campeões da partida',resolve:c=>{const m=manifest.models[ks[A().h32(A().key(c))%ks.length]];return {kind:'glb',url:'private-models/'+m.file,name:m.name}}})}
  return manifest}
 const glbCache=new Map();
 async function libs(){
  const THREE=await import('./'+V+'three.module.min.js');
  const [{GLTFLoader},{DRACOLoader},SK]=await Promise.all([import('./'+V+'addons/loaders/GLTFLoader.js'),import('./'+V+'addons/loaders/DRACOLoader.js'),import('./'+V+'addons/utils/SkeletonUtils.js')]);
  return {THREE,GLTFLoader,DRACOLoader,SK}}
 function loadGlb(L,url){if(glbCache.has(url))return glbCache.get(url);
  const loader=new L.GLTFLoader(),draco=new L.DRACOLoader();draco.setDecoderPath(V+'addons/libs/draco/gltf/');loader.setDRACOLoader(draco);
  const p=new Promise((ok,bad)=>loader.load(url,g=>{draco.dispose();ok(g)},undefined,e=>{draco.dispose();bad(e)}));glbCache.set(url,p);p.catch(()=>glbCache.delete(url));return p}
 // map coordinates (0..1, the DOM Arena's) -> world; the map is 20 x 20 units
 const W=20,wx=x=>(x-.5)*W,wz=y=>(y-.5)*W;
 const COL=[0x4aa3ff,0xff5d6c];
 // ORIGINAL figure: own geometry and own motion (no third-party asset); used when no authorised model exists
 function originalFigure(THREE,side){const g=new THREE.Group(),m=new THREE.MeshStandardMaterial({color:COL[side],roughness:.5,metalness:.1});
  const body=new THREE.Mesh(new THREE.CapsuleGeometry(.28,.6,4,8),m);body.position.y=.65;g.add(body);
  const head=new THREE.Mesh(new THREE.SphereGeometry(.22,12,10),m);head.position.y=1.35;g.add(head);
  const arm=new THREE.Mesh(new THREE.BoxGeometry(.12,.55,.12),m);arm.position.set(.38,.85,0);g.add(arm);g.userData.arm=arm;g.userData.body=body;return g}
 function animateOriginal(o,clip,dt,age){const a=o.userData.arm,b=o.userData.body;if(!a)return;
  // simple own motions, driven by the same clip names as the real models
  a.rotation.x=clip.startsWith('spell')?-Math.min(2.4,age*6):clip.startsWith('attack')?-Math.sin(Math.min(1,age*3)*Math.PI)*1.6:clip==='run'?Math.sin(age*10)*.6:0;
  o.rotation.z=clip==='death'?Math.min(Math.PI/2,age*3):0;b.scale.y=clip==='idle'?1+Math.sin(age*2)*.02:1}
 function label(THREE,text,side){const c=document.createElement('canvas');c.width=256;c.height=64;const x=c.getContext('2d');x.font='600 26px system-ui';x.textAlign='center';
  x.fillStyle='rgba(4,12,9,.7)';x.fillRect(0,8,256,44);x.fillStyle=side?'#ffb3ba':'#bfe0ff';x.fillText(text.slice(0,18),128,40);
  const s=new THREE.Sprite(new THREE.SpriteMaterial({map:new THREE.CanvasTexture(c),depthTest:false}));s.scale.set(2.4,.6,1);s.position.y=2.4;return s}
 async function mount(host,getScene){
  const sc=getScene&&getScene();if(!sc||!A()){return {error:'partida indisponível para a visão 3D'}}
  if(!document.getElementById('an3d-css')){const c=document.createElement('style');c.id='an3d-css';c.textContent='.da-map{position:relative}.an3d{position:absolute;inset:0;z-index:3;background:var(--bg,#06110d)}.an3d canvas{width:100%;height:100%;display:block}.an3d-msg{display:grid;place-items:center;height:100%;color:var(--mute,#9fb8ae)}.an3d-tag{position:absolute;left:8px;bottom:8px;right:8px;font:600 11px system-ui;color:#d9efe6;background:rgba(4,12,9,.72);padding:4px 8px;border-radius:6px;pointer-events:none}';document.head.appendChild(c)}
  const root=document.createElement('div');root.className='an3d';root.innerHTML='<div class="an3d-msg">Carregando a visão 3D…</div>';host.appendChild(root);
  // graphics settings (graphics-settings.js): presentation only; Econômico never loads the 3D view at all
  const G=window.NexusGfx?.current()||{preset:'auto',effective:'medio',label:'padrão',three:true,models:true,dprMax:1.5,antialias:true,fpsCap:0};
  if(!G.three){root.innerHTML='<div class="an3d-msg">Gráficos em '+G.label+': a visão 3D fica desligada e o mapa 2D continua. Mude em "Gráficos".</div>';st={host,root,getScene,actors:[],raf:0,G,stats:{models:0,original:0,loadMs:0}};window.__anim3d=()=>({off:'economico',preset:G.effective,models:0,original:0,loadMs:0,fps:null,actors:[]});return {error:'economico'}}
  st={host,root,getScene,actors:[],raf:0,G,stats:{models:0,original:0,loadMs:0}};const me=st,t0=performance.now();
  let L;try{L=await libs()}catch(e){root.innerHTML='<div class="an3d-msg">Visão 3D indisponível neste navegador; o mapa 2D continua.</div>';return {error:'three'}}
  if(st!==me)return {error:'fechada'};
  if(G.models)await loadManifest();
  const {THREE}=L;let renderer;
  try{renderer=new THREE.WebGLRenderer({antialias:!!G.antialias,alpha:true,powerPreference:'low-power'})}
  catch(e){root.innerHTML='<div class="an3d-msg">Este navegador não oferece WebGL: a visão 3D fica indisponível e o mapa 2D continua.</div>';window.__anim3d=()=>({unavailable:'webgl',models:0,original:0,loadMs:0,fps:null,actors:[]});return {error:'webgl'}}
  renderer.setPixelRatio(Math.min(G.dprMax||1,window.devicePixelRatio||1));renderer.outputColorSpace=THREE.SRGBColorSpace;
  const scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera(42,1,.1,200);camera.position.set(0,17,15);camera.lookAt(0,0,0);
  scene.add(new THREE.HemisphereLight(0xdfffee,0x0b2018,1.6));const sun=new THREE.DirectionalLight(0xffffff,1.4);sun.position.set(6,14,8);scene.add(sun);
  // ground: the map as a plane with the three lanes and the river (own drawing)
  const gc=document.createElement('canvas');gc.width=gc.height=512;const g=gc.getContext('2d');g.fillStyle='#163a2c';g.fillRect(0,0,512,512);g.strokeStyle='#3a5f4f';g.lineWidth=26;
  g.beginPath();g.moveTo(40,472);g.lineTo(40,40);g.lineTo(472,40);g.moveTo(40,472);g.lineTo(472,472);g.lineTo(472,40);g.moveTo(40,472);g.lineTo(472,40);g.stroke();
  g.strokeStyle='#1f5a6e';g.lineWidth=34;g.beginPath();g.moveTo(60,60);g.lineTo(452,452);g.stroke();
  const ground=new THREE.Mesh(new THREE.PlaneGeometry(W,W),new THREE.MeshStandardMaterial({map:new THREE.CanvasTexture(gc),roughness:1}));ground.rotation.x=-Math.PI/2;scene.add(ground);
  st.T=A().build(sc.report);st.report=sc.report;
  // performance test only (labelled): nexus.anim3d.only=2 draws just the two top laners
  const only=Number(localStorage.getItem('nexus.anim3d.only'))||0;
  for(let i=0;i<2;i++)for(let j=0;j<5;j++){if(only===2&&j>0)continue;const n=sc.names[i][j],m=G.models?A().resolve(n.champion):{kind:'original',source:'original'};let obj,mixer=null,clips={},src=m.source;
   if(m.kind==='glb'){try{const gl=await loadGlb(L,m.url);obj=L.SK.clone(gl.scene);
     // fit the model to ~1.6 units tall whatever its native scale
     const box=new THREE.Box3().setFromObject(obj),hgt=box.max.y-box.min.y||1;obj.scale.setScalar(1.6/hgt);
     mixer=new THREE.AnimationMixer(obj);const names=gl.animations.map(a=>a.name),map=A().mapClips(names);
     for(const [k,name] of Object.entries(map)){const c=gl.animations.find(a=>a.name===name);if(c)clips[k]=mixer.clipAction(c)}st.stats.models++}
    catch(e){obj=null;src='original (falha ao carregar o modelo)'}}
   if(!obj){obj=originalFigure(THREE,i);st.stats.original++;if(src!=='original (falha ao carregar o modelo)')src='original'}
   const holder=new THREE.Group();holder.add(obj);holder.add(label(THREE,n.name||n.champion,i));scene.add(holder);
   st.actors.push({i,j,holder,obj,mixer,clips,cur:null,src,champion:n.champion,last:{x:0,z:0}})}
  if(st!==me){renderer.dispose();return {error:'fechada'}}
  st.stats.loadMs=Math.round(performance.now()-t0);
  st.renderer=renderer;st.scene=scene;st.camera=camera;st.THREE=THREE;
  root.innerHTML='';root.appendChild(renderer.domElement);
  const tag=document.createElement('div');tag.className='an3d-tag';
  tag.textContent=`VISÃO 3D · PROTÓTIPO · gráficos: ${G.label} · ${st.stats.models} modelo(s) autorizado(s) em uso privado · ${st.stats.original} figura(s) original(is) · movimento entre zonas interpolado; habilidade ilustrativa`;root.appendChild(tag);
  const resize=()=>{const r=host.getBoundingClientRect();renderer.setSize(Math.max(200,r.width),Math.max(200,r.height),false);camera.aspect=r.width/Math.max(1,r.height);camera.updateProjectionMatrix()};resize();st.resize=resize;window.addEventListener('resize',resize);
  let prev=performance.now(),frames=0,fpsAt=prev,lastDraw=0;st.stats.fps=null;const minGap=G.fpsCap?1000/G.fpsCap-1:0;
  const loop=now=>{if(st!==me)return;st.raf=requestAnimationFrame(loop);if(document.hidden)return;
   // the arena may redraw its markup: follow the new map container, or close when the arena is gone
   if(!root.isConnected){const h=document.querySelector('.da-map');if(h){h.appendChild(root);st.host=h;resize()}else{unmount();return}}
   // FPS cap of the preset: skip the frame (the arena clock is not ours, so nothing is delayed)
   if(minGap&&now-lastDraw<minGap)return;lastDraw=now;const dt=Math.min(.1,(now-prev)/1000);prev=now;
   frames++;if(now-fpsAt>=1000){st.stats.fps=frames;frames=0;fpsAt=now}
   const s=getScene();if(!s)return;
   for(const a of st.actors){const p=s.pos(a.i,a.j,s.t),x=wx(p.x),z=wz(p.y);const moved=Math.hypot(x-a.last.x,z-a.last.z);
    a.holder.position.set(x,0,z);if(moved>1e-4)a.obj.rotation.y=Math.atan2(x-a.last.x,z-a.last.z);a.last={x,z};
    let c=A().clipAt(st.T,a.i,a.j,s.t);let clip=c.clip;if(clip==='idle'&&moved>.002&&s.playing)clip='run';
    a.cur=a.cur||{};if(a.cur.clip!==clip){a.cur={clip,since:s.t};
     if(a.mixer){const act=a.clips[clip]||a.clips.idle;if(act){for(const o of Object.values(a.clips))if(o!==act)o.fadeOut(.15);act.reset().fadeIn(.15).play();
      act.setLoop(clip==='death'?THREE.LoopOnce:THREE.LoopRepeat);act.clampWhenFinished=clip==='death'}}}
    const age=Math.max(0,s.t-a.cur.since);if(a.mixer)a.mixer.update(dt*(s.playing?Math.max(.25,Math.min(4,s.speed||1)):0));else animateOriginal(a.obj,clip,dt,age)}
   // paused on the same instant: the picture is already on screen, nothing to draw (keeps the GPU free)
   const sig=s.t+'|'+s.playing+'|'+renderer.domElement.width+'x'+renderer.domElement.height;if(!s.playing&&st.lastSig===sig&&st.stillFrames>2)return;
   st.stillFrames=st.lastSig===sig?(st.stillFrames||0)+1:0;st.lastSig=sig;
   renderer.render(scene,camera)};
  st.raf=requestAnimationFrame(loop);
  window.__anim3d=()=>st&&{preset:G.effective,dpr:renderer.getPixelRatio(),fpsCap:G.fpsCap,models:st.stats.models,original:st.stats.original,loadMs:st.stats.loadMs,fps:st.stats.fps,actors:st.actors.map(a=>({champion:a.champion,src:a.src,clip:a.cur?.clip||null}))};
  return {ok:true,stats:st.stats};
 }
 function unmount(){if(!st)return;const s=st;st=null;cancelAnimationFrame(s.raf);if(!s.renderer){s.root.remove();window.__anim3d=()=>null;return}window.removeEventListener('resize',s.resize||(()=>{}));
  try{s.scene?.traverse(o=>{o.geometry?.dispose?.();const m=o.material;for(const x of [].concat(m||[])){x.map?.dispose?.();x.dispose?.()}});s.renderer?.dispose();s.renderer?.forceContextLoss?.()}catch{}
  s.root.remove();window.__anim3d=()=>null}
 function toggle(host,getScene){if(st){unmount();return false}mount(host,getScene);return true}
 // changing the preset while the 3D view is open rebuilds it with the new settings (the match keeps its clock)
 window.addEventListener('nexus-gfx',()=>{if(!st)return;const h=st.host,g=st.getScene;unmount();mount(h,g)});
 window.NexusAnim3D={mount,unmount,toggle,active,stats:()=>window.__anim3d?.()||null};
})();
