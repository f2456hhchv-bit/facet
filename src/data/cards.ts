import type { CardDef, Fx } from './types';
const c = (id: string, name: string, desc: string, at: number, coin: number, fx: Fx): CardDef => ({ id, name, desc, at, coin, fx });
/** Values are per level. Cards run from level 1 to 7. */
export const CARDS: CardDef[] = [
  c('dmg', 'Whetstone', '+12% damage per level', 15, 200, { mul: { dmg: .12 } }),
  c('hp', 'Bedrock', '+14% health per level', 15, 200, { mul: { hp: .14 } }),
  c('coin', 'Tithe', '+8% coins per level', 20, 300, { mul: { coins: .08 } }),
  c('aspd', 'Metronome', '+5% attack speed per level', 26, 400, { mul: { aspd: .05 } }),
  c('cash', 'Purse', '+12% cash per level', 32, 500, { mul: { cash: .12 } }),
  c('crit', 'Keen eye', '+2% crit chance per level', 38, 700, { add: { critC: .02 } }),
  c('regen', 'Spring', '+25% regeneration per level', 44, 800, { mul: { regen: .25 } }),
  c('range', 'Spyglass', '+1.5 m range per level', 50, 1000, { add: { range: 1.5 } }),
  c('def', 'Bulwark', '+1.5% damage reduction per level', 58, 1500, { add: { defP: .015 } }),
  c('orb', 'Orrery', '+1 orb, and +6% orb speed per level', 66, 2500, { mul: { orbS: .06 }, add: { orbs: .1429 } }),
  c('ult', 'Lodestar', '+15% ultimate damage per level', 74, 3000, { mul: { ultD: .15 } }),
  c('ultc', 'Hourglass', 'Ultimates recharge 3% faster per level', 82, 4000, { mul: { ultCd: -.03 } }),
  c('boss', 'Giantbane', 'Bosses have 5% less health per level', 90, 5000, { mul: { bHp: -.05 } }),
  c('free', 'Clover', '+2% free upgrade chance per level', 100, 8000, { add: { freeA: .02, freeD: .02, freeU: .02 } }),
  c('bounce', 'Kaleidoscope', '+4% refract chance per level', 115, 12000, { add: { bC: .04 } }),
  c('perk', 'Oracle', 'Perks arrive 4% sooner per level', 130, 18000, { mul: { perkEvery: -.04 } }),
  c('horde', 'Beacon', '+6% more enemies per level', 150, 25000, { mul: { count: .06 } }),
  c('skip', 'Eclipse glass', '+1.5% chance per level to dim the dark', 180, 40000, { add: { skip: .015 } }),
];
export const CARD: Record<string, CardDef> = Object.fromEntries(CARDS.map(x => [x.id, x]));
export const CARD_MAX = 7;
export const cardCost = (d: CardDef, l: number) => Math.round(d.coin * Math.pow(2.6, l - 1));
/** Total best waves needed for each card slot. */
export const CARD_SLOTS = [15, 25, 45, 70, 110, 170, 260];
