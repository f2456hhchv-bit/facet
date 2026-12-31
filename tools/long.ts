/** Plays months of the real game with a fake clock: a few live runs a day, and the app closed the rest of the time. */
import { Game } from '../src/game'; import { freshSave } from '../src/save'; import { CARDS } from '../src/data/cards'; import { LABS } from '../src/data/labs'; import { ULTS, ASPECT_ONE } from '../src/data/ultimates'; import { STARS } from '../src/data/stars'; import { big } from '../src/fmt';
export function months(days: number, log = true, live = 4, useRecut = true) {
  let t = 1e12; const m: Record<string, string> = {}, st = { getItem: (k: string) => m[k] ?? null, setItem: () => {} }; const g = new Game(freshSave(), st, () => t), s = () => g.save, out: { day: number; best: number[]; total: number }[] = [];
  s().seed = +(process.env.SEED ?? 77); s().auto = { on: true, atk: 5, def: 5, utl: 3, perks: true, ult: 'sync' }; let lastCut = 0;
  const shop = (cut = false) => {
    while (s().picks.length) g.takeRelic(s().picks[0].find(k => ['cannon', 'tenth', 'far', 'hunt', 'prism', 'near', 'bond', 'again', 'phoenix'].includes(k)) ?? s().picks[0][0]); for (const k of Object.keys(s().rel)) if (!g.relics.includes(k)) g.equipRelic(k);
    g.tickLabs(); g.claimRoad(); let go = true;
    for (const u of ULTS) if (Object.keys(s().ult).length < g.ultSlots) g.unlockUlt(u.id); for (const u of ULTS) if (!g.equipped.includes(u.id)) g.equipUlt(u.id); for (const u of g.equipped) g.breakUlt(u); while (go) { go = false; for (const u of g.equipped) for (const i of [0, 0, 2, 1] as const) if (g.raiseUlt(u, i)) go = true; } void ASPECT_ONE;
    for (const c of CARDS) if (g.total >= c.at) { if (!s().cards[c.id]) g.buyCard(c.id); else while (g.cardPrice(c.id) < s().coins * 0.1 && g.buyCard(c.id)); } for (const c of s().equip.length < g.slots ? CARDS : []) if (!s().equip.includes(c.id)) g.equip(c.id);
    for (const l of [...LABS].sort((a, b) => (s().labs[a.id] ?? 0) - (s().labs[b.id] ?? 0))) g.startLab(l.id, t, true);
    if (cut && useRecut && g.mode !== 'run' && g.recutGain >= Math.max(12, 0.35 * s().recuts * 10) && s().stats.runs - lastCut > live * 3) { g.recut(); lastCut = s().stats.runs; }
    let b = true; while (b) { b = false; const o = STARS.filter(x => (s().stars[x.id] ?? 0) < x.max).sort((a, c) => a.cost * a.grow ** (s().stars[a.id] ?? 0) - c.cost * c.grow ** (s().stars[c.id] ?? 0)); if (o[0] && g.buyStar(o[0].id)) b = true; }
    g.spendAll();
  };
  const pickTier = () => { let bt = 0, bv = -1; for (let i = 0; i < 12; i++) if (g.tierOpen(i)) { const v = s().best[i] < 100 && i ? 1e9 + i : i; if (v > bv) { bv = v; bt = i; } } return bt; };
  for (let d = 1; d <= days; d++) {
    for (let k = 0; k < live; k++) {
      shop(k === 0); const open = [0, pickTier()]; s().tier = open[k % 2]; g.start(true); s().speed = g.sim!.s.speed; const sim = g.sim!, T0 = performance.now(); let n = 0; const t0 = sim.run.time; while (!sim.dead && n++ < 4e5) sim.step(); t += ((sim.run.time - t0) / s().speed) * 1000; g.endRun(); if (process.env.V) console.log('   d', d, 'T', s().tier + 1, 'from', sim.run.startWave, 'to', sim.run.wave, 'min', (sim.run.time / 60).toFixed(1), 'dmg', big(sim.s.dmg), 'ult', big(sim.power), 'hp', big(sim.s.hp), 'coins', big(sim.run.coins), 'n', n, 'ms', Math.round(performance.now() - T0)); if (d === 1) out.push({ day: 0, best: [...s().best], total: sim.run.wave }); g.toHome();
    }
    shop(); if (g.trialOpen) { g.startTrial(); const q = g.sim!; let n = 0; while (!q.dead && n++ < 2e5) q.step(); g.endRun(); g.toHome(); shop(); }
    const A0 = performance.now(); s().tier = 0; g.start(true); s().speed = g.sim!.s.speed; g.leave(); g.sim = null; g.mode = 'home'; t += 15 * 3600e3; g.comeBack(); while ((g.mode as string) === 'away') g.workAway(1000); if ((g.mode as string) === 'return') { const c = g.awayRes!; g.resumeAfterAway(); g.endRun(); g.toHome(); void c; }
    if (process.env.V) console.log('   away ms', Math.round(performance.now() - A0));
    out.push({ day: d, best: [...s().best], total: g.total });
    if (log && [1, 2, 3, 5, 7, 10, 14, 21, 30, 45, 60, 90, 120, 180, 270, 365].includes(d)) console.log(`day ${d}`.padEnd(8), 'best', s().best.filter(x => x).join(' '), '| dmg lv', s().ws.dmg ?? 0, 'recuts', s().recuts, 'carats spent', Object.values(s().stars).reduce((a, b) => a + b, 0), 'earned', big(s().earned), 'relics', Object.values(s().rel).reduce((a, b) => a + b, 0), 'trials', s().trial.wins, 'ult lv', Object.values(s().uq).map(x => x.lv).join('/'), 'cores', s().cores, 'mastery', Object.values(s().ms).reduce((a, b) => a + b, 0));
  }
  return out;
}
if (process.argv[1]?.includes('long')) { const t = performance.now(); months(+(process.argv[2] ?? 30), true, 2, process.argv[3] !== 'norecut'); console.log('took', Math.round((performance.now() - t) / 1000), 's'); }
