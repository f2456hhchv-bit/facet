import { describe, it, expect } from 'vitest';
import { Sim, newRun } from '../src/sim/sim'; import { Away, AWAY_RATE } from '../src/sim/away'; import { computeStats } from '../src/sim/stats'; import { Game } from '../src/game';
import { freshSave, sanitise, load, store, exportSave, importSave, KEY, BACKUP } from '../src/save'; import { UPGRADES } from '../src/data/upgrades'; import { PERKS } from '../src/data/perks'; import { CARDS } from '../src/data/cards'; import { LABS } from '../src/data/labs'; import { FUSIONS, ULTS } from '../src/data/ultimates'; import { ENEMIES } from '../src/data/enemies';
import { RELICS, isMark, markBoss } from '../src/data/relics'; import { RULES, trialFor } from '../src/data/trials';
import { MASTERY } from '../src/data/mastery'; import { STARS } from '../src/data/stars'; import { waveHp, waveDmg, waveCoin } from '../src/sim/sim'; import { months } from '../tools/long';
import { career } from '../tools/bot'; import type { AutoSettings } from '../src/sim/autopilot';
const auto = (): AutoSettings => ({ on: true, atk: 5, def: 5, utl: 3, perks: true, ult: 'auto' }), lo = () => ({ ws: {}, cards: {}, labs: {}, ult: {} as any });
const mem = () => { const m: Record<string, string> = {}; return { m, getItem: (k: string) => m[k] ?? null, setItem: (k: string, v: string) => { m[k] = v; } }; };
const strong = () => { const l = lo(); for (const u of UPGRADES) l.ws[u.id as never] = Math.min(u.max, 25) as never; for (const u of ULTS) l.ult[u.id] = [3, 3, 3]; return l; };

describe('content', () => {
  it('has unique ids and every bonus points at a real stat', () => {
    for (const l of [UPGRADES, PERKS, CARDS, LABS, ULTS, FUSIONS, ENEMIES]) expect(new Set(l.map(x => x.id)).size).toBe(l.length);
    const s = computeStats(lo(), {}, {}, 0);
    for (const x of [...PERKS, ...CARDS, ...LABS, ...STARS.map(x => ({ name: x.name, fx: x.fx ?? {} })), ...Object.entries(MASTERY).map(([name, m]) => ({ name, fx: m.fx }))]) for (const k of [...Object.keys(x.fx.add ?? {}), ...Object.keys(x.fx.mul ?? {})]) expect(s, `${x.name}: ${k}`).toHaveProperty(k);
  });
  it('every upgrade changes its stat, and stays finite at the top level', () => { for (const u of UPGRADES) { expect(u.v(u.max)).not.toBe(u.v(0)); expect(Number.isFinite(u.v(u.max))).toBe(true); } });
});
describe('simulation', () => {
  it('is repeatable from the same seed', () => { const go = () => { const s = new Sim(newRun(0, lo(), 0, 42), auto(), true); while (!s.dead) s.step(); return [s.run.wave, s.run.coins, s.run.kills]; }; expect(go()).toEqual(go()); });
  it('refuses purchases that are locked or too dear', () => { const s = new Sim(newRun(0, lo(), 0, 1), { ...auto(), on: false }, true); s.run.cash = 0; expect(s.buy('dmg')).toBe(false); s.run.cash = 1e9; expect(s.buy('rend')).toBe(false); expect(s.buy('dmg')).toBe(true); });
  it('triggers every fusion and keeps all numbers finite', () => {
    const seen = new Set<string>();
    for (const f of FUSIONS) { const s = new Sim(newRun(0, strong(), 500, 9, 30), { ...auto(), ult: 'off' }, true); for (let i = 0; i < 240; i++) s.step(); s.cast(f.a); s.cast(f.b); for (let i = 0; i < 90 && !s.dead; i++) { s.step(); for (const x of s.fused) seen.add(x); } expect(Number.isFinite(s.run.coins + s.run.cash + s.run.hp)).toBe(true); for (const e of s.enemies) expect(Number.isFinite(e.x + e.y + e.hp)).toBe(true); }
    expect([...seen].sort()).toEqual(FUSIONS.map(f => f.id).sort());
  });
  it('every enemy and boss can appear and be fought in every tier', () => { for (let t = 0; t < 12; t++) { const s = new Sim(newRun(t, strong(), 500, t + 1, 60), auto(), true); for (const e of ENEMIES) s.spawn(e, true); for (let i = 0; i < 300 && !s.dead; i++) s.step(); expect(Number.isFinite(s.run.hp)).toBe(true); } });
  it('perk choices run in order and never repeat past the limit', () => { const s = new Sim(newRun(0, strong(), 500, 3, 60), { ...auto(), perks: false }, true); let n = 0; while (s.run.choices.length && n++ < 50) s.takePerk(s.run.choices[0]); expect(n).toBeGreaterThan(3); expect(n).toBeLessThan(20); for (const p of PERKS) expect(s.run.perks[p.id] ?? 0).toBeLessThanOrEqual(p.max); });
});
describe('closed-app runs', () => {
  const run = (h: number) => { const a = new Away(newRun(0, strong(), 60, 5), auto(), h * 3600, 1); while (!a.work(50)); return a.result(); };
  it('climbs, holds at the wall, and the wall really is where the run dies', () => { const r = run(8); expect(r.held).toBe(true); expect(r.to).toBeGreaterThan(r.from); const s = new Sim(JSON.parse(JSON.stringify(r.run)), auto(), true); while (!s.dead) s.step(); expect(s.run.wave - r.to).toBeLessThanOrEqual(12); });
  it('pays about a tenth of live coins', () => { const s = new Sim(newRun(0, strong(), 60, 5), auto(), true); while (s.run.time < 300 && !s.dead) s.step(); const a = new Away(newRun(0, strong(), 60, 5), auto(), 300, 1); while (!a.work(50)); expect(a.result().coins / (s.run.coins * AWAY_RATE)).toBeCloseTo(1, 0); });
  it('pays more for longer, without extra cash or waves once it holds', () => { const a = run(8), b = run(16); expect(b.coins).toBeGreaterThan(a.coins * 1.5); expect(b.to).toBe(a.to); expect(b.run.cash).toBe(a.run.cash); });
  it('works through the game: leave, return, last stand, death', () => {
    let t = 1e12; const st = mem(), g = new Game(freshSave(), st, () => t); g.start(false); g.tick(0.1); g.leave(); t += 8 * 3600e3;
    const g2 = new Game(load(st).save, st, () => t); g2.comeBack(); expect(g2.mode).toBe('away'); while (g2.mode === 'away') g2.workAway(50); expect(g2.mode).toBe('return'); const c = g2.save.coins; expect(c).toBeGreaterThan(0);
    const g3 = new Game(load(st).save, st, () => t); g3.comeBack(); expect(g3.save.coins).toBe(c); // reloading must not pay twice
    g2.resumeAfterAway(); expect(g2.sim!.run.lastStand).toBe(true); let n = 0; while (g2.mode === 'run' && n++ < 1e5) g2.tick(0.1); expect(g2.mode).toBe('dead'); expect(g2.save.run).toBeNull();
  });
  it('ignores a clock that went backwards', () => { let t = 1e12; const st = mem(), g = new Game(freshSave(), st, () => t); g.start(false); g.leave(); t -= 1e9; const g2 = new Game(load(st).save, st, () => t); g2.comeBack(); expect(g2.mode).toBe('run'); });
});
describe('saves', () => {
  it('round-trips through the export code', () => { const s = freshSave(); s.coins = 123; s.ws.dmg = 7; expect(importSave(exportSave(s))).toEqual(s); });
  it('repairs nonsense instead of crashing', () => { const s = sanitise({ v: 1, coins: 'lots', cores: -5, best: [NaN, 12], ws: { dmg: 1e9, fake: 3, __proto__: { x: 1 } }, ult: { arc: ['a', 99, 2], no: 1 }, jobs: [{ id: 'x' }, null], run: { tier: 99 }, auto: { ult: 'boom' } }); expect(s.coins).toBe(0); expect(s.cores).toBe(0); expect(s.ws).toEqual({ dmg: 5000 }); expect(s.ult).toEqual({ arc: [0, 15, 2] }); expect(s.run).toBeNull(); expect(s.auto.ult).toBe('auto'); });
  it('falls back to the backup when the save is corrupt', () => { const st = mem(), s = freshSave(); s.coins = 50; st.m[KEY] = '{"v":1,"coi'; st.m[BACKUP] = JSON.stringify(s); const r = load(st); expect(r.save.coins).toBe(50); expect(r.note).toBeTruthy(); });
  it('survives storage that is full or blocked', () => { expect(store(freshSave(), { getItem: () => null, setItem: () => { throw new Error('full'); } })).toBe(false); });
  it('rejects bad codes and newer saves', () => { expect(() => importSave('hello')).toThrow(); expect(() => importSave('FACET1.%%%')).toThrow(); expect(() => sanitise({ v: 99 })).toThrow(/newer/); });
});
describe('progression', () => {
  it('labs finish while closed and repeat only when asked', () => { let t = 1e12; const g = new Game(freshSave(), mem(), () => t); g.save.best[0] = 60; g.save.coins = 1e6; g.startLab('dmg'); g.startLab('hp'); g.save.jobs[1].repeat = true; t += 3600e3; g.tickLabs(); expect(g.save.labs.dmg).toBe(1); expect(g.save.labs.hp).toBeGreaterThan(3); });
  it('pays a first boss win once', () => { const g = new Game(freshSave(), mem()); g.start(false); g.sim!.onBoss!(10); g.sim!.onBoss!(10); expect(g.save.cores).toBe(1); expect(g.save.frags).toBe(1); });
  it('keeps the pace: roughly 9, 15, 30, 40, 50', () => { const med = (a: number[]) => a.sort((x, y) => x - y)[Math.floor(a.length / 2)], c = [1, 2, 3, 4, 5, 6, 7].map(s => career(s, 6).out.map(o => o.w)), m = [0, 1, 2, 3, 4, 5].map(i => med(c.map(x => x[i]))); console.log('median waves', m.join(', ')); expect(m[0]).toBeGreaterThanOrEqual(6); expect(m[0]).toBeLessThanOrEqual(11); expect(m[1]).toBeGreaterThanOrEqual(11); expect(m[2]).toBeGreaterThanOrEqual(18); expect(m[4]).toBeGreaterThanOrEqual(34); expect(m[5]).toBeGreaterThanOrEqual(44); expect(m[5]).toBeLessThanOrEqual(65); });
});

describe('the long game', () => {
  it('upgrades a v0.01 save without losing anything', () => { const old: any = { v: 1, coins: 500, cores: 4, frags: 2, best: [64, 0], tier: 0, ws: { dmg: 40, aspd: 12 }, cards: { dmg: 2 }, equip: ['dmg'], ult: { arc: [1, 2, 0], wave: [0, 0, 0] }, claimed: { 0: [10, 20] }, labs: { dmg: 3 }, jobs: [], auto: {}, speed: 2, settings: {}, run: null, savedAt: 5, stats: { runs: 9 } }; const s = sanitise(old); expect(s.v).toBe(5); expect(s.uq.arc.lv).toBe(3); expect(s.ultEq).toEqual(['arc', 'wave']); expect(s.coins).toBe(500); expect(s.ws).toEqual({ dmg: 40, aspd: 12 }); expect(s.best[0]).toBe(64); expect(s.since[0]).toBe(64); expect(s.ult.arc).toEqual([1, 2, 0]); expect(s.labs.dmg).toBe(3); expect(s.earned).toBeGreaterThan(500); });
  it('enemies always get harder and stay finite to wave 10,000', () => { let a = 0; for (let w = 1; w <= 10000; w++) { const h = waveHp(w); expect(h).toBeGreaterThan(a); a = h; } for (const f of [waveHp, waveDmg, waveCoin]) expect(Number.isFinite(f(10000) * 1e41)).toBe(true); });
  it('a lab finishing while closed does not cancel away coins', () => { let t = 1e12; const st = mem(), g = new Game(freshSave(), st, () => t); g.save.best[0] = 60; g.save.coins = 1e4; g.startLab('dmg'); g.start(false); g.leave(); t += 3600e3; const g2 = new Game(load(st).save, st, () => t); g2.comeBack(); expect(g2.save.labs.dmg).toBe(1); expect(g2.mode).toBe('away'); });
  it('recutting takes the Workshop and leaves the rest', () => { const g = new Game(freshSave(), mem()), s = g.save; s.best[0] = 200; s.since[0] = 200; s.earned = 1e9; s.coins = 77; s.ws = { dmg: 100 }; s.cards = { dmg: 3 }; s.cores = 9; s.stars = { keep: 5 }; const n = g.recutGain; expect(g.recut()).toBe(n); expect(s.carats).toBe(n); expect(s.coins).toBe(0); expect(s.ws).toEqual({ dmg: 20 }); expect(s.cards.dmg).toBe(3); expect(s.cores).toBe(9); expect(s.best[0]).toBe(200); expect(g.quickWave()).toBe(0); expect(g.recut()).toBe(0); });
  it('the Workshop is shut during a run and open after it', () => { const g = new Game(freshSave(), mem()), s = g.save; s.coins = 1e6; s.carats = 50; g.start(false); expect(g.buyWs('dmg')).toBe(0); expect(g.spendAll()).toBe(0); expect(g.buyStar('dmg')).toBe(0); expect(s.coins).toBe(1e6); g.endRun(); expect(g.buyWs('dmg')).toBe(1); g.toHome(); expect(g.buyWs('dmg')).toBe(1); });
  it('road rewards pay once', () => { const g = new Game(freshSave(), mem()); g.save.best[0] = 55; expect(g.roadWaiting().length).toBe(4); const n = g.claimRoad(); expect(n).toBeGreaterThan(0); expect(g.claimRoad()).toBe(0); expect(g.save.cores).toBe(n); });
  it('mastery opens only at the top level', () => { const g = new Game(freshSave(), mem()), s = g.save; s.coins = 1e30; s.ws.aspd = 79; expect(g.buyMastery('aspd')).toBe(0); s.ws.aspd = 80; expect(g.buyMastery('aspd', 3)).toBe(3); });
  it('rush skips easy waves and never skips an unbeaten boss', () => { const l = strong(); for (const k in l.ws) (l.ws as any)[k] = UPGRADES.find(u => u.id === k)!.max > 200 ? 150 : 40; const s = new Sim(newRun(0, l, 200, 4), auto(), true); const seen: number[] = []; s.onWave = w => seen.push(w); while (s.run.wave < 60 && !s.dead) s.step(); expect(seen.length).toBeLessThan(45); for (const b of [10, 20, 30, 40, 50]) expect(seen).toContain(b); });
  it('two weeks of play lands in the planned range', () => { const o = months(14, false, 2), at = (d: number) => o.find(x => x.day === d)!.best[0]; console.log('day 3, 7, 14:', at(3), at(7), at(14)); expect(at(7)).toBeGreaterThan(110); expect(at(7)).toBeLessThan(260); expect(at(14)).toBeGreaterThan(at(7)); expect(at(14)).toBeLessThan(450); }, 120000);
});

describe('ultimates', () => {
  const owned = (total: number) => { const g = new Game(freshSave(), mem()); g.save.best[0] = total; g.save.cores = 1e5; for (const u of ULTS) g.unlockUlt(u.id); return g; };
  it('only four can ever be carried, and slots open with progress', () => { for (const [w, n] of [[50, 1], [100, 2], [300, 3], [800, 4], [9999, 4]]) { const g = owned(w); expect(Object.keys(g.save.ult).length).toBe(10); expect(g.equipped.length).toBe(n); expect(g.equipUlt('echo')).toBe(false); g.start(false); expect(Object.keys(g.sim!.run.lo.ult).length).toBe(n); } });
  it('cannot be bought, swapped or raised during a run', () => { const g = owned(50); g.save.uq.eclipse.lv = 5; g.start(false); expect(g.raiseUlt('eclipse', 0)).toBe(false); expect(g.equipUlt('eclipse')).toBe(false); g.endRun(); expect(g.raiseUlt('eclipse', 0)).toBe(true); expect(g.points('eclipse')).toBe(4); expect(g.resetUlt('eclipse')).toBe(true); expect(g.points('eclipse')).toBe(5); });
  it('levels from live use and stops at a gate until cores open it', () => { const g = owned(50); g.start(false); g.sim!.run.ux = { eclipse: 1e6 }; g.endRun(); expect(g.save.uq.eclipse.lv).toBe(10); expect(g.aspects('eclipse')).toEqual([true, false]); g.setAspect('eclipse', 1); expect(g.aspects('eclipse')).toEqual([false, true]); expect(g.breakUlt('eclipse')).toBe(true); g.toHome(); g.start(false); g.sim!.run.ux = { eclipse: 1e6 }; g.endRun(); expect(g.save.uq.eclipse.lv).toBe(20); });
  it('overcharge costs cash and ends with the run', () => { const g = owned(50); g.start(false); const s = g.sim!; s.run.cash = 1000; const a = s.uv('eclipse', 0); expect(s.charge('eclipse')).toBe(true); expect(s.uv('eclipse', 0)).toBeGreaterThan(a); expect(s.charge('arc')).toBe(false); g.endRun(); g.toHome(); g.start(false); expect(g.sim!.uv('eclipse', 0)).toBe(a); });
  it('every aspect runs safely', () => { for (const u of ULTS) { const l: any = strong(); l.ult = { [u.id]: [5, 5, 5] }; l.asp = { [u.id]: [true, true] }; const s = new Sim(newRun(0, l, 300, 8, 40), auto(), true); for (let i = 0; i < 2500 && !s.dead; i++) s.step(); expect(Number.isFinite(s.run.cash + s.run.coins + s.run.hp)).toBe(true); expect(s.run.ux[u.id]).toBeGreaterThan(0); } });
});

describe('relics, landmarks and trials', () => {
  it('every relic is felt in a real fight and stays finite', () => {
    const dull: string[] = [];
    for (const x of RELICS) { let felt = false;
      for (const [soft, wave] of [[false, 60], [true, 30], [true, 45], [true, 58], [true, 70]] as const) { const go = (rel: any) => { const l: any = strong(); if (soft) { l.ws = { ...l.ws, dmg: 14, aspd: 5, msC: 0, knC: 10, hp: 120, regen: 60, thorns: 30, orbs: 3, mineN: 30 }; } l.rel = rel; if (x.id === 'lone') l.ult = { arc: [3, 3, 3] }; const s = new Sim(newRun(0, l, 400, 6, wave), { ...auto(), on: !soft }, true); for (let i = 0; i < 5000 && !s.dead; i++) s.step(); return [s.run.wave, s.run.kills, s.run.coins, s.run.cash, s.run.time, s.run.hp, s.skin]; }; const a = go({}), b = go({ [x.id]: 5 }); for (const v of b) expect(Number.isFinite(v), x.name).toBe(true); if (JSON.stringify(a) !== JSON.stringify(b)) felt = true; }
      if (!felt && x.id !== 'moss') dull.push(x.name); }
    expect(dull).toEqual([]);
  });
  it('landmarks stand at their waves, hold a relic, and pay it once', () => { expect([50, 100, 250, 500, 1000, 1500, 2000].map(markBoss)).toEqual(['cantor', 'twin', 'eater', 'minster', 'king', 'minster', 'king']); expect(isMark(60)).toBe(false); const g = new Game(freshSave(), mem()); g.start(false); g.sim!.onBoss!(50); g.sim!.onBoss!(50); expect(g.save.picks.length).toBe(1); const id = g.save.picks[0][0]; expect(g.takeRelic(id)).toBe(false); g.endRun(); expect(g.takeRelic(id)).toBe(true); expect(g.relics).toEqual([id]); });
  it('landmark bosses can all be beaten, and the Twins only count when both fall', () => { for (const w of [50, 100, 250, 500, 1000]) { const l: any = strong(); l.ws.dmg = 4500; l.ws.hp = 4500; l.ws.regen = 3000; l.stars = { dmg: 500, hp: 500, regen: 200 }; const s = new Sim(newRun(0, l, 2000, 5, w), auto(), true); let n = 0; const seen: number[] = []; s.onBoss = x => seen.push(x); s.s.dmg *= 1e6; const e0 = w; while (!s.dead && !seen.includes(e0) && n++ < 60000) { s.s.dmg = Math.max(s.s.dmg, waveHp(w)); s.step(); } expect(seen, `wave ${w}`).toContain(w); expect(seen.filter(x => x === w).length).toBe(1); } });
  it('an unbeaten landmark is never rushed past', () => { const l: any = strong(); l.ws.dmg = 900; l.ws.hp = 900; const r = newRun(0, l, 900, 4, 1, 0, 400), s = new Sim(r, auto(), true), seen: number[] = []; s.onWave = w => seen.push(w); let n = 0; while (!s.dead && s.run.wave < 60 && n++ < 60000) s.step(); expect(seen).toContain(50); });
  it('trials: same day same rules, goals pay once, no claims on your real records', () => {
    expect(trialFor(20261230)).toEqual(trialFor(20261230)); for (let d = 20260101; d < 20260131; d++) { const t = trialFor(d); expect(new Set(t.rules).size).toBe(2); }
    let t = 1.8e12; const g = new Game(freshSave(), mem(), () => t); g.save.best[0] = g.save.since[0] = 60; g.startTrial(); const r = g.sim!.run; expect(r.trial!.goals).toEqual([42, 51, 60]); r.wave = 61; g.sim!.onWave!(61); const c = g.save.cores; expect(c).toBeGreaterThan(0); g.endRun(); expect(g.save.cores).toBe(c); expect(g.save.best[0]).toBe(60); expect(g.trialInfo.got).toBe(3); expect(g.save.trial.wins).toBe(1); t += 864e5; expect(g.trialInfo.got).toBe(0);
  });
  it('a trial waits for you instead of running while closed', () => { let t = 1.8e12; const st = mem(), g = new Game(freshSave(), st, () => t); g.save.best[0] = g.save.since[0] = 60; g.startTrial(); g.leave(); t += 7200e3; const g2 = new Game(load(st).save, st, () => t); g2.comeBack(); expect(g2.mode).toBe('run'); expect(g2.paused).toBe(true); expect(g2.sim!.run.trial).toBeTruthy(); expect(g2.sim!.run.lo.tr!.length).toBe(2); });
  it('every rule plays without breaking', () => { for (const q of RULES) { const l: any = strong(); l.tr = [q.id]; const s = new Sim(newRun(0, l, 300, 3, 25), auto(), true); for (let i = 0; i < 3000 && !s.dead; i++) s.step(); expect(Number.isFinite(s.run.hp + s.run.coins + s.run.cash), q.name).toBe(true); } });
});

describe('orbs', () => {
  const hits = (orbR: number, orbs = 3) => { const l: any = lo(); l.ws = { orbs, orbR, hp: 200, range: 30 }; const s = new Sim(newRun(0, l, 100, 11, 30), { ...auto(), on: false, perks: false }, true), h = (s as any).hurt.bind(s); let n = 0; (s as any).hurt = (...a: any[]) => { if (a[2] === '#b8fff2') n++; return h(...a); }; for (let i = 0; i < 900 && !s.dead; i++) s.step(); return n; };
  it('touch enemies at any distance, and never leave the range circle', () => { expect(hits(0, 0)).toBe(0); expect(hits(20)).toBeGreaterThan(5); expect(hits(50)).toBeGreaterThan(5); const s = computeStats({ ...lo(), ws: { orbR: 50, orbs: 5 } } as any, {}, {}, 0); expect(s.orbR).toBeLessThan(s.range); });
});

it('Old moss softens blows more the longer a run lasts', () => { const took = (rel: any, waves: number) => { const l: any = lo(); l.rel = rel; const s = new Sim(newRun(0, l, 0, 1), auto(), true); s.run.wave = 1 + waves; s.run.hp = s.s.hp = 1e6; (s as any).damageTower(1000, 0, 0, null); return 1e6 - s.run.hp; }; expect(took({}, 50)).toBeCloseTo(1000); expect(took({ moss: 5 }, 50)).toBeCloseTo(650); expect(took({ moss: 5 }, 500)).toBeCloseTo(600); });

describe('relic shuffle and trade', () => {
  const g0 = () => { const g = new Game(freshSave(), mem()); g.save.best[0] = g.save.since[0] = 120; g.save.coins = 1e12; g.save.picks = [['tenth', 'prism', 'hunt']]; return g; };
  it('shuffle shows three new ones, doubles in price, and resets once you choose', () => { const g = g0(), p = g.shufflePrice; expect(g.shuffleRelics()).toBe(true); for (const k of g.save.picks[0]) expect(['tenth', 'prism', 'hunt']).not.toContain(k); expect(new Set(g.save.picks[0]).size).toBe(3); expect(g.save.coins).toBe(1e12 - p); expect(Math.abs(g.shufflePrice - 2 * p)).toBeLessThan(3); g.takeRelic(g.save.picks[0][0]); expect(g.shufflePrice).toBe(p); });
  it('shuffle is refused when poor, mid-run, or with nothing to choose', () => { const g = g0(); g.save.coins = 1; expect(g.shuffleRelics()).toBe(false); g.save.coins = 1e12; g.start(false); expect(g.shuffleRelics()).toBe(false); g.endRun(); g.toHome(); g.takeRelic('hunt'); expect(g.shuffleRelics()).toBe(false); });
  it('trade opens at 100, keeps the rank and the slot, and can be turned down', () => { const g = g0(), s = g.save; g.takeRelic('hunt'); s.rel.hunt = 3; s.best[0] = 99; expect(g.startTrade('hunt')).toBe(false); s.best[0] = 100; expect(g.startTrade('hunt')).toBe(true); expect(s.trade!.opts).not.toContain('hunt'); expect(g.endTrade(null)).toBe(true); expect(s.rel).toEqual({ hunt: 3 }); g.startTrade('hunt'); const to = s.trade!.opts[1]; expect(g.endTrade(to)).toBe(true); expect(s.rel).toEqual({ [to]: 3 }); expect(g.relics).toEqual([to]); });
  it('a waiting trade survives a reload', () => { const g = g0(); g.takeRelic('hunt'); g.startTrade('hunt'); const s = sanitise(JSON.parse(JSON.stringify(g.save))); expect(s.trade).toEqual(g.save.trade); });
});
