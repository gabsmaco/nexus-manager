// A few matches through the engine audit: nothing impossible in the report, and a tampered report is caught.
import assert from 'node:assert/strict';
import {load,audit,problems} from '../tools/engine-audit.mjs';
const E=load(),A=audit(E,6);
assert.equal(A.played,6);assert.deepEqual(A.found,[]);

const s=E.initial('paiN Gaming');E.autoLine(s);assert.ok(E.draft(s));
let n=11;const r=E.simulate(s,false,()=>{n=(Math.imul(n,1664525)+1013904223)>>>0;return n/4294967296});
assert.deepEqual(problems(r),[]);
r.report.players[0][0].kills+=1;r.report.players[1][0].champion=r.report.players[0][0].champion;
const found=problems(r).join(' | ');
assert.match(found,/abates dos jogadores/);assert.match(found,/campeão repetido/);
console.log('engine-audit: ok');
