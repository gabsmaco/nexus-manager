// DOM Esports Manager: the embeddable simulator (src/dom_sim_entry.ts). Same seed + same picks = same match
// (checksums, score, winner); it equals the COL's own runner; the rating multipliers change the match and a neutral
// multiplier changes nothing. Short windows (a few game minutes) keep the suite fast; the full match is the same loop.
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { expect, it } from 'vitest';
import { createDomSim, DOM_MAX_TICKS } from '../src/dom_sim_entry';
import { runFastMatch } from '../src/fast_match';
import { starOrchard } from '../server/star_orchard';
import { CHAMPION_LIST } from '../src/sim/content/champions';

const dir = path.join(process.cwd(), 'public', 'map', 'star-orchard');
const manifest = JSON.parse(readFileSync(path.join(dir, 'manifest.json'), 'utf8'));
const layout = JSON.parse(readFileSync(path.join(dir, 'gameplay.json'), 'utf8'));
const bin = readFileSync(path.join(dir, manifest.navigation));
const navigation = bin.buffer.slice(bin.byteOffset, bin.byteOffset + bin.byteLength) as ArrayBuffer;
const records = { layout, manifest, navigation };

const ids = CHAMPION_LIST.map((c) => c.id);
const roles = ['top', 'jungle', 'mid', 'bot', 'bot'];
const picks = [0, 1].flatMap((team) =>
  roles.map((r, i) => ({
    name: `${team}:${i}`,
    team: team as 0 | 1,
    championId: ids[(team * 5 + i) % ids.length] as string,
    sigils: ['riftstep', 'mend'] as [string, string],
    bot: r === 'jungle' ? 'jungler' : 'laner',
    lanes: [r] as never,
  })),
) as never;
const WINDOW = 4000; // 3 min 20 s of game time

function run(seed: number, mods?: { hpMul: number; dmgMul: number }[], ticks = WINDOW) {
  const sim = createDomSim(records, seed, picks, mods, ticks);
  while (!sim.done()) sim.step(200);
  return { sim, r: sim.finish() };
}

it('same seed and picks give the same match', () => {
  const a = run(11);
  const b = run(11);
  expect(a.r.record.checks).toEqual(b.r.record.checks);
  expect(a.r.score).toEqual(b.r.score);
  expect(a.r.winner).toBe(b.r.winner);
  expect(a.sim.checksum()).toBe(b.sim.checksum());
  expect(a.r.record.checks.length).toBe(Math.floor(a.r.ticks / 200));
  expect(a.r.unitIds).toHaveLength(10);
  expect(a.r.score).toHaveLength(10);
}, 120000);

it('another seed gives another match', () => {
  expect(run(12).sim.checksum()).not.toBe(run(11).sim.checksum());
}, 120000);

it('is the COL runner: same checks and score as runFastMatch', () => {
  const dom = run(11).r;
  const col = runFastMatch(starOrchard(), { seed: 11, picks, maxTicks: WINDOW });
  expect(dom.record.checks).toEqual(col.record.checks);
  expect(dom.score).toEqual(col.score);
  expect(dom.ticks).toBe(col.ticks);
  expect(dom.record.content).toBe(col.record.content);
}, 240000);

it('a neutral rating changes nothing; a real one changes the match', () => {
  const none = run(11);
  const neutral = run(11, Array.from({ length: 10 }, () => ({ hpMul: 1, dmgMul: 1 })));
  expect(neutral.sim.checksum()).toBe(none.sim.checksum());
  const mods = Array.from({ length: 10 }, (_, i) => (i === 0 ? { hpMul: 1.1, dmgMul: 1.1 } : { hpMul: 1, dmgMul: 1 }));
  const boosted = run(11, mods);
  expect(boosted.sim.checksum()).not.toBe(none.sim.checksum());
  // and it is repeatable, and the record carries what a re-simulation needs
  expect(run(11, mods).sim.checksum()).toBe(boosted.sim.checksum());
  expect(boosted.r.record.domSeatMods).toEqual(mods);
  // the first seat starts with 10% more life
  const s0 = createDomSim(records, 11, picks, mods).sample().units.find((u) => u.kind === 'champion')!;
  const n0 = createDomSim(records, 11, picks).sample().units.find((u) => u.kind === 'champion')!;
  expect(s0.maxHp).toBeCloseTo(n0.maxHp * 1.1, 3);
}, 240000);

it('the cap is a draw, and the default cap is the COL one', () => {
  expect(DOM_MAX_TICKS).toBe(20 * 60 * 40);
  const r = run(11, undefined, 600).r;
  expect(r.ticks).toBe(600);
  expect(r.winner).toBeNull();
}, 60000);
