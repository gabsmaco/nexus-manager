/* Fixture FICTÍCIA no formato exato de saída do engine.js match() — só para testes/demo.
   Nenhum jogador/campeão real. Determinística: mesma entrada sempre, sem RNG.
   Partida roteirizada: 14 min, azul vence, 5 abates (3x2), dragão p/ azul (min 5),
   torre 1 do meio vermelha cai (min 7), inibidor azul do topo cai (min 6) e restaura (min 11). */
const ROLES = ['top', 'jungle', 'mid', 'adc', 'sup'];
const NAMES = [
  ['Fictício Alfa', 'Fictício Bravo', 'Fictício Charlie', 'Fictício Delta', 'Fictício Echo'],
  ['Fictício Foxtrot', 'Fictício Golf', 'Fictício Hotel', 'Fictício India', 'Fictício Juliett']
];
const ZONE_HOME = r => ({ top: 'top', jungle: null, mid: 'mid', adc: 'bot', sup: 'bot' })[r];

export function makeFixtureReport() {
  const minutes = 14;
  const kills = [
    { m: 3, t: 187, type: 'kill', side: 0, killer: 3, victim: 3, assists: [4, 2], zone: 'riverBot', kind: 'skirmish', level: 5, ready: 211 },
    { m: 4, t: 262, type: 'kill', side: 1, killer: 2, victim: 2, assists: [1], zone: 'mid', kind: 'skirmish', level: 6, ready: 288 },
    { m: 8, t: 512, type: 'kill', side: 0, killer: 2, victim: 1, assists: [0], zone: 'riverTop', kind: 'teamfight', level: 9, ready: 542 },
    { m: 8, t: 519, type: 'kill', side: 0, killer: 3, victim: 2, assists: [2, 4], zone: 'riverTop', kind: 'teamfight', level: 9, ready: 549 },
    { m: 11, t: 681, type: 'kill', side: 1, killer: 0, victim: 0, assists: [], zone: 'top', kind: 'skirmish', level: 12, ready: 717 }
  ];
  const texts = [
    { m: 3, text: 'First blood · Azul · Fictício Delta' },
    { m: 5, text: 'Dragão · Azul' },
    { m: 6, text: 'Gank top · Vermelho' },
    { m: 6, text: 'Inibidor top · Vermelho' },        // coberto pelo diff de snapshots (ignorado como texto)
    { m: 7, text: 'Torre 1 mid · Azul' },              // idem
    { m: 9, text: 'Invasão · Azul' },
    { m: 11, text: 'Inibidor restaurado · Azul top' }, // idem
    { m: 14, text: 'Nexus vermelho destruído' }       // coberto por match.end
  ];
  const feed = [...kills, ...texts].sort((a, b) => (a.t ?? a.m * 60 + 30) - (b.t ?? b.m * 60 + 30));

  const kda = [[0, 0, 0], [0, 0, 0], [0, 0, 0], [0, 0, 0], [0, 0, 0], [0, 0, 0], [0, 0, 0], [0, 0, 0], [0, 0, 0], [0, 0, 0]];
  const deathsAt = (side, j, min) => kills.filter(k => k.side === 1 - side && k.victim === j && k.m <= min).length;
  const killsAt = (side, j, min) => kills.filter(k => k.side === side && k.killer === j && k.m <= min).length;
  const assistsAt = (side, j, min) => kills.filter(k => k.side === side && k.assists.includes(j) && k.m <= min).length;

  const snapshots = [];
  for (let m = 1; m <= minutes; m++) {
    const positions = [0, 1].map(side => ROLES.map((role, j) => {
      const dead = kills.find(k => k.side === 1 - side && k.victim === j && k.t <= m * 60 + 55 && k.ready > m * 60 + 55);
      const level = Math.min(18, 1 + Math.floor(m * 0.9) + (j === 2 ? 1 : 0));
      const maxHp = 1000 + level * 60;
      return {
        role, zone: dead ? (side ? 'redBase' : 'blueBase') : (ZONE_HOME(role) || (side ? 'redJungle' : 'blueJungle')),
        hp: dead ? 0 : Math.round(maxHp * (0.72 + ((m * 7 + j * 13 + side * 29) % 25) / 100)),
        maxHp, alive: !dead, respawn: dead ? Math.ceil(dead.ready - (m * 60 + 55)) : 0,
        level, gold: 500 + m * 780 + j * 140 + killsAt(side, j, m) * 300,
        k: killsAt(side, j, m), d: deathsAt(side, j, m), a: assistsAt(side, j, m),
        items: []
      };
    }));
    const structures = [0, 1].map(side => ({
      lanes: {
        top: { towers: [1100, 1350, 1550], inhibitor: side === 0 ? (m >= 6 && m < 11 ? 0 : 1150) : 1150, respawn: side === 0 && m >= 6 && m < 11 ? 11 : 0 },
        mid: { towers: side === 1 ? [m >= 7 ? 0 : 900, 1350, 1550] : [1100, 1350, 1550], inhibitor: 1150, respawn: 0 },
        bot: { towers: [1100, 1350, 1550], inhibitor: 1150, respawn: 0 }
      },
      baseTowers: [1600, 1600],
      nexus: side === 1 && m >= 14 ? 0 : 2200
    }));
    snapshots.push({
      minute: m,
      blue: 2500 + m * 3900 + kills.filter(k => k.side === 0 && k.m <= m).length * 300,
      red: 2500 + m * 3700 + kills.filter(k => k.side === 1 && k.m <= m).length * 300,
      kills: [kills.filter(k => k.side === 0 && k.m <= m).length, kills.filter(k => k.side === 1 && k.m <= m).length],
      towers: [0, m >= 7 ? 1 : 0],
      positions, structures,
      waves: [0, 1].map(() => ({ top: 10 + m, mid: 12 + m, bot: 9 + m })),
      buffs: [0, 1].map(i => ({ baronUntil: 0, heraldUntil: 0, dragonStacks: i === 0 && m >= 5 ? 1 : 0, soul: false, elderUntil: 0, elders: 0 }))
    });
  }

  const players = [0, 1].map(side => ROLES.map((role, j) => ({
    role, name: NAMES[side][j], champion: 'Fictício ' + role.toUpperCase(),
    kills: killsAt(side, j, 99), deaths: deathsAt(side, j, 99), assists: assistsAt(side, j, 99)
  })));
  void kda;
  return {
    win: true, kills: 3, enemy: 2, minutes,
    events: feed.map(e => e.type === 'kill' ? `${e.m} min · abate` : `${e.m} min · ${e.text}`),
    report: {
      blue: { kills: 3, gold: 2500 + 14 * 3900 + 900 }, red: { kills: 2, gold: 2500 + 14 * 3700 + 600 },
      players, timeline: [], enemyDraft: {}, capped: false, mvp: NAMES[0][3], tactic: 'balanced', model: 7,
      reference: { active: false }, snapshots,
      structures: snapshots.at(-1).structures, waves: snapshots.at(-1).waves, buffs: snapshots.at(-1).buffs,
      feed
    }
  };
}
