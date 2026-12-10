// Career theme (MSG-142): only the 8 measured clubs are themed, the others keep the DOM red; every themed colour keeps the contrast of the red it
// replaces on every dark surface; status colours never depend on the theme; the CSS has no brand red outside the --br-* primitives.
import {readFileSync,readdirSync} from 'node:fs';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {convert,declared} from '../tools/brand-tokens.mjs';
const root=new URL('../',import.meta.url),read=f=>readFileSync(new URL(f,root),'utf8');
const ctx={window:null};ctx.window=ctx;vm.createContext(ctx);
for(const f of ['team-palettes-data.js','team-palette.js','team-theme.js'])vm.runInContext(read(f),ctx,{filename:f});
const TT=ctx.NexusTeamTheme,ratio=ctx.NexusTeamPalette.ratio,tokens=read('tokens.css');
const BRAND=declared(tokens);
assert.equal(JSON.stringify(TT.BRAND),JSON.stringify(BRAND),'the module themes exactly the primitives declared in tokens.css');
const themed=Object.keys(ctx.NEXUS_TEAM_PALETTES).filter(n=>TT.vars(n));
assert.equal(themed.length,7,'exactly the measured clubs: '+themed);
for(const n of ['LOUD','paiN Gaming','LØS','RED Canids','Fluxo W7M','Vivo Keyd Stars','Leviatan'])assert.ok(themed.includes(n),n);
assert.equal(TT.vars('Bilibili Gaming'),null,'derived palettes are not themed');assert.equal(TT.vars('Nope'),null);
const surfaces=['#100d0e','#1a1616','#241d1e','#2e2527','#0b090a','#ffffff','#190205','#141111'];
for(const n of themed){const v=TT.vars(n);
 BRAND.forEach((red,i)=>{for(const bg of surfaces)assert.ok(ratio(v['--br-'+(i+1)],bg)>=ratio(red,bg)-.15,`${n} br-${i+1} on ${bg}`)});
 assert.ok(ratio('#ffffff',v['--theme-mid'])>=4.5,n+' header text');
 assert.ok(ratio('#edf4f8',v['--theme-mid'])>=4.5,n+' header title');
 assert.ok(Object.keys(v).every(k=>/^--(br-\d+|theme-mid)$/.test(k)),'the theme never touches status or surface tokens');}
for(const t of ['--ok','--danger','--info','--warn','--side-blue','--side-red']){const val=tokens.match(new RegExp(t+':([^;]+);'))[1];assert.ok(!/--br-|--rubro|--accent|--lime|--mint|--teal/.test(val),t+' is independent: '+val)}
for(const f of readdirSync(root).filter(f=>f.endsWith('.css')))assert.equal(convert(read(f),[...BRAND]),read(f),'brand red literal outside --br-* in '+f+' (run tools/brand-tokens.mjs --write)');
// apply and restore, and the switch
const set=new Map(),el={dataset:{},style:{setProperty:(k,v)=>set.set(k,v),removeProperty:k=>set.delete(k)}},mem=new Map();
ctx.localStorage={getItem:k=>mem.get(k)??null,setItem:(k,v)=>mem.set(k,v)};
TT.apply('LOUD',el);assert.equal(set.size,BRAND.length+1);assert.equal(el.dataset.teamTheme,'LOUD');
TT.apply('Bilibili Gaming',el);assert.equal(set.size,0,'a club without measured palette falls back to the DOM red');assert.ok(!('teamTheme' in el.dataset));
TT.apply('FURIA',el);assert.equal(set.size,0,'FURIA keeps the DOM red');TT.apply('LOUD',el);TT.setEnabled(false);TT.apply('LOUD',el);assert.equal(set.size,0,'switched off');
assert.equal(TT.seen(),false);TT.markSeen();assert.equal(TT.seen(),true);
console.log('team-theme ok ('+themed.length+' clubs)');
