/* NEXUS — DOM Arena 3D: original art in the style of a MOBA rift. Everything here is drawn with Three.js primitives
   (no Riot model, texture or image): champion silhouettes by role, minions, towers, inhibitors, nexus, jungle monsters,
   brush. Positions and the clock come from the arena. Towers, inhibitors, nexus, dragon, baron and the lane front of the
   minions follow the match (stateAt); brush and jungle camps are scenery. Nothing here changes a result. */
(function(g){
 'use strict';
 const ROLES=['top','jungle','mid','adc','sup'];
 const TEAM=[0x4aa3ff,0xff5d6c];
 function hash(s){let h=2166136261;for(const c of String(s||'x'))h=Math.imul(h^c.charCodeAt(0),16777619)>>>0;return h}
 function accent(THREE,name){const h=hash(name),c=new THREE.Color();c.setHSL((h%360)/360,.55,.5);return c}
 const SHARED=new Map();// per mount: geometry and materials built once
 function kit(THREE){
  const geo={body:new THREE.CylinderGeometry(.2,.3,.72,10),head:new THREE.SphereGeometry(.2,14,10),pad:new THREE.SphereGeometry(.14,10,8),
   leg:new THREE.CylinderGeometry(.08,.09,.42,6),arm:new THREE.CylinderGeometry(.06,.06,.5,6),
   shield:new THREE.CylinderGeometry(.34,.3,.07,10),blade:new THREE.ConeGeometry(.05,.62,5),staff:new THREE.CylinderGeometry(.03,.03,1.35,6),orb:new THREE.IcosahedronGeometry(.12,1),
   gun:new THREE.BoxGeometry(.09,.09,.85),halo:new THREE.TorusGeometry(.26,.03,6,18),wand:new THREE.CylinderGeometry(.03,.03,.7,6),
   cape:new THREE.PlaneGeometry(.5,.7),disc:new THREE.CircleGeometry(.42,16),
   mBody:new THREE.ConeGeometry(.2,.46,7),mHead:new THREE.SphereGeometry(.12,8,6),cannon:new THREE.BoxGeometry(.42,.34,.5),
   pillar:new THREE.CylinderGeometry(.38,.62,2.4,6),cap:new THREE.CylinderGeometry(.62,.5,.25,8),crystal:new THREE.OctahedronGeometry(.62,0),ring:new THREE.TorusGeometry(.85,.07,6,20),
   nexusBase:new THREE.CylinderGeometry(1.1,1.4,.8,10),nexusCrystal:new THREE.OctahedronGeometry(.95,1),inhib:new THREE.OctahedronGeometry(.45,0),
   bush:new THREE.SphereGeometry(.45,8,6),camp:new THREE.DodecahedronGeometry(.34,0),big:new THREE.DodecahedronGeometry(.9,1),horn:new THREE.ConeGeometry(.16,.5,6)};
  const mat={
   stone:new THREE.MeshStandardMaterial({color:0x9a968c,roughness:.9}),dark:new THREE.MeshStandardMaterial({color:0x2d2b2a,roughness:.9}),
   skin:new THREE.MeshStandardMaterial({color:0xe2bf9c,roughness:.7}),metal:new THREE.MeshStandardMaterial({color:0xb9c0c8,roughness:.35,metalness:.6}),
   outline:new THREE.MeshBasicMaterial({color:0x05070a,side:THREE.BackSide}),shadow:new THREE.MeshBasicMaterial({color:0x000000,transparent:true,opacity:.35,depthWrite:false}),
   bush:new THREE.MeshStandardMaterial({color:0x2f7a3c,roughness:1}),leaf:new THREE.MeshStandardMaterial({color:0x3f9b4a,roughness:1}),
   monster:new THREE.MeshStandardMaterial({color:0x8a6a3c,roughness:.8}),water:new THREE.MeshStandardMaterial({color:0x7b4fd0,roughness:.5,emissive:0x2a1060}),fire:new THREE.MeshStandardMaterial({color:0xd27a2c,roughness:.5,emissive:0x5a2208}),
   team:TEAM.map(c=>new THREE.MeshStandardMaterial({color:c,roughness:.5,metalness:.1})),
   glow:TEAM.map(c=>new THREE.MeshStandardMaterial({color:c,emissive:c,emissiveIntensity:.9,roughness:.3})),
   orb:TEAM.map(c=>new THREE.MeshBasicMaterial({color:c}))};
  const own=[...Object.values(geo),...Object.values(mat).flat()];
  return {geo,mat,own,acc:new Map()};
 }
 function accMat(THREE,K,name){let m=K.acc.get(name);if(!m){m=new THREE.MeshStandardMaterial({color:accent(THREE,name),roughness:.55});K.acc.set(name,m);K.own.push(m)}return m}
 function mesh(THREE,geo,mat,x,y,z,outline,K){const m=new THREE.Mesh(geo,mat);m.position.set(x,y,z);
  if(outline){const o=new THREE.Mesh(geo,K.mat.outline);o.scale.setScalar(1.12);m.add(o)}return m}
 // Champion figure: a stylised adventurer whose silhouette tells the role at a glance
 function figure(THREE,side,slot,champion,K){
  const g=new THREE.Group(),G=K.geo,M=K.mat,role=ROLES[slot]||'mid',am=accMat(THREE,K,champion),sc={top:1.12,jungle:1,mid:.95,adc:.95,sup:.92}[role]||1;
  const root=new THREE.Group();root.scale.setScalar(sc*1.55);g.add(root);
  const sh=new THREE.Mesh(G.disc,M.shadow);sh.rotation.x=-Math.PI/2;sh.position.y=.02;sh.scale.setScalar(1.5);g.add(sh);
  const legL=mesh(THREE,G.leg,M.dark,-.11,.21,0,false,K),legR=mesh(THREE,G.leg,M.dark,.11,.21,0,false,K);root.add(legL,legR);
  const body=mesh(THREE,G.body,am,0,.78,0,true,K);root.add(body);
  const head=mesh(THREE,G.head,M.skin,0,1.3,0,true,K);root.add(head);
  const padL=mesh(THREE,G.pad,M.team[side],-.27,1.08,0,false,K),padR=mesh(THREE,G.pad,M.team[side],.27,1.08,0,false,K);root.add(padL,padR);
  const belt=new THREE.Mesh(new THREE.CylinderGeometry(.215,.235,.08,10),M.team[side]);belt.position.y=.62;root.add(belt);K.own.push(belt.geometry);
  const cape=mesh(THREE,G.cape,M.team[side],0,.8,-.24,false,K);cape.material=M.team[side];cape.rotation.x=.12;root.add(cape);
  const arm=new THREE.Group();arm.position.set(.34,1.02,0);const armM=mesh(THREE,G.arm,M.skin,0,-.22,0,false,K);arm.add(armM);root.add(arm);
  const off=new THREE.Group();off.position.set(-.34,1.02,0);off.add(mesh(THREE,G.arm,M.skin,0,-.22,0,false,K));root.add(off);
  const fx={};
  if(role==='top'){// bulwark: big shield and a short sword
   const sd=mesh(THREE,G.shield,M.metal,0,-.38,.05,true,K);sd.rotation.set(Math.PI/2,0,.3);off.add(sd);arm.add(mesh(THREE,G.blade,M.metal,0,-.62,0,false,K));
   const hornL=mesh(THREE,G.horn,M.metal,-.14,1.5,0,false,K),hornR=mesh(THREE,G.horn,M.metal,.14,1.5,0,false,K);hornL.rotation.z=.5;hornR.rotation.z=-.5;root.add(hornL,hornR)}
  else if(role==='jungle'){// twin blades, hooded
   const b1=mesh(THREE,G.blade,M.metal,0,-.6,.1,false,K);b1.rotation.x=Math.PI;arm.add(b1);const b2=mesh(THREE,G.blade,M.metal,0,-.6,.1,false,K);b2.rotation.x=Math.PI;off.add(b2);
   const hood=mesh(THREE,G.head,am,0,1.34,-.02,false,K);hood.scale.set(1.15,1.05,1.15);root.add(hood)}
  else if(role==='mid'){// mage: tall staff with a glowing orb, pointed hat
   const st=mesh(THREE,G.staff,M.dark,0,-.2,.12,false,K);arm.add(st);const orb=mesh(THREE,G.orb,M.orb[side],0,.5,.12,false,K);arm.add(orb);fx.orb=orb;
   const hat=new THREE.Mesh(new THREE.ConeGeometry(.24,.5,8),am);hat.position.y=1.68;root.add(hat);K.own.push(hat.geometry)}
  else if(role==='adc'){// marksman: long barrel and a visor
   const gun=mesh(THREE,G.gun,M.metal,0,-.42,.42,true,K);arm.add(gun);const vis=mesh(THREE,new THREE.BoxGeometry(.34,.07,.1),M.team[side],0,1.33,.17,false,K);K.own.push(vis.geometry);root.add(vis)}
  else{// support: halo and a wand
   const halo=mesh(THREE,G.halo,M.orb[side],0,1.7,0,false,K);halo.rotation.x=Math.PI/2;root.add(halo);fx.halo=halo;arm.add(mesh(THREE,G.wand,M.metal,0,-.45,.05,false,K));}
  g.userData={art:true,root,arm,off,legL,legR,body,role,fx,base:sc};
  return g}
 function animate(o,clip,dt,age){const u=o.userData;if(!u.art)return;const root=u.root;
  const run=clip==='run',atk=clip.startsWith('attack'),sp=clip.startsWith('spell'),dead=clip==='death';
  u.legL.rotation.x=run?Math.sin(age*12)*.8:0;u.legR.rotation.x=run?-Math.sin(age*12)*.8:0;
  root.position.y=run?Math.abs(Math.sin(age*12))*.07:0;root.position.z=atk?Math.sin(Math.min(1,age*3)*Math.PI)*.25:0;
  u.arm.rotation.x=sp?-Math.min(2.6,age*7):atk?-Math.sin(Math.min(1,age*3)*Math.PI)*1.9:run?Math.sin(age*12)*.6:0;
  u.off.rotation.x=run?-Math.sin(age*12)*.5:sp?-Math.min(1.2,age*4):0;
  const idle=clip==='idle';u.body.scale.y=idle?1+Math.sin(age*2.2)*.025:1;
  if(u.fx.orb)u.fx.orb.scale.setScalar(sp?1.8+Math.sin(age*20)*.3:1+Math.sin(age*3)*.12);
  if(u.fx.halo)u.fx.halo.rotation.z=age*1.4;
  root.rotation.z=dead?Math.min(Math.PI/2,age*3):0;if(dead)root.position.y=-Math.min(.3,age*.4)}
 /* ---------- Scenery ---------- */
 function stateAt(m,t){
  const down=new Set(),lost={top:[0,0],mid:[0,0],bot:[0,0]};
  for(const f of m?.falls||[])if(f.t<=t){down.add(f.side+':'+f.z+':'+(f.kind==='tower'?f.n:'inhib'));if(f.kind==='tower')lost[f.z][f.side]++}
  const taken=(re,away)=>(m?.events||[]).some(e=>e.type==='text'&&re.test(e.text)&&e.t<=t&&t-e.t<away);
  const soul=(m?.events||[]).some(e=>e.type==='text'&&/Alma/.test(e.text)&&e.t<=t);
  const front={};for(const z of ['top','mid','bot'])front[z]=Math.max(.16,Math.min(.84,.5+.14*(lost[z][1]-lost[z][0])));
  const nexus=m&&m.nexusDown!=null&&t>=m.duration-1?m.nexusDown:null;
  return {down,front,nexus,dragon:t>=300&&!taken(/^Dragão/,soul?360:300),baron:t>=1200&&!taken(/^Barão/,360)};
 }
 function polyPoint(path,d){let acc=0;for(let i=1;i<path.length;i++){const a=path[i-1],b=path[i],l=Math.hypot(b[0]-a[0],b[1]-a[1]);if(d<=acc+l||i===path.length-1){const t=l?Math.max(0,Math.min(1,(d-acc)/l)):0;return [a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,Math.atan2(b[0]-a[0],b[1]-a[1])]}acc+=l}return [...path[path.length-1],0]}
 function polyLen(path){let n=0;for(let i=1;i<path.length;i++)n+=Math.hypot(path[i][0]-path[i-1][0],path[i][1]-path[i-1][1]);return n}
 function world(THREE,scene,ctx,K){
  const {wx,wz,LANES,ANCHOR}=ctx,G=K.geo,M=K.mat,own=K.own,root=new THREE.Group();scene.add(root);
  const put=(m,nx,ny,y=0)=>{m.position.set(wx(nx),y,wz(ny));root.add(m);return m};
  const lanes=Object.entries(LANES),built=[],cores=[];
  // towers: outer / inner / inhibitor turret on each lane for each team
  for(let side=0;side<2;side++)for(const [z,path] of lanes){const L=polyLen(path);
   for(const [n,f] of [.4,.27,.15].entries()){const d=side?L*(1-f):L*f,[x,y]=polyPoint(path,d),t=new THREE.Group();
    t.add(mesh(THREE,G.pillar,M.stone,0,1.2,0,true,K));t.add(mesh(THREE,G.cap,M.dark,0,2.5,0,false,K));
    const cr=mesh(THREE,G.crystal,M.glow[side],0,3.35,0,false,K);cr.userData.spin=1;t.add(cr);const rg=mesh(THREE,G.ring,M.glow[side],0,.1,0,false,K);rg.rotation.x=Math.PI/2;t.add(rg);
    t.scale.setScalar(.5);put(t,x,y);built.push({key:side+':'+z+':'+n,o:t,h:.5})}
   // inhibitor crystal in front of the base on each lane
   const [ix,iy]=polyPoint(path,side?L*.915:L*.085);const ih=mesh(THREE,G.inhib,M.glow[side],0,.6,0,false,K);ih.userData.spin=.6;put(ih,ix,iy);built.push({key:side+':'+z+':inhib',o:ih,h:1})}
  // nexus
  const spinners=[];
  for(let side=0;side<2;side++){const p=side?ANCHOR.redBase:ANCHOR.blueBase,n=new THREE.Group();
   n.add(mesh(THREE,G.nexusBase,M.stone,0,.4,0,true,K));const c=mesh(THREE,G.nexusCrystal,M.glow[side],0,1.7,0,false,K);c.userData.spin=.5;n.add(c);n.scale.setScalar(.7);put(n,p[0],p[1]);cores.push(n)}
  root.traverse(o=>{if(o.userData&&o.userData.spin)spinners.push(o)});
  // jungle camps (small monsters) and the two epic monsters
  const camps=[[.22,.52],[.30,.66],[.40,.56],[.34,.44],[.20,.70]];
  camps.forEach(([x,y],k)=>{for(const [px,py] of [[x,y],[1-x,1-y]]){const c=new THREE.Group();c.add(mesh(THREE,G.camp,M.monster,0,.34,0,true,K));const s=mesh(THREE,G.camp,M.monster,.34,.2,.1,false,K);s.scale.setScalar(.6);c.add(s);c.userData.bob=k;put(c,px,py);}});
  const dragon=new THREE.Group();dragon.add(mesh(THREE,G.big,M.fire,0,.9,0,true,K));dragon.add(mesh(THREE,G.horn,M.dark,-.4,1.9,0,false,K));dragon.add(mesh(THREE,G.horn,M.dark,.4,1.9,0,false,K));dragon.scale.setScalar(.6);put(dragon,...ANCHOR.riverBot);
  const baron=new THREE.Group();baron.add(mesh(THREE,G.big,M.water,0,.9,0,true,K));baron.add(mesh(THREE,G.horn,M.dark,-.4,1.9,0,false,K));baron.add(mesh(THREE,G.horn,M.dark,.4,1.9,0,false,K));baron.scale.setScalar(.7);put(baron,...ANCHOR.riverTop);
  // brush along the lanes
  const rnd=(n=>()=>{n=(Math.imul(n,1664525)+1013904223)>>>0;return n/4294967296})(20261208);
  for(const [,path] of lanes){const L=polyLen(path);for(let k=0;k<7;k++){const [x,y,a]=polyPoint(path,L*(.12+.76*rnd())),off=(rnd()<.5?-1:1)*(.075+rnd()*.02);
   const b=new THREE.Group();for(let q=0;q<3;q++){const s=mesh(THREE,G.bush,q%2?M.leaf:M.bush,(q-1)*.3,.22,(rnd()-.5)*.25,false,K);s.scale.set(1,.7,1);b.add(s)}put(b,x+Math.cos(a)*off,y-Math.sin(a)*off)}}
  // minion waves: deterministic from the clock; melee + caster per wave, a cannon every third wave
  const per=(wave)=>wave%3===2?4:3,MAX=3*2*11*4;
  const inst=(geo,mat)=>{const m=new THREE.InstancedMesh(geo,mat,MAX);m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);m.count=0;m.frustumCulled=false;root.add(m);return m};
  const mBody=inst(G.mBody,new THREE.MeshStandardMaterial({color:0xffffff,roughness:.6})),mHead=inst(G.mHead,M.skin);own.push(mBody.material,mBody,mHead);
  const tmp=new THREE.Object3D(),col=[new THREE.Color(TEAM[0]),new THREE.Color(TEAM[1])];
  const SPEED=.004,FIRST=65,GAP=30,FIGHT=25;// path fraction per second, seconds
  let logosOn=false;
  // club crests from the team data (never bundled here): a disc on the ground of each base and a sprite over the nexus
  function setLogos(urls){logosOn=true;urls.forEach((u,side)=>{if(!u)return;const p=side?ANCHOR.redBase:ANCHOR.blueBase;new THREE.TextureLoader().load(u,tex=>{
    if(THREE.SRGBColorSpace)tex.colorSpace=THREE.SRGBColorSpace;own.push(tex);
    const gm=new THREE.MeshBasicMaterial({map:tex,transparent:true,depthWrite:false}),disc=new THREE.Mesh(new THREE.CircleGeometry(1.55,40),gm);disc.rotation.x=-Math.PI/2;disc.position.set(wx(p[0]),.03,wz(p[1]));root.add(disc);
    const sm=new THREE.SpriteMaterial({map:tex,transparent:true,depthWrite:false}),sp=new THREE.Sprite(sm);sp.scale.set(1.5,1.5,1);sp.position.set(wx(p[0]),3.1,wz(p[1]));root.add(sp);own.push(gm,disc.geometry,sm)},undefined,()=>{})})}
  function update(t,playing,dt,match){
   if(!logosOn&&match&&match.logos)setLogos(match.logos);
   const now=stateAt(match,t);
   for(const b of built)b.o.scale.y=now.down.has(b.key)?b.h*.12:b.h;
   cores.forEach((n,side)=>{n.scale.y=now.nexus===side?.1:.7});dragon.visible=now.dragon;baron.visible=now.baron;
   for(const s of spinners)s.rotation.y+=(playing?dt:0)*s.userData.spin;
   root.children.forEach(c=>{if(c.userData.bob!==undefined)c.position.y=Math.sin(t*2+c.userData.bob)*.03});
   let n=0;
   if(t>=FIRST)for(const [z,path] of lanes){const L=polyLen(path);
    for(let w=0;w<=Math.floor((t-FIRST)/GAP);w++){const age=t-(FIRST+w*GAP);
     for(let side=0;side<2;side++){const cnt=per(w),cap=(side?1-now.front[z]:now.front[z])-.01;if(age>cap/SPEED+FIGHT)continue;
      for(let k=0;k<cnt;k++){const prog=age*SPEED-k*.012;if(prog<0)continue;
       const f=Math.min(cap,prog),d=side?L*(1-f):L*f,[x,y,a]=polyPoint(path,d),clash=prog>=cap;
       tmp.position.set(wx(x)+(side?.18:-.18)*Math.cos(a)+(clash?Math.sin(t*5+k)*.05:0),.23,wz(y)+(side?-.18:.18)*Math.sin(a));tmp.rotation.set(0,a+(side?Math.PI:0),0);tmp.scale.setScalar(k===cnt-1&&cnt===4?1.35:k===cnt-1?.9:1);tmp.updateMatrix();
       if(n<MAX){mBody.setMatrixAt(n,tmp.matrix);mBody.setColorAt(n,col[side]);tmp.position.y+=.34;tmp.updateMatrix();mHead.setMatrixAt(n,tmp.matrix);n++}}}}}
   mBody.count=mHead.count=n;mBody.instanceMatrix.needsUpdate=mHead.instanceMatrix.needsUpdate=true;if(mBody.instanceColor)mBody.instanceColor.needsUpdate=true}
  return {update,root,own};
 }
 g.NexusArt3D={kit,figure,animate,world,stateAt,ROLES};
})(window);
