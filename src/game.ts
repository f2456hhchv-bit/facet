import { Sim, newRun, estimateWave, type RunState } from './sim/sim';
import { Away, AWAY_MIN, type AwayResult } from './sim/away';
import { MASTERY, MASTERY_MAX } from './data/mastery'; import { STAR, starCost, caratsFor, RECUT_FROM, ROAD, roadCores } from './data/stars';
import { Tryout } from './sim/report';
import { coinCost, masteryCost, computeStats, type Loadout } from './sim/stats';
import { nextBuy } from './sim/autopilot';
import { UPG, UPGRADES } from './data/upgrades'; import { CARD, CARDS, CARD_MAX, CARD_SLOTS, cardCost } from './data/cards'; import { LAB, LAB_SLOTS, labCost, labSecs } from './data/labs';
import { ULT, ultUnlockCost, ULT_SLOTS, ULT_MAX, ultXpFor, ultCap, breakCost, ASPECT_ONE, ASPECT_BOTH } from './data/ultimates'; import { RELIC, RELICS, RELIC_MAX, RELIC_SLOTS, TRADE_FROM, isMark } from './data/relics'; import { TRIAL_FROM, TRIAL_WINS, dayOf, trialFor, trialGoals, trialCores } from './data/trials';
import { TIERS, TIER_UNLOCK } from './data/tiers';
import { store, type Save } from './save';
const clone = <T>(x: T): T => JSON.parse(JSON.stringify(x));
export type Mode = 'home' | 'run' | 'away' | 'return' | 'dead';
export interface DeathInfo { quit: boolean; took: Record<string, number>; dealt: Record<string, number>; killer: string; boss: { name: string; left: number } | null; wave: number; best: boolean; coins: number; kills: number; time: number; lastStand: boolean; tier: number; prev: number; trial: { goals: number[]; before: number; got: number } | null }

/** All rules outside a run. Knows nothing about the screen. */
export class Game {
  mode: Mode = 'home'; sim: Sim | null = null; away: Away | null = null; awayRes: AwayResult | null = null; death: DeathInfo | null = null; paused = false;
  toast: (t: string, kind?: string) => void = () => {}; saveOk = true; private banked = 0; bestAtStart = 0; private acc = 0;
  constructor(public save: Save, private st: Pick<Storage, 'getItem' | 'setItem'>, private now: () => number = Date.now) {}
  /** Sum of the best wave in every tier. Unlocks nearly everything. */
  get total() { return this.save.best.reduce((a, b) => a + b, 0); }
  persist() { this.save.savedAt = this.now(); this.saveOk = store(this.save, this.st); }
  tierOpen(t: number) { return t === 0 || this.save.best[t - 1] >= TIER_UNLOCK; }
  loadout(): Loadout { const s = this.save, cards: Record<string, number> = {}; for (const c of s.equip.slice(0, this.slots)) cards[c] = s.cards[c]; return { ws: { ...s.ws }, cards, labs: { ...s.labs }, ult: Object.fromEntries(this.equipped.map(k => [k, [...s.ult[k]] as [number, number, number]])), asp: Object.fromEntries(this.equipped.map(k => [k, this.aspects(k)])), rel: Object.fromEntries(this.relics.map(k => [k, s.rel[k]])), ms: { ...s.ms }, stars: { ...s.stars } }; }
  get slots() { return CARD_SLOTS.filter(x => this.total >= x).length + (this.save.stars.card ?? 0); }
  get labSlots() { return LAB_SLOTS.filter(x => this.total >= x).length + (this.save.stars.bench ?? 0); }
  get ultSlots() { return ULT_SLOTS.filter(x => this.total >= x).length; }
  get equipped() { return this.save.ultEq.slice(0, this.ultSlots); }
  aspects(id: string): [boolean, boolean] { const q = this.save.uq[id]; if (!q || q.lv < ASPECT_ONE) return [false, false]; return q.lv >= ASPECT_BOTH ? [true, true] : [q.as === 0, q.as === 1]; }
  points(id: string) { const t = this.save.ult[id]; return t ? this.save.uq[id].lv - t[0] - t[1] - t[2] : 0; }
  quickWave(t = this.save.tier) { const b = this.save.since[t]; if (b < 30) return 0; return Math.floor(b * Math.min(0.95, computeStats(this.loadout(), {}, {}, t).quick)); }

  start(quick: boolean) {
    const s = this.save, q = quick ? this.quickWave() : 0, b = s.best[s.tier];
    const run = newRun(s.tier, clone(this.loadout()), this.total, (s.seed = (s.seed * 1103515245 + 12345) >>> 0), Math.max(1, q), q ? Math.max(q + 2, Math.ceil(s.since[s.tier] * 0.9)) : 0, Math.floor(b * 0.8));
    run.known = [...(s.marks[s.tier] ?? [])];
    this.bestAtStart = b; s.stats.runs++; this.attach(run); this.paused = false;
    if (q && s.auto.on) for (let i = 0; i < 3000; i++) { const n = nextBuy(s.auto, run.total, run.lo.ws, run.levels, 'cash'); if (!n || !this.sim!.buy(n.id)) break; } // spend the quick start cash before the first enemy lands
    this.checkpoint();
  }
  /** Only live casts teach an ultimate. Closed-app casts do not. */
  private bankXp(r: RunState) {
    for (const id in r.ux) { const q = this.save.uq[id]; if (!q) continue; q.xp += r.ux[id]; const was = q.lv; while (q.lv < ultCap(q.br) && q.xp >= ultXpFor(q.lv)) { q.xp -= ultXpFor(q.lv); q.lv++; } if (q.lv >= ultCap(q.br)) q.xp = Math.min(q.xp, ultXpFor(q.lv)); if (q.lv > was) this.toast(`${ULT[id].name} reached level ${q.lv}`, 'unlock'); }
    r.ux = {};
  }
  private earn(n: number) { this.save.coins += n; this.save.earned += n; }
  // --- Relics ---------------------------------------------------------------------
  get relicSlots() { return RELIC_SLOTS.filter(x => this.total >= x).length; }
  get relics() { return this.save.relEq.slice(0, this.relicSlots); }
  /** Three relics at random from a pool, avoiding the ones just shown while there are others left. */
  private draw(pool: string[], shown: string[] = []) { const fresh = pool.filter(k => !shown.includes(k)), stale = pool.filter(k => shown.includes(k)), out: string[] = []; for (const o of [fresh, stale]) while (out.length < 3 && o.length) out.push(o.splice(Math.floor(Math.random() * o.length), 1)[0]); return out; }
  private get rankable() { return RELICS.filter(x => (this.save.rel[x.id] ?? 0) < RELIC_MAX).map(x => x.id); }
  private get unowned() { return RELICS.filter(x => !this.save.rel[x.id]).map(x => x.id); }
  /** Choosing a relic already owned raises its rank. */
  private offerRelic() { const out = this.draw(this.rankable); if (out.length) this.save.picks.push(out); }
  /** What one wave near your best pays now. Prices built on this stay fair at any depth. */
  get waveWorth() { const s = this.save, lo = this.loadout(); return Math.max(...TIERS.map((_, t) => (t && !this.tierOpen(t) ? 0 : estimateWave(Math.max(10, s.since[t]), computeStats(lo, {}, {}, t), 'coin', t)))); }
  /** The first shuffle costs about three waves of coins. Each one after doubles until you choose. */
  get shufflePrice() { return Math.ceil(this.waveWorth * 3 * Math.pow(2, this.save.shuffles)); }
  shuffleRelics() {
    const s = this.save, c = this.shufflePrice, t = s.trade; if (!this.shopOpen || s.coins < c || (!t && !s.picks.length)) return false;
    const now = t ? t.opts : s.picks[0], pool = t ? this.unowned : this.rankable; if (pool.length <= now.length) return false;
    s.coins -= c; s.shuffles++; if (t) t.opts = this.draw(pool, now); else s.picks[0] = this.draw(pool, now); this.persist(); return true;
  }
  tradePrice(id: string) { return Math.ceil(this.waveWorth * 10 * (this.save.rel[id] ?? 1)); }
  /** Offer three relics you do not own in place of one you do. Its rank carries over. */
  startTrade(id: string) { const s = this.save, c = this.tradePrice(id); if (!this.shopOpen || this.total < TRADE_FROM || s.trade || s.picks.length || !s.rel[id] || !this.unowned.length || s.coins < c) return false; s.coins -= c; s.shuffles = 0; s.trade = { from: id, opts: this.draw(this.unowned) }; this.persist(); return true; }
  /** Pass null to keep the old relic. */
  endTrade(to: string | null) {
    const s = this.save, t = s.trade; if (!this.shopOpen || !t || (to !== null && !t.opts.includes(to))) return false;
    if (to) { s.rel[to] = s.rel[t.from]; delete s.rel[t.from]; s.relEq = s.relEq.map(k => (k === t.from ? to : k)); } s.trade = null; s.shuffles = 0; this.persist(); return true;
  }
  takeRelic(id: string) { const s = this.save; if (!this.shopOpen || !s.picks[0]?.includes(id)) return false; s.picks.shift(); s.shuffles = 0; s.rel[id] = Math.min(RELIC_MAX, (s.rel[id] ?? 0) + 1); if (s.rel[id] === 1 && this.relics.length < this.relicSlots) s.relEq = [...this.relics, id]; s.picks = s.picks.map(p => p.filter(k => (s.rel[k] ?? 0) < RELIC_MAX)).filter(p => p.length); this.persist(); return true; }
  equipRelic(id: string) { const s = this.save; if (!this.shopOpen || !s.rel[id]) return false; s.relEq = this.relics; const i = s.relEq.indexOf(id); if (i >= 0) s.relEq.splice(i, 1); else if (s.relEq.length < this.relicSlots) s.relEq.push(id); else return false; this.persist(); return true; }

  // --- The daily trial --------------------------------------------------------------
  get trialOpen() { return this.total >= TRIAL_FROM; }
  get trialInfo() { const s = this.save, day = dayOf(this.now()), ref = Math.max(20, s.since[0]); return { day, ...trialFor(day), goals: trialGoals(ref), ref, got: s.trial.day === day ? s.trial.got : 0, cores: [0, 1, 2].map(i => trialCores(i, this.total)), wins: s.trial.wins }; }
  startTrial() {
    const s = this.save, t = this.trialInfo; if (!this.trialOpen) return; const lo = clone(this.loadout()); lo.tr = t.rules;
    // The loaned ultimate comes at a fixed strength, or at yours if that is better.
    const mine = lo.ult[t.loan]; if (!mine || mine[0] + mine[1] + mine[2] < 20) { lo.ult[t.loan] = [10, 5, 5]; lo.asp![t.loan] = [true, true]; }
    const at = t.ref >= 40 ? Math.floor(t.ref * 0.4) : 1, run = newRun(0, lo, this.total, t.day, at);
    run.skipCoins = 0; run.trial = { ref: t.ref, goals: t.goals, day: t.day }; this.bestAtStart = s.best[0]; s.stats.runs++; this.attach(run); this.paused = false; this.checkpoint();
  }
  /** Pay each goal once a day. Four full clears earn a relic. */
  private payTrial(r: RunState): number {
    const s = this.save, t = r.trial!; if (s.trial.day !== t.day) { if (s.trial.day > t.day) return 0; s.trial.day = t.day; s.trial.got = 0; } const was = s.trial.got;
    while (s.trial.got < 3 && r.wave >= t.goals[s.trial.got]) { const n = trialCores(s.trial.got, this.total); s.cores += n; s.trial.got++; this.toast(`Trial goal reached. +${n} cores`, 'core'); if (s.trial.got === 3 && ++s.trial.wins % TRIAL_WINS === 0) { this.offerRelic(); this.toast('A relic waits for you', 'core'); } }
    return s.trial.got - was;
  }
  private attach(run: RunState) {
    this.snaps = [clone(run)]; this.tryout = null;
    const sim = new Sim(run, this.save.auto); this.sim = sim; this.banked = run.coins; this.mode = 'run';
    sim.onWave = () => this.checkpoint(); sim.onBoss = w => this.bossDown(w);
    this.save.speed = Math.min(this.save.speed, sim.s.speed);
  }
  private bossDown(w: number) {
    if (this.sim?.run.trial) return;
    const mk = this.save.run?.tier ?? this.save.tier; if (isMark(w) && !this.save.marks[mk]?.includes(w)) { (this.save.marks[mk] ??= []).push(w); this.sim?.run.known.push(w); if (w > 50 || !Number(mk)) { this.offerRelic(); this.toast('Landmark cleared. A relic waits for you', 'core'); } }
    const s = this.save, t = String(s.run?.tier ?? s.tier), c = (s.claimed[t] ??= []);
    if (!c.includes(w)) { c.push(w); const n = 1 + Math.floor(w / 50) + Number(t); s.cores += n; this.toast(`+${n} ${n > 1 ? 'cores' : 'core'}. First win against this boss.`, 'core'); }
    else if ((s.frags += Math.random() < (this.sim?.s.seam ?? 0) ? 2 : 1) >= 10) { s.frags -= 10; s.cores++; this.toast('+1 core from ten boss fragments', 'core'); }
  }
  /** Runs at the start of each wave: bank coins, record the best, save. */
  /** The last few wave starts, so the end of a run can be replayed. */
  private snaps: RunState[] = []; tryout: Tryout | null = null;
  private checkpoint() {
    const sim = this.sim!, r = sim.run, s = this.save, before = this.total;
    this.earn(r.coins - this.banked); this.banked = r.coins;
    this.bankXp(r); if (r.trial) { this.payTrial(r); s.run = clone(r); this.persist(); return; }
    s.since[r.tier] = Math.max(s.since[r.tier], r.wave);
    if (r.wave > s.best[r.tier]) { s.best[r.tier] = r.wave; this.announce(before, this.total); r.total = Math.max(r.total, this.total); }
    s.run = clone(r); this.snaps.push(s.run); if (this.snaps.length > 4) this.snaps.shift(); this.persist();
  }
  private announce(a: number, b: number) {
    const hit = (x: number) => x > a && x <= b; const names = [...UPGRADES.filter(u => hit(u.at)).map(u => u.name), ...CARDS.filter(c => hit(c.at)).map(c => `${c.name} card`)];
    if (names.length) this.toast('Unlocked: ' + names.join(', '), 'unlock'); if (LAB_SLOTS.some(hit)) this.toast('New lab slot', 'unlock'); if (CARD_SLOTS.some(hit)) this.toast('New card slot', 'unlock');
    TIERS.forEach((t, i) => { if (i && this.save.best[i - 1] === TIER_UNLOCK && hit(b)) this.toast(`Tier ${i + 1} open: ${t.name}`, 'unlock'); });
  }
  /** Advance by real seconds. Returns how far between two steps we are, for smooth drawing. */
  tick(real: number): number {
    const sim = this.sim; if (this.mode !== 'run' || !sim || this.paused) return 1;
    const h = 1 / 30; this.acc = Math.min(this.acc + real * this.pace(real), h * 12);
    while (this.acc >= h && !sim.dead) { sim.step(h); this.acc -= h; } if (sim.dead) this.finish(); return this.acc / h;
  }
  private slowT = 0;
  /** Anything to tap plays at normal speed, and a landmark falls in slow motion. */
  private pace(real: number) {
    const sim = this.sim!; if (sim.finale) { sim.finale = ''; this.slowT = 1.5; } if (this.slowT > 0) { this.slowT -= real; return 0.22; }
    return sim.cracks.length ? 1 : this.save.speed;
  }
  tap(x: number, y: number, rad: number) { return this.mode === 'run' && !this.paused && this.sim ? this.sim.tap(x, y, rad) : ''; }
  private finish() {
    const r = this.sim!.run, s = this.save; this.bankXp(r); this.earn(r.coins - this.banked); this.banked = r.coins; s.stats.kills += r.kills; s.stats.time += r.time; s.run = null;
    if (r.trial) this.payTrial(r);
    this.death = { trial: r.trial ? { goals: r.trial.goals, before: 0, got: s.trial.day === r.trial.day ? s.trial.got : 0 } : null, wave: r.wave, best: !r.trial && r.wave > this.bestAtStart, coins: r.coins, kills: r.kills, time: r.time, lastStand: r.lastStand, tier: r.tier, quit: r.hp > 0, took: r.took, dealt: r.dealt, killer: this.sim!.killer, boss: this.sim!.enemies.filter(e => e.boss && !e.dead).map(e => ({ name: e.def.name, left: e.hp / e.max }))[0] ?? null, prev: this.bestAtStart }; this.mode = 'dead'; this.persist();
    this.tryout = !r.trial && r.hp <= 0 && this.snaps.length ? new Tryout(this.snaps[0], s.auto, this.total, s.coins, s.stars.cheap) : null;
  }
  endRun() { if (this.sim && this.mode === 'run') { this.sim.dead = true; this.finish(); } }
  toHome() { this.mode = 'home'; this.sim = null; this.death = null; this.tryout = null; }

  // --- Closing and coming back -------------------------------------------------
  leave() { this.persist(); }
  /** Call on load and whenever the page becomes visible again. */
  comeBack(): void {
    const s = this.save, gone = Math.max(0, (this.now() - s.savedAt) / 1000); // read the clock first: finishing a lab saves the game
    this.tickLabs(); if (!s.run || this.mode === 'away' || this.mode === 'return' || this.mode === 'dead') return;
    if (gone < AWAY_MIN || s.run.trial) { /* a trial simply waits for you */ if (this.mode !== 'run') { this.bestAtStart = s.best[s.run.tier]; this.attach(clone(s.run)); this.paused = true; } return; }
    this.bestAtStart = s.best[s.run.tier]; this.sim = null; this.away = new Away(clone(s.run), s.auto, gone, s.speed); this.mode = 'away';
  }
  workAway(ms: number) {
    if (this.mode !== 'away' || !this.away) return; if (!this.away.work(ms)) return;
    const r = (this.awayRes = this.away.result()); r.run.ux = {}; const s = this.save; this.earn(r.coins); s.stats.away += r.coins; s.run = r.run; this.away = null; this.mode = 'return'; this.persist();
  }
  resumeAfterAway() { const s = this.save; if (!s.run) return this.toHome(); this.awayRes = null; this.attach(clone(s.run)); this.paused = false; this.checkpoint(); }

  // --- Spending ------------------------------------------------------------------
  /** The Workshop only trades between runs, so a death is when you spend. */
  get shopOpen() { return this.mode === 'home' || this.mode === 'dead'; }
  buyWs(id: string, n = 1): number { if (!this.shopOpen) return 0; const s = this.save, u = UPG[id]; let k = 0; if (!u || this.total < u.at) return 0; while (k < n) { const l = s.ws[id] ?? 0, c = coinCost(id, l, s.stars.cheap); if (l >= u.max || s.coins < c) break; s.coins -= c; s.ws[id] = l + 1; k++; } if (k) this.persist(); return k; }
  buyMastery(id: string, n = 1): number { if (!this.shopOpen) return 0; const s = this.save; let k = 0; if (!MASTERY[id] || (s.ws[id] ?? 0) < UPG[id].max) return 0; while (k < n) { const l = s.ms[id] ?? 0, c = masteryCost(id, l, s.stars.cheap); if (l >= MASTERY_MAX || s.coins < c) break; s.coins -= c; s.ms[id] = l + 1; k++; } if (k) this.persist(); return k; }
  spendAll(): number { if (!this.shopOpen) return 0; const s = this.save; let k = 0; for (; k < 5000; k++) { const b = nextBuy(s.auto, this.total, s.ws, {}, 'coin', s.ms, s.stars.cheap); if (!b || b.cost > s.coins) break; s.coins -= b.cost; if (b.mastery) { s.ms[b.id] = (s.ms[b.id] ?? 0) + 1; continue; } s.ws[b.id] = (s.ws[b.id] ?? 0) + 1; } if (k) this.persist(); return k; }
  cardPrice(id: string) { const l = this.save.cards[id] ?? 0; return cardCost(CARD[id], Math.max(1, l + (l ? 0 : 1))); }
  buyCard(id: string) { const s = this.save, c = CARD[id], l = s.cards[id] ?? 0; if (!c || this.total < c.at || l >= CARD_MAX) return false; if (l === 0) { s.cards[id] = 1; if (s.equip.length < this.slots) s.equip.push(id); this.persist(); return true; } const p = cardCost(c, l); if (s.coins < p) return false; s.coins -= p; s.cards[id] = l + 1; this.persist(); return true; }
  equip(id: string) { const s = this.save, i = s.equip.indexOf(id); if (i >= 0) s.equip.splice(i, 1); else if (s.cards[id] && s.equip.length < this.slots) s.equip.push(id); else return false; this.persist(); return true; }
  labTime(id: string) { return labSecs(LAB[id], this.save.labs[id] ?? 0) * Math.pow(0.98, this.save.labs.lab ?? 0) * Math.pow(0.97, this.save.stars.lab ?? 0); }
  startLab(id: string, at = this.now(), repeat = false): boolean { const s = this.save, d = LAB[id], l = s.labs[id] ?? 0; if (!d || this.total < d.at || l >= d.max || s.jobs.some(j => j.id === id) || s.jobs.length >= this.labSlots) return false; const c = labCost(d, l); if (s.coins < c) return false; s.coins -= c; s.jobs.push({ id, start: at, end: at + this.labTime(id) * 1000, repeat }); this.persist(); return true; }
  tickLabs() { const s = this.save; let g = 0; for (;;) { const j = s.jobs.find(x => x.end <= this.now()); if (!j || g++ > 300) break; s.jobs.splice(s.jobs.indexOf(j), 1); s.labs[j.id] = Math.min(LAB[j.id].max, (s.labs[j.id] ?? 0) + 1); this.toast(`${LAB[j.id].name} reached level ${s.labs[j.id]}`, 'unlock'); if (j.repeat) this.startLab(j.id, j.end, true); this.persist(); } }
  // --- Recutting and the road -----------------------------------------------------
  get recutOpen() { return this.total >= RECUT_FROM; }
  get recutGain() { return this.recutOpen ? caratsFor(this.save.earned) : 0; }
  /** Trade coins and Workshop levels for carats. Everything else stays. */
  recut(): number {
    const s = this.save, n = this.recutGain; if (n < 5 || this.mode === 'run') return 0; const keep = 0.04 * (s.stars.keep ?? 0);
    s.carats += n; s.recuts++; s.coins = 0; s.earned = 0; s.since = TIERS.map(() => 0); const cutTo = (o: Record<string, number>) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, Math.floor(v * keep)]).filter(([, v]) => (v as number) > 0));
    s.ws = cutTo(s.ws); s.ms = {}; this.persist(); return n;
  }
  buyStar(id: string, n = 1): number { if (!this.shopOpen) return 0; const s = this.save, d = STAR[id]; let k = 0; while (d && k < n) { const l = s.stars[id] ?? 0, c = starCost(d, l); if (l >= d.max || s.carats < c) break; s.carats -= c; s.stars[id] = l + 1; k++; } if (k) this.persist(); return k; }
  roadWaiting(): { tier: number; i: number; cores: number }[] { const s = this.save, o: { tier: number; i: number; cores: number }[] = []; TIERS.forEach((_, t) => ROAD.forEach((w, i) => { if (s.best[t] >= w && !s.road[t]?.includes(w)) o.push({ tier: t, i, cores: roadCores(i, t) }); })); return o; }
  claimRoad(): number { const s = this.save, w = this.roadWaiting(); let n = 0; for (const x of w) { (s.road[x.tier] ??= []).push(ROAD[x.i]); n += x.cores; } s.cores += n; if (n) this.persist(); return n; }
  unlockUlt(id: string) { const s = this.save, c = ultUnlockCost(Object.keys(s.ult).length); if (!this.shopOpen || !ULT[id] || s.ult[id] || s.cores < c) return false; s.cores -= c; s.ult[id] = [0, 0, 0]; s.uq[id] = { lv: 0, xp: 0, br: 0, as: 0 }; if (s.ultEq.length < this.ultSlots) s.ultEq.push(id); this.persist(); return true; }
  /** Put an ultimate in or take it out. Returns false when every slot is taken. */
  equipUlt(id: string) { const s = this.save; if (!this.shopOpen || !s.ult[id]) return false; s.ultEq = this.equipped; const i = s.ultEq.indexOf(id); if (i >= 0) s.ultEq.splice(i, 1); else if (s.ultEq.length < this.ultSlots) s.ultEq.push(id); else return false; this.persist(); return true; }
  raiseUlt(id: string, t: 0 | 1 | 2) { const l = this.save.ult[id]; if (!this.shopOpen || !l || l[t] >= ULT[id].tracks[t].max || this.points(id) < 1) return false; l[t]++; this.persist(); return true; }
  resetUlt(id: string) { const s = this.save; if (!this.shopOpen || !s.ult[id]) return false; s.ult[id] = [0, 0, 0]; this.persist(); return true; }
  breakUlt(id: string) { const s = this.save, q = s.uq[id]; if (!this.shopOpen || !q || q.lv < ultCap(q.br) || q.lv >= ULT_MAX || s.cores < breakCost(q.br)) return false; s.cores -= breakCost(q.br); q.br++; this.persist(); return true; }
  setAspect(id: string, k: 0 | 1) { const q = this.save.uq[id]; if (!this.shopOpen || !q || q.lv < ASPECT_ONE) return false; q.as = k; this.persist(); return true; }
}
