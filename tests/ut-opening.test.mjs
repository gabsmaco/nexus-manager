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
assert.match(css,/@media \(prefers-reduced-motion:reduce\)\{html:not\(\[data-pack-anim="on"\]\) \.ut-sealed:before/,'reduced motion disables the new animations unless the player kept the pack animation on (ui-packanim.js)');
// the five position glyphs exist and are distinct
const paths=['top','jungle','mid','adc','sup'].map(r=>new RegExp("'role-"+r+"':'([^']+)'").exec(ic)?.[1]);
assert.ok(paths.every(Boolean),'five role glyphs');assert.equal(new Set(paths).size,5,'distinct glyphs');
// no spoilers (owner 05-PROMPT-026): closed cards are identical and not sorted by quality; the sealed pack and the break flash are neutral;
// the announcement of a great card happens when that card is turned
assert.ok(!/lastPack\]\.sort\(\(a,b\)=>a\.rating/.test(js),'closed cards are not sorted by rating');
assert.ok(!js.includes('style="--c:${RCOL[top]}"'),'sealed pack does not glow in the best rarity colour');
assert.ok(js.includes('flash(null)'),'the break flash is neutral');
assert.ok(js.includes('walkout(rc)'),'the announcement comes with the revealed card');
assert.ok(/\.ut-card\.ut-flip:not\(\.open\)\{[^}]*--ut-cut:none/.test(css),'closed cards have no rarity shape');
assert.ok(css.includes('.ut-map>svg{'),'the lane map rule does not stretch the rarity gem inside a card');
assert.ok(css.includes('.ut-emblem>.nx-ic{'),'the emblem icon rule does not reach the rarity gem inside a card');
// career sheet (owner 05-PROMPT-026): the revealed card's sheet shows the real career when it exists, never inventing
assert.ok(js.includes('function careerHtml(')&&js.includes('ut-career'),'the card sheet has a career section');
assert.ok(js.includes('realOf(c.id)'),'the sheet completes the engine player with the real-data record');
console.log('ut-opening ok: pacote fechado → tremor → flash → revelação com brilho, movimento reduzido respeitado, emblemas por posição');
// Age in the card sheet is in whole years (it was shown with all decimals).
assert.ok(js.includes('Number.isFinite(a)?Math.floor(a):null'),'age in the sheet is a whole number');
assert.ok(readFileSync('ui-newcareer.js','utf8').includes('Number.isFinite(a)?Math.floor(a):null'),'age in the new-career roster is a whole number');
