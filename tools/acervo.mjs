// NEXUS — CREATIVE HUB: catálogo do acervo visual próprio, sem duplicatas, pronto para a biblioteca do Google Drive.
// Uso: node tools/acervo.mjs plan            → só inventário (nada é copiado)
//      node tools/acervo.mjs build [destino] → copia o acervo elegível para <destino>/NEXUS — CREATIVE HUB e gera os .zip
// Regras (CLAUDE.md, DOM PROTECTION): os originais nunca são movidos nem apagados; imagens de terceiros (concorrentes,
// TransferLoL, skins de FM, transmissões) ficam FORA do pacote: compartilhar não é permitido, só aparecem no manifesto.
// Duplicatas: mesmo SHA-256 entra uma única vez (a primeira origem, na ordem de SOURCES). Nenhuma credencial: o pacote
// passa pelo secret-scan antes de compactar.
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import crypto from 'node:crypto';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const HOME = os.homedir();
export const MEDIA = /\.(png|jpe?g|webp|gif|svg|mp4|webm|mov)$/i;
export const VOLUMES = {
  '01-INSPIRACOES': 'NEXUS_INSPIRACOES.zip',
  '02-CAPTURAS': 'NEXUS_CAPTURAS.zip',
  '03-CONCEITOS': 'NEXUS_CONCEITOS.zip',
  '04-TRAILERS-E-VIDEOS': 'NEXUS_TRAILERS_E_VIDEOS.zip',
};
// third-party material: catalogued, never packaged
export const THIRD_PARTY = /referencias[\\/]02-revisao-local[\\/](01-novas-imagens|02-referencias-desejadas|00-referencias-locais|00-imagens-ja-disponiveis|03-video)|TransferLoL|[\\/]referencias[\\/](?!.*01-estado-atual)/i;

export function latestReport(dir) {
  if (!fs.existsSync(dir)) return null;
  // only finished runs: report.md is written at the end, so a Live Demo still running is never packaged half-written
  const r = fs.readdirSync(dir).filter(d => /^\d{4}-\d\d-\d\dT/.test(d) && fs.existsSync(path.join(dir, d, 'report.md'))).sort();
  return r.length ? path.join(dir, r[r.length - 1]) : null;
}
export function sources({root = ROOT, home = HOME} = {}) {
  const lr = latestReport(path.join(root, 'live-demo/reports'));
  return [
    {dir: path.join(root, 'docs/media/capturas'), vol: '02-CAPTURAS', sub: 'curadas'},
    {dir: path.join(root, 'docs/v5/capturas'), vol: '02-CAPTURAS', sub: 'v5'},
    {dir: path.join(root, 'docs/design/referencias/02-revisao-local/01-estado-atual'), vol: '02-CAPTURAS', sub: 'estado-atual'},
    lr && {dir: lr, vol: '02-CAPTURAS', sub: 'live-demo-' + path.basename(lr)},
    {dir: path.join(home, 'DOM-Research/capturas'), vol: '02-CAPTURAS', sub: 'gemini-briefings'},
    {dir: path.join(root, 'docs/marketing/assets'), vol: '03-CONCEITOS', sub: 'marketing'},
    {dir: path.join(root, 'docs/v5'), vol: '03-CONCEITOS', sub: 'v5', flat: true},
    {files: [path.join(home, 'Desktop/DOM_RECURSOS_BETA.png')], vol: '03-CONCEITOS', sub: 'beta'},
    {files: [path.join(home, 'Desktop/DOM_TEASER_BETA_V2.mp4'), path.join(home, 'Desktop/DOM_TRAILER_V4_COMPLETO.mp4')], vol: '04-TRAILERS-E-VIDEOS', sub: 'trailers'},
    {dir: path.join(root, 'docs/design/referencias'), vol: '01-INSPIRACOES', sub: 'referencias'},
  ].filter(Boolean);
}
function walk(d, flat) {
  const out = [];
  for (const e of fs.readdirSync(d, {withFileTypes: true})) {
    const p = path.join(d, e.name);
    if (e.isDirectory()) { if (!flat) out.push(...walk(p, false)); } else if (MEDIA.test(e.name)) out.push(p);
  }
  return out;
}
const sha = f => crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex');
export function plan(opts) {
  const seen = new Map(), visited = new Set(), items = [], dup = [], third = [], missing = [];
  for (const s of sources(opts)) {
    const files = s.files ? s.files.filter(f => fs.existsSync(f) || (missing.push(f), false)) : fs.existsSync(s.dir) ? walk(s.dir, s.flat) : (missing.push(s.dir), []);
    for (const f of files) {
      if (visited.has(f)) continue; visited.add(f); // overlapping sources: same path is not a duplicate
      const size = fs.statSync(f).size, h = sha(f);
      if (THIRD_PARTY.test(f)) { third.push({file: f, size, sha256: h}); continue; }
      if (seen.has(h)) { dup.push({file: f, same: seen.get(h)}); continue; }
      const base = s.dir ? path.relative(s.dir, f) : path.basename(f);
      const rel = [s.vol, s.sub, ...base.split(path.sep)].join('/');
      seen.set(h, rel);
      items.push({rel, file: f, size, sha256: h, vol: s.vol});
    }
  }
  return {items, dup, third, missing, bytes: items.reduce((a, b) => a + b.size, 0)};
}
export const mb = b => (b / 1048576).toFixed(1) + ' MB';
export function manifestMd(p, sha) {
  const by = {};
  for (const i of p.items) (by[i.vol] ||= {n: 0, b: 0}, by[i.vol].n++, by[i.vol].b += i.size);
  return ['# NEXUS — CREATIVE HUB · manifesto', '',
    `Gerado por \`tools/acervo.mjs\` em ${new Date().toISOString()} · código em ${sha || 's/ SHA'}.`, '',
    '| volume | arquivos | tamanho |', '|---|---|---|',
    ...Object.keys(VOLUMES).map(v => `| ${VOLUMES[v]} | ${by[v]?.n || 0} | ${mb(by[v]?.b || 0)} |`),
    `| **total** | **${p.items.length}** | **${mb(p.bytes)}** |`, '',
    `- Duplicatas omitidas (mesmo SHA-256): ${p.dup.length}`,
    `- Fora do pacote por direitos de terceiros (só catalogadas, ficam na origem): ${p.third.length} arquivos, ${mb(p.third.reduce((a, b) => a + b.size, 0))}`,
    `- Origens ausentes: ${p.missing.length ? p.missing.map(m => path.basename(m)).join(', ') : 'nenhuma'}`, '',
    '## Arquivos', '', '| arquivo | tamanho | sha256 (12) |', '|---|---|---|',
    ...p.items.map(i => `| ${i.rel} | ${mb(i.size)} | ${i.sha256.slice(0, 12)} |`), ''].join('\n');
}
const TAR = process.platform === 'win32' ? path.join(process.env.SystemRoot || 'C:/Windows', 'System32/tar.exe') : 'tar';
function build(dest) {
  const p = plan(), hub = path.join(dest, 'NEXUS-CREATIVE-HUB'); // ASCII: the Windows tar rewrites the em dash inside zips
  const sha = spawnSync('git', ['rev-parse', '--short', 'HEAD'], {cwd: ROOT, encoding: 'utf8'}).stdout.trim();
  for (const i of p.items) { const t = path.join(hub, ...i.rel.split('/')); fs.mkdirSync(path.dirname(t), {recursive: true}); fs.copyFileSync(i.file, t); }
  fs.writeFileSync(path.join(hub, 'MANIFESTO.md'), manifestMd(p, sha));
  const scan = spawnSync(process.execPath, [path.join(ROOT, 'tools/secret-scan.mjs'), 'tree', hub], {encoding: 'utf8'});
  if (scan.status !== 0) { console.error('secret-scan bloqueou o pacote:\n' + scan.stdout); process.exit(1); }
  const zips = [];
  for (const [v, z] of Object.entries(VOLUMES)) {
    if (!fs.existsSync(path.join(hub, v))) continue;
    const out = path.join(dest, z); fs.rmSync(out, {force: true});
    const r = spawnSync(TAR, ['-a', '-c', '-f', out, '-C', hub, v, 'MANIFESTO.md'], {encoding: 'utf8'});
    if (r.status !== 0) throw new Error('tar ' + z + ': ' + r.stderr);
    zips.push({zip: z, size: fs.statSync(out).size});
  }
  { // single complete archive (asked by the owner) when the whole hub fits comfortably; volumes stay as well
    const out = path.join(dest, 'NEXUS_ACERVO_VISUAL_COMPLETO.zip'); fs.rmSync(out, {force: true});
    const r = spawnSync(TAR, ['-a', '-c', '-f', out, '-C', dest, path.basename(hub)], {encoding: 'utf8'});
    if (r.status !== 0) throw new Error('tar completo: ' + r.stderr);
    zips.push({zip: path.basename(out), size: fs.statSync(out).size});
  }
  return {p, zips, hub};
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [cmd = 'plan', dest = path.join(HOME, 'NEXUS-ACERVO')] = process.argv.slice(2);
  if (cmd === 'plan') { const p = plan(); console.log(JSON.stringify({arquivos: p.items.length, tamanho: mb(p.bytes), duplicatas: p.dup.length, terceiros: p.third.length, ausentes: p.missing.length})); }
  else if (cmd === 'build') { const {p, zips, hub} = build(dest); console.log(JSON.stringify({hub, arquivos: p.items.length, tamanho: mb(p.bytes), duplicatas: p.dup.length, terceiros: p.third.length, zips: zips.map(z => z.zip + ' ' + mb(z.size))})); }
  else { console.error('uso: node tools/acervo.mjs plan|build [destino]'); process.exit(2); }
}
