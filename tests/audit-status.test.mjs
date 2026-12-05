// DOM MONITOR analysis progress: real percentage from stages only, deduplicated lists, strict ids and states.
import assert from 'node:assert/strict';
import {stage, add, view} from '../tools/audit-status.mjs';

const a = {id: 'x', title: 'Estudo', stages: ['ler', 'medir', 'implementar', 'testar'].map(name => ({name, state: 'pending', note: ''})), files: 0, found: [], done: [], tests: [], blocks: []};
assert.equal(view(a).pct, 0);
stage(a, 1, 'done'); stage(a, 2, 'running');
let v = view(a); assert.equal(v.pct, 25); assert.equal(v.current, 'medir'); assert.equal(v.stagesDone, 1);
stage(a, 3, 'blocked', 'aguarda regressão'); v = view(a); assert.deepEqual(v.blocked, ['implementar: aguarda regressão']); assert.equal(v.pct, 25, 'blocked is not done');
add(a, 'found', 'defer'); add(a, 'found', 'defer'); add(a, 'block', 'parte 002 incompleta'); assert.deepEqual(a.found, ['defer']); assert.deepEqual(a.blocks, ['parte 002 incompleta']);
assert.throws(() => stage(a, 9, 'done')); assert.throws(() => stage(a, 1, 'quase')); assert.throws(() => add(a, 'outro', 'x'));
assert.equal(view(null), null); assert.equal(view({}), null);
console.log('audit-status ok: % real por etapas, listas sem duplicata, estados validados');
