import { ULT } from './ultimates';
/** Which part of the crystal a hit came from, worked out from its colour. Each source owns one. */
export const SOURCE: Record<string, string> = {
  '#a78bfa': 'eclipse', '#7dd3fc': 'arc', '#ff9ec4': 'beam', '#ff8a5c': 'wave', '#c5f26b': 'seekers', '#9db4ff': 'rain',
  '#f5a3ff': 'mines', '#b8fff2': 'orbs', '#ffffff': 'thorns', '#ff9d9d': 'back', '#ffb07a': 'relic', '#ffd9a0': 'relic', '#ffe08a': 'land', '#8fe07a': 'pod',
};
const NAMES: Record<string, string> = { shot: 'Shots', mines: 'Mines', orbs: 'Orbs', thorns: 'Thorns', back: 'Returned hits', relic: 'Relics', land: 'Landmark strikes', burst: 'Bursting enemies', pod: 'Burst pods' };
export const sourceName = (id: string) => NAMES[id] ?? ULT[id]?.name ?? 'Other';
