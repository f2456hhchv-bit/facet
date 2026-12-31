import type { Fx } from './types';
/** Once an upgrade is at its top level, coins buy mastery instead. Each one pushes a build further. */
export interface MasteryDef { desc: string; fx: Fx }
const m = (desc: string, fx: Fx): MasteryDef => ({ desc, fx });
export const MASTERY_MAX = 500;
export const MASTERY: Record<string, MasteryDef> = {
  aspd: m('+0.4% attack speed', { mul: { aspd: .004 } }), critC: m('+1.5% damage', { mul: { dmg: .015 } }), critF: m('+1% crit factor', { mul: { critF: .01 } }),
  range: m('+1% long light', { mul: { dpm: .01 } }), dpm: m('+1.5% long light', { mul: { dpm: .015 } }), msC: m('+1% damage', { mul: { dmg: .01 } }), msT: m('+2% damage', { mul: { dmg: .02 } }),
  rfC: m('+1% surge length', { mul: { rfD: .01 } }), rfD: m('+0.3% attack speed', { mul: { aspd: .003 } }), bC: m('+1% damage', { mul: { dmg: .01 } }), bT: m('+2% ultimate damage', { mul: { ultD: .02 } }),
  scC: m('+1% brilliance factor', { mul: { scM: .01 } }), scM: m('+1.5% brilliance factor', { mul: { scM: .015 } }), rend: m('+1% fracture', { mul: { rend: .01 } }),
  exec: m('+1.5% damage', { mul: { dmg: .015 } }), bossD: m('+2% damage to bosses', { mul: { bossD: .02 } }), first: m('+2% first light', { mul: { first: .02 } }), burst: m('+1% shatter chain', { mul: { burst: .01 } }), radi: m('+2% ultimate damage', { mul: { ultD: .02 } }),
  defP: m('+2% health', { mul: { hp: .02 } }), thorns: m('+1.5% health', { mul: { hp: .015 } }), steal: m('+1% lifesteal', { mul: { steal: .01 } }), knC: m('+1% health', { mul: { hp: .01 } }), knF: m('+0.5% knockback force', { mul: { knF: .005 } }),
  orbs: m('+2% health', { mul: { hp: .02 } }), orbS: m('+0.5% orb speed', { mul: { orbS: .005 } }), orbR: m('+1.5% health', { mul: { hp: .015 } }), shkR: m('+1.5% regeneration', { mul: { regen: .015 } }), shkF: m('+1.5% hard shell', { mul: { defA: .015 } }),
  mineN: m('+2% mine damage', { mul: { mineD: .02 } }), mineD: m('+2.5% mine damage', { mul: { mineD: .025 } }), defy: m('+1.5% health', { mul: { hp: .015 } }), wallH: m('+1.5% wall health', { mul: { wallH: .015 } }), wallR: m('+1% wall health', { mul: { wallH: .01 } }),
  skin: m('+1.5% second skin', { mul: { skin: .015 } }), refl: m('+2% hard shell', { mul: { defA: .02 } }), chill: m('+1.5% health', { mul: { hp: .015 } }),
  int: m('+1% cash', { mul: { cash: .01 } }), freeA: m('+1% damage', { mul: { dmg: .01 } }), freeD: m('+1% health', { mul: { hp: .01 } }), freeU: m('+1% coins', { mul: { coins: .01 } }), pkC: m('+2% regeneration', { mul: { regen: .02 } }), pkA: m('+1% health', { mul: { hp: .01 } }), skip: m('+1% coins', { mul: { coins: .01 } }),
  cashB: m('+1.5% cash', { mul: { cash: .015 } }), coinK: m('+1% coins', { mul: { coins: .01 } }), cashW: m('+2% cash per wave', { mul: { cashW: .02 } }), coinW: m('+2% coins per wave', { mul: { coinW: .02 } }),
  trophy: m('+2% trophy coins', { mul: { trophy: .02 } }), rush: m('+1% coins', { mul: { coins: .01 } }), tempo: m('+1.5% ultimate damage', { mul: { ultD: .015 } }), fourth: m('+1% cash', { mul: { cash: .01 } }), seam: m('+1% coins', { mul: { coins: .01 } }),
};
