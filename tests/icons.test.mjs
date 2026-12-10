// icones-svg (7412856080, 7416469565): one original SVG icon set replaces the typographic symbols on the game screens.
// Checks: every icon renders in the 24 grid with the shared stroke; a label makes it an accessible image, no label makes
// it decorative; the screens that used symbols now use the set; the file is loaded by the page and shipped by the build.
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
const R=f=>readFileSync(new URL('../'+f,import.meta.url),'utf8');
const ctx=vm.createContext({window:{}});vm.runInContext(R('ui-icons.js'),ctx);const I=ctx.window.NexusIcons;
assert.ok(I.ids.length>=20,'icon set present');
for(const id of I.ids){const s=I.svg(id);
 if(/viewBox="0 0 512 512"/.test(s)){assert.match(s,/^<svg class="nx-ic" viewBox="0 0 512 512"/,id+' solid game-icons grid');assert.match(s,/aria-hidden="true"/,id+' decorative without a label');assert.match(s,/<path [^>]*d="[^"]+"/,id+" has a path");continue}
 assert.match(s,/^<svg class="nx-ic" viewBox="0 0 24 24"/,id+' uses the 24 grid');assert.match(s,/stroke-width="1.7"/,id+' shared stroke');
 assert.match(s,/aria-hidden="true"/,id+' decorative without a label');assert.match(s,/<path d="M[^"]+"\/>/,id+' has a path')}
assert.match(I.svg('check',{label:'concluída'}),/role="img" aria-label="concluída"/,'label makes it an image');
assert.match(I.svg('role-top',{label:'a"<b'}),/aria-label="a&quot;&lt;b"/,'label escaped');
assert.equal(I.svg('nao-existe'),'','unknown id renders nothing');
// the screens that used typographic symbols now use the set (inventory by screen)
const screens={'ui-ut.js':['role-top','role-jungle','role-mid','role-adc','role-sup','rar-flash','rar-elite','rar-ouro','rar-prata','rar-bronze'],
 'ui-startmenu.js':['swap'],'ui-draft-phase.js':['check'],'ui-inbox.js':['staff','board','coin','law','swap','trophy'],'ui-complex.js':['moon','dusk','sun']};
for(const [f,ids] of Object.entries(screens)){const s=R(f);for(const id of ids)assert.ok(s.includes("'"+id+"'"),f+' uses '+id);
 for(const id of ids)assert.ok(I.ids.includes(id),id+' exists in the set')}
const ut=R('ui-ut.js');for(const g of ['⛰','❦','➶','⛨','⬢'])assert.ok(!ut.includes(g),'UT symbol replaced: '+g);
assert.ok(!R('ui-inbox.js').includes('♜'),'inbox symbol replaced');assert.ok(!R('ui-complex.js').includes('☾'),'clock symbol replaced');
assert.ok(R('dom-arena.js').includes('✦ Dedicada ao DOM'),'DOM Arena dedication untouched');
// shipped: page loads it before the screens, build copies it
const html=R('index.html');assert.ok(html.indexOf('ui-icons.js')>0&&html.indexOf('ui-icons.js')<html.indexOf('ui-ut.js'),'loaded before the UT screen');
assert.match(R('build.mjs'),/"ui-icons\.js"/,'in the build list');
console.log('icons ok · '+I.ids.length+' ícones próprios · 5 telas sem símbolos tipográficos · dedicatória preservada');
