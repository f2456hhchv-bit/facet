import type { PerkDef, Fx } from './types';
const p = (id: string, name: string, desc: string, max: number, fx: Fx, trade = false): PerkDef => ({ id, name, desc, max, fx, trade });
export const PERKS: PerkDef[] = [
  p('dmg', 'Sharper light', '+20% damage', 5, { mul: { dmg: .2 } }),
  p('hp', 'Denser core', '+25% health', 5, { mul: { hp: .25 } }),
  p('aspd', 'Quick pulse', '+12% attack speed', 5, { mul: { aspd: .12 } }),
  p('crit', 'Clean cut', '+6% crit chance', 4, { add: { critC: .06 } }),
  p('critF', 'Deep cut', '+0.5 crit factor', 4, { add: { critF: .5 } }),
  p('coins', 'Gilding', '+20% coins', 5, { mul: { coins: .2 } }),
  p('cash', 'Loose change', '+25% cash', 5, { mul: { cash: .25 } }),
  p('regen', 'Slow mend', '+75% regeneration', 5, { mul: { regen: .75 } }),
  p('def', 'Tempered', '+4% damage reduction', 4, { add: { defP: .04 } }),
  p('shell', 'Thick shell', '+30% hard shell', 4, { mul: { defA: .3 } }),
  p('thorn', 'Barbed', '+6% thorns', 4, { add: { thorns: .06 } }),
  p('orb', 'Extra orb', '+1 orb', 2, { add: { orbs: 1 } }),
  p('split', 'Wider split', '+8% split chance and +1 target', 3, { add: { msC: .08, msT: 1 } }),
  p('bounce', 'Refraction', '+10% refract chance and +1 bounce', 3, { add: { bC: .1, bT: 1 } }),
  p('surge', 'Long surge', '+1.5% surge chance', 3, { add: { rfC: .015 } }),
  p('reach', 'Far sight', '+6 m range', 2, { add: { range: 6 } }),
  p('free', 'Windfall', '+8% chance of every free upgrade', 4, { add: { freeA: .08, freeD: .08, freeU: .08 } }),
  p('ultc', 'Restless', 'Ultimates recharge 12% faster', 3, { mul: { ultCd: -.12 } }),
  p('ultd', 'Radiance', '+35% ultimate damage', 3, { mul: { ultD: .35 } }),
  p('perk', 'Foresight', 'Perks arrive 15% sooner', 3, { mul: { perkEvery: -.15 } }),
  p('tGlass', 'Glass cannon', '+80% damage, but −50% health', 1, { mul: { dmg: .8, hp: -.5 } }, true),
  p('tGreed', 'Greed', '+80% coins, but −60% health', 1, { mul: { coins: .8, hp: -.6 } }, true),
  p('tCalm', 'Calm', 'Enemies are 35% slower, but hit 80% harder', 1, { mul: { eSpd: -.35, eDmg: .8 } }, true),
  p('tFrail', 'Brittle dark', 'Enemies have −40% health, but no regeneration or lifesteal', 1, { mul: { eHp: -.4, regen: -1, steal: -1 } }, true),
  p('tPeace', 'Truce', 'Enemies hit 50% softer, but −40% damage', 1, { mul: { eDmg: -.5, dmg: -.4 } }, true),
  p('tBoss', 'Giant slayer', 'Bosses have −60% health, but move 50% faster', 1, { mul: { bHp: -.6, bSpd: .5 } }, true),
  p('tHorde', 'Open the gates', '+40% more enemies, and +25% coins', 1, { mul: { count: .4, coins: .25 } }, true),
  p('tUlt', 'Overload', '+150% ultimate damage, but −30% attack speed', 1, { mul: { ultD: 1.5, aspd: -.3 } }, true),
];
export const PERK: Record<string, PerkDef> = Object.fromEntries(PERKS.map(x => [x.id, x]));
export const PERK_EVERY = 8, PERK_FROM = 20;
