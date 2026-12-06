/* DOM Battle Engine 2.0 — contrato de eventos dom.battle.events v1 (código próprio, sem terceiros).
   O renderer NUNCA decide o resultado: ele só apresenta snapshots + eventos produzidos pela
   simulação autoritativa (engine.js match(), via E.simulate na Carreira e E.squadMatch no UT).
   Tipos desconhecidos dentro da v1 são ignorados pelo renderer (compatibilidade futura);
   remover/renomear campo ou mudar semântica exige v2. */
(function (root) {
  'use strict';
  const SCHEMA = 'dom.battle.events';
  const VERSION = 1;
  const ROLES = ['top', 'jungle', 'mid', 'adc', 'sup'];
  const ZONES = ['top', 'mid', 'bot', 'blueJungle', 'redJungle', 'riverTop', 'riverBot', 'blueBase', 'redBase'];
  const PROVENANCE = ['exact', 'derived', 'illustrative'];
  const EVENT_TYPES = new Set([
    'match.start', 'draft.lock', 'phase.change',
    'actor.move', 'actor.cast', 'actor.hit', 'actor.kill', 'actor.respawn', 'actor.recall',
    'objective.spawn', 'objective.take', 'structure.hit', 'structure.fall', 'inhibitor.restore',
    'wave.spawn', 'gold.award', 'match.end'
  ]);

  const isNum = x => typeof x === 'number' && Number.isFinite(x);
  const in01 = x => isNum(x) && x >= 0 && x <= 1;

  function validate(match) {
    const errors = [], warnings = [];
    if (!match || typeof match !== 'object') return { ok: false, errors: ['match ausente'], warnings };
    if (match.schema !== SCHEMA) errors.push('schema deve ser ' + SCHEMA);
    if (match.version !== VERSION) errors.push('version deve ser ' + VERSION);
    if (!isNum(match.duration) || match.duration <= 0) errors.push('duration inválida');
    const actors = Array.isArray(match.actors) ? match.actors : [];
    if (actors.length !== 10) errors.push('actors deve ter 10 entradas (5v5)');
    const ids = new Set();
    for (const a of actors) {
      if (!a.id || ids.has(a.id)) errors.push('actor id duplicado/ausente: ' + a.id);
      ids.add(a.id);
      if (![0, 1].includes(a.side)) errors.push('side inválido: ' + a.id);
      if (!ROLES.includes(a.role)) errors.push('role inválida: ' + a.id);
    }
    for (const side of [0, 1]) {
      const roles = actors.filter(a => a.side === side).map(a => a.role);
      if (new Set(roles).size !== 5) errors.push('lado ' + side + ' sem as 5 posições');
    }
    let lastSeq = -1, lastT = -1;
    for (const e of match.events || []) {
      if (!isNum(e.seq) || e.seq <= lastSeq) errors.push('seq não monotônica em ' + e.type);
      lastSeq = isNum(e.seq) ? e.seq : lastSeq;
      if (!EVENT_TYPES.has(e.type)) { warnings.push('tipo desconhecido ignorado pelo render: ' + e.type); continue; }
      if (!isNum(e.t) || e.t < lastT || e.t > match.duration) errors.push('t fora de ordem/duração em ' + e.type);
      lastT = Math.max(lastT, e.t || 0);
      if (e.provenance && !PROVENANCE.includes(e.provenance)) errors.push('provenance inválida: ' + e.provenance);
      for (const k of ['actor', 'target']) if (e[k] && !ids.has(e[k])) errors.push(k + ' desconhecido: ' + e[k]);
      if (Array.isArray(e.assists)) for (const a of e.assists) if (!ids.has(a)) errors.push('assist desconhecido: ' + a);
      if (e.zone && !ZONES.includes(e.zone)) errors.push('zone inválida: ' + e.zone);
      if (e.pos && !(in01(e.pos[0]) && in01(e.pos[1]))) errors.push('pos fora de 0..1 em ' + e.type);
    }
    let lastSnapT = -1;
    for (const s of match.snapshots || []) {
      if (!isNum(s.t) || s.t <= lastSnapT) errors.push('snapshot t não monotônico');
      lastSnapT = s.t;
      for (const [id, st] of Object.entries(s.actors || {})) {
        if (!ids.has(id)) errors.push('snapshot actor desconhecido: ' + id);
        if (!(in01(st.x) && in01(st.y))) errors.push('snapshot pos fora de 0..1: ' + id);
        if (!isNum(st.hp) || !isNum(st.maxHp) || st.hp < 0 || st.hp > st.maxHp) errors.push('snapshot hp inválido: ' + id);
      }
    }
    if (!Array.isArray(match.snapshots) || match.snapshots.length < 1) errors.push('snapshots ausentes');
    return { ok: errors.length === 0, errors, warnings };
  }

  const clamp01 = x => Math.max(0, Math.min(1, x));
  /* Estado em t: função pura de snapshots + eventos ≤ t. Morte/renascimento vêm SÓ de eventos
     actor.kill/actor.respawn, nunca de HP interpolado. Seek para trás reconstrói idêntico. */
  function stateAt(match, t) {
    const snaps = match.snapshots;
    let a = snaps[0], b = snaps[snaps.length - 1];
    for (let i = 0; i < snaps.length; i++) {
      if (snaps[i].t <= t) a = snaps[i];
      if (snaps[i].t >= t) { b = snaps[i]; break; }
    }
    const f = b.t > a.t ? clamp01((t - a.t) / (b.t - a.t)) : 0;
    const ease = f < .5 ? 2 * f * f : 1 - Math.pow(-2 * f + 2, 2) / 2;
    const actors = {};
    for (const actor of match.actors) {
      const pa = a.actors[actor.id], pb = b.actors[actor.id] || pa;
      actors[actor.id] = {
        ...actor,
        x: pa.x + (pb.x - pa.x) * ease,
        y: pa.y + (pb.y - pa.y) * ease,
        hp: Math.round(pa.hp + (pb.hp - pa.hp) * f),
        maxHp: pb.maxHp, level: pb.level, gold: pb.gold,
        k: pb.k ?? pa.k ?? 0, d: pb.d ?? pa.d ?? 0, assists: pb.a ?? pa.a ?? 0,
        dead: false, respawnIn: 0
      };
    }
    for (const e of match.events) {
      if (e.t > t) break;
      if (e.type === 'actor.kill' && actors[e.target]) {
        actors[e.target].dead = true;
        actors[e.target].hp = 0;
        actors[e.target].respawnIn = Math.max(0, Math.ceil((e.respawnAt ?? t) - t));
      }
      if (e.type === 'actor.respawn' && actors[e.actor]) {
        actors[e.actor].dead = false; actors[e.actor].respawnIn = 0;
      }
    }
    const kills = [0, 0];
    for (const e of match.events) if (e.t <= t && e.type === 'actor.kill') kills[e.side]++;
    return {
      t, actors, kills,
      structures: (t >= b.t ? b : a).structures,
      waves: (t >= b.t ? b : a).waves,
      gold: (t >= b.t ? b : a).gold,
      ended: t >= match.duration
    };
  }

  const api = { SCHEMA, VERSION, ROLES, ZONES, PROVENANCE, EVENT_TYPES, validate, stateAt };
  root.DomBattleEvents = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
