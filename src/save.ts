import { UPG } from './data/upgrades'; import { CARD, CARD_MAX } from './data/cards'; import { LAB } from './data/labs'; import { ULT, ULT_MAX, ultCap } from './data/ultimates'; import { TIERS } from './data/tiers'; import { PERK } from './data/perks';
import { MASTERY, MASTERY_MAX } from './data/mastery'; import { RELIC, RELIC_MAX } from './data/relics'; import { RULE } from './data/trials'; import { STAR } from './data/stars';
import { coinCost, type Levels } from './sim/stats'; import type { RunState } from './sim/sim'; import type { AutoSettings } from './sim/autopilot';
export const SAVE_VERSION = 5, KEY = 'facet.save', BACKUP = 'facet.save.bak';
export interface LabJob { id: string; start: number; end: number; repeat: boolean }
export interface UltRank { lv: number; xp: number; br: number; as: 0 | 1 }
export interface Settings { sound: boolean; haptics: boolean; numbers: boolean; motion: boolean; battery: boolean }
export interface Save {
  v: number; coins: number; cores: number; frags: number; best: number[]; tier: number; ws: Levels; cards: Levels; equip: string[];
  ult: Record<string, [number, number, number]>; claimed: Record<string, number[]>; labs: Levels; jobs: LabJob[]; auto: AutoSettings; speed: number; settings: Settings;
  run: RunState | null; savedAt: number; rel: Levels; relEq: string[]; picks: string[][]; shuffles: number; trade: { from: string; opts: string[] } | null; marks: Record<string, number[]>; trial: { day: number; got: number; wins: number };
  uq: Record<string, UltRank>; ultEq: string[]; ms: Levels; stars: Levels; carats: number; recuts: number; since: number[]; earned: number; road: Record<string, number[]>;
  stats: { runs: number; kills: number; time: number; away: number }; seed: number;
}
export const freshSave = (): Save => ({
  v: SAVE_VERSION, coins: 0, cores: 0, frags: 0, best: TIERS.map(() => 0), tier: 0, ws: {}, cards: {}, equip: [], ult: {}, claimed: {}, labs: {}, jobs: [],
  auto: { on: false, atk: 5, def: 5, utl: 3, perks: false, ult: 'auto' }, speed: 1, settings: { sound: true, haptics: true, numbers: true, motion: true, battery: false },
  run: null, savedAt: 0, rel: {}, relEq: [], picks: [], shuffles: 0, trade: null, marks: {}, trial: { day: 0, got: 0, wins: 0 }, uq: {}, ultEq: [], ms: {}, stars: {}, carats: 0, recuts: 0, since: TIERS.map(() => 0), earned: 0, road: {}, stats: { runs: 0, kills: 0, time: 0, away: 0 }, seed: 1 + Math.floor(Math.random() * 1e9),
});
/** Add a step here whenever SAVE_VERSION goes up: MIGRATE[1] turns version 1 into version 2. */
const MIGRATE: Record<number, (s: any) => any> = {
  // v0.06: relic shuffles and trades.
  4: s => ({ ...s, v: 5, shuffles: 0, trade: null }),
  // v0.04: relics, landmarks and trials start empty.
  3: s => ({ ...s, v: 4, rel: {}, relEq: [], picks: [], marks: {}, trial: { day: 0, got: 0, wins: 0 } }),
  // v0.03: ultimates level on their own. Track levels already bought become that ultimate's level.
  2: s => { const uq: any = {}; for (const [k, t] of Object.entries(s.ult ?? {})) { const lv = Math.min(ULT_MAX, Array.isArray(t) ? t.reduce((a: number, b: any) => a + (Number(b) || 0), 0) : 0); uq[k] = { lv, xp: 0, br: Math.max(0, Math.ceil(lv / 10) - 1), as: 0 }; } return { ...s, v: 3, uq, ultEq: Object.keys(uq), run: s.run ? { ...s.run, over: {}, ux: {} } : null }; },
  // v0.02: mastery, recutting and the road. Everything already earned is kept.
  1: s => ({ ...s, v: 2, ms: {}, stars: {}, carats: 0, recuts: 0, since: [...(Array.isArray(s.best) ? s.best : [])], earned: Object.entries(s.ws ?? {}).reduce((a, [k, l]) => { for (let i = 0; UPG[k] && i < Math.min(300, Number(l)); i++) a += coinCost(k, i); return a; }, Number(s.coins) || 0), road: {} }),
};
const num = (x: any, d = 0, lo = 0, hi = 1e300) => (typeof x === 'number' && Number.isFinite(x) ? Math.min(hi, Math.max(lo, x)) : d);
const bool = (x: any, d: boolean) => (typeof x === 'boolean' ? x : d);
const obj = (x: any): any => (x && typeof x === 'object' && !Array.isArray(x) ? x : {});
const levels = (x: any, max: (id: string) => number | undefined): Levels => { const o: Levels = {}; for (const [k, v] of Object.entries(obj(x))) { const m = Object.prototype.hasOwnProperty.call(obj(x), k) ? max(k) : undefined; if (m !== undefined && num(v) >= 1) o[k] = Math.floor(num(v, 0, 0, m)); } return o; };
const upMax = (k: string) => UPG[k]?.max, cardMax = (k: string) => (CARD[k] ? CARD_MAX : undefined), msMax = (k: string) => (MASTERY[k] ? MASTERY_MAX : undefined), starMax = (k: string) => STAR[k]?.max, labMax = (k: string) => LAB[k]?.max;
const relMax = (k: string) => (RELIC[k] ? RELIC_MAX : undefined);
const lists = (x: any): Record<string, number[]> => Object.fromEntries(Object.entries(obj(x)).filter(([, v]) => Array.isArray(v)).map(([k, v]) => [k, (v as any[]).filter(n => Number.isFinite(n))]));
const ults = (x: any) => { const o: Save['ult'] = {}; for (const [k, v] of Object.entries(obj(x))) if (ULT[k] && Array.isArray(v)) o[k] = [0, 1, 2].map(i => Math.floor(num(v[i], 0, 0, ULT[k].tracks[i].max))) as [number, number, number]; return o; };

/** Never trusts what it reads: unknown ids are dropped and bad numbers get safe values. */
export function sanitise(raw: any): Save {
  let s = obj(raw); if (typeof s.v !== 'number') throw new Error('Not a FACET save');
  if (s.v > SAVE_VERSION) throw new Error('This save is from a newer version of the game');
  while (s.v < SAVE_VERSION) { const m = MIGRATE[s.v]; if (!m) throw new Error('This save is too old to read'); s = m(s); }
  const d = freshSave(), a = obj(s.auto), t = obj(s.settings), st = obj(s.stats);
  const cards = levels(s.cards, cardMax), ult = ults(s.ult);
  const uq: Save['uq'] = {};
  for (const k in ult) { const q = obj(obj(s.uq)[k]), br = Math.floor(num(q.br, 0, 0, 5)), lv = Math.floor(num(q.lv, 0, 0, ultCap(br))); uq[k] = { lv, xp: num(q.xp), br, as: q.as === 1 ? 1 : 0 }; if (ult[k][0] + ult[k][1] + ult[k][2] > lv) ult[k] = [0, 0, 0]; }
  const rel = levels(s.rel, relMax), tq = obj(s.trial);
  return {
    rel, relEq: Array.isArray(s.relEq) ? [...new Set<string>(s.relEq)].filter(k => rel[k]) : [], picks: (Array.isArray(s.picks) ? s.picks : []).filter(Array.isArray).map((p: any[]) => p.filter(k => typeof k === 'string' && RELIC[k])).filter((p: any[]) => p.length), shuffles: Math.floor(num(s.shuffles, 0, 0, 40)), trade: s.trade && rel[s.trade.from] && Array.isArray(s.trade.opts) ? { from: s.trade.from, opts: s.trade.opts.filter((k: any) => typeof k === 'string' && RELIC[k] && !rel[k]) } : null, marks: lists(s.marks), trial: { day: num(tq.day), got: Math.floor(num(tq.got, 0, 0, 3)), wins: Math.floor(num(tq.wins)) },
    uq, ultEq: Array.isArray(s.ultEq) ? [...new Set<string>(s.ultEq)].filter(k => ult[k]) : [],
    v: SAVE_VERSION, coins: num(s.coins), cores: Math.floor(num(s.cores)), frags: Math.floor(num(s.frags)), best: TIERS.map((_, i) => Math.floor(num(s.best?.[i], 0, 0, 1e5))), tier: Math.floor(num(s.tier, 0, 0, TIERS.length - 1)),
    ws: levels(s.ws, upMax), cards, equip: Array.isArray(s.equip) ? [...new Set<string>(s.equip)].filter(c => cards[c]) : [], ult,
    claimed: lists(s.claimed),
    labs: levels(s.labs, labMax), jobs: (Array.isArray(s.jobs) ? s.jobs : []).filter((j: any) => LAB[j?.id] && Number.isFinite(j.end) && Number.isFinite(j.start)).slice(0, 5).map((j: any) => ({ id: j.id, start: j.start, end: j.end, repeat: !!j.repeat })),
    auto: { on: bool(a.on, false), atk: num(a.atk, 5, 0, 9), def: num(a.def, 5, 0, 9), utl: num(a.utl, 3, 0, 9), perks: bool(a.perks, false), ult: ['off', 'auto', 'sync'].includes(a.ult) ? a.ult : 'auto' },
    speed: num(s.speed, 1, 1, 5), settings: { sound: bool(t.sound, true), haptics: bool(t.haptics, true), numbers: bool(t.numbers, true), motion: bool(t.motion, true), battery: bool(t.battery, false) },
    run: cleanRun(s.run), savedAt: num(s.savedAt), ms: levels(s.ms, msMax), stars: levels(s.stars, starMax), carats: Math.floor(num(s.carats)), recuts: Math.floor(num(s.recuts)), since: TIERS.map((_, i) => Math.floor(num(s.since?.[i], 0, 0, 1e5))), earned: num(s.earned), road: lists(s.road), stats: { runs: num(st.runs), kills: num(st.kills), time: num(st.time), away: num(st.away) }, seed: num(s.seed, d.seed),
  };
}
const tally = (o: any): Levels => Object.fromEntries(Object.entries(obj(o)).filter(([k, v]) => /^[a-z]{1,12}$/.test(k) && Number.isFinite(v) && (v as number) > 0)) as Levels;
function cleanRun(r: any): RunState | null {
  if (!r || typeof r !== 'object' || !TIERS[r.tier] || !(num(r.wave) >= 1) || !(num(r.hp) > 0)) return null;
  const lo = obj(r.lo), cds: Levels = {}; for (const [k, v] of Object.entries(obj(r.cds))) if (ULT[k]) cds[k] = num(v);
  return {
    tier: r.tier, wave: Math.floor(r.wave), eff: Math.floor(num(r.eff, r.wave, 1)), cash: num(r.cash), coins: num(r.coins), levels: levels(r.levels, upMax), perks: levels(r.perks, k => PERK[k]?.max), nextPerk: num(r.nextPerk, r.wave + 8), hp: num(r.hp), cds, rng: num(r.rng) >>> 0,
    lo: { ws: levels(lo.ws, upMax), cards: levels(lo.cards, cardMax), labs: levels(lo.labs, labMax), ult: ults(lo.ult), asp: Object.fromEntries(Object.entries(obj(lo.asp)).filter(([k, v]) => ULT[k] && Array.isArray(v)).map(([k, v]) => [k, [!!(v as any)[0], !!(v as any)[1]] as [boolean, boolean]])), ms: levels(lo.ms, msMax), stars: levels(lo.stars, starMax), rel: levels(lo.rel, relMax), tr: Array.isArray(lo.tr) ? lo.tr.filter((k: any) => RULE[k]) : [] }, total: num(r.total), time: num(r.time), kills: num(r.kills), startWave: num(r.startWave, 1), skipCoins: num(r.skipCoins), skipAt: num(r.skipAt), bosses: [], lastStand: !!r.lastStand,
    choices: Array.isArray(r.choices) ? r.choices.filter((c: any) => PERK[c]) : [], wall: num(r.wall), streak: num(r.streak), safe: num(r.safe), over: levels(r.over, k => (ULT[k] ? 100 : undefined)), ux: {}, known: Array.isArray(r.known) ? r.known.filter((n: any) => Number.isFinite(n)) : [], phoenix: !!r.phoenix, dealt: tally(r.dealt), took: tally(r.took),
    trial: r.trial && Array.isArray(r.trial.goals) && r.trial.goals.length === 3 ? { ref: num(r.trial.ref, 20, 1), day: num(r.trial.day), goals: r.trial.goals.map((g: any) => num(g, 10, 1)) } : null,
  };
}
export function load(store: Pick<Storage, 'getItem'>): { save: Save; note?: string } {
  for (const k of [KEY, BACKUP]) { try { const t = store.getItem(k); if (t) return { save: sanitise(JSON.parse(t)), note: k === BACKUP ? 'Your save was damaged, so the last backup was used.' : undefined }; } catch { /* try the backup next */ } }
  return { save: freshSave() };
}
let sinceBackup = 0;
export function store(s: Save, st: Pick<Storage, 'getItem' | 'setItem'>): boolean {
  try { const prev = st.getItem(KEY); if (prev && sinceBackup++ % 20 === 0) { try { sanitise(JSON.parse(prev)); st.setItem(BACKUP, prev); } catch { /* never back up a broken save */ } } st.setItem(KEY, JSON.stringify(s)); return true; } catch { return false; }
}
export const exportSave = (s: Save) => 'FACET1.' + btoa(JSON.stringify(s));
export const importSave = (t: string) => { const c = t.trim().replace(/\s+/g, ''); if (!c.startsWith('FACET1.')) throw new Error('That is not a FACET save code'); let j; try { j = JSON.parse(atob(c.slice(7))); } catch { throw new Error('The code is damaged or cut short'); } return sanitise(j); };
