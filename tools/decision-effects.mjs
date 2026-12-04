// v1-decisoes: do the manager's decisions change results? Each decision is played as PAIRS: option A and option B
// start from the same save and face the same seeded match (same rng per pair), so the only difference is the
// decision. Reported per decision: wins A, wins B, the mean paired difference (A−B, in wins per match) with a 95%
// interval, and the mean forecast. No pass/fail threshold is invented here: the numbers are the result.
//   node tools/decision-effects.mjs [--n 200] [--write]   (--write updates docs/dev/DECISION-EFFECTS.md)
import vm from 'node:vm';
import {readFileSync, writeFileSync} from 'node:fs';
import {join, dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');

export function seed(n) { return () => { n = (Math.imul(n, 1664525) + 1013904223) >>> 0; return n / 4294967296 } }
export function load() {
  const ctx = vm.createContext({window: {}, console});
  const run = f => vm.runInContext(readFileSync(join(ROOT, f), 'utf8'), ctx, {filename: f});
  run('data.js'); run('real-base.js'); for (let i = 0; i < 7; i++) run('real-players-' + i + '.js'); ctx.window.NEXUS_DATA = ctx.window.NEXUS_REAL;
  for (const f of ['leaguepedia-data.js', 'leaguepedia-adapter.js', 'ratings.js', 'draft-planner.js', 'engine.js', 'career-growth.js']) run(f);
  return ctx.window.NexusEngine;
}
const clone = o => JSON.parse(JSON.stringify(o));

// paired differences d_i ∈ {−1, 0, 1}: mean and a normal 95% interval (n ≥ 30 here; exact enough for a report)
export function paired(a, b) {
  const n = a.length, d = a.map((x, i) => (+x) - (+b[i])), m = d.reduce((s, x) => s + x, 0) / n;
  const sd = Math.sqrt(d.reduce((s, x) => s + (x - m) ** 2, 0) / Math.max(1, n - 1)), h = 1.96 * sd / Math.sqrt(n);
  return {n, winsA: a.filter(Boolean).length, winsB: b.filter(Boolean).length, diff: +m.toFixed(3), lo: +(m - h).toFixed(3), hi: +(m + h).toFixed(3),
    discordant: d.filter(x => x !== 0).length};
}

// The decisions. Each returns the two saves (A = the considered choice, B = the alternative) from one base save.
export function decisions(E) {
  const {R, D} = E;
  const base = (() => { const s = E.initial('paiN Gaming'); E.autoLine(s); for (const k of ['choices', 'sponsor', 'playoffs', 'seasonEnd']) E.setStop?.(s, k, false); return s })();
  const C = new Map(D.champions.map(c => [c.key, c]));
  return {
    base,
    list: [
      // the engine refuses a player outside his position, so the line-up decision is WHO starts: the current mid or a
      // weaker mid added to the squad (the weakest real mid in the database, deterministic)
      {id: 'escalacao', label: 'Escalação no meio: titular atual (A) × reserva mais fraco do banco de dados (B)',
        make() {
          const a = clone(base), b = clone(base), own = Object.fromEntries(E.lineup(a)), taken = new Set(Object.values(a.lineup));
          const sub = D.players.filter(p => p.role === 'mid' && !taken.has(p.id)).map(p => E.player(a, p.id)).filter(Boolean).sort((x, y) => x.overall - y.overall || String(x.id).localeCompare(String(y.id)))[0];
          for (const s of [a, b]) s.roster = [...s.roster, sub.id]; b.lineup.mid = sub.id;
          return [a, b, {role: 'mid', out: own.mid.name, in: sub.name, overall: [own.mid.overall, sub.overall]}];
        }},
      {id: 'contratacao', label: 'Contratação: o suporte mais forte do banco de dados no lugar do mais fraco do elenco (A) × elenco atual (B)',
        make() {
          const a = clone(base), b = clone(base), own = Object.fromEntries(E.lineup(a));
          const weak = R.reduce((w, r) => own[r].overall < own[w].overall ? r : w, R[0]);
          const taken = new Set(Object.values(a.lineup));
          const best = D.players.filter(p => p.role === weak && !taken.has(p.id)).map(p => E.player(a, p.id)).filter(Boolean).sort((x, y) => y.overall - x.overall || String(x.id).localeCompare(String(y.id)))[0];
          a.roster = [...a.roster.filter(id => id !== a.lineup[weak]), best.id]; a.lineup[weak] = best.id;
          return [a, b, {role: weak, out: own[weak].name, in: best.name, overall: [own[weak].overall, best.overall]}];
        }},
      {id: 'treino', label: 'Treino: 14 dias de mecânica (A) × 14 dias de descanso (B)',
        make() { const a = clone(base), b = clone(base); for (let i = 0; i < 14; i++) { a.training = 'mechanics'; E.train(a); b.training = 'rest'; E.train(b) } return [a, b] }},
      {id: 'draft', label: 'Draft: planejador (campeões do repertório) (A) × campeões válidos fora do repertório (B)', draftB: true,
        make() { return [clone(base), clone(base)] }},
    ],
    // B draft: per role, a legal champion for that role that the player does not have in his pool (deterministic)
    offPool(s, rng) {
      const own = Object.fromEntries(E.lineup(s)), used = new Set(), pick = {};
      for (const r of R) {
        const pool = new Set((own[r].champions || own[r].pool || []).map(x => x.key || x));
        const opts = D.champions.filter(c => c.roles.includes(r) && !pool.has(c.key) && !used.has(c.key)).map(c => c.key).sort();
        const k = opts[Math.floor(rng() * opts.length)]; used.add(k); pick[r] = k;
      }
      return pick;
    },
    C,
  };
}

export function measure({n = 200, E = load()} = {}) {
  const ds = decisions(E), out = [];
  for (const d of ds.list) {
    const A = [], B = [], pa = [], pb = []; let info = null;
    // draft and forecast depend only on the save (no rng): computed once per option; each pair then plays the same
    // seeded match on fresh copies of the two drafted saves
    const [a0, b0, inf] = d.make(); info = inf || null;
    if (!E.draft(a0)) throw new Error(d.id + ': draft A impossível');
    if (d.draftB) b0.draft = ds.offPool(b0, seed(1e6)); else if (!E.draft(b0)) throw new Error(d.id + ': draft B impossível');
    const fa = E.forecast(a0).prob, fb = E.forecast(b0).prob;
    for (let i = 1; i <= n; i++) {
      const ra = E.simulate(clone(a0), false, seed(i)), rb = E.simulate(clone(b0), false, seed(i));
      if (ra.error || rb.error) throw new Error(d.id + ': ' + (ra.error || rb.error));
      A.push(ra.win); B.push(rb.win); pa.push(fa); pb.push(fb);
    }
    const avg = v => +(v.reduce((s, x) => s + x, 0) / v.length).toFixed(3);
    out.push({id: d.id, label: d.label, info, ...paired(A, B), forecastA: avg(pa), forecastB: avg(pb)});
  }
  return out;
}

export function markdown(rows, {n, sha}) {
  const pct = x => (x * 100).toFixed(1).replace('.', ',') + '%';
  const pp = x => (x >= 0 ? '+' : '') + (x * 100).toFixed(1).replace('.', ',') + ' p.p.';
  return `# Efeito das decisões (v1-decisoes)\n\nGerado por \`node tools/decision-effects.mjs --n ${n} --write\` em ${sha || 'árvore local'}. Cada decisão é jogada em **${n} pares**: A e B partem do mesmo save e enfrentam a mesma partida semeada (mesmo rng por par); só a decisão muda. Diferença = vitórias de A menos de B por partida, com intervalo de 95% (aproximação normal das diferenças pareadas). Sem limiar inventado: os números são o resultado. Partidas simuladas pelo motor do jogo; não são previsão de partidas reais.\n\n| Decisão | Vitórias A | Vitórias B | Diferença (IC 95%) | Pares discordantes | Previsão média A × B |\n|---|---|---|---|---|---|\n${rows.map(r => `| ${r.label}${r.info ? ` (${r.info.out} ${r.info.overall[0]} → ${r.info.in} ${r.info.overall[1]})` : ''} | ${r.winsA} (${pct(r.winsA / r.n)}) | ${r.winsB} (${pct(r.winsB / r.n)}) | ${pp(r.diff)} (${pp(r.lo)} a ${pp(r.hi)}) | ${r.discordant} | ${pct(r.forecastA)} × ${pct(r.forecastB)} |`).join('\n')}\n\nLeitura: um intervalo que não cruza zero indica efeito da decisão nestas condições (adversário da rodada atual, elenco inicial da paiN Gaming). Um intervalo que cruza zero significa que o efeito não foi demonstrado com ${n} pares, não que a decisão é inútil.\n`;
}

if (process.argv[1] && fileURLToPath(import.meta.url).toLowerCase() === process.argv[1].replace(/\//g, '\\').toLowerCase() || process.argv[1] === fileURLToPath(import.meta.url)) {
  const i = process.argv.indexOf('--n'), n = i > 0 ? Math.max(30, +process.argv[i + 1] || 200) : 200;
  const t0 = Date.now(), rows = measure({n});
  for (const r of rows) console.log(r.id.padEnd(12), `A ${r.winsA}/${r.n}  B ${r.winsB}/${r.n}  diff ${r.diff} [${r.lo}, ${r.hi}]  prev ${r.forecastA}×${r.forecastB}`, r.info ? JSON.stringify(r.info) : '');
  console.log('tempo', ((Date.now() - t0) / 1000).toFixed(1) + ' s');
  if (process.argv.includes('--write')) {
    let sha = ''; try { sha = (await import('node:child_process')).execSync('git rev-parse --short HEAD', {cwd: ROOT}).toString().trim() } catch {}
    writeFileSync(join(ROOT, 'docs', 'dev', 'DECISION-EFFECTS.md'), markdown(rows, {n, sha})); console.log('escrito docs/dev/DECISION-EFFECTS.md');
  }
}
