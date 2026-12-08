/* NEXUS team kit colours: [shirt, trim, crest?]. Plain colour facts, written by hand from the clubs' public identity
   (no kit artwork, no logos, no sponsors). Approximate: correct any entry by editing this table; clubs not listed
   get a stable colour derived from the name, so two clubs never look the same by accident. */
window.NEXUS_KITS={
 'paiN Gaming':['#efeff1','#16161a','#d4202c'],'LOUD':['#0b0b0b','#2cff6b','#2cff6b'],'RED Canids':['#c8102e','#101010','#ffffff'],
 'Vivo Keyd Stars':['#5b2a86','#ffffff','#f4c20d'],'FURIA':['#111111','#ffffff','#ffffff'],'INTZ':['#1e6fd9','#ffffff','#ffffff'],
 'Flamengo Esports':['#c8102e','#111111','#ffffff'],
 'T1':['#e2012d','#111111','#ffffff'],'Gen.G':['#b08d2d','#111111','#ffffff'],'Hanwha Life Esports':['#f37321','#ffffff','#ffffff'],
 'DRX':['#2f6fe0','#ffffff','#ffffff'],'KT Rolster':['#e4002b','#ffffff','#ffffff'],'Nongshim RedForce':['#d52b1e','#111111','#ffffff'],
 'BNK FearX':['#ffd100','#111111','#111111'],'HANJIN BRION':['#0a8f4e','#ffffff','#ffffff'],'OKSavingsBank BRION':['#0a8f4e','#ffffff','#ffffff'],
 'JD Gaming':['#e60012','#ffffff','#ffffff'],'Bilibili Gaming':['#00a1d6','#ffffff','#ffffff'],'Top Esports':['#e60012','#111111','#ffffff'],
 'Weibo Gaming':['#e6162d','#ffffff','#ffffff'],
 'G2 Esports':['#111111','#ffffff','#e4002b'],'Fnatic':['#ff5900','#111111','#111111'],'Karmine Corp':['#1d6fe8','#ffffff','#ffffff'],
 'Team Vitality':['#ffd400','#111111','#111111'],'Team Heretics':['#f5c400','#111111','#111111'],'Natus Vincere':['#ffd400','#111111','#111111'],
 'Cloud9':['#009ddc','#ffffff','#ffffff'],'Team Liquid':['#0c2340','#ffffff','#7fb8ff'],'100 Thieves':['#e4002b','#111111','#ffffff'],
 'FlyQuest':['#00a651','#ffffff','#ffffff'],'Dignitas':['#f7c600','#111111','#111111'],'NRG':['#f68b1f','#111111','#111111'],
 'PSG Talon':['#0a2d6e','#ffffff','#e4002b'],
 'Kiwoom DRX':['#2f6fe0','#ffffff','#ffffff'],'Dplus Kia':['#0e2a45','#ffffff','#e4002b'],'RED Academy':['#c8102e','#101010','#ffffff'],
 'KaBuM! Ilha das Lendas':['#f58220','#111111','#ffffff'],'Fluxo W7M':['#14101c','#7b3fe4','#ffffff'],'Leviatan':['#1c3f94','#ffffff','#ffffff'],
 'LØS':['#111111','#ffffff','#ffffff'],'EDward Gaming':['#111111','#ffffff','#ffffff'],'Sentinels':['#d4202c','#ffffff','#111111'],
 'Shopify Rebellion':['#96bf48','#111111','#111111'],'Movistar KOI':['#14183b','#ff4fa3','#ff4fa3'],
 'G2 NORD':['#111111','#ffffff','#e4002b'],'Movistar KOI Fenix':['#14183b','#ff4fa3','#ff4fa3'],
 'Fukuoka SoftBank HAWKS gaming':['#f5c400','#111111','#111111']};
(function(){const K=window.NEXUS_KITS;
 // normalise: lower case, no accents/punctuation, drop filler words; then drop squad suffixes (Academy, Youth, Challengers, colour tags)
 const base=n=>String(n||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/\b(academy|esports|e-sports|gaming|club|team|esport)\b/g,'').replace(/[^a-z0-9]+/g,' ').trim();
 const SUF=/\s+(challengers|youth|junior|trainee|black|white|blue|red|nord|fenix)$/;
 const strip=n=>base(n).replace(/\s+/g,'');
 const idx=new Map(Object.keys(K).map(k=>[strip(k),K[k]]));
 const chain=n=>{const out=[];let b=base(n);for(let i=0;i<4&&b;i++){out.push(b.replace(/\s+/g,''));const t=b.replace(SUF,'');if(t===b)break;b=t}return out};
 // nexusKit(name) -> {a,b,c,from}: shirt, trim, crest. from: 'table' | 'auto' (sampled from the crest) | 'generic' (no data: neutral grey, never a made-up club colour)
 window.nexusKit=function(name){if(!name)return null;
  const m=K[name];if(m)return{a:m[0],b:m[1],c:m[2]||m[1],from:'table'};
  for(const k of chain(name)){const h=idx.get(k);if(h)return{a:h[0],b:h[1],c:h[2]||h[1],from:'table'}}
  const A=window.NEXUS_KITS_AUTO;if(A){for(const k of [name,...chain(name)]){const h=A[k];if(h)return{a:h[0],b:h[1],c:h[2]||h[1],from:'auto'}}}
  return{a:'#2b2a2e',b:'#d4cbcd',c:'#8a7d80',from:'generic'}};
 window.nexusKitCoverage=function(names){let t=0,a=0,g=0;for(const n of names){const k=window.nexusKit(n);if(k.from==='table')t++;else if(k.from==='auto')a++;else g++}return{table:t,auto:a,generic:g,total:names.length}};
})();
/* Fit: the shirt follows the PHOTO (object-fit/position), not the avatar box, and takes the photo's own cut-out as its mask,
   so it never spills past the shoulders. Re-run on every render; cheap and idempotent. */
(function(){
 if(typeof document==='undefined')return;
 const px=(v,free)=>/%$/.test(v)?parseFloat(v)/100*free:parseFloat(v)||0;

 const TOPS=new Map();
 function shoulderTop(img){
  const key=img.currentSrc||img.src;if(TOPS.has(key))return TOPS.get(key);let r=null;
  try{const R=64,c=document.createElement('canvas');c.width=R;c.height=R;const x=c.getContext('2d',{willReadFrequently:true});x.drawImage(img,0,0,R,R);const d=x.getImageData(0,0,R,R).data,w=[];
   for(let y=0;y<R;y++){let n=0;for(let i=0;i<R;i++)if(d[(y*R+i)*4+3]>128)n++;w.push(n)}
   const a=Math.round(R*.42),b=Math.round(R*.8);let neck=1e9,nr=a;for(let y=a;y<b;y++)if(w[y]<neck){neck=w[y];nr=y}
   // the collar sits right under the narrowest row of the neck: start the shirt there so no original trim shows above it
   if(neck>0&&neck<R*.8)r=Math.max(.44,Math.min(.7,nr/R-.06))}catch(e){r=null}
  TOPS.set(key,r);return r}
 function fit(k){
  const img=k.parentElement&&k.parentElement.querySelector('img');if(!img||!img.naturalWidth)return false;
  const cs=getComputedStyle(img),w=img.clientWidth,h=img.clientHeight,nw=img.naturalWidth,nh=img.naturalHeight;if(!w||!h)return false;
  let rw=w,rh=h;const f=cs.objectFit;
  if(f==='contain'||f==='cover'||f==='scale-down'){const sc=f==='cover'?Math.max(w/nw,h/nh):Math.min(w/nw,h/nh);rw=nw*sc;rh=nh*sc}else if(f==='none'){rw=nw;rh=nh}
  const pos=(cs.objectPosition||'50% 50%').split(' '),ox=px(pos[0]||'50%',w-rw),oy=px(pos[1]||'50%',h-rh);
  // Photos framed lower than the rest: the shirt starts higher so the original one does not show above it.
  // Where the shirt starts: just under the narrowest row of the photo's own neck (read from its alpha),
  // so the original shirt/collar never shows above the kit; falls back to the old fixed values when the pixels can't be read.
  const top=shoulderTop(img)??({namiru:.5}[(img.getAttribute('src')||'').split('/').pop().replace(/\.\w+$/,'')]||.64);
  k.style.cssText+=`;left:${ox}px;top:${oy+rh*top}px;width:${rw}px;height:${rh*(1-top)+2}px;right:auto;bottom:auto`;
  // A taller shirt must not move or resize the crest: give it the box it has on a default-height shirt.
  const crest=top!==.64&&k.querySelector('img');if(crest){const base=rh*.36+2;crest.style.height=base*.36+'px';crest.style.top=rh*(.64-top)+base*.4+'px'}
  const same=/^(photos\/|blob:|data:|\.\/|\/)/.test(img.getAttribute('src')||'')||img.src.startsWith(location.origin);
  if(same){const m=`radial-gradient(ellipse 18% 40% at 50% 0,transparent 97%,#000 100%),url("${img.src}"),linear-gradient(180deg,transparent 0,#000 16%)`,sz=`auto,${rw}px ${rh}px,auto`,ps=`0 0,0 ${-rh*top}px,0 0`;
   for(const pre of ['-webkit-','']){k.style.setProperty(pre+'mask-image',m);k.style.setProperty(pre+'mask-size',sz);k.style.setProperty(pre+'mask-position',ps);k.style.setProperty(pre+'mask-repeat','no-repeat')}
   k.style.setProperty('-webkit-mask-composite','source-in');k.style.setProperty('mask-composite','intersect')}
  k.dataset.fit='1';return true}
 let q=0;function pass(){q=0;document.querySelectorAll('.avatar>.kit:not([data-fit])').forEach(k=>{const img=k.parentElement.querySelector('img');if(!img)return;
   const go=()=>{if(fit(k))return;const t=(+k.dataset.try||0)+1;k.dataset.try=t;if(t<=12)setTimeout(go,250*Math.min(t,6))};
   if(img.complete&&img.naturalWidth)go();else img.addEventListener('load',go,{once:true})})}
 const sched=()=>{if(!q)q=requestAnimationFrame(pass)};
 if(window.ResizeObserver){const ro=new ResizeObserver(es=>{for(const e of es){const k=e.target.parentElement&&e.target.parentElement.querySelector('.kit[data-fit]');if(k){delete k.dataset.fit;k.dataset.try=0}}sched()});const seen=new WeakSet();setInterval(()=>document.querySelectorAll('.avatar>img').forEach(i=>{if(!seen.has(i)){seen.add(i);ro.observe(i)}}),700)}
 new MutationObserver(sched).observe(document.documentElement,{childList:true,subtree:true});
 window.addEventListener('resize',()=>{document.querySelectorAll('.avatar>.kit[data-fit]').forEach(k=>{delete k.dataset.fit});sched()});
})();

/* Clubs with no table entry: the shirt takes the dominant colour of the club's own crest (sampled once, cached).
   Only same-origin crests are read (canvas stays untainted); otherwise the neutral grey stays. */
(function(){
 if(typeof document==='undefined')return;
 const cache=new Map();
 const hex=v=>'#'+v.map(x=>Math.round(x).toString(16).padStart(2,'0')).join('');
 function sample(img){const c=document.createElement('canvas');c.width=c.height=32;const x=c.getContext('2d',{willReadFrequently:true});x.drawImage(img,0,0,32,32);
  let d;try{d=x.getImageData(0,0,32,32).data}catch{return null}
  const bins=new Map();
  for(let i=0;i<d.length;i+=4){const a=d[i+3];if(a<200)continue;const r=d[i],g=d[i+1],b=d[i+2],mx=Math.max(r,g,b),mn=Math.min(r,g,b),sat=mx?(mx-mn)/mx:0;
   const k=(r>>5)<<6|(g>>5)<<3|(b>>5);const e=bins.get(k)||{n:0,w:0,r:0,g:0,b:0,sat};
   const w=1+sat*3+(mx<40||mn>225?-.9:0);e.n++;e.w+=Math.max(.05,w);e.r+=r;e.g+=g;e.b+=b;bins.set(k,e)}
  const L=[...bins.values()].sort((p,q)=>q.w-p.w);if(!L.length)return null;
  const col=e=>[e.r/e.n,e.g/e.n,e.b/e.n],A=col(L[0]);
  const lum=c=>(.2126*c[0]+.7152*c[1]+.0722*c[2])/255;
  const B=L[1]?col(L[1]):(lum(A)>.5?[17,17,17]:[255,255,255]);
  return{a:hex(A),b:lum(A)>.55?'#111111':'#ffffff',c:hex(B)}}
 function apply(k,v){k.style.setProperty('--k-a',v.a);k.style.setProperty('--k-b',v.b);k.style.setProperty('--k-c',v.c);k.dataset.from='crest'}
 function pass(){document.querySelectorAll('.avatar>.kit[data-from="generic"][data-logo]').forEach(k=>{const u=k.dataset.logo;if(!u)return;
   if(cache.has(u)){const v=cache.get(u);if(v)apply(k,v);return}
   cache.set(u,null);const im=new Image();im.onload=()=>{const v=sample(im);if(v){cache.set(u,v);pass()}};im.src=u})}
 let q=0;new MutationObserver(()=>{if(!q)q=setTimeout(()=>{q=0;pass()},60)}).observe(document.documentElement,{childList:true,subtree:true});
})();

/* Real jersey art: if the player's machine has logos/kit-<club>.png (same local, git-ignored folder as the crests),
   that picture is the shirt, cut to the photo's silhouette. Without it, the colour shirt above is the fallback. */
(function(){
 if(typeof document==='undefined')return;
 const have=new Map();
 function use(k,u){k.style.backgroundImage=`url("${u}")`;k.style.backgroundSize='100% auto';k.style.backgroundPosition='50% 0';k.style.backgroundRepeat='no-repeat';k.classList.add('art');k.dataset.from='art'}
 function pass(){const M=window.NEXUS_KIT_FILES;if(!Array.isArray(M)||!M.length)return; // no manifest = no probing (no 404 per club)
 document.querySelectorAll('.avatar>.kit[data-art]:not(.art)').forEach(k=>{const u=k.dataset.art;if(!u||!M.includes(u))return;
  if(have.get(u)===true){use(k,u);return}if(have.has(u))return;have.set(u,null);
  const im=new Image();im.onload=()=>{have.set(u,true);pass()};im.onerror=()=>have.set(u,false);im.src=u})}
 let q=0;new MutationObserver(()=>{if(!q)q=setTimeout(()=>{q=0;pass()},60)}).observe(document.documentElement,{childList:true,subtree:true});
})();
