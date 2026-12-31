import type { TierDef } from './types';
export const TIERS: TierDef[] = [
  { name: 'Undercroft', rule: 'The dark as it always was.', hp: 1, dmg: 1, coin: 1, hue: 262 },
  { name: 'Drowned Nave', rule: 'Every third wave, and with every boss, the tide comes in. Shots lose most of their force past 15 metres, but thorns hit twice as hard. Enemies are 10% faster.', twist: 'tide', twistName: 'The tide', hp: 6, dmg: 3, coin: 1.6, hue: 200, fx: { mul: { eSpd: .1 } } },
  { name: 'Amber Vault', rule: 'Slabs, bosses and some others wear an amber coat that swallows whole shots, however hard they hit. Coated enemies that reach you slow your attacks. Slabs are twice as common.', twist: 'amber', twistName: 'Amber coats', hp: 80, dmg: 11, coin: 2.4, hue: 28, bias: { slab: 2 } },
  { name: 'Green Gallery', rule: 'Pods take root inside your range and heal the enemies around them. Kill one and it bursts, hurting them instead. Lenses and Menders are common.', twist: 'pods', twistName: 'Pods', hp: 3000, dmg: 60, coin: 3.6, hue: 158, bias: { lens: 2.5, mender: 2.5 } },
  { name: 'Red Chapel', rule: 'Bosses arrive every eight waves.', hp: 3e5, dmg: 500, coin: 5.5, hue: 352, bossEvery: 8 },
  { name: 'Pale Observatory', rule: 'One enemy in twenty is an elite.', hp: 1e8, dmg: 8000, coin: 8, hue: 225, elite: .05 },
  { name: 'Violet Crypt', rule: 'Phantoms and Volatiles everywhere.', hp: 1e11, dmg: 2e5, coin: 12, hue: 290, bias: { phantom: 3, volatile: 3 } },
  { name: 'Copper Cloister', rule: '25% more enemies.', hp: 1e15, dmg: 1.5e7, coin: 18, hue: 14, fx: { mul: { count: .25 } } },
  { name: 'Glacier Hall', rule: 'Wards and Anchors lead the way.', hp: 1e20, dmg: 4e9, coin: 27, hue: 188, bias: { ward: 3, anchor: 3 } },
  { name: 'Rose Labyrinth', rule: 'Bosses arrive every six waves.', hp: 1e26, dmg: 2e12, coin: 40, hue: 332, bossEvery: 6 },
  { name: 'Ashen Spire', rule: 'One enemy in eight is an elite.', hp: 1e33, dmg: 3e15, coin: 60, hue: 240, elite: .125 },
  { name: 'The Unlit', rule: 'Faster, thicker, and led by elites.', hp: 1e41, dmg: 2e19, coin: 90, hue: 270, elite: .15, bossEvery: 6, fx: { mul: { eSpd: .15, count: .25 } } },
];
export const TIER_UNLOCK = 100;
