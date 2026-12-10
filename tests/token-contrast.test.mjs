// WCAG contrast of the design tokens (7386229064): text pairs used across the interface, computed from tokens.css.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const css=readFileSync('tokens.css','utf8'),raw={};for(const m of css.matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g))raw[m[1]]=m[2].trim();
const val=k=>{let v=raw[k],n=0;while(v&&/^var\(/.test(v)&&n++<5)v=raw[v.match(/var\((--[\w-]+)/)[1]];return v};
const rgb=h=>{h=h.replace('#','');if(h.length===3)h=[...h].map(c=>c+c).join('');return [0,2,4].map(i=>parseInt(h.slice(i,i+2),16)/255)};
const lum=h=>{const [r,g,b]=rgb(h).map(c=>c<=.03928?c/12.92:((c+.055)/1.055)**2.4);return .2126*r+.7152*g+.0722*b};
export const ratio=(a,b)=>{const [x,y]=[lum(a),lum(b)].sort((p,q)=>q-p);return (x+.05)/(y+.05)};
// [foreground, background, minimum]: 4.5 body text, 3 large text / UI components (WCAG 2.1 AA)
const PAIRS=[['--text','--bg',4.5],['--text','--panel',4.5],['--text','--surface-2',4.5],['--text','--surface-3',4.5],['--muted','--bg',4.5],['--muted','--panel',4.5],['--muted','--surface-2',4.5],
 ['--accent','--bg',4.5],['--accent','--panel',4.5],['--rubro','--panel',4.5],['--black','--accent',4.5],['--black','--rubro',4.5],['--side-blue','--panel',3],['--side-red','--panel',3],['--ok','--panel',3],['--text-dim','--panel',4.5],['--text-dim','--bg',4.5],['--text-dim','--surface-3',4.5]];
const out=[];for(const [f,b,min] of PAIRS){const r=ratio(val(f),val(b));out.push(`${f} sobre ${b}: ${r.toFixed(2)}`);assert.ok(r>=min,`${f} sobre ${b}: ${r.toFixed(2)} < ${min}`)}
assert.match(raw['--focus-ring'],/var\(--accent\)/,'focus ring uses the accent');
console.log('token-contrast ok · '+out.join(' · '));
