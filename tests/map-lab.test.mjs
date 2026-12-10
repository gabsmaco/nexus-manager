// DOM MAP LAB: a real match passes every rule; deliberately broken copies of it are caught rule by rule; two audits
// over the same seeds report changed matches and regressions; the viewer keeps simulated and interpolated apart.
import assert from 'node:assert/strict';
import {load, clone} from '../tools/engine-harness.mjs';
import {play, checks, trace, diffAudits, html, evidence} from '../tools/map-lab.mjs';

const E = load({arena: true}), M = E.__arena, r = play(E, 2);
assert.deepEqual(checks(r, M), [], 'a real match breaks no rule');
assert.deepEqual(play(E, 2).report.feed, r.report.feed, 'same seed, same match');

const rules = x => checks(x, M).map(i => i.rule);
// broken copies: each must be detected by its rule
{ const b = clone(r), p = b.report.snapshots[10].positions[0][0]; p.alive = true; p.hp = 0; assert.ok(rules(b).includes('vivo-sem-vida')) }
{ const b = clone(r), p = b.report.snapshots[12].positions[1][3]; p.level = 1; assert.ok(rules(b).includes('nível-caiu')) }
{ const b = clone(r); b.report.blue.kills += 1; assert.ok(rules(b).includes('abates-feed≠relatório')) }
{ const b = clone(r), l = b.report.snapshots[5].structures[0].lanes.top; l.towers = [1000, 0, 1550]; assert.ok(rules(b).includes('torre-fora-de-ordem')) }
{ const b = clone(r); b.report.snapshots.splice(7, 1); assert.ok(rules(b).includes('minutos-contíguos')) }
{ const b = clone(r), k = b.report.feed.find(e => e.type === 'kill'); k.ready = k.t + 9999; assert.ok(rules(b).includes('morte-diverge-do-feed'), 'snapshot vs feed death') }
{ const b = clone(r); b.win = !b.win; assert.ok(rules(b).includes('nexus≠vencedor')) }

// version comparison: same rows -> nothing; a changed winner and a new broken rule -> reported as regression
{
  const row = (seed, win, issues) => ({seed, win, minutes: 30, kills: [10, 8], issues});
  const a = {rows: [row(1, true, 0), row(2, false, 0)], issues: 0, rules: {}};
  assert.deepEqual(diffAudits(a, clone(a)).regressions, []); assert.equal(diffAudits(a, clone(a)).changedMatches, 0);
  const b = {rows: [row(1, false, 0), row(2, false, 3)], issues: 3, rules: {'torre-fora-de-ordem': 3}};
  const d = diffAudits(a, b); assert.equal(d.changedMatches, 1); assert.equal(d.winsA, 1); assert.equal(d.winsB, 0);
  assert.ok(d.regressions.some(x => /torre-fora-de-ordem/.test(x)) && d.regressions.some(x => /0 para 3/.test(x)));
}
// viewer: simulated dots and interpolated dashes are labelled; minute kept in the URL; no external resource
{
  const t = trace(E, 2), page = html(t);
  assert.equal(t.snaps.length, r.report.snapshots.length); assert.ok(t.snaps.every((s, k) => s.m === r.report.snapshots[k].minute));
  assert.match(page, /SIMULADA/); assert.match(page, /INTERPOLADO/); assert.match(page, /replaceState/);
  assert.doesNotMatch(page, /<script[^>]+src=|<link[^>]+href=|https?:\/\//, 'self-contained, nothing loaded from outside');
  assert.doesNotMatch(page, /<\/script><script>alert/);
}
// evidence for Gemini/ChatGPT: own data only, with the rules listed
{ const md = evidence({audit: {seeds: 1, matchesWithIssues: 0, issues: 0, rules: {}, rows: [{seed: 1, win: true, minutes: 30, kills: [1, 0], issues: 0}]}, sha: 'abc1234'});
  assert.match(md, /sem dados de terceiros/); assert.match(md, /Regras verificadas/) }
console.log('map-lab ok: partida real sem incoerência; 7 quebras detectadas; regressão entre versões apontada; simulado × interpolado rotulados');
