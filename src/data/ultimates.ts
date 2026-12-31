import type { UltDef, FusionDef, Fmt, UltTrack } from './types';
const t = (name: string, v: (l: number) => number, fmt: Fmt, max = 15): UltTrack => ({ name, v, fmt, max });
const cd = (base: number) => t('Recharge', l => base * (1 - 0.035 * l), 's');
const ul = (id: string, name: string, desc: string, colour: string, p: UltTrack, d: UltTrack, c: UltTrack): UltDef => ({ id, name, desc, colour, tracks: [p, d, c] });
export const ULTS: UltDef[] = [
  ul('eclipse', 'Eclipse', 'Drags enemies into one point and crushes them.', '#a78bfa', t('Crush', l => 1.5 + 0.5 * l, 'x', 60), t('Length', l => 7 + 0.5 * l, 's'), cd(45)),
  ul('arc', 'Arc', 'Lightning jumps between enemies.', '#7dd3fc', t('Strike', l => 1.2 + 0.4 * l, 'x', 60), t('Jumps', l => 5 + l, 'int'), cd(32)),
  ul('aurum', 'Aurum', 'Multiplies coins for a short time.', '#fbbf4a', t('Coins', l => 3 + 0.4 * l, 'x', 60), t('Length', l => 12 + 0.8 * l, 's'), cd(60)),
  ul('stasis', 'Stasis', 'Slows everything in range and weakens its blows.', '#8ef0e4', t('Slow', l => 0.45 + 0.025 * l, 'pct'), t('Length', l => 9 + 0.6 * l, 's'), cd(50)),
  ul('beam', 'Beam', 'A sweeping ray. Enemies it touches take half as much damage again.', '#ff9ec4', t('Burn', l => 5 + 1.6 * l, 'x', 60), t('Length', l => 8 + 0.5 * l, 's'), cd(42)),
  ul('wave', 'Shatterwave', 'A ring that damages and throws enemies back.', '#ff8a5c', t('Blast', l => 6 + 2.2 * l, 'x', 60), t('Push', l => 9 + 0.6 * l, 'm'), cd(36)),
  ul('seekers', 'Seekers', 'Homing shards hunt the strongest enemies.', '#c5f26b', t('Impact', l => 7 + 2.4 * l, 'x', 60), t('Shards', l => 6 + l, 'int'), cd(30)),
  ul('bloom', 'Bloom', 'Crystal mines grow around the tower.', '#f5a3ff', t('Blast', l => 7 + 2.4 * l, 'x', 60), t('Mines', l => 8 + l, 'int'), cd(40)),
  ul('rain', 'Prismfall', 'Shards of light fall on your enemies.', '#9db4ff', t('Impact', l => 4 + 1.4 * l, 'x', 60), t('Shards', l => 16 + 2 * l, 'int'), cd(46)),
  ul('echo', 'Echo', 'A second crystal fires alongside yours.', '#f4f1ff', t('Strength', l => 0.8 + 0.12 * l, 'x', 60), t('Length', l => 10 + 0.8 * l, 's'), cd(52)),
];
export const ULT: Record<string, UltDef> = Object.fromEntries(ULTS.map(x => [x.id, x]));
export const FUSIONS: FusionDef[] = [
  { id: 'stormeye', a: 'eclipse', b: 'arc', name: 'Storm Eye', desc: 'Lightning loops through everything trapped in the Eclipse.' },
  { id: 'prism', a: 'stasis', b: 'beam', name: 'Prism', desc: 'The ray splits off every slowed enemy it touches.' },
  { id: 'gilded', a: 'aurum', b: 'wave', name: 'Gilded Wave', desc: 'Every enemy the wave hits drops bonus coins.' },
  { id: 'horizon', a: 'eclipse', b: 'aurum', name: 'Golden Horizon', desc: 'Enemies that die inside the Eclipse pay double again.' },
  { id: 'thunderbirds', a: 'seekers', b: 'arc', name: 'Thunderbirds', desc: 'Seekers burst into lightning on impact.' },
  { id: 'frost', a: 'bloom', b: 'stasis', name: 'Frost Garden', desc: 'Mines blast twice as wide.' },
  { id: 'cataclysm', a: 'rain', b: 'eclipse', name: 'Cataclysm', desc: 'Every falling shard lands in the Eclipse for double damage.' },
  { id: 'twins', a: 'echo', b: 'beam', name: 'Twin Suns', desc: 'A second ray sweeps the other side.' },
  { id: 'swarm', a: 'echo', b: 'seekers', name: 'Swarm', desc: 'Twice as many Seekers launch.' },
  { id: 'chain', a: 'bloom', b: 'wave', name: 'Chain Bloom', desc: 'The wave sets off every mine for triple damage.' },
];
/** Cost in cores to unlock the nth ultimate. */
export const ultUnlockCost = (owned: number) => [10, 25, 50, 90, 150, 230, 330, 450, 600, 800][owned] ?? 1e9;
/** Total best waves needed for each ultimate slot. Four is the most anyone can carry. */
export const ULT_SLOTS = [0, 100, 300, 800];
/** Ultimates level by being used. Every ten levels the next stretch must be opened with cores. */
export const ULT_MAX = 60, ultXpFor = (lv: number) => Math.round(6 + Math.pow(lv, 1.7) * (1.2 + lv * 0.06));
export const ultCap = (br: number) => Math.min(ULT_MAX, 10 * (br + 1)), breakCost = (br: number) => [10, 30, 70, 130, 220][br] ?? 1e9;
/** One aspect can be chosen at level 10. Both work together from level 30. */
export const ASPECT_ONE = 10, ASPECT_BOTH = 30;
export const ASPECTS: Record<string, [[string, string], [string, string]]> = {
  eclipse: [['Event horizon', 'Trapped enemies take 40% more damage from everything.'], ['Collapse', 'It bursts as it closes, for eight times its crush.']],
  arc: [['Fault lines', 'Each strike makes the enemy take 3% more damage.'], ['Long reach', 'Six more jumps.']],
  aurum: [['Open purse', 'Cash is multiplied too.'], ['Lifeblood', 'Each kill restores 0.5% health.']],
  stasis: [['Brittle', 'Slowed enemies take 30% more damage.'], ['Stillness', 'Regeneration is five times faster.']],
  beam: [['Kingsbane', 'Double damage to bosses.'], ['Wide lens', 'The ray is twice as wide.']],
  wave: [['Aftershock', 'A second wave follows at half strength.'], ['Tide', 'Each enemy hit restores 1% health.']],
  seekers: [['Splinter', 'Impacts also hit everything nearby for half.'], ['Relentless', 'Half as many shards again.']],
  bloom: [['Barbed', 'Blasts throw enemies back.'], ['Twin buds', 'Every mine blasts twice.']],
  rain: [['Hammerfall', 'Half as many shards, each three times as strong.'], ['Silver rain', 'Each shard that lands pays cash.']],
  echo: [['Clarity', 'Echo shots do double damage to unhurt enemies and bosses.'], ['Afterimage', 'Casting it grants a shield worth 25% of Health.']],
};
/** Bought with cash. Lasts for one run. */
export const OVER_MAX = 100, overCost = (l: number) => Math.ceil(60 * Math.pow(1.13, l)), overStep = (id: string) => (id === 'aurum' ? 0.02 : id === 'stasis' ? 0.01 : 0.04);
