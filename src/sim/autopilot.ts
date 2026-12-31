import { UPGRADES, UPG } from '../data/upgrades';
import { MASTERY, MASTERY_MAX } from '../data/mastery';
import { cashCost, coinCost, masteryCost, type Levels } from './stats';
import type { Tab } from '../data/types';
export interface AutoSettings { on: boolean; atk: number; def: number; utl: number; perks: boolean; ult: 'off' | 'auto' | 'sync' }
export const PRESETS: Record<string, Pick<AutoSettings, Tab>> = {
  Balanced: { atk: 5, def: 5, utl: 3 }, 'Glass cannon': { atk: 8, def: 3, utl: 2 },
  Fortress: { atk: 3, def: 8, utl: 2 }, Fortune: { atk: 4, def: 4, utl: 8 },
};
/** The next upgrade worth saving for: lowest price per unit of value. */
export function nextBuy(a: Pick<AutoSettings, Tab>, total: number, ws: Levels, run: Levels, currency: 'cash' | 'coin', ms: Levels = {}, cheap = 0): { id: string; cost: number; mastery?: boolean } | null {
  let best: { id: string; cost: number; mastery?: boolean } | null = null, bs = Infinity;
  for (const u of UPGRADES) {
    const w = a[u.tab] * u.w;
    if (!w || total < u.at) continue;
    if ((ws[u.id] ?? 0) + (run[u.id] ?? 0) >= u.max) {
      if (currency === 'coin' && MASTERY[u.id] && (ms[u.id] ?? 0) < MASTERY_MAX) { const cost = masteryCost(u.id, ms[u.id] ?? 0, cheap), sc = cost / w / 1.2; if (sc < bs) { bs = sc; best = { id: u.id, cost, mastery: true }; } }
      continue;
    }
    if (dependsOn(u.id, ws, run)) continue;
    const cost = currency === 'cash' ? cashCost(u.id, run[u.id] ?? 0) : coinCost(u.id, ws[u.id] ?? 0, cheap);
    const score = cost / w;
    if (score < bs) { bs = score; best = { id: u.id, cost }; }
  }
  return best;
}
const NEED: Record<string, string> = { msT: 'msC', rfD: 'rfC', bT: 'bC', scM: 'scC', knF: 'knC', orbS: 'orbs', orbR: 'orbs', shkF: 'shkR', mineD: 'mineN', wallR: 'wallH', pkA: 'pkC' };
/** Skip upgrades that do nothing until their partner has a few levels. */
export const dependsOn = (id: string, ws: Levels, run: Levels) => { const n = NEED[id]; return !!n && (ws[n] ?? 0) + (run[n] ?? 0) < Math.min(5, UPG[n].max * 0.1 + 1); };
