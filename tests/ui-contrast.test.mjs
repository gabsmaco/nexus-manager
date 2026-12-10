// Lote D (MSG-137 item 2): contrast >= 4.5:1 measured from the real CSS values, not by eye. Complements token-contrast.test.mjs (tokens.css).
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const rgb=h=>{h=h.replace('#','');return [0,2,4].map(i=>parseInt(h.slice(i,i+2),16)/255)};
const lum=h=>{const [r,g,b]=rgb(h).map(c=>c<=.03928?c/12.92:((c+.055)/1.055)**2.4);return .2126*r+.7152*g+.0722*b};
const ratio=(a,b)=>{const [x,y]=[lum(a),lum(b)].sort((p,q)=>q-p);return (x+.05)/(y+.05)};
const tok=readFileSync('tokens.css','utf8'),bg=tok.match(/--bg:\s*(#[0-9a-f]{6})/i)[1],panel=tok.match(/--panel:\s*(#[0-9a-f]{6})/i)[1];
const out=[];
// colours may be var() chains since the brand primitives (MSG-142): follow them to the literal
const hexOf=(v,css='')=>{for(let i=0;i<6&&v.startsWith('var');i++){const k=v.match(/var\((--[\w-]+)/)[1];v=(css+tok).match(new RegExp(k+':\\s*(#[0-9a-f]{6}|var\\(--[\\w-]+\\))','i'))[1]}return v};
let teals=0;
// 1. text colours that come from the "-teal" tokens (they were #c92339, 3.2-3.5 on the night background)
for(const f of ['ui-inbox.css','ui-league.css','ui-market.css','ui-home.css','ui-roster.css','ui-staff.css']){const css=readFileSync(f,'utf8');for(const m of css.matchAll(/--[a-z0-9]+-teal:(#[0-9a-f]{6}|var\(--[\w-]+\))/gi))for(const [n,b] of [['bg',bg],['panel',panel]]){const col=hexOf(m[1],css),r=ratio(col,b);teals++;out.push(f+' teal '+col+' sobre '+n+' '+r.toFixed(2));assert.ok(r>=4.5,f+' texto '+m[1]+' sobre '+n+': '+r.toFixed(2))}}
assert.ok(teals>=8,'teal tokens found: '+teals);
// 2. white on the nav badge
{const m=readFileSync('ui-shell.css','utf8').match(/\.dm-badge\{[^}]*background:(#[0-9a-f]{6}|var\(--[\w-]+\));color:var\(--white\)/i);assert.ok(m,'badge rule');const col=hexOf(m[1]),r=ratio('#ffffff',col);out.push('badge '+col+' '+r.toFixed(2));assert.ok(r>=4.5,'badge branco sobre '+m[1]+': '+r.toFixed(2))}
// 3. primary button: both ends of the gradient against white text
{const css=readFileSync('premium.css','utf8'),m=css.match(/button\.primary,\.btn\.primary\{background:linear-gradient\(180deg,(#[0-9a-f]{6}|var\(--[\w-]+\)),(#[0-9a-f]{6}|var\(--[\w-]+\))\)/i);assert.ok(m,'primary rule');
 for(const stop of [m[1],m[2]]){const c=hexOf(stop,css);const r=ratio('#ffffff',c);out.push('botao '+c+' '+r.toFixed(2));assert.ok(r>=4.5,'botao primario '+c+': '+r.toFixed(2))}}
console.log('ui-contrast ok · '+out.join(' · '));
