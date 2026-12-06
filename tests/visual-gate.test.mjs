// Visual gate (7367335257): image classification and the pass rule (site images must never be broken; Data Dragon art is apart).
import assert from 'node:assert/strict';
import {kindOf,summarize} from '../tools/visual-gate.mjs';
assert.equal(kindOf('http://127.0.0.1:5000/photos/13.webp'),'foto');
assert.equal(kindOf('logos/1116.webp'),'escudo');
assert.equal(kindOf('https://ddragon.leagueoflegends.com/cdn/15.1.1/img/champion/Ahri.png'),'campeao');
assert.equal(kindOf('data:image/svg+xml,abc'),'embutida');
assert.equal(kindOf('https://example.org/x.png'),'externa');
assert.equal(kindOf('assets/ui.png'),'local');
const s=summarize([{view:'a',imgs:{foto:{ok:3,broken:0,pending:0},campeao:{ok:0,broken:4,pending:0}},fallbacks:{nophoto:2}},{view:'b',imgs:{foto:{ok:1,broken:0,pending:1}},fallbacks:{nophoto:1,ghost:2}}]);
assert.equal(s.siteBroken,0,'offline champion art is not a site defect');assert.deepEqual(s.totals.foto,{ok:4,broken:0,pending:1});assert.deepEqual(s.fallbacks,{nophoto:3,ghost:2});
assert.equal(summarize([{view:'c',imgs:{escudo:{ok:0,broken:1,pending:0}},fallbacks:{}}]).siteBroken,1);
console.log('visual-gate ok');
