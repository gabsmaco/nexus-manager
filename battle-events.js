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

  /* validate NUNCA lança: entrada malformada (objeto/null/array no lugar errado) vira
     erro legível com ok:false — a tela exibe o fallback em vez de quebrar (P1 7461487188). */
  function validate(match) {
    try { return validateInner(match); }
    catch (err) {
      return { ok: false, errors: ['estrutura malformada: ' + String(err && err.message || err)], warnings: [] };
    }
  }

  function validateInner(match) {
    const errors = [], warnings = [];
    if (!match || typeof match !== 'object') return { ok: false, errors: ['match ausente'], warnings };
    if (match.schema !== SCHEMA) errors.push('schema deve ser ' + SCHEMA);
    if (match.version !== VERSION) errors.push('version deve ser ' + VERSION);
    if (!isNum(match.duration) || match.duration <= 0) errors.push('duration inválida');
    const actors = Array.isArray(match.actors) ? match.actors : [];
    if (actors.length !== 10) errors.push('actors deve ter 10 entradas (5v5)');
    const ids = new Set();
    for (const a of actors) {
      if (!a || typeof a !== 'object') { errors.push('actor malformado (não-objeto)'); continue; }
      if (!a.id || ids.has(a.id)) errors.push('actor id duplicado/ausente: ' + a.id);
      ids.add(a.id);
      if (![0, 1].includes(a.side)) errors.push('side inválido: ' + a.id);
      if (!ROLES.includes(a.role)) errors.push('role inválida: ' + a.id);
    }
    for (const side of [0, 1]) {
      const roles = actors.filter(a => a && typeof a === 'object' && a.side === side).map(a => a.role);
      if (new Set(roles).size !== 5) errors.push('lado ' + side + ' sem as 5 posições');
    }
    if (match.events != null && !Array.isArray(match.events)) errors.push('events deve ser um array');
    const evList = Array.isArray(match.events) ? match.events : [];
    let lastSeq = -1, lastT = -1;
    for (const e of evList) {
      if (!e || typeof e !== 'object') { errors.push('evento malformado (não-objeto)'); continue; }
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
      if (e.type === 'actor.kill') {
        if (!e.actor) errors.push('kill sem actor (killer) obrigatório');
        if (!e.target) errors.push('kill sem target (vítima) obrigatório');
        if (![0, 1].includes(e.side)) errors.push('kill sem side válido (0|1)');
        else {
          const killer = actors.find(a => a && a.id === e.actor), victim = actors.find(a => a && a.id === e.target);
          if (killer && killer.side !== e.side) errors.push('kill side diverge do lado do killer: ' + e.actor);
          if (victim && victim.side !== 1 - e.side) errors.push('kill target do mesmo lado do killer: ' + e.target);
        }
      }
    }
    /* match.end: exatamente 1, dentro da duração, vencedor coerente com meta.winner */
    const ends = evList.filter(e => e && typeof e === 'object' && e.type === 'match.end');
    if (ends.length !== 1) errors.push('match.end deve ocorrer exatamente 1 vez (veio ' + ends.length + ')');
    else {
      if (!isNum(ends[0].t) || ends[0].t < 0 || ends[0].t > match.duration) errors.push('match.end fora da faixa temporal da duração');
      if (![0, 1].includes(ends[0].winner)) errors.push('match.end winner inválido: ' + ends[0].winner);
      else if (match.meta && match.meta.winner != null && ends[0].winner !== match.meta.winner)
        errors.push('match.end winner diverge de meta.winner');
    }
    if (match.snapshots != null && !Array.isArray(match.snapshots)) errors.push('snapshots deve ser um array');
    const snapList = Array.isArray(match.snapshots) ? match.snapshots : [];
    let lastSnapT = -1;
    for (const s of snapList) {
      if (!s || typeof s !== 'object') { errors.push('snapshot malformado (não-objeto)'); continue; }
      if (s.actors != null && (typeof s.actors !== 'object' || Array.isArray(s.actors)))
        errors.push('snapshot actors malformado em t=' + s.t);
      if (!isNum(s.t) || s.t <= lastSnapT) errors.push('snapshot t não monotônico');
      lastSnapT = s.t;
      if (isNum(s.t) && isNum(match.duration) && (s.t < 0 || s.t > match.duration))
        errors.push('snapshot fora da faixa temporal [0,duration]: t=' + s.t);
      const snapIds = Object.keys(s.actors || {});
      if (snapIds.length !== 10) errors.push('snapshot em t=' + s.t + ' deve ter exatamente 10 atores (veio ' + snapIds.length + ')');
      for (const [id, st] of Object.entries(s.actors || {})) {
        if (!st || typeof st !== 'object') { errors.push('snapshot estado malformado: ' + id); continue; }
        if (!ids.has(id)) errors.push('snapshot actor desconhecido: ' + id);
        if (!(in01(st.x) && in01(st.y))) errors.push('snapshot pos fora de 0..1: ' + id);
        if (!isNum(st.hp) || !isNum(st.maxHp) || st.hp < 0 || st.hp > st.maxHp) errors.push('snapshot hp inválido: ' + id);
      }
    }
    if (!Array.isArray(match.snapshots) || match.snapshots.length < 1) errors.push('snapshots ausentes');
    /* Paridade do placar final: kills por evento == soma de k do último snapshot por lado;
       mortes de um lado == kills do outro; e, se o adaptador declarar meta.score (resultado
       autoritativo do motor), os eventos têm de reproduzi-lo exatamente. */
    const snaps = Array.isArray(match.snapshots) ? match.snapshots : [];
    if (snaps.length && actors.length === 10) {
      const last = snaps[snaps.length - 1], evKills = [0, 0];
      for (const e of evList) if (e && typeof e === 'object' && e.type === 'actor.kill' && [0, 1].includes(e.side)) evKills[e.side]++;
      for (const side of [0, 1]) {
        let sk = 0, sd = 0;
        for (const a of actors) {
          if (!a || typeof a !== 'object' || a.side !== side) continue;
          const st = (last.actors || {})[a.id];
          if (st) { sk += st.k || 0; sd += st.d || 0; }
        }
        if (sk !== evKills[side]) errors.push('placar final diverge: eventos têm ' + evKills[side] + ' kills do lado ' + side + ', último snapshot soma ' + sk);
        if (sd !== evKills[1 - side]) errors.push('mortes finais divergem: último snapshot soma ' + sd + ' mortes do lado ' + side + ', eventos têm ' + evKills[1 - side] + ' kills do adversário');
      }
      if (match.meta && Array.isArray(match.meta.score)) {
        if (match.meta.score[0] !== evKills[0] || match.meta.score[1] !== evKills[1])
          errors.push('placar final diverge do resultado autoritativo (meta.score ' + match.meta.score.join('x') + ' vs eventos ' + evKills.join('x') + ')');
      }
    }
    return { ok: errors.length === 0, errors, warnings };
  }

  const clamp01 = x => Math.max(0, Math.min(1, x));
  /* Fallback visual seguro: estruturas "vivas" mínimas para o renderer desenhar sem quebrar
     quando o relatório está incompleto. NUNCA usado com dados completos. */
  const fallbackStructures = () => [0, 1].map(() => ({
    lanes: { top: [1, 1, 1], mid: [1, 1, 1], bot: [1, 1, 1] },
    inhibitors: { top: 1, mid: 1, bot: 1 }, nexusTowers: [1, 1], nexus: 1
  }));
  const fallbackWaves = () => [{ top: 0, mid: 0, bot: 0 }, { top: 0, mid: 0, bot: 0 }];
  /* Estado em t: função pura de snapshots + eventos ≤ t. Morte/renascimento vêm SÓ de eventos
     actor.kill/actor.respawn, nunca de HP interpolado. Seek para trás reconstrói idêntico.
     Dado incompleto NÃO lança erro: retorna estado com incomplete:true + error legível e
     fallback visual seguro (renderer exibe a mensagem em vez de travar o RAF). */
  function stateAt(match, t) {
    const tt = isNum(t) ? Math.max(0, t) : 0;
    if (!match || typeof match !== 'object' || !Array.isArray(match.snapshots) || !match.snapshots.length ||
        !Array.isArray(match.actors) || !match.actors.length) {
      return {
        t: tt, actors: {}, kills: [0, 0], structures: fallbackStructures(), waves: fallbackWaves(),
        gold: [0, 0], ended: false, incomplete: true,
        error: 'Relatório incompleto: sem snapshots ou atores — exibindo fallback seguro.'
      };
    }
    const rawEvents = Array.isArray(match.events) ? match.events : [];
    const snaps = match.snapshots.filter(s => s && typeof s === 'object');
    const events = rawEvents.filter(e => e && typeof e === 'object');
    if (!snaps.length) {
      return {
        t: tt, actors: {}, kills: [0, 0], structures: fallbackStructures(), waves: fallbackWaves(),
        gold: [0, 0], ended: false, incomplete: true,
        error: 'Relatório incompleto: snapshots malformados — exibindo fallback seguro.'
      };
    }
    let incomplete = !Array.isArray(match.events) || snaps.length !== match.snapshots.length || events.length !== rawEvents.length;
    let a = snaps[0], b = snaps[snaps.length - 1];
    for (let i = 0; i < snaps.length; i++) {
      if (snaps[i].t <= tt) a = snaps[i];
      if (snaps[i].t >= tt) { b = snaps[i]; break; }
    }
    const f = b.t > a.t ? clamp01((tt - a.t) / (b.t - a.t)) : 0;
    const ease = f < .5 ? 2 * f * f : 1 - Math.pow(-2 * f + 2, 2) / 2;
    const actors = {};
    for (const actor of match.actors) {
      const pa = (a.actors || {})[actor.id], pb = (b.actors || {})[actor.id] || pa;
      if (!pa && !pb) {
        incomplete = true;
        actors[actor.id] = { ...actor, x: .5, y: .5, hp: 0, maxHp: 1, level: 1, gold: 0, k: 0, d: 0, assists: 0, dead: false, respawnIn: 0 };
        continue;
      }
      const sa = pa || pb, sb = pb || pa;
      actors[actor.id] = {
        ...actor,
        x: sa.x + (sb.x - sa.x) * ease,
        y: sa.y + (sb.y - sa.y) * ease,
        hp: Math.round(sa.hp + (sb.hp - sa.hp) * f),
        maxHp: sb.maxHp, level: sb.level, gold: sb.gold,
        k: sb.k ?? sa.k ?? 0, d: sb.d ?? sa.d ?? 0, assists: sb.a ?? sa.a ?? 0,
        dead: false, respawnIn: 0
      };
    }
    for (const e of events) {
      if (e.t > tt) break;
      if (e.type === 'actor.kill' && actors[e.target]) {
        actors[e.target].dead = true;
        actors[e.target].hp = 0;
        actors[e.target].respawnIn = Math.max(0, Math.ceil((e.respawnAt ?? tt) - tt));
      }
      if (e.type === 'actor.respawn' && actors[e.actor]) {
        actors[e.actor].dead = false; actors[e.actor].respawnIn = 0;
      }
    }
    const kills = [0, 0];
    for (const e of events) if (e.t <= tt && e.type === 'actor.kill' && [0, 1].includes(e.side)) kills[e.side]++;
    const src = tt >= b.t ? b : a;
    const out = {
      t: tt, actors, kills,
      structures: src.structures || fallbackStructures(),
      waves: src.waves || fallbackWaves(),
      gold: src.gold || [0, 0],
      ended: isNum(match.duration) ? tt >= match.duration : tt >= b.t
    };
    if (!src.structures || !src.waves) incomplete = true;
    if (incomplete) {
      out.incomplete = true;
      out.error = 'Relatório incompleto: parte dos snapshots/eventos está ausente — exibindo o que há, sem inventar o restante.';
    }
    return out;
  }

  const api = { SCHEMA, VERSION, ROLES, ZONES, PROVENANCE, EVENT_TYPES, validate, stateAt };
  root.DomBattleEvents = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
