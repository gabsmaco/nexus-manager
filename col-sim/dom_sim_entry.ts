// DOM Esports Manager: the Claude of Legends simulation (MIT) as an embeddable engine.
// One authoritative, deterministic tick simulation: the match's result, events and positions all come from it.
// No rendering, no network: the host hands over the map records and the picks.
import { assembleStarOrchard, type StarOrchard } from './sim/content/star_orchard';
import { buildMatchSim, type ReplayPick } from './net/replay';

export interface DomUnitSample {
  id: number;
  team: number;
  kind: string;
  champ: string | null;
  x: number;
  z: number;
  hp: number;
  maxHp: number;
  level: number;
  gold: number;
  kills: number;
}

export interface DomSample {
  tick: number;
  time: number;
  winner: number | null;
  units: DomUnitSample[];
}

export function createDomSim(
  records: { layout: unknown; manifest: unknown; navigation: ArrayBuffer },
  seed: number,
  picks: ReplayPick[],
): {
  unitIds: number[];
  step: (ticks: number) => unknown[];
  sample: () => DomSample;
  checksum: () => number;
} {
  const orchard: StarOrchard = assembleStarOrchard(
    records.layout as never,
    records.manifest as never,
    records.navigation,
  );
  const { sim, unitIds } = buildMatchSim(orchard, seed, picks, []);
  return {
    unitIds,
    step(ticks: number) {
      const out: unknown[] = [];
      for (let i = 0; i < ticks && sim.winner === null; i++) {
        for (const e of sim.tick()) out.push(e);
      }
      return out;
    },
    sample(): DomSample {
      const units: DomUnitSample[] = [];
      for (const u of sim.units.values()) {
        if (u.kind === 'camp') continue;
        units.push({
          id: u.id,
          team: u.team,
          kind: u.kind,
          champ: u.championId,
          x: u.pos.x,
          z: u.pos.z,
          hp: u.hp,
          maxHp: u.maxHp,
          level: u.level,
          gold: u.gold,
          kills: u.kills,
        });
      }
      return { tick: sim.tickCount, time: sim.time, winner: sim.winner, units };
    },
    checksum: () => sim.checksum(),
  };
}
