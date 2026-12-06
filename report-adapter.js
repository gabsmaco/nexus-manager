/* DOM Battle Engine 2.0 — adaptador report(engine.js) -> dom.battle.events v1 (código próprio).
   Único lugar que conhece o formato interno do motor. NÃO simula nada, NÃO consome RNG,
   NÃO altera o resultado: só traduz o `result` já produzido por E.simulate (Carreira) ou
   E.squadMatch (UT/salas), que compartilham o mesmo match() e o mesmo formato de saída.

   Formato de entrada (result):
     { win:boolean, kills, enemy, minutes, capped?, events:[string], draft?,
       report: { blue, red, players:[ [ {role,name,champion,...} x5 ] x2 ], model,
                 snapshots:[ { minute, blue, red, kills:[a,b], towers:[a,b],
                               positions:[ [ {role,zone,hp,maxHp,alive,respawn,level,gold,k,d,a,items} x5 ] x2 ],
                               structures:[ { lanes:{z:{towers:[hp],inhibitor,respawn}}, baseTowers:[hp], nexus } x2 ],
                               waves:[ {top,mid,bot} x2 ], buffs } ],
                 feed:[ {m,t,type:'kill',side,killer,victim,assists,zone,kind,level,ready} | {m,text} ] } }

   Proveniência (honesta, por evento):
     exact       — o motor registrou com segundo exato (kills do feed; respawn via `ready`).
     derived     — calculado do report: textos de minuto (relógio no meio do minuto, m*60+30,
                   mesma convenção da arena atual), quedas/restaurações por diff de snapshots
                   (t = fim do minuto - 5s), actor.move por troca de zona entre snapshots,
                   match.end a partir de result.win/minutes/capped.
     illustrative— NADA aqui é inventado como evento. Posições x/y dos snapshots são âncoras
                   de zona (apresentação), declaradas em meta.positions; hp/nível/ouro/KDA
                   vêm verbatim dos snapshots do motor. */
(function (root) {
  'use strict';
  const ROLES = ['top', 'jungle', 'mid', 'adc', 'sup'];
  const LANES = ['top', 'mid', 'bot'];
  /* Âncoras de zona normalizadas 0..1, base azul inferior-esquerda (mesma convenção de dom-arena.js).
     river/base/jungle idênticas às da arena atual; lanes usam ponto médio da rota. */
  const ZONE_ANCHOR = {
    top: [.30, .24], mid: [.50, .50], bot: [.70, .76],
    riverTop: [.31, .30], riverBot: [.69, .70],
    blueJungle: [.33, .67], redJungle: [.67, .33],
    blueBase: [.085, .915], redBase: [.915, .085]
  };
  const START_ZONE = { top: 'top', jungle: null /* depende do lado */, mid: 'mid', adc: 'bot', sup: 'bot' };
  const FULL_TOWERS = [1100, 1350, 1550], FULL_INHIB = 1150, FULL_BASE = [1600, 1600], FULL_NEXUS = 2200;

  const actorId = (side, role) => (side ? 'r' : 'b') + '-' + role;
  const sideWord = w => (w === 'Vermelho' ? 1 : 0);

  function anchor(zone, side, j) {
    const p = ZONE_ANCHOR[zone] || [.5, .5];
    const dx = (j - 2) * .02, dy = (side ? -.016 : .016) + (j % 2 ? .008 : -.008);
    return [Math.max(0, Math.min(1, p[0] + dx)), Math.max(0, Math.min(1, p[1] + dy))];
  }

  /* Tabela de textos de minuto do motor (log(m, texto) em engine.js). Só objetivos e marcos
     viram evento; textos de Torre/Inibidor/Nexus/Luta são ignorados de propósito: quedas vêm
     do diff de snapshots (fonte única, sem duplicar) e lutas já estão nos kills exatos. */
  const TEXT_RULES = [
    [/^Dragão Ancião · (Azul|Vermelho)$/, (m) => ({ type: 'objective.take', objective: 'elder', side: sideWord(m[1]), zone: 'riverBot' })],
    [/^Alma do dragão · (Azul|Vermelho)$/, (m) => ({ type: 'objective.take', objective: 'soul', side: sideWord(m[1]), zone: 'riverBot' })],
    [/^Dragão · (Azul|Vermelho)$/, (m) => ({ type: 'objective.take', objective: 'dragon', side: sideWord(m[1]), zone: 'riverBot' })],
    [/^Barão · (Azul|Vermelho)$/, (m) => ({ type: 'objective.take', objective: 'baron', side: sideWord(m[1]), zone: 'riverTop' })],
    [/^Arauto · (Azul|Vermelho)$/, (m) => ({ type: 'objective.take', objective: 'herald', side: sideWord(m[1]), zone: 'riverTop' })],
    [/^Gank (top|mid|bot) · (Azul|Vermelho)$/, (m) => ({ type: 'phase.change', phase: 'gank', lane: m[1], side: sideWord(m[2]) })],
    [/^Invasão · (Azul|Vermelho)$/, (m) => ({ type: 'phase.change', phase: 'invade', side: sideWord(m[1]) })],
    [/^First blood · (Azul|Vermelho) · /, (m) => ({ type: 'phase.change', phase: 'first-blood', side: sideWord(m[1]) })]
  ];
  function textEvent(entry) {
    for (const [re, make] of TEXT_RULES) {
      const m = re.exec(entry.text || '');
      if (m) return { ...make(m), t: entry.m * 60 + 30, provenance: 'derived' };
    }
    return null;
  }

  function convertStructures(st) {
    return [0, 1].map(i => {
      const q = st[i] || {};
      const lanes = {}, inhibitors = {};
      for (const z of LANES) {
        lanes[z] = [...(q.lanes?.[z]?.towers || FULL_TOWERS)];
        inhibitors[z] = q.lanes?.[z]?.inhibitor ?? FULL_INHIB;
      }
      return { lanes, inhibitors, nexusTowers: [...(q.baseTowers || FULL_BASE)], nexus: q.nexus ?? FULL_NEXUS };
    });
  }

  function adapt(result, opts = {}) {
    if (!result || result.error || !result.report) throw new Error('adapt: result sem report (partida não simulada?)');
    const rep = result.report;
    const players = rep.players || [[], []];
    const actors = [];
    for (const side of [0, 1]) for (let j = 0; j < 5; j++) {
      const p = players[side]?.[j] || {};
      const role = ROLES.includes(p.role) ? p.role : ROLES[j];
      actors.push({ id: actorId(side, role), side, role, name: p.name || actorId(side, role), champion: p.champion || null });
    }
    const idAt = (side, j) => actors[side * 5 + j].id;

    /* ---- snapshots: t=0 sintetizado (estado inicial do motor) + 1 por minuto ---- */
    const snapshots = [];
    const startStructures = [0, 1].map(() => ({
      lanes: { top: [...FULL_TOWERS], mid: [...FULL_TOWERS], bot: [...FULL_TOWERS] },
      inhibitors: { top: FULL_INHIB, mid: FULL_INHIB, bot: FULL_INHIB },
      nexusTowers: [...FULL_BASE], nexus: FULL_NEXUS
    }));
    const startActors = {};
    for (const a of actors) {
      const zone = a.role === 'jungle' ? (a.side ? 'redJungle' : 'blueJungle') : START_ZONE[a.role];
      const [x, y] = anchor(zone, a.side, ROLES.indexOf(a.role));
      startActors[a.id] = { x, y, hp: 1060, maxHp: 1060, level: 1, gold: 500, k: 0, d: 0, a: 0, zone };
    }
    snapshots.push({ t: 0, actors: startActors, structures: startStructures, waves: [{ top: 0, mid: 0, bot: 0 }, { top: 0, mid: 0, bot: 0 }], gold: [2500, 2500] });
    for (const snap of rep.snapshots || []) {
      const sa = {};
      for (const side of [0, 1]) for (let j = 0; j < 5; j++) {
        const pos = snap.positions?.[side]?.[j];
        if (!pos) continue;
        const id = idAt(side, j);
        const [x, y] = anchor(pos.zone, side, j);
        sa[id] = { x, y, hp: pos.hp, maxHp: pos.maxHp, level: pos.level, gold: pos.gold, k: pos.k, d: pos.d, a: pos.a, zone: pos.zone, alive: pos.alive };
      }
      snapshots.push({
        t: snap.minute * 60 + 55, /* instante real da chamada snap(m, t+55) no relógio do motor */
        actors: sa,
        structures: convertStructures(snap.structures || []),
        waves: [0, 1].map(i => ({ top: snap.waves?.[i]?.top || 0, mid: snap.waves?.[i]?.mid || 0, bot: snap.waves?.[i]?.bot || 0 })),
        gold: [snap.blue || 0, snap.red || 0]
      });
    }

    /* ---- eventos (com ordem de desempate determinística; seq atribuído no fim) ---- */
    const raw = [];
    const push = (e, ord) => raw.push({ ...e, _ord: ord });
    push({ type: 'match.start', t: 0, provenance: 'exact' }, -1);

    (rep.feed || []).forEach((e, fi) => {
      if (e.type === 'kill') {
        const hasReady = Number.isFinite(e.ready);
        push({
          type: 'actor.kill', t: e.t, side: e.side,
          actor: idAt(e.side, e.killer), target: idAt(1 - e.side, e.victim),
          assists: (e.assists || []).map(j => idAt(e.side, j)),
          zone: e.zone, kind: e.kind, respawnAt: hasReady ? e.ready : e.t + Math.min(60, 12 + (e.level || 6) * 2),
          provenance: 'exact'
        }, fi);
        push({
          type: 'actor.respawn', t: hasReady ? e.ready : e.t + Math.min(60, 12 + (e.level || 6) * 2),
          actor: idAt(1 - e.side, e.victim), zone: (1 - e.side) ? 'redBase' : 'blueBase',
          provenance: hasReady ? 'exact' : 'derived'
        }, fi + .5);
      } else if (typeof e.text === 'string') {
        const ev = textEvent(e);
        if (ev) push(ev, fi);
      }
    });

    /* actor.move: troca de zona entre snapshots consecutivos */
    for (let i = 1; i < snapshots.length; i++) {
      const prev = snapshots[i - 1].actors, cur = snapshots[i].actors;
      for (const a of actors) {
        if (prev[a.id] && cur[a.id] && prev[a.id].zone !== cur[a.id].zone) {
          push({ type: 'actor.move', t: snapshots[i].t, actor: a.id, zone: cur[a.id].zone, provenance: 'derived' }, 1e6 + i);
        }
      }
    }

    /* structure.fall / inhibitor.restore: diff de snapshots (fonte única de quedas) */
    for (let i = 1; i < snapshots.length; i++) {
      const prev = snapshots[i - 1].structures, cur = snapshots[i].structures, t = snapshots[i].t - 5;
      for (const side of [0, 1]) {
        for (const z of LANES) {
          prev[side].lanes[z].forEach((hp, k) => {
            if (hp > 0 && cur[side].lanes[z][k] <= 0) push({ type: 'structure.fall', t, side, structure: 'tower', lane: z, index: k, provenance: 'derived' }, 2e6 + i);
          });
          if (prev[side].inhibitors[z] > 0 && cur[side].inhibitors[z] <= 0) push({ type: 'structure.fall', t, side, structure: 'inhibitor', lane: z, provenance: 'derived' }, 2e6 + i);
          if (prev[side].inhibitors[z] <= 0 && cur[side].inhibitors[z] > 0) push({ type: 'inhibitor.restore', t, side, lane: z, provenance: 'derived' }, 2e6 + i);
        }
        prev[side].nexusTowers.forEach((hp, k) => {
          if (hp > 0 && cur[side].nexusTowers[k] <= 0) push({ type: 'structure.fall', t, side, structure: 'nexus-tower', index: k, provenance: 'derived' }, 2e6 + i);
        });
        if (prev[side].nexus > 0 && cur[side].nexus <= 0) push({ type: 'structure.fall', t, side, structure: 'nexus', provenance: 'derived' }, 2e6 + i);
      }
    }

    const minutes = result.minutes || (rep.snapshots?.length || 0);
    const capped = !!rep.capped;
    const winner = result.win ? 0 : 1;
    const endT = minutes * 60;
    push({ type: 'match.end', t: endT, winner, reason: capped ? 'tiebreak-60' : 'nexus', provenance: 'derived' }, 3e6);

    /* Relógio terminal alinhado: duration é o maior instante REAL dos dados (match.end,
       último snapshot ou último evento) — sem o +60s de folga que dessincronizava o fim.
       Quando snapshots/eventos válidos passam do match.end (ex.: snapshot do minuto final
       em m*60+55, respawn após o fim), NADA é truncado: duration estende e meta.terminalClock
       marca 'extended-by-data' (aproximação declarada); caso contrário, 'exact'. */
    const duration = Math.max(endT, ...snapshots.map(s => s.t), ...raw.map(e => e.t));
    raw.sort((a, b) => (a.t - b.t) || (a._ord - b._ord));
    const events = raw.map((e, i) => { const { _ord, ...ev } = e; return { seq: i, ...ev }; });

    return {
      schema: 'dom.battle.events', version: 1, duration,
      meta: {
        mode: opts.mode || 'career', engineModel: rep.model ?? null, presentationOnly: true,
        positions: 'illustrative-anchors', /* x/y são âncoras de zona; zona/hp/nível/ouro/KDA são do motor */
        snapshotClock: 'fim do minuto (m*60+55)', textClock: 'meio do minuto (m*60+30)',
        winner,
        score: [result.kills || 0, result.enemy || 0], /* placar autoritativo do motor; validate() exige paridade com os eventos */
        endT,
        terminalClock: duration === endT ? 'exact' : 'extended-by-data'
      },
      actors, snapshots, events
    };
  }

  const api = { adapt, ZONE_ANCHOR, TEXT_RULES };
  root.DomBattleAdapter = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
