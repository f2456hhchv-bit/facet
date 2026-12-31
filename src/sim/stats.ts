import { UPGRADES, UPG, soft } from '../data/upgrades';
import { PERK } from '../data/perks';
import { CARD } from '../data/cards';
import { LAB } from '../data/labs';
import { MASTERY } from '../data/mastery';
import { RELIC } from '../data/relics';
import { RULE } from '../data/trials';
import { STAR } from '../data/stars';
import { TIERS } from '../data/tiers';
import type { Fx } from '../data/types';

export type Levels = Record<string, number>;
/** What a run carries in from the meta game. Frozen when the run starts, except ultimates. */
export interface Loadout { ws: Levels; cards: Levels; labs: Levels; ult: Record<string, [number, number, number]>; asp?: Record<string, [boolean, boolean]>; ms?: Levels; stars?: Levels; rel?: Levels; tr?: string[] }
export type Stats = Record<string, number>;

const GLOBALS: Stats = { coins: 1, cash: 1, eHp: 1, eDmg: 1, eSpd: 1, bHp: 1, bSpd: 1, count: 1, ultCd: 1, ultD: 1, perkEvery: 1, speed: 3, start: 0, quick: 0.7, labTime: 1 };

export function computeStats(lo: Loadout, run: Levels, perks: Levels, tier: number): Stats {
  const s: Stats = { ...GLOBALS }, add: Stats = {}, mul: Stats = {};
  const use = (fx: Fx | undefined, n: number) => {
    if (!fx || !n) return;
    for (const k in fx.add) add[k] = (add[k] ?? 0) + fx.add[k] * n;
    // Bonuses from one source add up; different sources multiply.
    for (const k in fx.mul) mul[k] = (mul[k] ?? 1) * Math.max(0, 1 + fx.mul[k] * n);
  };
  for (const k in perks) use(PERK[k]?.fx, perks[k]);
  for (const k in lo.cards) use(CARD[k]?.fx, lo.cards[k]);
  for (const k in lo.labs) use(LAB[k]?.fx, lo.labs[k]);
  for (const k in lo.ms) use(MASTERY[k]?.fx, lo.ms[k]);
  for (const k in lo.stars) use(STAR[k]?.fx, lo.stars[k]);
  for (const k in lo.rel) if (RELIC[k]?.fx) use(RELIC[k].fx!(lo.rel[k]), 1);
  for (const k of lo.tr ?? []) use(RULE[k]?.fx, 1);
  use(TIERS[tier]?.fx, 1);
  for (const u of UPGRADES) s[u.id] = u.v(Math.min(u.max, (lo.ws[u.id] ?? 0) + (run[u.id] ?? 0)));
  for (const k in add) s[k] = (s[k] ?? 0) + add[k];
  for (const k in mul) s[k] = (s[k] ?? 0) * mul[k];
  s.orbs = Math.floor(s.orbs + 0.01); s.orbR = Math.max(10, Math.min(0.95, s.orbR) * s.range); // metres from here on
  s.defP = Math.min(0.85, s.defP); s.critC = Math.min(1, s.critC);
  s.ultD *= s.radi; s.ultCd *= 1 - s.tempo; s.exec = Math.min(0.25, s.exec); s.chill = Math.min(0.5, s.chill); s.refl = Math.min(0.8, s.refl); s.burst = Math.min(0.6, s.burst); s.rend = Math.min(0.4, s.rend);
  s.ultCd = Math.max(0.35, s.ultCd); s.perkEvery = Math.max(0.4, s.perkEvery);
  return s;
}
export const cashCost = (id: string, runLv: number) => { const u = UPG[id]; return Math.ceil(u.cash * soft(runLv, 80, u.cashG, u.max >= 1000 ? 1.02 : u.cashG)); };
const LATE = 1.022;
export const coinCost = (id: string, lv: number, cheap = 0) => { const u = UPG[id]; return Math.ceil(u.coin * soft(lv, 60, 1 + (u.coinG - 1) * 2.1, u.max >= 1000 ? LATE : 1 + (u.coinG - 1) * 2.1) * (1 - 0.02 * cheap)); };
/** Mastery starts just above the price of the last normal level. */
export const masteryCost = (id: string, lv: number, cheap = 0) => Math.ceil(coinCost(id, UPG[id].max, cheap) * 1.5 * Math.pow(1.12, lv));
