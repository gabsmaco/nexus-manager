/* DOM-FOCUS-01 — testes P1 do battle-events (ca0d4ac):
   validate(): 10 atores/snapshot, faixa temporal, exatamente 1 match.end, side de kill,
   paridade do placar final (eventos x KDA do último snapshot x meta.score autoritativo).
   stateAt(): relatório incompleto não lança — fallback seguro com mensagem.
   Relógio terminal do adaptador alinhado ao match.end, sem truncar dados válidos.
   Renderer: seek/pausa/velocidade/placar final, navegação repetida (mount/destroy),
   destroy cancela o RAF; flag off mantém o legado (mount === null). */
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { createRequire } from 'node:module';

const HERE = new URL('.', import.meta.url);
const inAdapter = existsSync(new URL('./battle-events.js', HERE));
const require = createRequire(import.meta.url);
const B = require(inAdapter ? './battle-events.js' : '../battle-events.js');
const A = require(inAdapter ? './report-adapter.js' : '../report-adapter.js');
const R2 = require(inAdapter ? './renderer.js' : '../renderer.js');
const { makeFixtureReport } = await import(inAdapter ? './fixture.mjs' : './fixtures/battle-fixture.mjs');

let n = 0;
const ok = (cond, msg) => { assert.ok(cond, msg); n++; };
const clone = o => structuredClone(o);

const fixture = makeFixtureReport();
const m = A.adapt(clone(fixture), { mode: 'career' });

/* ---------- validate(): contrato adaptado continua válido sob as regras novas ---------- */
const v0 = B.validate(m);
ok(v0.ok, 'adaptado válido: ' + v0.errors.join('; '));

/* ---------- relógio terminal alinhado ---------- */
const endEv = m.events.filter(e => e.type === 'match.end');
ok(endEv.length === 1 && endEv[0].t === fixture.minutes * 60, 'match.end único em minutes*60');
ok(m.meta.endT === endEv[0].t, 'meta.endT == match.end.t');
ok(m.duration === Math.max(endEv[0].t, ...m.snapshots.map(s => s.t), ...m.events.map(e => e.t)),
  'duration = maior instante real dos dados (sem +60s de folga)');
ok(m.duration === 895 && m.meta.terminalClock === 'extended-by-data',
  'snapshot do minuto final (895) não é truncado; extensão marcada em meta.terminalClock');
ok(m.meta.score.join() === '3,2', 'meta.score carrega o placar autoritativo do result');

/* ---------- validate(): snapshot com 9 atores é rejeitado ---------- */
const s9 = clone(m); delete s9.snapshots[2].actors['r-sup'];
ok(!B.validate(s9).ok && B.validate(s9).errors.some(e => e.includes('10 atores')), 'snapshot com 9 atores rejeitado');

/* ---------- validate(): snapshot fora da faixa temporal ---------- */
const sOut = clone(m); sOut.snapshots[1].t = m.duration + 120; sOut.snapshots.sort((a, b) => a.t - b.t);
ok(!B.validate(sOut).ok && B.validate(sOut).errors.some(e => e.includes('faixa temporal')), 'snapshot além da duration rejeitado');

/* ---------- validate(): match.end 0x ou 2x ---------- */
const e0 = clone(m); e0.events = e0.events.filter(e => e.type !== 'match.end');
ok(!B.validate(e0).ok && B.validate(e0).errors.some(e => e.includes('match.end')), 'sem match.end rejeitado');
const e2 = clone(m); const dup = clone(endEv[0]); dup.seq = 999; e2.events.push(dup);
ok(!B.validate(e2).ok && B.validate(e2).errors.some(e => e.includes('match.end')), 'dois match.end rejeitado');
const eW = clone(m); eW.events.find(e => e.type === 'match.end').winner = 1;
ok(!B.validate(eW).ok && B.validate(eW).errors.some(e => e.includes('meta.winner')), 'winner divergente de meta.winner rejeitado');

/* ---------- validate(): side de kill ---------- */
const kBad = clone(m); kBad.events.find(e => e.type === 'actor.kill').side = 7;
ok(!B.validate(kBad).ok && B.validate(kBad).errors.some(e => e.includes('side válido')), 'kill com side=7 rejeitado');
const kDiv = clone(m); const kk = kDiv.events.find(e => e.type === 'actor.kill'); kk.side = 1 - kk.side;
ok(!B.validate(kDiv).ok && B.validate(kDiv).errors.some(e => e.includes('diverge do lado do killer')), 'kill com side trocado rejeitado');

/* ---------- validate(): paridade do placar final ---------- */
const pMeta = clone(m); pMeta.meta.score = [9, 2];
ok(!B.validate(pMeta).ok && B.validate(pMeta).errors.some(e => e.includes('autoritativo')), 'meta.score divergente dos eventos rejeitado');
const pKda = clone(m); const lastSnap = pKda.snapshots[pKda.snapshots.length - 1]; lastSnap.actors['b-adc'].k += 1;
ok(!B.validate(pKda).ok && B.validate(pKda).errors.some(e => e.includes('placar final diverge')), 'KDA do último snapshot divergente dos eventos rejeitado');

/* ---------- stateAt(): relatório incompleto não lança ---------- */
let st;
assert.doesNotThrow(() => { st = B.stateAt(null, 10); }); n++;
ok(st.incomplete === true && typeof st.error === 'string' && st.error.length > 0, 'stateAt(null) → fallback com mensagem');
ok(Array.isArray(st.structures) && st.structures.length === 2 && st.kills.join() === '0,0', 'fallback tem estruturas/placar seguros');
assert.doesNotThrow(() => { st = B.stateAt({}, 10); }); n++;
ok(st.incomplete === true, 'stateAt({}) → fallback');
const partial = clone(m); delete partial.snapshots[3].actors['r-mid']; delete partial.snapshots[4].actors['r-mid'];
assert.doesNotThrow(() => { st = B.stateAt(partial, partial.snapshots[4].t); }); n++;
ok(st.actors['r-mid'] && Number.isFinite(st.actors['r-mid'].x), 'ator ausente em snapshot ganha entrada segura, sem lançar');
const noEvents = clone(m); delete noEvents.events;
assert.doesNotThrow(() => { st = B.stateAt(noEvents, 100); }); n++;
ok(st.incomplete === true && st.kills.join() === '0,0', 'sem eventos → incomplete, placar 0x0, sem lançar');

/* ---------- stateAt(): placar final e seek (dados completos, sem incomplete) ---------- */
const end = B.stateAt(m, m.duration);
ok(end.kills.join() === '3,2' && end.ended === true && !end.incomplete, 'stateAt(duration): placar final 3x2, ended, completo');
ok(B.stateAt(m, 0).kills.join() === '0,0' && B.stateAt(m, 0).ended === false, 'stateAt(0): 0x0');

/* ---------- renderer: stubs de canvas/RAF ---------- */
let rafQueue = new Map(), rafSeq = 0; const cancelled = [];
globalThis.requestAnimationFrame = cb => { const id = ++rafSeq; rafQueue.set(id, cb); return id; };
globalThis.cancelAnimationFrame = id => { cancelled.push(id); rafQueue.delete(id); };
const grad = { addColorStop() {} };
const ctx2d = () => new Proxy({}, {
  get: (o, k) => {
    if (k === 'createRadialGradient' || k === 'createLinearGradient') return () => grad;
    if (k === 'measureText') return () => ({ width: 10 });
    if (typeof o[k] !== 'undefined') return o[k];
    return () => {};
  },
  set: () => true
});
const fakeCanvas = () => ({ width: 200, height: 200, getContext: () => ctx2d() });
globalThis.document = { createElement: () => fakeCanvas() };

function pump(frames, stepMs = 100) {
  for (let i = 0; i < frames; i++) {
    const cbs = [...rafQueue.values()]; rafQueue.clear();
    const now = (pump.now = (pump.now || 0) + stepMs);
    for (const cb of cbs) cb(now);
  }
}

/* seek/pausa/velocidade/placar final via renderer */
const r = R2.createRenderer(fakeCanvas(), m, { lite: true });
r.seek(200); ok(Math.abs(r.t - 200) < 1e-9, 'seek posiciona t');
r.pause(); pump(5); ok(r.t === 200 && r.playing === false, 'pausa congela o relógio');
r.setSpeed(4); r.play(); pump(2); ok(r.t > 200 && r.t <= 200 + 2 * 0.1 * 4 + 1e-9, 'velocidade 4x avança 4x o dt');
r.setSpeed(1); r.seek(m.duration); const hudEnd = B.stateAt(m, r.t);
ok(hudEnd.kills.join() === '3,2', 'no fim, placar do contrato é o autoritativo 3x2');
const rafBefore = rafSeq;
r.destroy();
ok(cancelled.length >= 1 && rafQueue.size === 0, 'destroy cancela o RAF pendente');
pump(3); ok(r.t <= m.duration, 'após destroy, nenhum frame avança o relógio');

/* navegação repetida: montar/desmontar 5x sem vazar RAF */
for (let i = 0; i < 5; i++) {
  const ri = R2.createRenderer(fakeCanvas(), m, { lite: true });
  ri.play(); pump(2); ri.destroy();
  ok(rafQueue.size === 0, 'ciclo ' + (i + 1) + ': nenhum RAF órfão após destroy');
}

/* renderer com relatório incompleto: draw não lança (fallback visual).
   O match passa no validate (que não exige structures por snapshot), mas o snapshot
   sem structures faz stateAt marcar incomplete — draw exibe a mensagem em vez de travar. */
const inc = clone(m); delete inc.snapshots[2].structures; delete inc.snapshots[2].waves;
let threw = false, hudIncomplete = null;
try {
  const ri = R2.createRenderer(fakeCanvas(), inc, { lite: true, onHud: st => { hudIncomplete = st.incomplete === true; } });
  ri.seek(inc.snapshots[2].t); pump(2); ri.destroy();
} catch { threw = true; }
ok(!threw && hudIncomplete === true, 'renderer desenha fallback sem lançar para match parcial');
/* e um match estruturalmente inválido segue recusado na montagem, com mensagem clara */
assert.throws(() => R2.createRenderer(fakeCanvas(), { schema: 'x' }, { lite: true }), /contrato inválido/); n++;

/* padrão LIGADO (ordem do titular 2026-12-06); ?battle2=0 mantém o legado */
ok(R2.flagEnabled('') === true && R2.flagEnabled('?battle2=1') === true && R2.flagEnabled('?battle2=0') === false
  && R2.mount(null, fixture, { search: '?battle2=0' }) === null,
  'flag: padrão ligado; battle2=0 desliga e mount retorna null (arena legada intacta)');

/* ---------- P1 residual 7461487188: validate NUNCA lança em entrada malformada ---------- */
const malformed = {
  'events com null': m2 => { m2.events = [null, ...m2.events]; },
  'events como objeto': m2 => { m2.events = {}; },
  'snapshots com null': m2 => { m2.snapshots = [null, ...m2.snapshots]; },
  'estado de snapshot null': m2 => { m2.snapshots[0].actors['b-top'] = null; },
  'actor null': m2 => { m2.actors = [null, ...m2.actors.slice(1)]; },
  'snapshots como objeto': m2 => { m2.snapshots = {}; },
};
for (const [name, fn] of Object.entries(malformed)) {
  const bad = clone(m); fn(bad);
  let vBad;
  assert.doesNotThrow(() => { vBad = B.validate(bad); }, 'validate não lança: ' + name); n++;
  ok(vBad.ok === false && vBad.errors.length > 0, 'validate rejeita com erro legível: ' + name);
}

/* ---------- P1 residual 7461487188: kill exige actor e target obrigatórios ---------- */
const kNoActor = clone(m); delete kNoActor.events.find(e => e.type === 'actor.kill').actor;
ok(!B.validate(kNoActor).ok && B.validate(kNoActor).errors.some(e => e.includes('actor (killer) obrigatório')), 'kill sem actor rejeitado');
const kNoTarget = clone(m); delete kNoTarget.events.find(e => e.type === 'actor.kill').target;
ok(!B.validate(kNoTarget).ok && B.validate(kNoTarget).errors.some(e => e.includes('target (vítima) obrigatório')), 'kill sem target rejeitado');

/* ---------- stateAt com snapshots só malformados → fallback, sem lançar ---------- */
const allNull = clone(m); allNull.snapshots = [null, null];
assert.doesNotThrow(() => { st = B.stateAt(allNull, 10); }); n++;
ok(st.incomplete === true && st.error.length > 0, 'stateAt(snapshots [null,null]) → fallback com mensagem');

/* ---------- saída por navegação real: canvas desconectado encerra o RAF sozinho ---------- */
const navCanvas = fakeCanvas(); navCanvas.isConnected = true;
const rNav = R2.createRenderer(navCanvas, m, { lite: true });
rNav.play(); pump(2);
ok(rafQueue.size === 1, 'renderer montado mantém 1 RAF pendente');
navCanvas.isConnected = false; /* usuário navegou para outra tela: canvas saiu do DOM */
pump(2);
ok(rafQueue.size === 0 && rNav.playing === false, 'canvas desconectado: RAF se encerra, sem loop órfão');
rNav.destroy();

console.log(`battle-p1 ok: ${n} asserções verdes — validate P1, stateAt tolerante, relógio terminal, renderer seek/pausa/velocidade/destroy, navegação repetida`);
