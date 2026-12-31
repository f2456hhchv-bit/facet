import type { Fx } from './types';
import { ULTS } from './ultimates';
export interface RuleDef { id: string; name: string; desc: string; fx?: Fx; bias?: Record<string, number>; elite?: number; bossEvery?: number }
export const RULES: RuleDef[] = [
  { id: 'crit', name: 'Clean cuts only', desc: 'Shots that do not crit barely scratch. Crit chance is 35% higher.', fx: { add: { critC: .35 } } },
  { id: 'fast', name: 'Stampede', desc: 'Enemies move 70% faster.', fx: { mul: { eSpd: .7 } } },
  { id: 'horde', name: 'Overrun', desc: 'Twice as many enemies, with 40% less health.', fx: { mul: { count: 1, eHp: -.4 } } },
  { id: 'kings', name: 'Court of kings', desc: 'A boss every three waves, with half its usual health.', bossEvery: 3, fx: { mul: { bHp: -.5 } } },
  { id: 'dry', name: 'Dry spring', desc: 'No regeneration or lifesteal, but double health.', fx: { mul: { regen: -1, steal: -1, hp: 1 } } },
  { id: 'glass', name: 'Eggshell', desc: 'A fifth of your health, and two and a half times the damage.', fx: { mul: { hp: -.8, dmg: 1.5 } } },
  { id: 'fog', name: 'Fog', desc: 'Range is 40% shorter. Attack speed is 50% higher.', fx: { mul: { range: -.4, aspd: .5 } } },
  { id: 'elite', name: 'Champions', desc: 'One enemy in five is an elite.', elite: .2 },
  { id: 'storm', name: 'Storm season', desc: 'Ultimates recharge three times faster. Shots do half damage.', fx: { mul: { ultCd: -.66, dmg: -.5, ultD: 1 } } },
  { id: 'ghost', name: 'Haunting', desc: 'Phantoms everywhere.', bias: { phantom: 14 } },
  { id: 'fuse', name: 'Powder keg', desc: 'Volatiles everywhere.', bias: { volatile: 12 } },
  { id: 'gun', name: 'Firing line', desc: 'Lenses everywhere.', bias: { lens: 9 } },
];
export const RULE: Record<string, RuleDef> = Object.fromEntries(RULES.map(r => [r.id, r]));
export const TRIAL_FROM = 40, TRIAL_WINS = 4;
export const dayOf = (ms: number) => { const d = new Date(ms); return d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate(); };
/** Everyone gets the same trial on the same date. */
export function trialFor(day: number): { rules: string[]; loan: string } {
  let s = day * 2654435761 >>> 0; const n = (k: number) => { s = Math.imul(s ^ (s >>> 15), 2246822519) >>> 0; s = (s ^ (s >>> 13)) >>> 0; return s % k; };
  const a = n(RULES.length), clash: Record<string, string> = { dry: 'glass', glass: 'dry' }; let b = n(RULES.length); while (b === a || clash[RULES[a].id] === RULES[b].id) b = (b + 1) % RULES.length;
  return { rules: [RULES[a].id, RULES[b].id], loan: ULTS[n(ULTS.length)].id };
}
export const trialGoals = (ref: number) => [0.7, 0.85, 1].map(k => Math.max(5, Math.round(ref * k)));
export const trialCores = (i: number, total: number) => Math.round([4, 7, 12][i] * (1 + total / 250));
