// acervo: duplicatas por SHA-256 entram uma vez, material de terceiros nunca entra no pacote, origens ausentes são relatadas
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {plan, latestReport, THIRD_PARTY, manifestMd} from '../tools/acervo.mjs';

const t = fs.mkdtempSync(path.join(os.tmpdir(), 'acervo-'));
const root = path.join(t, 'repo'), home = path.join(t, 'home');
const put = (f, c) => { fs.mkdirSync(path.dirname(f), {recursive: true}); fs.writeFileSync(f, c); };
put(path.join(root, 'docs/media/capturas/abc/01.jpg'), 'shot-1');
put(path.join(root, 'docs/marketing/assets/banner.svg'), '<svg/>');
put(path.join(root, 'live-demo/reports/2026-12-01T10-00-00/old.png'), 'old');
put(path.join(root, 'live-demo/reports/2026-12-04T17-06-52/shots/a.png'), 'shot-1'); // duplicate of 01.jpg
put(path.join(root, 'live-demo/reports/2026-12-04T17-06-52/shots/b.png'), 'shot-2');
put(path.join(root, 'live-demo/reports/2026-12-04T17-06-52/report.md'), '#');
put(path.join(root, 'live-demo/reports/2026-12-05T09-00-00/shots/running.png'), 'half'); // no report.md yet: still running
put(path.join(root, 'docs/design/referencias/02-revisao-local/01-novas-imagens/01-lol-manager-tencent/x.png'), 'third');
put(path.join(root, 'docs/design/referencias/02-revisao-local/00-referencias-locais/LoL-TransferLoL/y.png'), 'third2');
put(path.join(root, 'docs/design/referencias/02-revisao-local/01-estado-atual/nexus.png'), 'ours');
put(path.join(home, 'Desktop/DOM_TRAILER_V4_COMPLETO.mp4'), 'video');

assert.equal(path.basename(latestReport(path.join(root, 'live-demo/reports'))), '2026-12-04T17-06-52');
const p = plan({root, home});
const rels = p.items.map(i => i.rel);
assert.ok(rels.includes('02-CAPTURAS/curadas/abc/01.jpg'));
assert.ok(!rels.some(r => /old\.png/.test(r)), 'only the latest Live Demo report');
assert.equal(p.dup.length, 1, 'same SHA-256 packaged once');
assert.equal(p.third.length, 2, 'third-party catalogued, not packaged');
assert.ok(!rels.some(r => /tencent|TransferLoL/i.test(r)));
assert.ok(rels.includes('02-CAPTURAS/estado-atual/nexus.png'), 'our own state captures are ours');
assert.ok(rels.includes('04-TRAILERS-E-VIDEOS/trailers/DOM_TRAILER_V4_COMPLETO.mp4'));
assert.ok(p.missing.some(m => /DOM_TEASER_BETA_V2/.test(m)), 'missing origins are reported, not invented');
assert.ok(THIRD_PARTY.test('docs/design/referencias/02-revisao-local/02-referencias-desejadas/z.png'));
assert.match(manifestMd(p, 'abc1234'), /abc1234[\s\S]*Duplicatas omitidas \(mesmo SHA-256\): 1/);
// originals untouched
assert.equal(fs.readFileSync(path.join(root, 'docs/media/capturas/abc/01.jpg'), 'utf8'), 'shot-1');
fs.rmSync(t, {recursive: true, force: true});
console.log('acervo ok: duplicatas por SHA-256 uma vez, terceiros fora do pacote, só o último relatório da Live Demo, ausentes relatados, originais intactos');
