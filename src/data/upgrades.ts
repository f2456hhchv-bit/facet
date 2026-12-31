import type { Upgrade, Tab, Fmt } from './types';
const u = (id: string, tab: Tab, name: string, desc: string, fmt: Fmt, max: number, v: (l: number) => number,
  cash: number, cashG: number, coin: number, coinG: number, at: number, w: number): Upgrade =>
  ({ id, tab, name, desc, fmt, max, v, cash, cashG, coin, coinG, at, w });

/** Fast early growth, then a long steady climb. */
export const soft = (l: number, k: number, early: number, late: number) => Math.pow(early, Math.min(l, k)) * Math.pow(late, Math.max(0, l - k));
/** Every 100 levels of these four is a new cut: a permanent jump of a quarter. */
export const CUT = 100, CUTS = ['dmg', 'hp', 'regen', 'defA'];
const cut = (l: number) => Math.pow(1.25, Math.floor(l / CUT));

export const UPGRADES: Upgrade[] = [
  // Attack
  u('dmg', 'atk', 'Damage', 'Damage of each shot.', 'n', 5000, l => 3 * (1 + 0.28 * l) * soft(l, 60, 1.018, 1.008) * cut(l), 6, 1.075, 12, 1.085, 0, 5),
  u('aspd', 'atk', 'Attack speed', 'Shots per second.', 'ps', 80, l => 1 + 0.06 * l, 9, 1.1, 18, 1.13, 0, 4),
  u('critC', 'atk', 'Crit chance', 'Chance for a shot to crit.', 'pct', 60, l => 0.02 + 0.01 * l, 10, 1.1, 22, 1.13, 0, 2.5),
  u('critF', 'atk', 'Crit factor', 'Damage multiplier on a crit.', 'x', 150, l => 1.5 + 0.08 * l, 10, 1.08, 22, 1.1, 0, 2.5),
  u('range', 'atk', 'Range', 'How far the crystal can see.', 'm', 60, l => 30 + 0.5 * l, 12, 1.1, 25, 1.13, 0, 1),
  u('dpm', 'atk', 'Long light', 'Extra damage for each metre to the target.', 'pct', 100, l => 0.002 * l, 16, 1.09, 40, 1.12, 12, 1.2),
  u('msC', 'atk', 'Split chance', 'Chance to fire at several targets at once.', 'pct', 60, l => 0.01 * l, 20, 1.1, 50, 1.13, 15, 2),
  u('msT', 'atk', 'Split targets', 'Targets hit by a split shot.', 'int', 6, l => 2 + l, 120, 2.1, 300, 2.6, 15, 1.5),
  u('rfC', 'atk', 'Surge chance', 'Chance per shot to fire three times faster for a while.', 'pct', 50, l => 0.004 * l, 30, 1.11, 80, 1.14, 24, 1.8),
  u('rfD', 'atk', 'Surge length', 'How long a surge lasts.', 's', 40, l => 1 + 0.1 * l, 30, 1.11, 80, 1.14, 24, 1),
  u('bC', 'atk', 'Refract chance', 'Chance for a shot to bounce to a nearby enemy.', 'pct', 60, l => 0.01 * l, 40, 1.1, 140, 1.13, 34, 2),
  u('bT', 'atk', 'Refract count', 'How many times a shot can bounce.', 'int', 6, l => 1 + l, 200, 2.1, 700, 2.6, 34, 1.5),
  u('scC', 'atk', 'Brilliance chance', 'Chance for a crit to become brilliant.', 'pct', 50, l => 0.006 * l, 80, 1.11, 500, 1.14, 55, 1.8),
  u('scM', 'atk', 'Brilliance factor', 'Extra multiplier on a brilliant crit.', 'x', 100, l => 1.5 + 0.1 * l, 80, 1.09, 500, 1.12, 55, 1.8),
  u('rend', 'atk', 'Fracture', 'Each hit makes the enemy take this much more damage. Stacks 20 times.', 'pct', 50, l => 0.002 * l, 120, 1.11, 1500, 1.14, 80, 2),
  u('bossD', 'atk', 'Giantcutter', 'Extra damage to bosses.', 'pct', 100, l => 0.03 * l, 200, 1.1, 8000, 1.12, 110, 1.8),
  u('first', 'atk', 'First light', 'Extra damage to enemies that have not been hurt yet.', 'pct', 100, l => 0.05 * l, 260, 1.1, 30000, 1.12, 160, 1.4),
  u('exec', 'atk', 'Mercy', 'Enemies below this share of health shatter at once. Bosses are immune.', 'pct', 50, l => 0.004 * l, 320, 1.12, 120000, 1.14, 220, 1.8),
  u('radi', 'atk', 'Radiance', 'Multiplies ultimate damage.', 'x', 200, l => 1 + 0.015 * l, 400, 1.1, 500000, 1.1, 300, 1.6),
  u('burst', 'atk', 'Shatter chain', 'A dying enemy deals this share of its health to its neighbours.', 'pct', 50, l => 0.006 * l, 600, 1.12, 4e6, 1.14, 450, 2),
  // Defence
  u('hp', 'def', 'Health', 'How much damage the crystal can take.', 'n', 5000, l => 40 * (1 + 0.28 * l) * soft(l, 60, 1.018, 1.008) * cut(l), 6, 1.075, 12, 1.085, 0, 4.5),
  u('regen', 'def', 'Regeneration', 'Health restored each second.', 'n', 5000, l => 0.12 * l * soft(l, 60, 1.03, 1.008) * cut(l), 7, 1.075, 14, 1.09, 0, 2),
  u('defP', 'def', 'Damage reduction', 'Share of each hit that is ignored.', 'pct', 120, l => 0.005 * l, 12, 1.09, 26, 1.11, 0, 2.2),
  u('thorns', 'def', 'Thorns', 'Attackers lose this share of their full health with each hit. A tenth of that for bosses.', 'pct', 60, l => 0.01 * l, 14, 1.1, 30, 1.13, 0, 1.4),
  u('defA', 'def', 'Hard shell', 'Flat damage removed from each hit.', 'n', 5000, l => 0.25 * l * soft(l, 60, 1.025, 1.008) * cut(l), 14, 1.075, 36, 1.09, 12, 1.4),
  u('steal', 'def', 'Lifesteal', 'Share of shot damage returned as health.', 'pct', 50, l => 0.001 * l, 30, 1.11, 90, 1.14, 18, 1.2),
  u('knC', 'def', 'Knockback chance', 'Chance for a shot to push the enemy away.', 'pct', 50, l => 0.01 * l, 24, 1.1, 70, 1.13, 22, 1.4),
  u('knF', 'def', 'Knockback force', 'How far enemies are pushed.', 'm', 30, l => 2 + 0.15 * l, 24, 1.1, 70, 1.13, 22, 0.8),
  u('orbs', 'def', 'Orbs', 'Glass orbs circle the crystal and tear away up to a third of an enemy’s health. Stronger with your Damage.', 'int', 5, l => l, 250, 2.6, 900, 3.4, 28, 3),
  u('orbS', 'def', 'Orb speed', 'How fast orbs circle.', 'x', 30, l => 1 + 0.08 * l, 40, 1.12, 160, 1.15, 28, 1),
  u('orbR', 'def', 'Orb distance', 'How far out orbs circle, as a share of your range.', 'pct', 50, l => 0.5 + 0.009 * l, 40, 1.1, 160, 1.13, 28, 2),
  u('shkR', 'def', 'Pulse size', 'A ring of force pushes enemies back. Zero means no pulse.', 'm', 30, l => l ? 14 + 0.7 * l : 0, 60, 1.12, 260, 1.15, 38, 1.5),
  u('shkF', 'def', 'Pulse delay', 'Time between pulses.', 's', 40, l => 14 - 0.2 * l, 60, 1.12, 260, 1.15, 38, 1),
  u('mineN', 'def', 'Mine rate', 'Glass mines grown each minute.', 'int', 40, l => l, 50, 1.11, 240, 1.14, 45, 1.2),
  u('mineD', 'def', 'Mine damage', 'Mine blast, as a multiple of Damage.', 'x', 80, l => 3 + 0.4 * l, 50, 1.1, 240, 1.13, 45, 1.2),
  u('defy', 'def', 'Defy death', 'Chance to survive a killing hit.', 'pct', 50, l => 0.01 * l, 110, 1.12, 900, 1.15, 60, 1.2),
  u('wallH', 'def', 'Wall health', 'A glass wall takes hits first. Shown as a share of Health.', 'pct', 60, l => 0.03 * l, 150, 1.12, 2500, 1.15, 90, 2),
  u('wallR', 'def', 'Wall regrowth', 'Time for a broken wall to regrow.', 's', 50, l => 90 - 1.4 * l, 150, 1.12, 2500, 1.15, 90, 1),
  u('skin', 'def', 'Second skin', 'A shield worth this share of Health, renewed each wave.', 'pct', 80, l => 0.01 * l, 220, 1.11, 15000, 1.13, 130, 2),
  u('refl', 'def', 'Mirror face', 'Chance to send a focused bolt back where it came from.', 'pct', 50, l => 0.012 * l, 260, 1.12, 60000, 1.14, 190, 1.3),
  u('chill', 'def', 'Cold glass', 'Enemies close to the crystal hit this much softer.', 'pct', 50, l => 0.006 * l, 340, 1.12, 250000, 1.14, 260, 2),
  // Utility
  u('cashB', 'utl', 'Cash bonus', 'Multiplies cash from kills.', 'x', 1000, l => 1 + 0.03 * l, 8, 1.09, 16, 1.11, 0, 2.5),
  u('coinK', 'utl', 'Coins per kill', 'Multiplies coins from kills.', 'x', 1000, l => 1 + 0.03 * l, 10, 1.1, 18, 1.1, 0, 2.5),
  u('cashW', 'utl', 'Cash per wave', 'Cash paid at the end of each wave.', 'n', 1000, l => 2 * l * soft(l, 150, 1.015, 1.006), 12, 1.09, 24, 1.1, 8, 1.8),
  u('coinW', 'utl', 'Coins per wave', 'Coins paid at the end of each wave.', 'n', 1000, l => 1 * l * soft(l, 150, 1.02, 1.006), 14, 1.1, 28, 1.1, 8, 1.8),
  u('int', 'utl', 'Interest', 'Interest on unspent cash each wave. The payout has a limit that grows with waves.', 'pct', 30, l => 0.004 * l, 40, 1.13, 150, 1.16, 20, 0.8),
  u('freeA', 'utl', 'Free attack', 'Chance each wave for a free attack upgrade.', 'pct', 50, l => 0.01 * l, 40, 1.11, 180, 1.14, 26, 1.5),
  u('freeD', 'utl', 'Free defence', 'Chance each wave for a free defence upgrade.', 'pct', 50, l => 0.01 * l, 40, 1.11, 180, 1.14, 26, 1.5),
  u('freeU', 'utl', 'Free utility', 'Chance each wave for a free utility upgrade.', 'pct', 50, l => 0.01 * l, 40, 1.11, 180, 1.14, 26, 0.9),
  u('pkC', 'utl', 'Mend chance', 'Chance each wave for light to mend the crystal.', 'pct', 60, l => 0.01 * l, 60, 1.11, 300, 1.14, 42, 1.2),
  u('pkA', 'utl', 'Mend amount', 'Share of health restored by a mend.', 'pct', 40, l => 0.1 + 0.01 * l, 60, 1.11, 300, 1.14, 42, 1),
  u('skip', 'utl', 'Dim the dark', 'Chance each wave that enemies do not grow stronger.', 'pct', 40, l => 0.004 * l, 150, 1.13, 2000, 1.16, 75, 2),
  u('trophy', 'utl', 'Trophies', 'Multiplies coins from bosses, elites and Gilded.', 'x', 200, l => 1 + 0.04 * l, 200, 1.1, 10000, 1.11, 120, 1.6),
  u('rush', 'utl', 'Momentum', 'How many waves a Rush can skip at once.', 'int', 5, l => 3 + l, 2000, 3, 60000, 5, 140, 1.4),
  u('fourth', 'utl', 'Fourth option', 'Chance for a perk choice to offer four.', 'pct', 50, l => 0.02 * l, 260, 1.12, 80000, 1.14, 200, 0.6),
  u('tempo', 'utl', 'Quick burn', 'Ultimates recharge this much sooner.', 'pct', 50, l => 0.006 * l, 400, 1.12, 400000, 1.14, 280, 1.6),
  u('seam', 'utl', 'Core seam', 'Chance for a repeat boss win to give an extra fragment.', 'pct', 50, l => 0.02 * l, 500, 1.12, 2e6, 1.14, 400, 0.8),
];
export const ENDLESS = new Set(['dmg', 'hp', 'regen', 'defA']);
export const UPG: Record<string, Upgrade> = Object.fromEntries(UPGRADES.map(x => [x.id, x]));
