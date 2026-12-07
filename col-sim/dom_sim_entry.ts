// DOM Esports Manager: the Claude of Legends simulation (MIT) as an embeddable engine.
// One authoritative, deterministic tick simulation: the match's result, events and positions all come from it.
// No rendering, no network: the host hands over the map records and the picks.
import { assembleStarOrchard, type StarOrchard } from './sim/content/star_orchard';
import { buildMatchSim, CHECK_TICKS, REPLAY_VERSION, type ReplayPick } from './net/replay';
import { contentFingerprint } from './sim/content/fingerprint';
import { PlayLedger, type PlayReport } from './sim/playbook/report';
import { recalcChampion } from './sim/stats';
import type { ScoreRow, TeamId } from './sim/types';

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

// Per seat (pick order): the player rating as multipliers (DomBattleMapping.modifier). 1 = neutral.
// hpMul scales max HP (Unit.hpScale); dmgMul scales damage dealt to champions (Unit.dmgScale, read in combat/damage.ts).
export interface SeatMod {
  hpMul: number;
  dmgMul: number;
}

// Same shape as the COL's FastMatchResult (what battle-col-provider validates), plus the seat mods that the record needs
// to be re-simulated exactly (`domSeatMods`).
export interface DomResult {
  winner: TeamId | null;
  ticks: number;
  time: number;
  report: PlayReport;
  unitIds: number[];
  score: ScoreRow[];
  record: {
    version: number;
    content: string;
    checks: number[];
    seed: number;
    picks: ReplayPick[];
    events: never[];
    ticks: number;
    domSeatMods?: SeatMod[];
  };
}

// The full-match cap, the same as the COL's FAST_MATCH_MAX_TICKS (20 Hz, 40 min): past it the match is a draw.
export const DOM_MAX_TICKS = 20 * 60 * 40;

export function createDomSim(
  records: { layout: unknown; manifest: unknown; navigation: ArrayBuffer },
  seed: number,
  picks: ReplayPick[],
  seatMods?: SeatMod[],
  maxTicks: number = DOM_MAX_TICKS,
): {
  unitIds: number[];
  step: (ticks: number) => unknown[];
  sample: () => DomSample;
  checksum: () => number;
  done: () => boolean;
  finish: () => DomResult;
} {
  const orchard: StarOrchard = assembleStarOrchard(
    records.layout as never,
    records.manifest as never,
    records.navigation,
  );
  const { sim, unitIds } = buildMatchSim(orchard, seed, picks, []);
  // The rating multipliers go in before the first tick, through the same recalculation the sim uses on level-up, so they
  // survive every later recalculation and the run stays deterministic.
  if (seatMods) {
    seatMods.forEach((m, i) => {
      const id = unitIds[i];
      const u = id === undefined ? undefined : sim.units.get(id);
      if (!u) return;
      u.hpScale = m.hpMul;
      u.dmgScale = m.dmgMul;
      recalcChampion(u);
    });
  }
  const ledger = new PlayLedger();
  const checks: number[] = [];
  const running = () => sim.winner === null && sim.tickCount < maxTicks;
  return {
    unitIds,
    // Advances like runFastMatch: the ledger observes every tick, and the checksum is kept every CHECK_TICKS.
    step(ticks: number) {
      const out: unknown[] = [];
      for (let i = 0; i < ticks && running(); i++) {
        const events = sim.tick();
        ledger.observe(sim.tickCount, events, sim);
        if (sim.tickCount % CHECK_TICKS === 0) checks.push(sim.checksum());
        for (const e of events) out.push(e);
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
    done: () => !running(),
    finish(): DomResult {
      return {
        winner: sim.winner,
        ticks: sim.tickCount,
        time: sim.time,
        report: ledger.report(),
        unitIds,
        score: [...sim.scoreboard()],
        record: {
          version: REPLAY_VERSION,
          content: contentFingerprint(orchard),
          checks: [...checks],
          seed,
          picks,
          events: [],
          ticks: sim.tickCount,
          ...(seatMods ? { domSeatMods: seatMods } : {}),
        },
      };
    },
  };
}
