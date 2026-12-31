import { Sim, newRun, type RunState } from '../src/sim/sim';
import { nextBuy, type AutoSettings } from '../src/sim/autopilot';
import { ULTS, ULT_SLOTS, ultUnlockCost } from '../src/data/ultimates';
import { ROAD, roadCores } from '../src/data/stars';
import type { Loadout } from '../src/sim/stats';
const auto: AutoSettings = { on: true, atk: 5, def: 5, utl: 3, perks: true, ult: 'auto' };
export function career(seed: number, runs: number) {
  const lo: Loadout = { ws: {}, cards: {}, labs: {}, ult: {} }; let coins = 0, cores = 0, best = 0; const cl = new Set<number>(); const out: any[] = [];
  for (let i = 0; i < runs; i++) {
    const r: RunState = newRun(0, JSON.parse(JSON.stringify(lo)), best, seed * 1000 + i);
    const sim = new Sim(r, auto, true); const t0 = performance.now(); let n = 0;
    while (!sim.dead && n++ < 400000) sim.step();
    ROAD.forEach((w, k) => { if (w <= r.wave && w > best) cores += roadCores(k, 0); });
    best = Math.max(best, r.wave); coins += r.coins; for (const b of r.bosses) if (!cl.has(b)) { cl.add(b); cores += 1 + Math.floor(b / 50); }
    out.push({ w: r.wave, coins: Math.round(r.coins), min: +(r.time / 60).toFixed(1), ms: Math.round(performance.now() - t0) });
    for (;;) { const b = nextBuy(auto, best, lo.ws, {}, 'coin'); if (!b || b.cost > coins) break; coins -= b.cost; lo.ws[b.id] = (lo.ws[b.id] ?? 0) + 1; }
    for (const u of ULTS) { const own = Object.keys(lo.ult).length; if (!lo.ult[u.id] && own < ULT_SLOTS.filter(x => best >= x).length && cores >= ultUnlockCost(own)) { cores -= ultUnlockCost(own); lo.ult[u.id] = [0, 0, 0]; } }
  }
  return { out, lo };
}
if (process.argv[1]?.includes('bot')) {
  const N = +(process.argv[2] ?? 12), S = +(process.argv[3] ?? 7), all = Array.from({ length: S }, (_, i) => career(i + 1, N));
  const med = (a: number[]) => a.sort((x, y) => x - y)[Math.floor(a.length / 2)];
  for (let i = 0; i < N; i++) console.log(String(i + 1).padStart(2), 'wave', med(all.map(c => c.out[i].w)), ' range', Math.min(...all.map(c => c.out[i].w)), '-', Math.max(...all.map(c => c.out[i].w)), ' coins', med(all.map(c => c.out[i].coins)), ' min', med(all.map(c => c.out[i].min)), ' ms', med(all.map(c => c.out[i].ms)));
  console.log(JSON.stringify(all[0].lo));
}
