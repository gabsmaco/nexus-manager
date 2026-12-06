// Shared Node harness for engine studies (v1-decisoes, DOM MAP LAB): loads the game's own engine in an isolated vm
// context, either from the working tree or from any commit (read with `git show <ref>:<file>`, no checkout), so two
// engine versions can be compared with the same seed in one process. Seeded rng only: no Math.random in game paths.
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {join, dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
export const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
export const ENGINE_FILES = ['leaguepedia-data.js', 'leaguepedia-adapter.js', 'ratings.js', 'draft-planner.js', 'engine.js', 'career-growth.js'];
export const DATA_FILES = ['data.js', 'real-base.js', ...Array.from({length: 7}, (_, i) => 'real-players-' + i + '.js')];

export function seed(n) { return () => { n = (Math.imul(n, 1664525) + 1013904223) >>> 0; return n / 4294967296 } }
export const clone = o => JSON.parse(JSON.stringify(o));
// a ref must look like a commit-ish we resolve ourselves (no options, no shell)
export function resolveRef(ref) {
  if (!/^[A-Za-z0-9._\/-]{1,80}$/.test(String(ref)) || String(ref).startsWith('-')) throw new Error('ref inválida: ' + ref);
  return execFileSync('git', ['rev-parse', '--verify', '--quiet', ref + '^{commit}'], {cwd: ROOT}).toString().trim();
}
function source(file, ref) { return ref ? execFileSync('git', ['show', ref + ':' + file], {cwd: ROOT, maxBuffer: 64 << 20}).toString() : readFileSync(join(ROOT, file), 'utf8') }
// {ref} = engine (and data) from that commit; {arena:true} also loads the pure replay model used by the DOM Arena
export function load({ref = null, arena = false} = {}) {
  const sha = ref ? resolveRef(ref) : null, ctx = vm.createContext({window: {}, console});
  const run = f => vm.runInContext(source(f, sha), ctx, {filename: (sha ? sha.slice(0, 7) + ':' : '') + f});
  for (const f of DATA_FILES) run(f); ctx.window.NEXUS_DATA = ctx.window.NEXUS_REAL;
  for (const f of ENGINE_FILES) run(f);
  if (arena) run('arena-model.js');
  const E = ctx.window.NexusEngine; E.__ref = sha; if (arena) E.__arena = ctx.window.NexusArenaModel;
  return E;
}
// the reference career save used by the studies: paiN Gaming, auto line-up, interactive stops off
export function baseSave(E, team = 'paiN Gaming') { const s = E.initial(team); E.autoLine(s); for (const k of ['choices', 'sponsor', 'playoffs', 'seasonEnd']) E.setStop?.(s, k, false); return s }
