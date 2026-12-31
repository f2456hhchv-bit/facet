import { Sim, type RunState } from './sim';
import type { AutoSettings } from './autopilot';
export const AWAY_RATE = 0.1, AWAY_MIN = 60;
const clone = <T>(x: T): T => JSON.parse(JSON.stringify(x));
export interface AwayResult { run: RunState; coins: number; from: number; to: number; seconds: number; held: boolean; heldSecs: number }
/** Plays the run forward with the real rules, then holds at the wave the crystal cannot beat. */
export class Away {
  private sim: Sim; private marks: { t: number; c: number; snap: string }[] = []; private limit: number; private t0: number; private c0: number; private skip0: number; private spent = 0; done = false;
  constructor(private start: RunState, auto: AutoSettings, private seconds: number, private speed: number) {
    this.limit = seconds * speed; this.t0 = start.time; this.c0 = start.coins; this.skip0 = start.skipCoins;
    this.sim = new Sim(clone(start), { ...auto, on: true, perks: true, ult: auto.ult === 'off' ? 'auto' : auto.ult }, true);
    this.mark(); this.sim.onWave = () => this.mark();
  }
  private mark() { const r = this.sim.run; this.marks.push({ t: r.time, c: r.coins, snap: JSON.stringify(r) }); if (this.marks.length > 5) this.marks.shift(); }
  get progress() { return Math.min(1, (this.sim.run.time - this.t0) / this.limit); }
  get wave() { return this.sim.run.wave; }
  /** Work for a few milliseconds. Returns true once finished. */
  work(ms: number, budget = 12000): boolean {
    const t = performance.now(), s = this.sim;
    while (!this.done) { for (let i = 0; i < 60 && !s.dead; i++) s.step(); if (s.dead || s.run.time - this.t0 >= this.limit || this.spent + performance.now() - t > budget) this.done = true; if (performance.now() - t > ms) break; }
    this.spent += performance.now() - t; return this.done;
  }
  result(): AwayResult {
    const r = this.sim.run, last = this.marks[this.marks.length - 1], run: RunState = JSON.parse(last.snap), used = r.time - this.t0;
    const heldT = Math.max(0, this.limit - used), base = this.marks[Math.max(0, this.marks.length - 4)];
    const skipPaid = this.skip0 - r.skipCoins, lost = r.coins - this.c0 - skipPaid;
    // Holding pays what the last few cleared waves paid per second, at normal (×1) speed. In-run cash does not grow.
    let c = last.c - base.c, dt = last.t - base.t; if (skipPaid && base.c < this.c0 + skipPaid) c = Math.max(0, c - skipPaid); if (dt <= 0) { c = lost; dt = Math.max(1, used); }
    const coins = Math.floor((lost + (c / dt) * (heldT / this.speed)) * AWAY_RATE + skipPaid);
    const held = this.sim.dead || heldT > 1; run.lastStand = held; run.wall = held ? run.wave : 0; run.bosses = [];
    return { run, coins, from: this.start.wave, to: run.wave, seconds: this.seconds, held, heldSecs: heldT / this.speed };
  }
}
