import type { Fx } from './types';
/** Relics change how a run plays. n is the number shown at rank r, from 1 to 5. */
export interface RelicDef { id: string; kind: 'Attack' | 'Defence' | 'Fortune' | 'Ultimate'; name: string; desc: (n: number) => string; n: (r: number) => number; fx?: (r: number) => Fx }
const c = (id: string, kind: RelicDef['kind'], name: string, n: (r: number) => number, desc: (n: number) => string, fx?: RelicDef['fx']): RelicDef => ({ id, kind, name, n, desc, fx });
export const RELIC_MAX = 5;
export const RELICS: RelicDef[] = [
  c('tenth', 'Attack', 'Tenth bell', r => 3 + r, n => `Every tenth shot deals ${n} times the damage.`),
  c('prism', 'Attack', 'Growing light', r => 10 + 5 * r, n => `Shots gain ${n}% damage each time they refract.`),
  c('hunt', 'Attack', 'Hunter’s tally', r => 0.5 + 0.5 * r, n => `Each kill adds ${n}% damage until the wave ends, up to 30 kills.`),
  c('far', 'Attack', 'Long lens', r => 20 + 8 * r, n => `Enemies in the outer third of your range take ${n}% more damage.`),
  c('near', 'Attack', 'Hearthstone', r => 35 + 15 * r, n => `Enemies within 14 m take ${n}% more damage.`),
  c('ember', 'Attack', 'Ember ring', r => 2 + r, n => `Orbs explode on touch for ${n} times your damage.`),
  c('ram', 'Attack', 'Battering ram', r => 1 + r, n => `Knocking an enemy back deals ${n} times your damage.`),
  c('regrow', 'Attack', 'Perennial', r => 30 + 10 * r, n => `Mines have a ${n}% chance to regrow after blasting.`),
  c('calm', 'Attack', 'Steady flame', r => 3 + r, n => `Attack speed climbs ${n}% each second you go unhurt, up to ten seconds.`),
  c('cannon', 'Attack', 'Cracked heart', r => 60 + 15 * r, n => `${n}% more damage, but half the health.`, r => ({ mul: { dmg: .6 + .15 * r, hp: -.5 } })),
  c('phoenix', 'Defence', 'Phoenix glass', r => 30 + 10 * r, n => `Once a run, a killing blow leaves you at ${n}% health instead.`),
  c('spill', 'Defence', 'Brimming cup', r => 15 + 10 * r, n => `Healing past full becomes a shield, up to ${n}% of health.`),
  c('moss', 'Defence', 'Old moss', r => 2 + r, n => `You take ${n}% less damage for every ten waves survived in a run, up to 40%.`),
  c('spite', 'Defence', 'Spite', r => 10 + 10 * r, n => `When hit, everything within 14 m takes ${n} times the blow.`),
  c('barb', 'Defence', 'Crown of barbs', r => 1 + r, n => `Thorns can crit, for ${n} times more.`),
  c('proud', 'Fortune', 'Unbroken', r => 20 + 10 * r, n => `${n}% more coins while your health is full.`),
  c('dice', 'Fortune', 'Loaded dice', r => 20 + 20 * r, n => `One kill in a hundred pays ${n} times the coins.`),
  c('gild', 'Fortune', 'Gilder’s mark', r => 2 + r, n => `Gilded enemies appear ${n} times as often.`),
  c('conduct', 'Ultimate', 'Conductor', r => 20 + 10 * r, n => `Casting an ultimate gives ${n}% attack speed for eight seconds.`),
  c('again', 'Ultimate', 'Second verse', r => 8 + 4 * r, n => `${n}% chance that an ultimate is ready again at once.`),
  c('reap', 'Ultimate', 'Reaper’s clock', r => 0.04 + 0.02 * r, n => `Each kill cuts every recharge by ${n.toFixed(2)} seconds.`),
  c('bond', 'Ultimate', 'Binding thread', r => 25 + 10 * r, n => `${n}% more ultimate damage while a fusion is active.`),
  c('lone', 'Ultimate', 'Lone star', r => 50 + 25 * r, n => `Carry only one ultimate and it is ${n}% stronger.`),
  c('trophy', 'Ultimate', 'Kingfall', r => 40 + 12 * r, n => `Killing a boss removes ${n}% of every recharge.`),
];
export const RELIC: Record<string, RelicDef> = Object.fromEntries(RELICS.map(x => [x.id, x]));
/** Total best waves for each relic slot. */
export const RELIC_SLOTS = [0, 200, 600];

/** Owned relics can be traded for another at the same rank from here. */
export const TRADE_FROM = 100;

export const isMark = (w: number) => w === 50 || w === 100 || w === 250 || (w >= 500 && w % 500 === 0);
export const markBoss = (w: number) => (w === 50 ? 'cantor' : w === 100 ? 'twin' : w === 250 ? 'eater' : w % 1000 === 0 ? 'king' : 'minster');
export const nextMark = (w: number) => { for (let i = w + 1; ; i++) if (isMark(i)) return i; };
