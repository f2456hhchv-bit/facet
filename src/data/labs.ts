import { soft } from './upgrades';
import type { LabDef, Fx } from './types';
const l = (id: string, name: string, desc: string, max: number, fx: Fx, coin: number, coinG: number, secs: number, secsG: number, at: number): LabDef =>
  ({ id, name, desc, max, fx, coin, coinG, secs, secsG, at });
export const LABS: LabDef[] = [
  l('dmg', 'Focus', '+4% damage per level', 200, { mul: { dmg: .04 } }, 150, 1.28, 120, 1.24, 30),
  l('hp', 'Lattice', '+4% health per level', 200, { mul: { hp: .04 } }, 150, 1.28, 120, 1.24, 30),
  l('coins', 'Alchemy', '+4% coins per level', 200, { mul: { coins: .04 } }, 250, 1.3, 180, 1.26, 30),
  l('speed', 'Clockwork', '+0.5 top speed per level', 4, { add: { speed: .5 } }, 600, 3.2, 900, 2.6, 30),
  l('cash', 'Mint', '+5% cash per level', 40, { mul: { cash: .05 } }, 200, 1.28, 150, 1.24, 30),
  l('start', 'Inheritance', '+50 starting cash per level', 40, { add: { start: 50 } }, 300, 1.26, 240, 1.24, 40),
  l('aspd', 'Resonance', '+1.5% attack speed per level', 40, { mul: { aspd: .015 } }, 500, 1.32, 300, 1.26, 45),
  l('regen', 'Growth', '+8% regeneration per level', 40, { mul: { regen: .08 } }, 300, 1.28, 240, 1.24, 45),
  l('crit', 'Facetting', '+0.08 crit factor per level', 40, { add: { critF: .08 } }, 700, 1.32, 420, 1.26, 55),
  l('def', 'Annealing', '+0.4% damage reduction per level', 30, { add: { defP: .004 } }, 900, 1.36, 600, 1.28, 60),
  l('ultD', 'Spectra', '+5% ultimate damage per level', 40, { mul: { ultD: .05 } }, 1200, 1.32, 600, 1.27, 60),
  l('ultC', 'Tempo', 'Ultimates recharge 1% faster per level', 25, { mul: { ultCd: -.01 } }, 2000, 1.4, 900, 1.3, 75),
  l('quick', 'Wayfinding', 'Quick start begins 1% deeper per level', 20, { add: { quick: .01 } }, 4000, 1.45, 1200, 1.32, 90),
  l('range', 'Optics', '+0.4 m range per level', 25, { add: { range: .4 } }, 2500, 1.36, 900, 1.28, 90),
  l('perk', 'Augury', 'Perks arrive 1% sooner per level', 25, { mul: { perkEvery: -.01 } }, 5000, 1.4, 1500, 1.3, 110),
  l('lab', 'Study', 'Research finishes 2% sooner per level', 25, { mul: { labTime: -.02 } }, 3000, 1.38, 1200, 1.28, 80),
];
export const LAB: Record<string, LabDef> = Object.fromEntries(LABS.map(x => [x.id, x]));
export const LAB_SLOTS = [30, 60, 100, 160, 240];
export const labCost = (d: LabDef, lv: number) => Math.round(d.coin * soft(lv, 15, d.coinG, 1.12));
export const labSecs = (d: LabDef, lv: number) => d.secs * soft(lv, 15, d.secsG, 1.035);
