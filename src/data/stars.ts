import type { Fx } from './types';
/** Bought with carats from recutting. Kept forever. */
export interface StarDef { id: string; group: string; name: string; desc: string; max: number; cost: number; grow: number; fx?: Fx }
const s = (id: string, group: string, name: string, desc: string, max: number, cost: number, grow: number, fx?: Fx): StarDef => ({ id, group, name, desc, max, cost, grow, fx });
export const STARS: StarDef[] = [
  s('dmg', 'Power', 'White fire', '+30% damage', 500, 1, 1.07, { mul: { dmg: .3 } }),
  s('hp', 'Power', 'Old stone', '+30% health', 500, 1, 1.07, { mul: { hp: .3 } }),
  s('ult', 'Power', 'Great light', '+15% ultimate damage', 200, 3, 1.09, { mul: { ultD: .15 } }),
  s('regen', 'Power', 'Deep spring', '+30% regeneration and hard shell', 200, 2, 1.09, { mul: { regen: .3, defA: .3 } }),
  s('boss', 'Power', 'Kingbreaker', 'Bosses have 2% less health', 20, 5, 1.25, { mul: { bHp: -.02 } }),
  s('split', 'Power', 'Many faces', '+1 split target', 2, 60, 5, { add: { msT: 1 } }),
  s('orb', 'Power', 'Sixth orb', '+1 orb', 1, 80, 1, { add: { orbs: 1 } }),
  s('coins', 'Fortune', 'Golden vein', '+25% coins', 500, 1, 1.075, { mul: { coins: .25 } }),
  s('cash', 'Fortune', 'Silver vein', '+25% cash', 300, 1, 1.08, { mul: { cash: .25 } }),
  s('cheap', 'Fortune', 'Steady hand', 'Workshop costs 2% less', 25, 4, 1.22),
  s('trophy', 'Fortune', 'Trophy hall', '+20% coins from bosses and elites', 50, 3, 1.12, { mul: { trophy: .2 } }),
  s('keep', 'Memory', 'Muscle memory', 'Keep 4% of Workshop levels when you recut', 15, 6, 1.35),
  s('quick', 'Memory', 'Known road', 'Quick start begins 1% deeper', 10, 8, 1.4, { add: { quick: .01 } }),
  s('rush', 'Memory', 'Long stride', 'Rush can skip 1 more wave', 4, 15, 2.2, { add: { rush: 1 } }),
  s('perk', 'Memory', 'Foretold', 'Perks arrive 2% sooner', 15, 5, 1.3, { mul: { perkEvery: -.02 } }),
  s('lab', 'Memory', 'Night shift', 'Research finishes 3% sooner', 20, 5, 1.25),
  s('card', 'Memory', 'Wide hand', '+1 card slot', 2, 40, 5),
  s('bench', 'Memory', 'Spare bench', '+1 lab slot', 2, 40, 5),
];
export const STAR: Record<string, StarDef> = Object.fromEntries(STARS.map(x => [x.id, x]));
export const starCost = (d: StarDef, l: number) => Math.ceil(d.cost * Math.pow(d.grow, l));
export const RECUT_FROM = 150;
export const caratsFor = (coins: number) => coins < 1e6 ? 0 : Math.floor(10 * Math.pow(coins / 2e7, 0.2));

/** A goal in every tier at each of these waves. */
export const ROAD = [10, 20, 30, 50, 75, 100, 150, 200, 250, 300, 400, 500, 600, 750, 1000, 1250, 1500, 2000, 2500, 3000, 4000, 5000];
export const roadCores = (i: number, tier: number) => Math.ceil((1 + i * 0.7 + i * i * 0.12) * (1 + tier * 0.5));
