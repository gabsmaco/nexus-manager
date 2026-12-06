// capturas-limpas (Muse 7399413594, ChatGPT 7399085826): an external capture pack only from a Live Demo run with a clean
// HUD (--capture) and zero third-party media (build --pi-neutro); the Live Demo hides its panel, cursor and ripples.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {cleanReport,featureOf,pick} from '../tools/capture-pack.mjs';
assert.equal(cleanReport({capture:true,mediaRequests:0}).ok,true);
assert.match(cleanReport({capture:false,mediaRequests:0}).why.join(),/--capture/);
assert.match(cleanReport({capture:true,mediaRequests:12}).why.join(),/12 pedidos.*pi-neutro/);
assert.match(cleanReport({capture:true}).why.join(),/sem contagem/,'older reports without the count are refused');
assert.equal(cleanReport(null).ok,false);
const run=readFileSync(new URL('../live-demo/run.mjs',import.meta.url),'utf8');
assert.match(run,/const CAPTURE=flag\('capture'\)/);assert.match(run,/#nx-demo,#nx-cursor,\.nx-ripple\{display:none!important\}/,'HUD hidden in capture mode');
assert.match(run,/capture:CAPTURE/,'report records the mode');assert.match(run,/\(photos\|logos\)/,'third-party media counted');
assert.equal(featureOf('0007-UT_pacote.png'),'UT_pacote');assert.deepEqual(pick(['0002-a.png','0001-a.png','0003-b-FALHA.png','0004-c.png']),['0001-a.png','0004-c.png']);
console.log('capture-clean ok · pacote neutro só com HUD limpo e zero mídia de terceiros');
