/* Team palette (plan 100, item I): turns the plain colour facts of team-kits-data.js (shirt, trim, crest; no artwork, no logos) into
   readable CSS variables for the current team: --team-main, --team-trim, --team-crest, --team-fg (text on main), --team-accent
   (a crest colour lifted until it reads on the night background, >= 4.5:1) and --team-on-accent.
   Rules: contrast is computed (WCAG 2.x relative luminance), never assumed; a gold/yellow accent is replaced by the trim colour or white
   (the product identity has no gold); clubs without data get the neutral kit, never an invented club colour. Pure + deterministic: no random, no DOM
   except apply(). Brand gradient (MSG-094): ONE brand hue per club; mid = hsl(H, S 45-90%, L about 26%), top = mid lighter, base = mid much darker, white on mid >= 4.5:1
   (the mid is darkened until it is). Measured palettes of the 8 CBLOL clubs and the generated ones for the rest come from team-palettes-data.js
   (tools/team-palettes.mjs reads the local logos once and writes only hex). No brand colour: neutral graphite, never invented. Status colours never come from here.
   Window API: NexusTeamPalette.{ratio, readable, lift, derive, brand, crest, of, apply}. */
(function(g){
 'use strict';
 const BG='#100d0e',MIN=4.5;
 const hex=h=>{h=String(h||'').trim();const m=/^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(h);if(!m)return null;let x=m[1];if(x.length===3)x=x.replace(/./g,c=>c+c);return[parseInt(x.slice(0,2),16),parseInt(x.slice(2,4),16),parseInt(x.slice(4,6),16)]};
 const toHex=a=>'#'+a.map(v=>Math.max(0,Math.min(255,Math.round(v))).toString(16).padStart(2,'0')).join('');
 const lin=v=>{v/=255;return v<=0.03928?v/12.92:Math.pow((v+0.055)/1.055,2.4)};
 const lum=a=>0.2126*lin(a[0])+0.7152*lin(a[1])+0.0722*lin(a[2]);
 function ratio(x,y){const a=hex(x),b=hex(y);if(!a||!b)return 1;const l1=lum(a),l2=lum(b),hi=Math.max(l1,l2),lo=Math.min(l1,l2);return(hi+0.05)/(lo+0.05)}
 function hsl(a){const r=a[0]/255,gg=a[1]/255,b=a[2]/255,mx=Math.max(r,gg,b),mn=Math.min(r,gg,b),l=(mx+mn)/2,d=mx-mn;if(!d)return{h:0,s:0,l};
  const s=d/(1-Math.abs(2*l-1));let h=mx===r?((gg-b)/d)%6:mx===gg?(b-r)/d+2:(r-gg)/d+4;h*=60;if(h<0)h+=360;return{h,s,l}}
 const isGold=c=>{const a=hex(c);if(!a)return false;const k=hsl(a);return k.h>=38&&k.h<=62&&k.s>=0.45&&k.l>=0.3&&k.l<=0.8};
 // text colour for a given surface: white or near-black, whichever reads better (>= 4.5 whenever one can)
 function readable(surface){const w=ratio('#ffffff',surface),k=ratio('#111111',surface);return w>=k?'#ffffff':'#111111'}
 // lift a colour toward white in small steps until it reaches MIN against `against`; returns the original when it already passes
 function lift(c,against=BG){const a=hex(c);if(!a)return '#ffffff';let cur=a.slice();for(let i=0;i<40&&ratio(toHex(cur),against)<MIN;i++)cur=cur.map(v=>v+(255-v)*0.12);return toHex(cur)}
 const GRAPHITE={top:'#4a4a50',mid:'#2b2a2e',base:'#141416',tile:'white',from:'graphite'};
 const hl=(h,s,l)=>{s/=100;l/=100;const k=n=>(n+h/30)%12,a=s*Math.min(l,1-l),f=n=>l-a*Math.max(-1,Math.min(k(n)-3,Math.min(9-k(n),1)));return toHex([f(0)*255,f(8)*255,f(4)*255])};
 // derive(H,S): the brand rule; H in degrees, S in 0-100
 function derive(H,S){const h=((Number(H)%360)+360)%360,s=Math.max(45,Math.min(90,Number(S)||60));let L=26,mid=hl(h,s,L);for(;L>8&&ratio('#ffffff',mid)<MIN;L--)mid=hl(h,s,L);
  return{top:hl(h,Math.max(40,s-5),Math.min(60,L+22)),mid,base:hl(h,s,Math.min(12,L)),tile:'white',from:'derived'}}
 const strip=n=>String(n||'').normalize('NFD').replace(/[̀-ͯ]/g,'').toLowerCase().replace(/[^a-z0-9]/g,'');
 let IDX=null,SRC=null;
 function brand(name){const T=g.NEXUS_TEAM_PALETTES;if(!T||!name)return null;if(IDX===null||SRC!==T){SRC=T;IDX=new Map(Object.keys(T).map(k=>[strip(k),T[k]]))}return T[name]||IDX.get(strip(name))||null}
 // crest(name, logoHtml): the logo on a tile that follows the golden rule (dark/multicolour logo -> white tile; light/neon logo -> tile tinted with the club mid, a bit darker)
 function crest(name,logoHtml){const b=brand(name)||GRAPHITE,tint=b.tile==='tint';return `<span class="tc ${tint?'tc-tint':'tc-white'}" data-tile="${tint?'tint':'white'}"${tint?` style="--tc-bg:${b.tileBg||b.base}"`:''}>${logoHtml||''}</span>`}
 function of(name){
  const k=g.nexusKit?g.nexusKit(name):null;
  if(!k)return null;
  const main=hex(k.a)?k.a:'#2b2a2e',trim=hex(k.b)?k.b:'#d4cbcd',crest=hex(k.c)?k.c:trim;
  let acc=[crest,trim,'#ffffff'].find(c=>!isGold(c))||'#ffffff';
  // a crest colour that is too dark for the night background is lifted, never swapped for a colour the club does not use
  acc=lift(acc);
  const bp=brand(name)||GRAPHITE;
  return{main,trim,crest,fg:readable(main),accent:acc,onAccent:readable(acc),from:k.from,ratioFg:ratio(readable(main),main),ratioAccent:ratio(acc,BG),top:bp.top,mid:bp.mid,base:bp.base,tile:bp.tile,brandFrom:bp.from||'table'}}
 function apply(name,root){
  const el=root||(typeof document!=='undefined'?document.documentElement:null);if(!el||!el.style)return null;
  const p=of(name);if(!p)return null;
  if(el.dataset&&el.dataset.teamPalette===name)return p;
  el.style.setProperty('--team-main',p.main);el.style.setProperty('--team-trim',p.trim);el.style.setProperty('--team-crest',p.crest);
  el.style.setProperty('--team-top',p.top);el.style.setProperty('--team-mid',p.mid);el.style.setProperty('--team-base',p.base);el.style.setProperty('--team-fg',p.fg);el.style.setProperty('--team-accent',p.accent);el.style.setProperty('--team-on-accent',p.onAccent);
  if(el.dataset)el.dataset.teamPalette=name;return p}
 g.NexusTeamPalette={ratio,readable,lift,derive,brand,crest,of,apply,isGold,MIN,GRAPHITE};
})(typeof window!=='undefined'?window:globalThis);
