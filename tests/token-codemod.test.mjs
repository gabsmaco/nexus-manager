// token-codemod: swaps a raw colour for a token only when the value is identical, now also for hex with alpha (#rgba,
// #rrggbbaa). The rendering cannot change: the token holds the same value; non-matching values stay as they are.
import assert from 'node:assert/strict';
import {normHex,tokenMap,rewrite} from '../tools/token-codemod.mjs';
assert.equal(normHex('#FFF'),'#ffffff');assert.equal(normHex('#0008'),'#00000088');assert.equal(normHex('#ffffffff'),'#ffffff','opaque alpha is the plain colour');
assert.equal(normHex('#ffffff14'),'#ffffff14');
const map=tokenMap(':root{--veil-8:#ffffff14;--shade-53:#00000088;--white:#fff;--fs-sm:13px}');
const r=rewrite('a{color:#ffffff14;background:#0008;border-color:#FFFFFF;outline-color:#ffffff15;--x:#ffffff14}',map);
assert.match(r.css,/color:var\(--veil-8\)/);assert.match(r.css,/background:var\(--shade-53\)/);assert.match(r.css,/border-color:var\(--white\)/);
assert.match(r.css,/outline-color:#ffffff15/,'a different value is left alone');assert.match(r.css,/--x:#ffffff14/,'custom-property definitions untouched');
assert.equal(r.changes,3);
console.log('token-codemod ok · alpha hex trocado só quando o valor é idêntico');
