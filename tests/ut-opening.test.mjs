// UT pack opening and squad emblems (owner 05-PROMPT-009): the opening has stages (sealed, shake, reveal) with a flash,
// an announcement for the best rarity and a burst on reveal; reduced motion skips every animation; the squad slots show
// an emblem with the label below it. Presentation only: no engine action is touched.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const js=readFileSync('ui-ut.js','utf8'),css=readFileSync('ui-ut.css','utf8'),ic=readFileSync('ui-icons.js','utf8');
for(const k of ["data-a=\"utbreak\"","stage='shake'","ut-walkout","function flash(","function burst(","a==='utbreak'"])assert.ok(js.includes(k),'ui-ut.js has '+k);
assert.ok(js.includes("stage=reduce()?'reveal':'sealed'"),'reduced motion starts at the reveal');
assert.ok(js.includes("a==='utrevealall'){stage='reveal'"),'skipping ends the animation');
assert.ok(js.includes('class="ut-emblem"'),'squad slots use the emblem');
for(const k of ['.ut-sealed','.ut-sealed.shaking','@keyframes utShake','@keyframes utFlash','@keyframes utSpark','@keyframes utWalk','.ut-emblem','.sr-only'])assert.ok(css.includes(k),'ui-ut.css has '+k);
assert.match(css,/@media \(prefers-reduced-motion:reduce\)\{\.ut-sealed:before/,'reduced motion disables the new animations');
// the five position glyphs exist and are distinct
const paths=['top','jungle','mid','adc','sup'].map(r=>new RegExp("'role-"+r+"':'([^']+)'").exec(ic)?.[1]);
assert.ok(paths.every(Boolean),'five role glyphs');assert.equal(new Set(paths).size,5,'distinct glyphs');
console.log('ut-opening ok: pacote fechado → tremor → flash → revelação com brilho, movimento reduzido respeitado, emblemas por posição');
