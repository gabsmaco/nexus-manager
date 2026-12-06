// Battle Gate (battle-gate.js): cobertura do draft final antes da partida.
// node tests/battle-gate.test.mjs
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);

globalThis.DomBattleContract = require('../battle-contract.js');
require('../session-trace.js'); // sets NexusTraceLib in node (no document)
require('../battle-gate.js');    // sets DomBattleGate on globalThis
const Gate = globalThis.DomBattleGate;
assert.ok(Gate, 'DomBattleGate exposed');

const tr = globalThis.NexusTraceLib.createTrace({ now: () => 0 });
globalThis.NexusTrace = tr;
let toasts = [];
globalThis.toast = m => toasts.push(String(m));

const ROLES = ['top', 'jungle', 'mid', 'adc', 'sup'];
const BLUE = ['Ahri', 'LeeSin', 'Orianna', 'Jinx', 'Thresh'];
const RED = ['Renekton', 'Sejuani', 'Azir', 'KaiSa', 'Nautilus'];
const roster10 = () => [
  ...ROLES.map((role, i) => ({ side: 'blue', role, playerId: role, championId: BLUE[i], overall: 80 })),
  ...ROLES.map((role, i) => ({ side: 'red', role, playerId: role, championId: RED[i], overall: 78 })),
];
const outcomes = () => tr.list().filter(e => e.type === 'outcome' && e.a === 'battle-gate');

// 1) draft completo, sem mapping no cliente -> fallback explícito com os campeões nomeados
delete globalThis.DomColMapping;
let r = Gate.check({ mode: 'career', page: 'match', matchId: 'm1', seed: 1, roster: roster10() });
assert.equal(r.status, 'legacy-fallback');
assert.equal(r.code, 'UNSUPPORTED_CHAMPION');
assert.equal(r.unsupported.length, 10);
assert.match(r.message, /sem kit funcional no motor novo: esta partida usa o motor legado identificado/);
assert.equal(outcomes().at(-1).result, 'ok');
assert.equal(outcomes().at(-1).reason, 'legacy-fallback');

// 2) announce: toast 1x por conjunto de campeões (simulação longa não vira spam), trace sempre
Gate.announce(r); Gate.announce(r);
assert.equal(toasts.length, 1);
assert.match(toasts[0], /Ahri/);

// 3) cobertura total via mapping injetado -> col-ready, sem toast, trace col-ready
globalThis.DomColMapping = Object.fromEntries([...BLUE, ...RED].map((id, i) => [id, 'col-' + i]));
r = Gate.check({ mode: 'career', page: 'match', matchId: 'm2', seed: 1, roster: roster10() });
assert.equal(r.status, 'col-ready');
assert.equal(r.mapped.length, 10);
Gate.announce(r);
assert.equal(toasts.length, 1, 'col-ready nunca gera toast');
assert.equal(outcomes().at(-1).reason, 'col-ready');

// 4) draft incompleto -> recusa estrutural do contrato, sem toast
delete globalThis.DomColMapping;
r = Gate.check({ mode: 'career', page: 'match', matchId: 'm3', seed: 1, roster: roster10().slice(0, 7) });
assert.equal(r.status, 'refused');
assert.equal(r.code, 'INVALID_ROSTER');
Gate.announce(r);
assert.equal(toasts.length, 1, 'refused não gera toast (o erro do motor legado fala)');
assert.equal(outcomes().at(-1).result, 'refused');
assert.equal(outcomes().at(-1).reason, 'invalid-draft');

// 5) colisão de mapping -> recusa (o contrato proíbe mapear 2 picks no mesmo campeão do motor)
globalThis.DomColMapping = () => 'same';
r = Gate.check({ mode: 'career', page: 'match', matchId: 'm4', seed: 1, roster: roster10() });
assert.equal(r.status, 'refused');
assert.equal(r.code, 'AMBIGUOUS_MAPPING');
delete globalThis.DomColMapping;

// 6) UT parcial: elenco próprio coberto, mas cardplay não tem draft inimigo/executor -> fallback col-unavailable
globalThis.DomColMapping = Object.fromEntries(BLUE.map((id, i) => [id, 'col-' + i]));
r = Gate.check({ mode: 'ut-offline', page: 'cards', matchId: 'u1', seed: 1, partial: true,
  roster: ROLES.map((role, i) => ({ side: 'blue', role, playerId: role, championId: BLUE[i], overall: 75 })) });
assert.equal(r.status, 'legacy-fallback');
assert.equal(r.code, 'COL_UNAVAILABLE');
assert.equal(outcomes().at(-1).reason, 'col-unavailable');
Gate.announce(r);
assert.match(toasts.at(-1), /motor legado identificado/);

// 7) UT parcial sem cobertura -> fallback nomeando os campeões do elenco
delete globalThis.DomColMapping;
r = Gate.check({ mode: 'ut-offline', page: 'cards', matchId: 'u2', seed: 1, partial: true,
  roster: ROLES.map((role, i) => ({ side: 'blue', role, playerId: role, championId: BLUE[i], overall: 75 })) });
assert.equal(r.status, 'legacy-fallback');
assert.equal(r.unsupported.length, 5);

// 8) UT parcial incompleto -> recusa
r = Gate.check({ mode: 'ut-offline', page: 'cards', matchId: 'u3', seed: 1, partial: true,
  roster: ROLES.slice(0, 4).map((role, i) => ({ side: 'blue', role, playerId: role, championId: BLUE[i], overall: 75 })) });
assert.equal(r.status, 'refused');

// 9) signatureChampion: determinístico, respeita pool do jogador e o conjunto de já escolhidos
const champs = [
  { key: 'Ahri', name: 'Ahri', roles: ['mid'], traits: { engage: 1 } },
  { key: 'Orianna', name: 'Orianna', roles: ['mid'], traits: { engage: 3 } },
  { key: 'Jinx', name: 'Jinx', roles: ['adc'], traits: { engage: 0 } },
];
const player = { pool: [['Orianna', 2], ['Ahri', 9]] };
assert.equal(Gate.signatureChampion(player, champs, 'mid', new Set()), 'Ahri');
assert.equal(Gate.signatureChampion(player, champs, 'mid', new Set(['Ahri'])), 'Orianna');
assert.equal(Gate.signatureChampion(player, champs, 'top', new Set()), null);
assert.equal(Gate.signatureChampion(null, champs, 'mid', new Set()), null);

// 10) gate nunca lança com entrada lixo
assert.equal(Gate.check(null).status, 'refused');
assert.equal(Gate.check({}).status, 'refused');
assert.equal(Gate.check({ roster: 'x' }).status, 'refused');

console.log('battle-gate ok:', outcomes().length, 'outcomes de gate registrados no trace');
