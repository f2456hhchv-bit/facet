/** Every bonus source (labs, cards, perks, tiers) uses the same shape, so new content is data only. */
export interface Fx { add?: Record<string, number>; mul?: Record<string, number> }
export type Tab = 'atk' | 'def' | 'utl';
export type Fmt = 'n' | 'pct' | 'x' | 'm' | 's' | 'int' | 'ps';
export interface Upgrade {
  id: string; tab: Tab; name: string; desc: string; fmt: Fmt; max: number;
  v: (level: number) => number;
  cash: number; cashG: number; coin: number; coinG: number;
  /** Total best waves (all tiers added) needed to unlock. */
  at: number;
  /** Autopilot value weight. */
  w: number;
}
export interface EnemyDef {
  id: string; name: string; desc: string; hp: number; dmg: number; spd: number; r: number;
  cash: number; coin: number; from: number; weight: number; boss?: boolean; ranged?: number;
}
export interface UltTrack { name: string; v: (l: number) => number; fmt: Fmt; max: number }
export interface UltDef { id: string; name: string; desc: string; colour: string; tracks: [UltTrack, UltTrack, UltTrack] }
export interface FusionDef { id: string; a: string; b: string; name: string; desc: string }
export interface PerkDef { id: string; name: string; desc: string; max: number; trade?: boolean; fx: Fx }
export interface CardDef { id: string; name: string; desc: string; at: number; fx: Fx; coin: number }
export interface LabDef { id: string; name: string; desc: string; max: number; fx: Fx; coin: number; coinG: number; secs: number; secsG: number; at: number }
export interface TierDef { name: string; rule: string; hp: number; dmg: number; coin: number; hue: number; fx?: Fx; /** The hazard that belongs to this place. */ twist?: 'tide' | 'amber' | 'pods'; twistName?: string; bossEvery?: number; elite?: number; bias?: Record<string, number> }
