import { Sim, type RunState } from './sim';
import { coinCost, type Levels } from './stats';
import { dependsOn, type AutoSettings } from './autopilot';
import { UPGRADES } from '../data/upgrades';

/** The biggest entries as whole percentages. */
export function shares(rec: Levels, n = 3): { id: string; pct: number }[] {
  const sum = Object.values(rec).reduce((a, b) => a + b, 0); if (!(sum > 0) || !Number.isFinite(sum)) return [];
  return Object.entries(rec).map(([id, v]) => ({ id, pct: Math.round(v / sum * 100) })).filter(x => x.pct > 0).sort((a, b) => b.pct - a.pct).slice(0, n);
}

const FRESH = 7;
export interface Advice { id: string; levels: number; waves: number; tries: number; next?: { id: string; levels: number } }
/**
 * Works out what to buy by trying it. The last few waves are replayed with all your coins in one upgrade at a time,
 * using the real rules, and compared with a replay that changes nothing.
 */
export class Tryout {
  done = false; advice: Advice | null = null;
  private jobs: { c: number; seed: number }[] = []; private cur: Sim | null = null; private cands: { id: string; levels: number }[] = [{ id: '', levels: 0 }];
  private score: number[][] = []; private stage = 0; private spent = 0; private steps = 0; private auto: AutoSettings;
  constructor(private snap: RunState, auto: AutoSettings, total: number, coins: number, cheap = 0, private budget = 8000) {
    this.auto = { ...auto, on: true, perks: true, ult: auto.ult === 'off' ? 'auto' : auto.ult };
    for (const u of UPGRADES) {
      if (u.tab === 'utl' || total < u.at || dependsOn(u.id, snap.lo.ws, snap.levels)) continue;
      let l = snap.lo.ws[u.id] ?? 0, left = coins, n = 0; const cap = u.max - (snap.levels[u.id] ?? 0);
      while (l < cap) { const c = coinCost(u.id, l, cheap); if (c > left) break; left -= c; l++; n++; }
      if (n) this.cands.push({ id: u.id, levels: n });
    }
    this.score = this.cands.map(() => []); if (this.cands.length < 2) this.done = true; else this.queue(this.cands.map((_, i) => i), 0, 2);
  }
  private queue(ids: number[], from: number, to: number) { for (let s = from; s < to; s++) for (const c of ids) this.jobs.push({ c, seed: s }); }
  private mean(i: number) { const a = this.score[i]; return a.reduce((x, y) => x + y, 0) / (a.length || 1); }
  private begin(j: { c: number; seed: number }) {
    const r: RunState = JSON.parse(JSON.stringify(this.snap)), k = this.cands[j.c]; r.rng = (r.rng + j.seed * 7919) >>> 0; r.lastStand = false;
    const was = new Sim(JSON.parse(JSON.stringify(this.snap)), this.auto, true).s.hp, part = Math.min(1, this.snap.hp / was);
    if (k.id) r.lo.ws[k.id] = (r.lo.ws[k.id] ?? 0) + k.levels;
    const s = new Sim(r, this.auto, true); s.run.hp = s.s.hp * part; this.steps = 0; return s;
  }
  get progress() { const a = this.cands.length * 2, b = 6 * FRESH, left = this.jobs.length; return this.done ? 1 : this.stage ? (a + b - left) / (a + b) : (a - left) / (a + b); }
  /** Work for a few milliseconds at a time so the pop-up stays smooth. */
  work(ms: number): boolean {
    const t = performance.now();
    while (!this.done && performance.now() - t < ms) {
      if (!this.jobs.length) { this.settle(); continue; }
      const s = (this.cur ??= this.begin(this.jobs[0])), far = this.snap.wave + 10;
      for (let i = 0; i < 40 && !s.dead; i++) { s.step(); this.steps++; }
      if (s.dead || s.run.wave >= far || this.steps > 9000) { this.score[this.jobs.shift()!.c].push(Math.min(far, s.run.wave + Math.min(1, s.waveT / 24)) - this.snap.wave); this.cur = null; }
      if (this.spent + performance.now() - t > this.budget) { this.jobs = []; this.cur = null; this.settle(true); }
    }
    this.spent += performance.now() - t; return this.done;
  }
  private settle(stop = false) {
    if (!stop && !this.stage++) { // the front runners are judged again on fresh replays only, so a lucky first look cannot win
      const best = this.cands.map((_, i) => i).slice(1).sort((a, b) => this.mean(b) - this.mean(a)).slice(0, 5);
      this.score = this.cands.map(() => []); this.queue([0, ...best], 2, 2 + FRESH); return;
    }
    this.done = true; if (!this.stage || this.score[0].length < FRESH) return;
    // Same seeds on both sides, so each replay is compared with its own twin.
    const gain = (i: number) => this.mean(i) - this.mean(0), noise = (i: number) => { const d = this.score[i].map((v, k) => v - this.score[0][k]), m = d.reduce((a, b) => a + b, 0) / d.length; return Math.sqrt(d.reduce((a, b) => a + (b - m) ** 2, 0) / d.length / d.length); };
    const top = this.cands.map((_, i) => i).filter(i => i && this.score[i].length >= FRESH && gain(i) >= 0.4 && gain(i) > 1.6 * noise(i)).sort((a, b) => gain(b) - gain(a));
    this.advice = top.length ? { ...this.cands[top[0]], waves: gain(top[0]), tries: FRESH, next: top[1] ? this.cands[top[1]] : undefined } : { id: '', levels: 0, waves: 0, tries: FRESH };
  }
}
