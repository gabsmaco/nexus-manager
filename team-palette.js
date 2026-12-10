/* Team palette (plan 100, item I): turns the plain colour facts of team-kits-data.js (shirt, trim, crest; no artwork, no logos) into
   readable CSS variables for the current team: --team-main, --team-trim, --team-crest, --team-fg (text on main), --team-accent
   (a crest colour lifted until it reads on the night background, >= 4.5:1) and --team-on-accent.
   Rules: contrast is computed (WCAG 2.x relative luminance), never assumed; a gold/yellow accent is replaced by the trim colour or white
   (the product identity has no gold); clubs without data get the neutral kit, never an invented club colour. Pure + deterministic: no random, no DOM
   except apply(). Window API: NexusTeamPalette.{ratio, readable, lift, of, apply}. */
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
 function of(name){
  const k=g.nexusKit?g.nexusKit(name):null;
  if(!k)return null;
  const main=hex(k.a)?k.a:'#2b2a2e',trim=hex(k.b)?k.b:'#d4cbcd',crest=hex(k.c)?k.c:trim;
  let acc=[crest,trim,'#ffffff'].find(c=>!isGold(c))||'#ffffff';
  // a crest colour that is too dark for the night background is lifted, never swapped for a colour the club does not use
  acc=lift(acc);
  return{main,trim,crest,fg:readable(main),accent:acc,onAccent:readable(acc),from:k.from,ratioFg:ratio(readable(main),main),ratioAccent:ratio(acc,BG)}}
 function apply(name,root){
  const el=root||(typeof document!=='undefined'?document.documentElement:null);if(!el||!el.style)return null;
  const p=of(name);if(!p)return null;
  if(el.dataset&&el.dataset.teamPalette===name)return p;
  el.style.setProperty('--team-main',p.main);el.style.setProperty('--team-trim',p.trim);el.style.setProperty('--team-crest',p.crest);
  el.style.setProperty('--team-fg',p.fg);el.style.setProperty('--team-accent',p.accent);el.style.setProperty('--team-on-accent',p.onAccent);
  if(el.dataset)el.dataset.teamPalette=name;return p}
 g.NexusTeamPalette={ratio,readable,lift,of,apply,isGold,MIN};
})(typeof window!=='undefined'?window:globalThis);
