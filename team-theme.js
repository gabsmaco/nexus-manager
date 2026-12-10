/* Career theme (MSG-142): the accent of the whole career follows the chosen club. Only clubs with a MEASURED palette and a real hue on the crest are themed (7);
   every other club keeps the DOM red (no invented colour). The base stays neutral dark. Each --br-* primitive gets the club hue with the SAME
   relative luminance as the red it replaces, so every contrast the default theme has is preserved. Status colours never depend on this.
   Switch: localStorage 'nexus-team-theme' = 'off' (Configurações). Nothing is written to the save. */
(function(g){
 'use strict';
 // the same values as tokens.css (a test keeps both equal)
 const BRAND=['#f25a6f','#ee2d47','#ec5065','#e95367','#c92339','#f47b8b','#de7684','#e15366','#ff6b7d','#ff3d8b','#f8adb7','#ea8693','#eb5165','#f04c62','#ac2b3c','#e87d8b','#f8abb5','#de5f70','#e05265','#e8939e','#da6272','#ea5266','#86212f','#c13043','#ffabb0','#c4182f','#ff7a8a','#f47183','#f1586c','#9a1d3a','#f1556a','#ff8fb8','#811b29','#f8afb8','#ec1330','#f14d63','#ee3049','#ff5a5a','#f693a0','#f9b6bf','#ff5fa2','#f0304a','#d9344c','#f0485f','#bf1a30','#ff8a9a','#e4344d','#ff8d9b','#ff5a70','#7a1f2b','#ff7d8e','#ff6b7f','#b61f36','#ff8a98','#e4586b','#ff8a8a','#d64b5e','#ff7d89','#d8505c','#f8a7b2','#bf5462','#cf6472','#d86473','#dc6575','#eb939f','#ae3949','#d62b6f','#e75569','#f7a2ad','#bd3b4c','#be2136','#ff6fb5','#eaabb3'];
 const KEY='nexus-team-theme',SEEN='nexus-team-theme-seen';
 const rgb=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16));
 const lin=v=>{v/=255;return v<=0.03928?v/12.92:Math.pow((v+0.055)/1.055,2.4)};
 const lum=a=>0.2126*lin(a[0])+0.7152*lin(a[1])+0.0722*lin(a[2]);
 function hs(a){const [r,gg,b]=a.map(v=>v/255),mx=Math.max(r,gg,b),mn=Math.min(r,gg,b),l=(mx+mn)/2,d=mx-mn;if(!d)return{h:0,s:0,l};
  let h=mx===r?((gg-b)/d)%6:mx===gg?(b-r)/d+2:(r-gg)/d+4;h*=60;if(h<0)h+=360;return{h,s:d/(1-Math.abs(2*l-1)),l}}
 function fromHsl(h,s,l){const k=n=>(n+h/30)%12,a=s*Math.min(l,1-l);return[0,8,4].map(n=>Math.round(255*(l-a*Math.max(-1,Math.min(k(n)-3,Math.min(9-k(n),1))))))}
 const hex=a=>'#'+a.map(v=>v.toString(16).padStart(2,'0')).join('');
 // the club colour at the luminance of `like`; rounding never makes it darker than the original
 function match(h,s,like){const want=lum(rgb(like));let lo=0,hi=1;for(let i=0;i<24;i++){const m=(lo+hi)/2;if(lum(fromHsl(h,s,m))<want)lo=m;else hi=m}return hex(fromHsl(h,s,hi))}
 // FURIA stays on the DOM red (owner, 2026-12-10): its crest is black and white; the measured navy is the artist's reading, not the club colour
 const NO_HUE=new Set(['FURIA']);
 function palette(name){const p=g.NexusTeamPalette&&g.NexusTeamPalette.brand(name);return p&&!NO_HUE.has(name)&&String(p.from).startsWith('medida')?p:null}
 function vars(name){
  const p=palette(name);if(!p)return null;
  const k=hs(rgb(p.mid.toLowerCase())),h=k.h,s=Math.max(.45,Math.min(.75,k.s));
  const out={};BRAND.forEach((c,i)=>{out['--br-'+(i+1)]=match(h,s,c)});
  // header gradient: lightness inside 18-37%, darkened until white text keeps 4.5:1
  let l=Math.max(.18,Math.min(.37,k.l)),mid=fromHsl(h,s,l);while(l>.1&&1.05/(lum(mid)+0.05)<4.5){l-=.01;mid=fromHsl(h,s,l)}
  out['--theme-mid']=hex(mid);return out}
 const store=()=>{try{return g.localStorage}catch(e){return null}};
 const enabled=()=>{try{return store().getItem(KEY)!=='off'}catch(e){return true}};
 const setEnabled=v=>{try{store().setItem(KEY,v?'on':'off')}catch(e){}};
 const seen=()=>{try{return store().getItem(SEEN)==='1'}catch(e){return true}};
 const markSeen=()=>{try{store().setItem(SEEN,'1')}catch(e){}};
 const ALL=[...BRAND.map((c,i)=>'--br-'+(i+1)),'--theme-mid'];
 // apply(name): themes the root for a themed club when enabled; otherwise restores the DOM red
 function apply(name,root){
  const el=root||(g.document&&g.document.documentElement);if(!el||!el.style)return null;
  const v=name&&enabled()?vars(name):null,d=el.dataset;
  if(!v){if(d&&d.teamTheme){for(const k of ALL)el.style.removeProperty(k);delete d.teamTheme;svg('')}return null}
  if(d&&d.teamTheme===name)return v;
  for(const k of ALL)el.style.setProperty(k,v[k]);if(d)d.teamTheme=name;svg(svgRules(v));return v}
 // inline SVG art (stage glow, emblems) writes the red as presentation attributes: CSS rules by attribute recolour it while a theme is on
 const svgRules=v=>BRAND.map((c,i)=>['fill','stroke','stop-color'].map(a=>`[${a}="${c}" i]{${a}:${v['--br-'+(i+1)]}}`).join('')).join('');
 function svg(css){const doc=g.document;if(!doc||!doc.head)return;let st=doc.getElementById('team-theme-svg');
  if(!st){if(!css)return;st=doc.createElement('style');st.id='team-theme-svg';doc.head.appendChild(st)}st.textContent=css}
 g.NexusTeamTheme={BRAND,vars,palette,apply,enabled,setEnabled,seen,markSeen};
})(typeof window!=='undefined'?window:globalThis);
