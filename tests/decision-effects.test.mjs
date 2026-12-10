// v1-decisoes: the paired comparison is honest (statistics checked on known data) and reproducible (same seeds, same
// numbers). The measured effects themselves are in docs/dev/DECISION-EFFECTS.md (node tools/decision-effects.mjs).
import assert from 'node:assert/strict';
import {paired, measure, load} from '../tools/decision-effects.mjs';

// statistics on known data: 10 pairs, A wins 7, B wins 3, 4 discordant (A only) -> diff 0.4
{
  const A = [1, 1, 1, 1, 1, 1, 1, 0, 0, 0].map(Boolean), B = [1, 1, 1, 0, 0, 0, 0, 0, 0, 0].map(Boolean);
  const r = paired(A, B);
  assert.equal(r.n, 10); assert.equal(r.winsA, 7); assert.equal(r.winsB, 3); assert.equal(r.discordant, 4); assert.equal(r.diff, 0.4);
  assert.ok(r.lo < 0.4 && r.hi > 0.4 && r.lo > 0, 'interval around the mean');
  const z = paired([true, false], [true, false]); assert.equal(z.diff, 0); assert.equal(z.lo, 0); assert.equal(z.hi, 0);
}
// same seeds -> identical results; every decision runs and changes the save it claims to change
{
  const E = load(), r1 = measure({n: 2, E}), r2 = measure({n: 2, E});
  assert.deepEqual(r1, r2, 'determinístico');
  assert.deepEqual(r1.map(r => r.id), ['escalacao', 'contratacao', 'treino', 'draft']);
  const sign = r1.find(r => r.id === 'contratacao').info, line = r1.find(r => r.id === 'escalacao').info;
  assert.ok(sign.overall[1] > sign.overall[0], 'a contratação é de fato mais forte');
  assert.ok(line.overall[1] < line.overall[0], 'o reserva é de fato mais fraco');
}
console.log('decision-effects ok: pares com as mesmas seeds, estatística conferida, resultado reprodutível');
