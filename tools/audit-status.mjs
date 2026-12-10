// Analysis progress for the DOM MONITOR (owner's order, 2026-12-04): each study (e.g. the LOLValue architecture audit)
// keeps its real stages, files analysed, improvements identified / implemented, tests run and blockers in
// .cache/audits/<id>.json. Only what was actually done is recorded; the percentage is stages done / stages planned.
//   node tools/audit-status.mjs init <id> "<title>" "stage 1|stage 2|..."
//   node tools/audit-status.mjs stage <id> <n> done|running|blocked ["note"]
//   node tools/audit-status.mjs set <id> --files N --found N --done N --tests "..." --block "..."
//   node tools/audit-status.mjs add <id> found|done|tests|block "<text>"
import {readFileSync, writeFileSync, mkdirSync, readdirSync, renameSync} from 'node:fs';
import {join, dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
export const DIR = join(ROOT, '.cache', 'audits');
const safe = id => { if (!/^[a-z0-9-]{2,40}$/.test(String(id))) throw new Error('id inválido: ' + id); return id };
const path = id => join(DIR, safe(id) + '.json');
export function read(id) { try { return JSON.parse(readFileSync(path(id), 'utf8')) } catch { return null } }
function write(a) { mkdirSync(DIR, {recursive: true}); a.at = new Date().toISOString(); writeFileSync(path(a.id) + '.tmp', JSON.stringify(a, null, 1)); renameSync(path(a.id) + '.tmp', path(a.id)); return a }
export function init(id, title, stages) { return write({id: safe(id), title: String(title).slice(0, 160), stages: stages.map(s => ({name: String(s).slice(0, 120), state: 'pending', note: ''})), files: 0, found: [], done: [], tests: [], blocks: []}) }
export function stage(a, n, state, note = '') {
  if (!['pending', 'running', 'done', 'blocked'].includes(state)) throw new Error('estado inválido: ' + state);
  const s = a.stages[n - 1]; if (!s) throw new Error('etapa inexistente: ' + n); s.state = state; s.note = String(note).slice(0, 200); return a;
}
export function add(a, kind, text) { if (!['found', 'done', 'tests', 'block'].includes(kind)) throw new Error('tipo inválido: ' + kind); const k = kind === 'block' ? 'blocks' : kind; if (!a[k].includes(text)) a[k].push(String(text).slice(0, 240)); return a }
// view for the panel: real percentage from stages only
export function view(a) {
  if (!a || !Array.isArray(a.stages)) return null;
  const n = a.stages.length, d = a.stages.filter(s => s.state === 'done').length;
  return {id: a.id, title: a.title, pct: n ? Math.round(100 * d / n) : 0, stagesDone: d, stages: n, current: a.stages.find(s => s.state === 'running')?.name || null,
    blocked: a.stages.filter(s => s.state === 'blocked').map(s => s.name + (s.note ? ': ' + s.note : '')), list: a.stages,
    files: a.files || 0, found: a.found || [], done: a.done || [], tests: a.tests || [], blocks: a.blocks || [], at: a.at};
}
export function all() { try { return readdirSync(DIR).filter(f => f.endsWith('.json')).map(f => view(JSON.parse(readFileSync(join(DIR, f), 'utf8')))).filter(Boolean) } catch { return [] } }

if (process.argv[1] && fileURLToPath(import.meta.url).toLowerCase() === process.argv[1].replace(/\//g, '\\').toLowerCase() || process.argv[1] === fileURLToPath(import.meta.url)) {
  const [cmd, id, ...r] = process.argv.slice(2);
  try {
    if (cmd === 'init') console.log(JSON.stringify(view(init(id, r[0], String(r[1] || '').split('|').filter(Boolean)))));
    else {
      const a = read(id); if (!a) throw new Error('auditoria inexistente: ' + id);
      if (cmd === 'stage') stage(a, +r[0], r[1], r[2] || '');
      else if (cmd === 'add') add(a, r[0], r[1] || '');
      else if (cmd === 'set') for (let i = 0; i < r.length; i += 2) { const k = r[i].replace(/^--/, ''), v = r[i + 1]; if (k === 'files') a.files = Math.max(0, +v || 0); else add(a, k === 'block' ? 'block' : k, v) }
      else throw new Error('comando: init | stage | add | set');
      console.log(JSON.stringify(view(write(a))));
    }
  } catch (e) { console.error(e.message); process.exit(1) }
}
