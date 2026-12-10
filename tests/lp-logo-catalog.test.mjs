// Leaguepedia crest catalogue: seed validation, file-name parsing, exact crossing with current and former names.
import assert from 'node:assert/strict';
import {validateSeed, teamFromFile, norm, crossTeams, summarize} from '../tools/lp-logo-catalog.mjs';

// seed: only File pages with unique integer pageids; a valid continuation token is kept, a malformed one dropped
{
  const ok = validateSeed({query: {categorymembers: [{pageid: 1, ns: 6, title: 'File:Alogo profile.png'}, {pageid: 2, ns: 6, title: 'File:B.png'}]}, continue: {cmcontinue: 'file|4142|99'}});
  assert.equal(ok.ok, true); assert.equal(ok.items.length, 2); assert.equal(ok.cont, 'file|4142|99');
  const bad = validateSeed({query: {categorymembers: [{pageid: 1, ns: 6, title: 'File:A.png'}, {pageid: 1, ns: 6, title: 'File:A2.png'}, {pageid: 'x', ns: 6, title: 'File:C.png'}, {pageid: 3, ns: 0, title: 'Team A'}]}, continue: {cmcontinue: 'x; drop'}});
  assert.equal(bad.ok, false); assert.equal(bad.items.length, 1); assert.equal(bad.errs.length, 3); assert.equal(bad.cont, null);
  assert.equal(validateSeed(null).ok, false); assert.equal(validateSeed({query: {}}).ok, false);
}
// file names
assert.equal(teamFromFile('File:100 Thieveslogo profile.png'), '100 Thieves');
assert.equal(teamFromFile('File:2TALogo.png'), '2TA');
assert.equal(teamFromFile('File:Vivo Keyd Stars Academylogo square.png'), 'Vivo Keyd Stars Academy');
assert.equal(teamFromFile('File:LYON (2024 American Team)logo profile.png'), 'LYON (2024 American Team)');
assert.equal(norm('Anyone’s Legend'), norm("Anyone's Legend")); assert.equal(norm('Gen.G'), 'geng');
// crossing: exact only; a former name gives an OLD version valid until the rename date; no approximate match
{
  const files = [{pageid: 10, title: 'File:paiN Gaminglogo profile.png'}, {pageid: 11, title: 'File:Old Namelogo profile.png'}, {pageid: 12, title: 'File:paiN Gaming Academylogo profile.png'}, {pageid: 13, title: 'File:Fnaticlogo profile.png'}];
  const teams = [{id: 'paiN Gaming', name: 'paiN Gaming'}, {id: 'New Name', name: 'New Name'}, {id: 'Fnatic Rising', name: 'Fnatic Rising'}];
  const c = crossTeams(files, teams, [{OriginalName: 'Old Name', NewName: 'New Name', Date: '2025-01-10'}]);
  assert.deepEqual(c['paiN Gaming'].current.map(f => f.pageid), [10]);           // the Academy file does not leak in
  assert.deepEqual(c['New Name'].current, []); assert.equal(c['New Name'].old[0].pageid, 11); assert.equal(c['New Name'].old[0].validUntil, '2025-01-10');
  assert.deepEqual(c['Fnatic Rising'].current, []);                               // "Fnatic" is not "Fnatic Rising"
  const s = summarize({files: Object.fromEntries(files.map(f => [f.pageid, f])), complete: false}, c, {items: {a: {kind: 'crest', file: 'x.png', dest: 'logos/x.webp'}, b: {kind: 'crest'}, p: {kind: 'photo', file: 'y'}}});
  assert.equal(s.descobertos, 4); assert.equal(s.timesComEscudoAtual, 1); assert.equal(s.timesComVersaoAntiga, 1);
  assert.equal(s.alvosEscudo, 2); assert.equal(s.integrados, 1); assert.equal(s.pendentes, 1); assert.equal(s.pct, 50);
}
console.log('lp-logo-catalog ok: semente validada, nomes exatos, versões antigas por renomeação, contagens reais');
