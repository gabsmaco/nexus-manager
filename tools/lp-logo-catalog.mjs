// Leaguepedia crest catalogue (owner's order, 2026-12-04): the "Team Logo Profiles" category the owner exported
// (Drive: NEXUS — CREATIVE HUB/07-ENTREGAS-ZIP/leaguepedia_logos_lote_001.json, 500 records) is validated, continued
// through the API's own continuation token, resolved with imageinfo (original URL, size, date) and crossed with every
// NEXUS team, including former names from the Cargo table TeamRenames (a crest of an older name is an OLD version,
// valid until the rename date). Nothing is downloaded here: the image CDN answers automated clients with a Cloudflare
// check (HTTP 403, "Just a moment...", 2026-12-04), and passing it would be circumvention. The catalogue and the
// manifest are what this tool delivers; downloads come from sources that allow them (tools/media-lootmarket.mjs).
//   node tools/lp-logo-catalog.mjs run      -> resumable crawl into .cache/lp-logos/ (12 s between requests)
//   node tools/lp-logo-catalog.mjs status   -> counts (also written for the DOM MONITOR)
//   node tools/lp-logo-catalog.mjs export <dir> -> manifest.json + manifest.csv for the private Creative Hub
// Rate limit (CLAUDE.md): one request every 12 s, maxlag 5, no retry; 429/503/ratelimited/maxlag stop the run and keep
// everything already recorded. Generic User-Agent (no personal data).
import {readFileSync, writeFileSync, existsSync, mkdirSync, renameSync} from 'node:fs';
import vm from 'node:vm';
import {join, dirname} from 'node:path';
import {fileURLToPath} from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..'), DIR = join(ROOT, '.cache', 'lp-logos');
export const FILE = join(DIR, 'catalog.json'), STATUS = join(DIR, 'status.json');
export const SEED = 'G:/Meu Drive/NEXUS — CREATIVE HUB/07-ENTREGAS-ZIP/leaguepedia_logos_lote_001.json';
const API = 'https://lol.fandom.com/api.php', DELAY = 12000, CATEGORY = 'Category:Team Logo Profiles';
const UA = 'NEXUS-Manager/0.4.2 (https://github.com/gabsmaco/nexus-manager; private crest research)';
const sleep = ms => new Promise(r => setTimeout(r, ms));
class Pause extends Error {}

// ---- pure parts (tested) ----
// a seed export must be a MediaWiki categorymembers answer: File pages (ns 6), integer unique pageids
export function validateSeed(j) {
  const a = j?.query?.categorymembers, errs = [];
  if (!Array.isArray(a)) return {ok: false, errs: ['sem query.categorymembers'], items: []};
  const seen = new Set(), items = [];
  for (const x of a) {
    if (!Number.isInteger(x?.pageid) || x.pageid <= 0) { errs.push('pageid inválido: ' + JSON.stringify(x).slice(0, 80)); continue }
    if (x.ns !== 6 || !/^File:/.test(String(x.title))) { errs.push('não é arquivo: ' + x.title); continue }
    if (seen.has(x.pageid)) { errs.push('pageid repetido: ' + x.pageid); continue }
    seen.add(x.pageid); items.push({pageid: x.pageid, title: String(x.title)});
  }
  const cont = j?.continue?.cmcontinue && /^file\|[0-9a-f]+\|\d+$/i.test(j.continue.cmcontinue) ? j.continue.cmcontinue : null;
  return {ok: errs.length === 0 && items.length > 0, errs, items, cont};
}
// "File:100 Thieveslogo profile.png" -> "100 Thieves"; "File:2TALogo.png" -> "2TA"; also "logo square", "logo std"
export function teamFromFile(title) {
  let s = String(title).replace(/^File:/, '').replace(/\.(png|jpe?g|svg|webp|gif)$/i, '');
  s = s.replace(/\s*logo\s*(profile|square|std|standard|full|old)?\s*$/i, '').replace(/\s*Logo\s*$/, '');
  return s.trim();
}
export const norm = s => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/&/g, 'and').replace(/[^a-z0-9]+/g, '');
// Crosses catalogue files with teams. Current name = current crest; a former name (TeamRenames) = old crest, valid
// until the rename date. Exact normalised equality only: an approximate name is never used.
export function crossTeams(files, teams, renames = []) {
  const byNorm = new Map();
  for (const f of files) { const k = norm(teamFromFile(f.title)); if (!k) continue; (byNorm.get(k) || byNorm.set(k, []).get(k)).push(f) }
  const out = {};
  for (const t of teams) {
    const cur = [...(byNorm.get(norm(t.name)) || []), ...(t.id !== t.name ? byNorm.get(norm(t.id)) || [] : [])];
    const old = [];
    for (const r of renames.filter(r => norm(r.NewName) === norm(t.name))) for (const f of byNorm.get(norm(r.OriginalName)) || []) old.push({...f, formerName: r.OriginalName, validUntil: r.Date || null});
    const uniq = a => [...new Map(a.map(x => [x.pageid, x])).values()];
    out[t.name] = {current: uniq(cur), old: uniq(old).filter(o => !cur.some(c => c.pageid === o.pageid))};
  }
  return out;
}
export function summarize(cat, cross, prov) {
  const files = Object.values(cat.files || {}), teams = Object.keys(cross);
  const withCur = teams.filter(t => cross[t].current.length), withOld = teams.filter(t => cross[t].old.length);
  const crest = Object.values(prov?.items || {}).filter(x => x.kind === 'crest');
  const downloaded = crest.filter(x => x.file).length, integrated = crest.filter(x => x.file && x.dest).length;
  return {
    descobertos: files.length, comUrl: files.filter(f => f.url).length, completo: !!cat.complete,
    timesNexus: teams.length, timesComEscudoAtual: withCur.length, timesComVersaoAntiga: withOld.length,
    alvosEscudo: crest.length, baixados: downloaded, integrados: integrated, pendentes: crest.length - integrated,
    pct: crest.length ? Math.round(100 * integrated / crest.length) : 0,
    bloqueio: 'CDN de imagens da Leaguepedia: verificação Cloudflare para clientes automáticos (HTTP 403); sem contorno',
  };
}

// ---- I/O ----
export function loadTeams() {
  const c = vm.createContext({window: {}}); vm.runInContext(readFileSync(join(ROOT, 'real-base.js'), 'utf8'), c);
  return c.window.NEXUS_REAL.teams.map(t => ({id: t.id, name: t.name}));
}
const readJ = (f, d) => { try { return JSON.parse(readFileSync(f, 'utf8')) } catch { return d } };
const saveJ = (f, v) => { mkdirSync(dirname(f), {recursive: true}); writeFileSync(f + '.tmp', JSON.stringify(v, null, 1) + '\n'); renameSync(f + '.tmp', f) };
async function api(params) {
  await sleep(DELAY);
  const res = await fetch(API + '?' + new URLSearchParams({format: 'json', maxlag: '5', ...params}), {headers: {'User-Agent': UA}});
  if ([402, 429, 503].includes(res.status)) throw new Pause('Leaguepedia pediu pausa (HTTP ' + res.status + ')');
  if (res.status === 403) throw new Pause('Leaguepedia recusou (HTTP 403)');
  const d = await res.json();
  if (['ratelimited', 'maxlag'].includes(d?.error?.code)) throw new Pause('Leaguepedia pediu pausa (' + d.error.code + ')');
  if (d.error) throw new Error('API: ' + JSON.stringify(d.error).slice(0, 200));
  return d;
}
function writeStatus(cat) {
  const cross = crossTeams(Object.values(cat.files || {}), loadTeams(), cat.renames || []);
  const prov = readJ(join(ROOT, 'docs', 'business', 'media-provenance.json'), {items: {}});
  const s = {at: new Date().toISOString(), ...summarize(cat, cross, prov), fase: cat.phase || 'catálogo'};
  saveJ(STATUS, s); return {s, cross};
}
async function run() {
  const cat = readJ(FILE, {schema: 1, source: CATEGORY, files: {}, cont: null, complete: false, renames: null, phase: 'semente'});
  // 1. seed from the owner's export (once), validated
  if (!Object.keys(cat.files).length) {
    const v = validateSeed(readJ(SEED, null));
    if (!v.ok) throw new Error('semente inválida: ' + v.errs.slice(0, 3).join('; '));
    for (const x of v.items) cat.files[x.pageid] = x;
    cat.cont = v.cont; cat.seed = {file: 'leaguepedia_logos_lote_001.json', records: v.items.length}; saveJ(FILE, cat);
    console.log('semente: ' + v.items.length + ' registros válidos');
  }
  try {
    // 2. the rest of the category, through the API's continuation token
    cat.phase = 'continuação';
    while (!cat.complete) {
      const d = await api({action: 'query', list: 'categorymembers', cmtitle: CATEGORY, cmtype: 'file', cmlimit: '500', ...(cat.cont ? {cmcontinue: cat.cont} : {})});
      for (const x of d.query?.categorymembers || []) if (!cat.files[x.pageid]) cat.files[x.pageid] = {pageid: x.pageid, title: x.title};
      cat.cont = d.continue?.cmcontinue || null; if (!cat.cont) cat.complete = true; saveJ(FILE, cat); writeStatus(cat);
      console.log('catálogo: ' + Object.keys(cat.files).length + (cat.complete ? ' (completo)' : ''));
    }
    // 3. imageinfo by pageid, 50 per request: original URL, size, mime, upload date (current revision)
    cat.phase = 'imageinfo';
    const todo = Object.values(cat.files).filter(f => !f.url && !f.missing).map(f => f.pageid);
    for (let i = 0; i < todo.length; i += 50) {
      const d = await api({action: 'query', prop: 'imageinfo', iiprop: 'url|size|mime|timestamp', pageids: todo.slice(i, i + 50).join('|')});
      for (const p of Object.values(d.query?.pages || {})) {
        const f = cat.files[p.pageid]; if (!f) continue; const ii = p.imageinfo?.[0];
        if (!ii) { f.missing = true; continue }
        Object.assign(f, {url: ii.url, width: ii.width, height: ii.height, bytes: ii.size, mime: ii.mime, uploaded: ii.timestamp});
      }
      saveJ(FILE, cat); writeStatus(cat); console.log('imageinfo: ' + Math.min(i + 50, todo.length) + '/' + todo.length);
    }
    // 4. renames of our teams (Cargo TeamRenames), 40 names per request
    if (!cat.renames) {
      const names = loadTeams().map(t => t.name).filter(n => !/["\\\r\n\0]/.test(n)), out = [];
      for (let i = 0; i < names.length; i += 40) {
        const w = 'NewName IN (' + names.slice(i, i + 40).map(n => '"' + n + '"').join(',') + ')';
        const d = await api({action: 'cargoquery', tables: 'TeamRenames', fields: 'OriginalName,NewName,Date,Verb', where: w, limit: '500'});
        for (const r of d.cargoquery || []) out.push(r.title);
      }
      cat.renames = out; saveJ(FILE, cat);
    }
    cat.phase = 'concluído'; saveJ(FILE, cat);
  } catch (e) { if (e instanceof Pause) { cat.phase = 'pausado: ' + e.message; saveJ(FILE, cat); console.log(e.message + ' — progresso mantido') } else throw e }
  const {s} = writeStatus(cat); console.log(JSON.stringify(s));
}
function exportTo(dir) {
  const cat = readJ(FILE, null); if (!cat) throw new Error('sem catálogo: rode "run" antes');
  const {s, cross} = writeStatus(cat);
  const rows = Object.entries(cross).flatMap(([team, v]) => [...v.current.map(f => ({team, version: 'atual', ...f})), ...v.old.map(f => ({team, version: 'antiga', ...f}))]);
  const manifest = {schema: 1, generatedAt: new Date().toISOString(), source: 'Leaguepedia (lol.fandom.com), ' + CATEGORY + ' — fonte factual, não licença de imagem; uso privado', status: s,
    files: Object.values(cat.files), teams: cross, renames: cat.renames || []};
  mkdirSync(dir, {recursive: true}); writeFileSync(join(dir, 'manifest.json'), JSON.stringify(manifest, null, 1) + '\n');
  const q = v => '"' + String(v ?? '').replace(/"/g, '""') + '"';
  writeFileSync(join(dir, 'manifest.csv'), '\ufeffteam,version,formerName,validUntil,pageid,file,width,height,bytes,uploaded,url\n' +
    rows.map(r => [r.team, r.version, r.formerName, r.validUntil, r.pageid, r.title, r.width, r.height, r.bytes, r.uploaded, r.url].map(q).join(',')).join('\n') + '\n');
  console.log('exportado: ' + rows.length + ' ligações time→escudo; ' + JSON.stringify(s));
}

if (process.argv[1] && fileURLToPath(import.meta.url).toLowerCase() === process.argv[1].replace(/\//g, '\\').toLowerCase() || process.argv[1] === fileURLToPath(import.meta.url)) {
  const cmd = process.argv[2] || 'status';
  (cmd === 'run' ? run() : cmd === 'export' ? Promise.resolve(exportTo(process.argv[3] || join(DIR, 'export'))) : Promise.resolve(console.log(JSON.stringify(writeStatus(readJ(FILE, {files: {}})).s))))
    .catch(e => { console.error(String(e.message || e).slice(0, 300)); process.exit(1) });
}
