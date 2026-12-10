// S6/S3 (MSG-118): winner is not only bold; Arena end text matches the clock.
import fs from 'node:fs';import assert from 'node:assert/strict';
const lg=fs.readFileSync(new URL('../ui-league.js',import.meta.url),'utf8');
assert.ok(lg.includes('class="vt" title="Vencedor"'),'winner needs a text marker, not only bold');
assert.ok(lg.includes("'Vitória':'Derrota'"),'own result needs V/D text');
const da=fs.readFileSync(new URL('../dom-arena.js',import.meta.url),'utf8');
assert.ok(da.includes('Math.round(M.duration/60)')&&!da.includes('${M.r.minutes} minutos'),'end text must use clock minutes');
console.log('league-result-accessible ok');
