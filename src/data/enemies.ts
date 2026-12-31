import type { EnemyDef } from './types';
const e = (id: string, name: string, desc: string, hp: number, dmg: number, spd: number, r: number, cash: number, coin: number, from: number, weight: number, x: Partial<EnemyDef> = {}): EnemyDef =>
  ({ id, name, desc, hp, dmg, spd, r, cash, coin, from, weight, ...x });
export const ENEMIES: EnemyDef[] = [
  e('shard', 'Shard', 'Walks straight in.', 1, 1, 6, 1.5, 1, 1, 1, 10),
  e('splinter', 'Splinter', 'Fast and fragile.', 0.6, 0.8, 12, 1.2, 1.2, 1.2, 4, 4),
  e('slab', 'Slab', 'Slow, with a lot of health.', 5, 2, 3.4, 2.3, 3, 3, 7, 2.2),
  e('lens', 'Lens', 'Stops at a distance and fires focused light.', 1.4, 0.8, 6, 1.6, 2, 2, 12, 2, { ranged: 22 }),
  e('cluster', 'Cluster', 'Breaks into four motes.', 2, 1.2, 4.6, 2, 1.5, 1.5, 17, 1.6),
  e('volatile', 'Volatile', 'Explodes on contact for heavy damage.', 1.2, 5, 7.5, 1.6, 2, 2, 23, 1.2),
  e('ward', 'Ward', 'Halves damage to enemies near it.', 3, 1, 4.6, 1.9, 3, 3, 28, 0.9),
  e('phantom', 'Phantom', 'Blinks closer every few seconds.', 1.3, 1.4, 5, 1.6, 2, 2, 33, 1.2),
  e('mender', 'Mender', 'Heals the enemies around it.', 2, 0.8, 4.6, 1.7, 3, 3, 38, 0.8),
  e('leech', 'Leech', 'Heals itself by a quarter each time it hits you.', 3, 1.4, 5.5, 1.8, 2.5, 2.5, 44, 1),
  e('anchor', 'Anchor', 'Cannot be pushed, pulled or slowed.', 6, 2.4, 3.6, 2.2, 4, 4, 52, 0.8),
  e('gilded', 'Gilded', 'Rare. Worth ten times the coins if you catch it before it leaves.', 2.5, 0, 9, 1.6, 5, 10, 6, 0.35),
  e('mote', 'Mote', 'A fragment of a Cluster.', 0.35, 0.4, 7, 0.9, 0.3, 0.3, 999, 0),
  e('pod', 'Pod', 'Green Gallery only. Roots inside your range and heals everything near it. Kill it and it bursts, hurting them instead. You can tap one to aim at it.', 3, 0, 0, 2, 3, 3, 999, 0),
  e('monolith', 'Monolith', 'Four armour plates each soften the damage it takes.', 22, 5, 2.7, 4.2, 20, 20, 999, 0, { boss: true }),
  e('hive', 'Hive', 'Sheds Splinters as it walks.', 20, 4, 2.7, 4, 20, 20, 999, 0, { boss: true }),
  e('comet', 'Comet', 'Slow, then suddenly very fast.', 17, 6, 2.4, 3.6, 20, 20, 999, 0, { boss: true }),
  e('mirror', 'Mirror', 'Turns away all shots for two seconds in every six.', 16, 5, 3, 3.8, 20, 20, 999, 0, { boss: true }),
  e('heart', 'Void Heart', 'Its presence slows your attack speed by a third.', 26, 6, 2.6, 4.4, 24, 24, 999, 0, { boss: true }),
  e('cantor', 'The Cantor', 'Landmark, wave 50. Falls silent twice. Break its three seals in time, or it calls a ring of enemies.', 26, 5, 2.6, 4.6, 40, 40, 999, 0, { boss: true }),
  e('twin', 'The Twins', 'Landmark, wave 100. Tap one to focus it. Kill one alone and the other goes berserk, so bring both down together.', 17, 5, 2.8, 3.8, 24, 24, 999, 0, { boss: true }),
  e('eater', 'The Lantern Eater', 'Landmark, wave 250. Steals light from your ultimates. Catch the lights before they reach it.', 32, 6, 2.6, 4.8, 50, 50, 999, 0, { boss: true }),
  e('minster', 'The Walking Minster', 'Landmark, wave 500 and beyond. Regrows its stone. Strike the keystone when it glows to stop it.', 34, 7, 2.2, 5.4, 60, 60, 999, 0, { boss: true }),
  e('king', 'The Unlit King', 'Landmark, every thousandth wave. Everything the others can do.', 42, 8, 2.4, 5.4, 90, 90, 999, 0, { boss: true }),
];
export const ENEMY: Record<string, EnemyDef> = Object.fromEntries(ENEMIES.map(x => [x.id, x]));
export const BOSS_ORDER = ['monolith', 'hive', 'comet', 'mirror', 'heart'];
