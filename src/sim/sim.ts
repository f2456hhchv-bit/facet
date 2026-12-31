import { ENEMIES, ENEMY, BOSS_ORDER } from '../data/enemies';
import { RELIC, isMark, markBoss } from '../data/relics';
import { RULE } from '../data/trials';
import { TIERS } from '../data/tiers';
import { ULT, ULTS, FUSIONS, OVER_MAX, overCost, overStep } from '../data/ultimates';
import { PERKS, PERK, PERK_EVERY, PERK_FROM } from '../data/perks';
import { UPGRADES, UPG } from '../data/upgrades';
import { computeStats, cashCost, type Levels, type Loadout, type Stats } from './stats';
import { nextBuy, type AutoSettings } from './autopilot';
import { SOURCE } from '../data/sources';
import type { EnemyDef, Tab } from '../data/types';

export const DT = 1 / 30;
/** Steep to wave 80, then the climb eases for thousands of waves without ever going flat. */
const TURN = 80, EASE = 0.6, STRETCH = 34;
const climb = (w: number, a: number, b: number) => { const n = Math.min(w, TURN) - 1, e = a * n + b * n * n; if (w <= TURN) return e; return e + ((a + 2 * b * n) * STRETCH / EASE) * (Math.pow(1 + (w - TURN) / STRETCH, EASE) - 1); };
export const waveHp = (w: number) => 4.2 * (1 + 0.22 * (w - 1)) * Math.exp(climb(w, 0.044, 0.001));
export const waveDmg = (w: number) => 5.2 * (1 + 0.16 * (w - 1)) * Math.exp(climb(w, 0.0373, 0.0005));
/** Rewards rise with the danger once the early game is over. */
const depth = (w: number) => (w <= TURN ? 0 : climb(w, 0.044, 0.001) - climb(TURN, 0.044, 0.001));
export const waveCount = (w: number) => Math.min(64, 7 + 0.6 * w);
export const waveCash = (w: number) => (1.6 + 0.07 * w) * Math.exp(depth(w) * 0.16);
export const waveCoin = (w: number) => 10 * (1 + 0.045 * w) * Math.exp(depth(w) * 0.12);
const TR = 3.2; // crystal radius in metres
const MAX_ALIVE = 170;
/** At high tide, shots lose most of their force past this many metres. */
export const MURK = 15;
/** An orb never hits harder than this many average shots, so orbs cannot carry a build past its wall. */
const ORB_HITS = 20;
const QUICK_CASH = 0.035;

export interface Enemy {
  id: number; def: EnemyDef; x: number; y: number; px: number; py: number; hp: number; max: number; dmg: number; spd: number;
  atkT: number; hits: number; slowT: number; rend: number; burnT: number; orbT: number; flash: number; tick: number; elite: boolean; ward: boolean; boss: boolean; shield: boolean; dead: boolean; trapped: boolean; life: number; firm: number; phase: number; stun: number; mk: boolean; hush: number; coat: number; grow: number; mark: number; wave: number;
}
interface Shot { x: number; y: number; px: number; py: number; t: Enemy | null; tx: number; ty: number; mul: number; b: number; last: number; kind: 0 | 1; dead: boolean; echo?: boolean; hops?: number }
interface Bolt { x: number; y: number; px: number; py: number; dmg: number; dead: boolean; by: string }
interface Mine { x: number; y: number; dmg: number; life: number; big: boolean }
/** Something to tap during a landmark fight. Untouched ones run out by themselves, so nobody has to tap. */
export interface Crack { kind: 'seal' | 'light' | 'key'; boss: Enemy; x: number; y: number; t: number; max: number }
const MARKS = new Set(['cantor', 'twin', 'eater', 'minster', 'king']);
interface Meteor { x: number; y: number; t: number; dmg: number }
export type Ev = { k: string; x: number; y: number; [key: string]: any };

/** Everything needed to resume a run from the start of a wave. Plain JSON. */
export interface RunState {
  tier: number; wave: number; eff: number; cash: number; coins: number; levels: Levels; perks: Levels; nextPerk: number; hp: number;
  cds: Record<string, number>; rng: number; lo: Loadout; total: number; time: number; kills: number;
  startWave: number; skipCoins: number; skipAt: number; bosses: number[]; lastStand: boolean; choices: string[]; wall: number; streak: number; safe: number; over: Levels; ux: Levels; known: number[]; trial: { ref: number; goals: number[]; day: number } | null; phoenix: boolean;
  /** Damage dealt by source and taken by enemy, for the report when the run ends. */
  dealt: Levels; took: Levels;
}

export function newRun(tier: number, lo: Loadout, total: number, seed: number, startWave = 1, skipAt = 0, safe = 0): RunState {
  const s = computeStats(lo, {}, {}, tier);
  let cash = 40 + s.start, coins = 0;
  for (let w = 1; w < startWave; w++) { cash += estimateWave(w, s, 'cash', tier); coins += estimateWave(w, s, 'coin', tier); }
  cash *= 1 + Math.min(100, startWave - 1) * QUICK_CASH; // stands in for the cash upgrades, free levels and interest of the skipped waves
  return { tier, wave: startWave, eff: startWave, cash, coins: 0, levels: {}, perks: {}, nextPerk: PERK_FROM, hp: s.hp, cds: {}, rng: seed >>> 0, lo, total, time: 0, kills: 0, startWave, skipCoins: Math.floor(coins), skipAt, bosses: [], lastStand: false, choices: [], wall: 0, streak: 0, safe, over: {}, ux: {}, known: [], trial: null, phoenix: false, dealt: {}, took: {} };
}
export const RUSH_FROM = 100;
export function estimateWave(w: number, s: Stats, what: 'cash' | 'coin', tier: number) {
  const n = waveCount(w) * s.count * 1.5 + (w % (TIERS[tier].bossEvery ?? 10) === 0 ? 20 : 0);
  return what === 'cash' ? n * waveCash(w) * s.cashB * s.cash + s.cashW : (n * waveCoin(w) * s.coinK + s.coinW) * s.coins * TIERS[tier].coin;
}

export class Sim {
  s!: Stats; run: RunState; auto: AutoSettings;
  enemies: Enemy[] = []; shots: Shot[] = []; bolts: Bolt[] = []; mines: Mine[] = []; meteors: Meteor[] = [];
  active: Record<string, number> = {}; // seconds left for each running ultimate
  dead = false; taken = 0; skin = 0; private want: { id: string; cost: number; over?: boolean } | null = null; wallHp = 0; wallT = 0; ev: Ev[] = []; headless: boolean;
  spin = 0; beamA = 0; eclipse = { x: 0, y: 0 }; waveT = 0; waveFired = false; fused: Set<string> = new Set();
  private queue: { d: EnemyDef; at: number; elite: boolean }[] = [];
  private uid = 1; tide = 0; gum = 0; private gumT = 0; killer = ''; cracks: Crack[] = []; focus: Enemy | null = null; finale = ''; private lights = 0; private after = false; private shotN = 0; private tally = 0; private calmT = 0; private conductT = 0; private fireT = 0; private surge = 0; private shk = 5; private mineT = 0; private echoT = 0; private ringR = -1; private ringHit = new Set<number>();
  private seekQ = 0; private seekT = 0; private rainQ = 0; private rainT = 0; private arcT = 0; private bossAlive: EnemyDef | null = null; private bursting = false;
  onWave?: (w: number) => void; onBoss?: (w: number) => void; onPerk?: () => void;

  constructor(run: RunState, auto: AutoSettings, headless = false) {
    this.run = run; this.auto = auto; this.headless = headless; this.recalc();
    this.run.hp = Math.min(this.run.hp, this.s.hp); this.wallHp = this.s.wallH * this.s.hp; this.beginWave();
  }
  rnd() { let t = (this.run.rng = (this.run.rng + 0x6d2b79f5) >>> 0); t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
  private emit(k: string, x: number, y: number, o?: object) { if (!this.headless && this.ev.length < 400) this.ev.push({ k, x, y, ...o }); }
  private hasRel = false;
  recalc() {
    this.hasRel = Object.keys(this.run.lo.rel ?? {}).length > 0;
    this.want = null;
    const old = this.s?.hp; this.s = computeStats(this.run.lo, this.run.levels, this.run.perks, this.run.tier);
    if (old && this.s.hp > old) this.run.hp += this.s.hp - old; // new health arrives filled
    this.run.hp = Math.min(this.run.hp, this.s.hp);
  }
  get spawnR() { return this.s.range + 24; }
  /** A relic's number at its current rank, or 0 when it is not carried. */
  rel(id: string) { const k = this.run.lo.rel?.[id]; return k ? RELIC[id].n(k) : 0; }
  get bossEvery() { let b = TIERS[this.run.tier].bossEvery ?? 10; for (const k of this.run.lo.tr ?? []) b = RULE[k]?.bossEvery ?? b; return b; }
  get twist() { return this.run.trial ? undefined : TIERS[this.run.tier].twist; }
  isTide(w: number) { return this.twist === 'tide' && (w % 3 === 0 || this.isBoss(w)) && !this.isMark(w); }
  isMark(w: number) { return !this.run.trial && isMark(w); }
  isBoss(w: number) { return w % this.bossEvery === 0 || this.isMark(w); }

  beginWave() {
    const r = this.run, w = r.wave, T = TIERS[r.tier], s = this.s;
    this.waveT = 0; this.queue = []; this.taken = 0; this.want = null; this.skin = s.skin * s.hp;
    this.tally = 0; const rules = (r.lo.tr ?? []).map(k => RULE[k]).filter(Boolean);
    // Landmark waves open on the boss alone, with a smaller crowd behind it.
    const mark = this.isMark(w), n = Math.round(waveCount(w) * s.count * (mark ? 0.6 : 1)), span = 11, wait = mark ? 7 : 0; this.cracks = []; this.focus = null;
    const pool = ENEMIES.filter(e => e.weight && w >= e.from).map(e => ({ e, w: e.weight * (T.bias?.[e.id] ?? 1) * rules.reduce((a, q) => a * (q.bias?.[e.id] ?? 1), 1) * (e.id === 'gilded' ? this.rel('gild') || 1 : 1) }));
    const sum = pool.reduce((a, b) => a + b.w, 0), elite = (T.elite ?? 0) + (w > 60 ? 0.01 : 0) + rules.reduce((a, q) => a + (q.elite ?? 0), 0);
    for (let i = 0; i < n; i++) {
      let x = this.rnd() * sum, d = pool[0].e;
      for (const q of pool) { x -= q.w; if (x <= 0) { d = q.e; break; } }
      this.queue.push({ d, at: wait + (i / n) * span + this.rnd() * 0.5, elite: this.rnd() < elite });
    }
    if (mark) { const b = markBoss(w); this.queue.push({ d: ENEMY[b], at: 1.5, elite: false }); if (b === 'twin') this.queue.push({ d: ENEMY.twin, at: 1.6, elite: false }); }
    else if (this.isBoss(w)) this.queue.push({ d: ENEMY[BOSS_ORDER[(Math.floor(w / this.bossEvery) - 1) % BOSS_ORDER.length]], at: 4, elite: false });
    if (this.twist === 'pods' && w >= 5 && !mark) for (let i = 0; i < (w >= 40 ? 3 : 2); i++) this.queue.push({ d: ENEMY.pod, at: 2 + i * 4, elite: false });
    this.queue.sort((a, b) => b.at - a.at); if (this.isTide(w)) this.emit('tide', 0, 0);
    if (w >= PERK_FROM && w >= r.nextPerk && !r.choices.length) this.offerPerk();
    this.onWave?.(w); this.emit('wave', 0, 0, { w, boss: this.isBoss(w) });
  }
  private endWave() {
    const r = this.run;
    // Rush: waves that cannot scratch you fly past, paid in full. Bosses near your best are always fought.
    r.streak = r.total >= RUSH_FROM && this.taken < this.s.hp * 0.05 && this.waveT < 16 ? r.streak + 1 : 0;
    let n = Math.min(r.streak, Math.floor(this.s.rush)), done = 0; this.closeWave();
    while (n-- > 0 && (!this.isBoss(r.wave) || (r.wave < r.safe && (!this.isMark(r.wave) || r.known.includes(r.wave))))) { r.cash += estimateWave(r.wave, this.s, 'cash', r.tier) - this.s.cashW; this.pay(estimateWave(r.wave, this.s, 'coin', r.tier) - this.s.coinW * this.s.coins * TIERS[r.tier].coin); r.kills += Math.round(waveCount(r.wave) * this.s.count); this.closeWave(); done++; }
    if (done) this.emit('rush', 0, 0, { n: done });
    this.beginWave();
  }
  private closeWave() {
    const r = this.run, s = this.s;
    r.cash += s.cashW + Math.min(r.cash * s.int, (40 + r.wave * 12) * Math.exp(depth(r.wave) * 0.16));
    this.pay(s.coinW * s.coins * TIERS[r.tier].coin);
    const free = (tab: Tab, c: number) => {
      if (this.rnd() >= c) return;
      const o = UPGRADES.filter(u => u.tab === tab && r.total >= u.at && this.level(u.id) < u.max);
      if (o.length) { const u = o[Math.floor(this.rnd() * o.length)]; r.levels[u.id] = (r.levels[u.id] ?? 0) + 1; this.emit('free', 0, 0, { id: u.id }); }
    };
    free('atk', s.freeA); free('def', s.freeD); free('utl', s.freeU);
    if (this.rnd() < s.pkC && r.hp < s.hp) { this.heal(s.hp * s.pkA); this.emit('mend', 0, 0); }
    r.wave++; if (this.rnd() >= s.skip) r.eff++;
    if (r.skipCoins && r.wave >= r.skipAt) { this.emit('skip', 0, 0, { n: r.skipCoins }); r.coins += r.skipCoins; r.skipCoins = 0; }
    this.recalc();
  }
  level(id: string) { return (this.run.lo.ws[id] ?? 0) + (this.run.levels[id] ?? 0); }
  buy(id: string): boolean {
    const r = this.run, u = UPG[id], c = cashCost(id, r.levels[id] ?? 0);
    if (!u || r.total < u.at || r.cash < c || this.level(id) >= u.max) return false;
    r.cash -= c; r.levels[id] = (r.levels[id] ?? 0) + 1; this.recalc(); return true;
  }
  offerPerk() {
    const o = PERKS.filter(p => (this.run.perks[p.id] ?? 0) < p.max), out: string[] = [];
    const want = this.rnd() < this.s.fourth ? 4 : 3; while (out.length < want && o.length) out.push(o.splice(Math.floor(this.rnd() * o.length), 1)[0].id);
    this.run.choices = out; if (out.length) this.onPerk?.();
  }
  takePerk(id: string) {
    const r = this.run; if (!r.choices.includes(id)) return;
    r.perks[id] = (r.perks[id] ?? 0) + 1; r.choices = []; this.recalc();
    r.nextPerk += PERK_EVERY * this.s.perkEvery; if (r.wave >= r.nextPerk) this.offerPerk();
  }
  /** Take every waiting perk in autopilot order. */
  autoPerks() { let g = 0; while (this.run.choices.length && g++ < 400) this.takePerk(this.pickPerk()); }
  private pay(c: number) { this.run.coins += this.run.trial ? c * 0.2 : c; } // trials pay in cores, so coins are a fifth
  private heal(n: number) { const h = this.run.hp + n; this.run.hp = Math.min(this.s.hp, h); const k = this.rel('spill') / 100 * this.s.hp; if (k && h > this.s.hp && this.skin < k) this.skin = Math.min(k, this.skin + h - this.s.hp); }

  // --- Ultimates -------------------------------------------------------------
  uv(id: string, t: 0 | 1 | 2) {
    const l = this.run.lo.ult[id]; if (!l) return 0; let v = ULT[id].tracks[t].v(l[t]);
    if (t === 0) { v *= 1 + overStep(id) * (this.run.over[id] ?? 0); if (id === 'stasis') v = Math.min(0.9, v); }
    if (t === 1) { if (id === 'arc' && this.asp(id, 1)) v += 6; if (id === 'seekers' && this.asp(id, 1)) v = Math.ceil(v * 1.5); if (id === 'rain' && this.asp(id, 0)) v = Math.ceil(v / 2); }
    return v;
  }
  asp(id: string, k: 0 | 1) { return !!this.run.lo.asp?.[id]?.[k]; }
  /** Overcharge: cash levels for an ultimate that last for this run. */
  charge(id: string): boolean { const r = this.run, l = r.over[id] ?? 0, c = overCost(l); if (!r.lo.ult[id] || l >= OVER_MAX || r.cash < c) return false; r.cash -= c; r.over[id] = l + 1; this.want = null; return true; }
  ready(id: string) { return !!this.run.lo.ult[id] && !(this.run.cds[id] > 0) && !(this.active[id] > 0); }
  on(id: string) { return this.active[id] > 0; }
  fuse(id: string) { return this.fused.has(id); }
  /** Average hit, crits included, so every attack upgrade also helps ultimates. */
  get power() { const s = this.s; return s.dmg * (1 + s.critC * (s.critF - 1)) * s.ultD * (this.fused.size ? 1 + this.rel('bond') / 100 : 1) * (Object.keys(this.run.lo.ult).length === 1 ? 1 + this.rel('lone') / 100 : 1); }
  cast(id: string): boolean {
    if (!this.ready(id) || this.dead) return false;
    const len: Record<string, number> = { eclipse: this.uv(id, 1), arc: 6, aurum: this.uv(id, 1), stasis: this.uv(id, 1), beam: this.uv(id, 1), wave: 2, seekers: 2.5, bloom: 6, rain: 5, echo: this.uv(id, 1) };
    this.active[id] = len[id]; this.run.cds[id] = this.uv(id, 2) * this.s.ultCd + len[id]; if (this.rnd() * 100 < this.rel('again')) this.run.cds[id] = len[id]; if (this.rel('conduct')) this.conductT = 8;
    if (id === 'eclipse') {
      let best = -1, bx = 0, by = 18;
      for (const e of this.enemies) { const d = Math.hypot(e.x, e.y); if (d > this.s.range || d < 8) continue; let n = 0; for (const o of this.enemies) if ((o.x - e.x) ** 2 + (o.y - e.y) ** 2 < 300) n++; if (n > best) { best = n; bx = e.x; by = e.y; } }
      const d = Math.hypot(bx, by) || 1, k = Math.max(15, Math.min(d, 24)) / d; this.eclipse = { x: bx * k, y: by * k };
    }
    if (id === 'wave') { this.after = false; this.ringR = TR; this.ringHit.clear(); }
    if (id === 'seekers') { this.seekQ = this.uv(id, 1); this.seekT = 0; }
    if (id === 'rain') { this.rainQ = this.uv(id, 1); this.rainT = 0; }
    if (id === 'bloom') { const n = this.uv(id, 1), a0 = this.rnd() * 6.28; for (let i = 0; i < n; i++) { const a = a0 + i * 2.4, r = this.s.range * (0.3 + 0.55 * Math.sqrt((i + 0.5) / n)); this.mines.push({ x: Math.cos(a) * r, y: Math.sin(a) * r, dmg: this.uv(id, 0) * this.power, life: 30, big: true }); } }
    if (id === 'echo' && this.asp(id, 1)) this.skin += this.s.hp * 0.25;
    this.run.ux[id] = (this.run.ux[id] ?? 0) + 1 + Math.sqrt(this.run.wave) / 5;
    this.emit('ult', 0, 0, { id }); return true;
  }
  private updateFusions() {
    for (const f of FUSIONS) {
      const now = this.on(f.a) && this.on(f.b);
      if (now && !this.fused.has(f.id)) { this.fused.add(f.id); for (const u of [f.a, f.b]) this.run.ux[u] = (this.run.ux[u] ?? 0) + 0.5 + Math.sqrt(this.run.wave) / 10; this.emit('fusion', 0, 0, { name: f.name, id: f.id }); if (f.id === 'swarm') this.seekQ += this.uv('seekers', 1); if (f.id === 'chain') for (const m of this.mines.splice(0)) this.blast(m.x, m.y, m.big ? 6 : 4, m.dmg * 3, '#f5a3ff'); }
      else if (!now) this.fused.delete(f.id);
    }
  }
  private closeUlt(id: string) {
    if (id === 'eclipse' && this.asp(id, 1)) this.blast(this.eclipse.x, this.eclipse.y, 14, this.power * this.uv(id, 0) * 8, '#a78bfa');
    if (id === 'wave' && this.asp(id, 0) && !this.after) { this.after = true; this.ringR = TR; this.ringHit.clear(); }
  }
  private stepUlts(dt: number) {
    const r = this.run, own = r.lo.ult;
    for (const id in own) { if (r.cds[id] > 0) r.cds[id] -= dt; if (this.active[id] > 0) { this.active[id] -= dt; if (this.active[id] <= 0) this.closeUlt(id); } }
    if (this.auto.ult !== 'off' && this.enemies.length > 2) for (const u of ULTS) {
      if (!this.ready(u.id)) continue;
      if (this.auto.ult === 'sync') {
        // Hold for a fusion partner that is nearly ready, then fire both together.
        const wait = FUSIONS.some(f => { const o = f.a === u.id ? f.b : f.b === u.id ? f.a : ''; return !!o && !!own[o] && !this.on(o) && r.cds[o] > 0 && r.cds[o] < 14; });
        if (wait) continue;
      }
      this.cast(u.id);
    }
    this.updateFusions();
    const P = this.power, s = this.s;
    if (this.on('eclipse')) {
      const { x, y } = this.eclipse;
      for (const e of this.enemies) {
        const dx = x - e.x, dy = y - e.y, d = Math.hypot(dx, dy); e.trapped = d < 20 && e.def.id !== 'anchor';
        if (e.trapped) { const f = Math.min(d, (e.boss ? 1.5 : 13) * dt * (1.4 - d / 24)); e.x += dx / (d || 1) * f; e.y += dy / (d || 1) * f; this.hurt(e, P * this.uv('eclipse', 0) * dt, '#a78bfa', true); }
      }
    }
    if (this.on('arc')) {
      this.arcT -= dt;
      if (this.arcT <= 0) {
        this.arcT = 0.3; this.chain(0, 0, this.uv('arc', 1), P * this.uv('arc', 0), s.range);
        if (this.fuse('stormeye')) { this.emit('storm', this.eclipse.x, this.eclipse.y); for (const e of this.enemies) if (e.trapped) this.hurt(e, P * this.uv('arc', 0), '#7dd3fc', true); }
      }
    }
    if (this.on('beam')) {
      this.beamA += dt * 1.1; const arms = this.fuse('twins') ? 2 : 1;
      for (let k = 0; k < arms; k++) {
        const a = this.beamA + k * Math.PI, cx = Math.cos(a), cy = Math.sin(a);
        for (const e of this.enemies) { const al = e.x * cx + e.y * cy, off = Math.abs(-e.x * cy + e.y * cx); if (al > 0 && al < s.range + 8 && off < e.def.r + (this.asp('beam', 1) ? 3.2 : 1.6)) { e.burnT = 3; this.hurt(e, P * this.uv('beam', 0) * dt * 3 * (e.boss && this.asp('beam', 0) ? 2 : 1), '#ff9ec4', true); if (this.fuse('prism') && this.rnd() < dt * 8) this.chain(e.x, e.y, 3, P * this.uv('beam', 0) * 0.3, 16, '#ff9ec4', e.id); } }
      }
    }
    if (this.ringR >= 0) {
      this.ringR += 55 * dt;
      for (const e of this.enemies) if (!this.ringHit.has(e.id) && Math.hypot(e.x, e.y) < this.ringR) {
        this.ringHit.add(e.id); this.push(e, this.uv('wave', 1)); if (this.asp('wave', 1)) this.heal(s.hp * 0.01); this.hurt(e, P * this.uv('wave', 0) * (this.after ? 0.5 : 1), '#ff8a5c', true);
        if (this.fuse('gilded')) { const c = e.def.coin * waveCoin(r.eff) * s.coinK * s.coins * TIERS[r.tier].coin * this.uv('aurum', 0); this.pay(c); this.emit('coin', e.x, e.y, { n: c }); }
      }
      if (this.ringR > this.spawnR) this.ringR = -1;
    }
    if (this.seekQ > 0) { this.seekT -= dt; if (this.seekT <= 0) { this.seekT = 0.12; this.seekQ--; const a = this.rnd() * 6.28; this.shots.push({ x: Math.cos(a) * 4, y: Math.sin(a) * 4, px: 0, py: 0, t: this.strongest(), tx: 0, ty: 0, mul: this.uv('seekers', 0) * s.ultD, b: 0, last: 0, kind: 1, dead: false }); } }
    if (this.rainQ > 0) {
      this.rainT -= dt;
      if (this.rainT <= 0) {
        this.rainT = 4.5 / this.uv('rain', 1); this.rainQ--; const cat = this.fuse('cataclysm'), e = this.enemies[Math.floor(this.rnd() * this.enemies.length)];
        const x = cat ? this.eclipse.x + this.rnd() * 6 - 3 : e ? e.x : this.rnd() * 40 - 20, y = cat ? this.eclipse.y + this.rnd() * 6 - 3 : e ? e.y : this.rnd() * 40 - 20;
        this.meteors.push({ x, y, t: 0.45, dmg: P * this.uv('rain', 0) * (cat ? 2 : 1) * (this.asp('rain', 0) ? 3 : 1) }); this.emit('meteor', x, y);
      }
    }
    for (let i = this.meteors.length; i--;) { const m = this.meteors[i]; m.t -= dt; if (m.t <= 0) { this.meteors.splice(i, 1); if (this.asp('rain', 1)) r.cash += waveCash(r.wave) * 3 * s.cashB * s.cash; this.blast(m.x, m.y, 5.5, m.dmg, '#9db4ff'); } }
  }
  /** Mines grow where enemies walk, so they move outwards as range does. */
  private mineSpot() { return Math.max(8, this.s.range * (0.3 + 0.6 * this.rnd())); }
  get ring() { return this.ringR; }
  /** The player touched the arena. Returns what was hit. */
  tap(x: number, y: number, rad: number): string {
    if (this.dead) return ''; let c: Crack | null = null, cd = rad;
    for (const k of this.cracks) { const d = Math.hypot(k.x - x, k.y - y); if (d < cd) { cd = d; c = k; } }
    if (c) {
      const e = c.boss, kind = c.kind; this.cracks.splice(this.cracks.indexOf(c), 1); this.emit('crack', c.x, c.y);
      if (kind === 'light') this.lights++;
      if (!this.cracks.some(k => k.boss === e && k.kind === kind)) {
        if (kind === 'seal') { e.hush = 0; e.shield = false; e.stun = 4; this.emit('broke', e.x, e.y, { t: 'Silence broken' }); }
        if (kind === 'key') { e.stun = 2.5; this.emit('broke', e.x, e.y, { t: 'Keystone cracked' }); this.hurt(e, e.max * 0.04, '#ffe08a', true); }
        if (kind === 'light' && this.lights === 3) { for (const k in this.run.cds) this.run.cds[k] = Math.max(0, this.run.cds[k] - 8); e.stun = 2.5; this.emit('broke', e.x, e.y, { t: 'Light restored' }); }
      }
      return 'crack';
    }
    for (const e of this.enemies) if ((e.mk || e.def.id === 'pod') && !e.dead && Math.hypot(e.x - x, e.y - y) < e.def.r + rad * 0.5) { this.focus = this.focus === e ? null : e; return 'focus'; }
    return '';
  }
  private seals(e: Enemy) { e.hush = 3.6; this.emit('sing', e.x, e.y); const a0 = Math.atan2(-e.y, -e.x); for (let i = 0; i < 3; i++) { const a = a0 + (i - 1) * 1.3; // on the inner side, so always on screen
 this.cracks.push({ kind: 'seal', boss: e, x: e.x + Math.cos(a) * 7.5, y: e.y + Math.sin(a) * 7.5, t: 3.6, max: 3.6 }); } }
  private steal(e: Enemy) { if (!Object.keys(this.run.lo.ult).length) return; this.lights = 0; this.emit('eat', e.x, e.y); const b = Math.atan2(e.y, e.x); for (let i = 0; i < 3; i++) { const a = b + (i - 1) * 1.1; this.cracks.push({ kind: 'light', boss: e, x: Math.cos(a) * 6, y: Math.sin(a) * 6, t: 3, max: 3 }); } }
  private keystone(e: Enemy) { const a = Math.atan2(-e.y, -e.x) + (this.rnd() - 0.5) * 2; this.emit('key', e.x, e.y); this.cracks.push({ kind: 'key', boss: e, x: e.x + Math.cos(a) * 5, y: e.y + Math.sin(a) * 5, t: 2.4, max: 2.4 }); }
  private stepCracks(dt: number) {
    for (let i = this.cracks.length; i--;) {
      const c = this.cracks[i], e = c.boss; c.t -= dt;
      if (c.kind === 'light') { const k = Math.min(1, dt / Math.max(dt, c.t)); c.x += (e.x - c.x) * k; c.y += (e.y - c.y) * k; }
      if (c.t > 0) continue; this.cracks.splice(i, 1);
      if (c.kind === 'light') { for (const k in this.run.lo.ult) if (!this.on(k)) this.run.cds[k] = Math.max(0, this.run.cds[k] ?? 0) + 2; this.emit('gulp', e.x, e.y); }
      if (c.kind === 'key') { e.hp = Math.min(e.max, e.hp + e.max * 0.09); this.emit('healring', e.x, e.y); }
      if (c.kind === 'seal' && !this.cracks.some(k => k.boss === e && k.kind === 'seal')) { const n = e.def.id === 'king' ? 10 : 7; this.emit('summon', e.x, e.y); for (let q = 0; q < n; q++) { const a = q / n * 6.283; this.spawn(ENEMY[q % 3 ? 'splinter' : 'slab'], false, [e.x + Math.cos(a) * 9, e.y + Math.sin(a) * 9]); } }
    }
  }
  private strongest() { if (this.focus && !this.focus.dead) return this.focus; let b: Enemy | null = null; for (const e of this.enemies) if (!e.dead && Math.hypot(e.x, e.y) < this.spawnR && (!b || e.hp > b.hp)) b = e; return b; }
  private chain(x: number, y: number, n: number, dmg: number, reach: number, col = '#7dd3fc', skip = 0) {
    const hit = new Set<number>([skip]), pts = [[x, y]];
    for (let i = 0; i < n; i++) {
      let b: Enemy | null = null, bd = i ? 18 * 18 : reach * reach;
      for (const e of this.enemies) { if (e.dead || hit.has(e.id)) continue; const d = (e.x - x) ** 2 + (e.y - y) ** 2; if (d < bd) { bd = d; b = e; } }
      if (!b) break; hit.add(b.id); x = b.x; y = b.y; pts.push([x, y]); if (col === '#7dd3fc' && this.asp('arc', 0)) b.rend = Math.min(3, b.rend + 0.03); this.hurt(b, dmg, col, true);
    }
    if (pts.length > 1) this.emit('bolt', x, y, { pts, col });
  }
  private blast(x: number, y: number, rad: number, dmg: number, col: string) {
    this.emit('blast', x, y, { r: rad, col });
    for (const e of this.enemies) if (!e.dead && (e.x - x) ** 2 + (e.y - y) ** 2 < (rad + e.def.r) ** 2) this.hurt(e, dmg, col, true);
  }

  // --- Combat ----------------------------------------------------------------
  spawn(d: EnemyDef, elite: boolean, at?: [number, number]) {
    if (this.enemies.length >= MAX_ALIVE && !d.boss) return;
    const r = this.run, T = TIERS[r.tier], s = this.s, a = this.rnd() * Math.PI * 2, R = MARKS.has(d.id) ? s.range + 5 : d.id === 'pod' ? s.range * (0.45 + 0.4 * this.rnd()) : this.spawnR;
    const coat = this.twist !== 'amber' || MARKS.has(d.id) ? 0 : d.boss ? 40 : d.id !== 'mote' && d.id !== 'gilded' && (d.id === 'slab' || this.rnd() < 0.3) ? 4 : 0;
    const hp = waveHp(r.eff) * d.hp * T.hp * s.eHp * (d.boss ? s.bHp * Math.min(1, 0.36 + r.wave * 0.0125) : 1) * (elite ? 4 : 1);
    // Landmarks come from the left or right, clear of the buttons above and the health bar below.
    const b = MARKS.has(d.id) ? (a < Math.PI ? 0 : Math.PI) + ((a * 7) % 1 - 0.5) * 0.5 : a;
    const x = at ? at[0] : Math.cos(b) * R, y = at ? at[1] : Math.sin(b) * R;
    this.enemies.push({ id: this.uid++, def: d, x, y, px: x, py: y, hp, max: hp, dmg: waveDmg(r.eff) * d.dmg * T.dmg * s.eDmg * (elite ? 1.5 : 1), spd: d.spd * s.eSpd * (d.boss ? s.bSpd : 1) * (1 + Math.min(0.5, r.eff * 0.002)), atkT: 0.4, hits: 0, slowT: 0, rend: 0, burnT: 0, orbT: 0, flash: 0, tick: this.rnd() * 3, elite, ward: false, boss: !!d.boss, shield: false, dead: false, trapped: false, life: 0, firm: 1, phase: 0, stun: 0, mk: MARKS.has(d.id), hush: 0, coat, grow: 5, mark: hp, wave: r.wave });
    if (d.boss) { this.bossAlive = d; this.emit('boss', x, y, { name: d.name }); }
  }
  private hurt(e: Enemy, n: number, col: string, ult = false, crit = 0) {
    const s0 = this.s;
    if (e.hush > 0) return 0; if (e.stun > 0) n *= 1.5;
    if (e.dead || (e.shield && !ult)) { if (e.shield) this.emit('deflect', e.x, e.y); return 0; }
    if (e.coat > 0) { // amber soaks shots by count, not by size
      if (ult && !e.boss) e.coat = 0; else { e.coat -= crit ? 2 : 1; this.emit(e.coat > 0 ? 'chip' : 'uncoat', e.x, e.y); return 0; }
      this.emit('uncoat', e.x, e.y);
    }
    if (!ult && this.tide > 0.5 && Math.hypot(e.x, e.y) > MURK) n *= 0.4; // deep water swallows distant shots
    n *= 1 + e.rend; if (e.trapped && this.asp('eclipse', 0)) n *= 1.4; if (this.hasRel) { const d = Math.hypot(e.x, e.y); if (d > s0.range * 0.67) n *= 1 + this.rel('far') / 100; if (d < 14) n *= 1 + this.rel('near') / 100; n *= 1 + this.rel('hunt') / 100 * Math.min(30, this.tally); } if (e.slowT > 0 && this.asp('stasis', 0)) n *= 1.3; if (e.boss) n *= 1 + s0.bossD; if (e.hp >= e.max) n *= 1 + s0.first; if (e.burnT > 0) n *= 1.5; if (e.ward) n *= 0.5;
    if (e.def.id === 'monolith') n *= 1 - 0.12 * Math.ceil((e.hp / e.max) * 4);
    // A landmark always gets to make its move, however hard you hit.
    if (e.mk && e.def.id !== 'twin') { const g = e.def.id === 'cantor' || e.def.id === 'king' ? [0.66, 0.33, 0][e.phase] : e.phase && !this.cracks.length ? 0 : 0.5; if (g && e.hp - n < g * e.max) n = Math.max(0, e.hp - g * e.max * 0.999); }
    const done = Math.min(n, e.hp), src = this.bursting ? 'burst' : ult ? SOURCE[col] ?? 'other' : 'shot'; e.hp -= n; if (done > 0) this.run.dealt[src] = (this.run.dealt[src] ?? 0) + done; e.flash = 1;
    if (crit || (!ult && n > 0)) this.emit('hit', e.x, e.y, { n, crit, col });
    if (e.hp <= 0 || (!e.boss && e.hp < e.max * s0.exec)) this.kill(e, col); return done;
  }
  private kill(e: Enemy, col: string) {
    if (e.dead) return; e.dead = true; this.tally++; if (this.rel('reap')) for (const k in this.run.cds) this.run.cds[k] -= this.rel('reap'); const r = this.run, s = this.s, d = e.def, m = e.elite ? 4 : 1; r.kills++;
    r.cash += d.cash * m * waveCash(r.wave) * s.cashB * s.cash * (this.on('aurum') && this.asp('aurum', 0) ? this.uv('aurum', 0) : 1);
    if (this.on('aurum') && this.asp('aurum', 1)) this.heal(s.hp * 0.005);
    let c = d.coin * m * waveCoin(r.wave) * s.coinK * s.coins * TIERS[r.tier].coin;
    if (this.on('aurum')) { c *= this.uv('aurum', 0); if (this.fuse('horizon') && e.trapped) c *= 2; }
    if (e.boss || e.elite || d.id === 'gilded') c *= s.trophy;
    if (this.rel('proud') && r.hp >= s.hp * 0.999) c *= 1 + this.rel('proud') / 100;
    if (this.rel('dice') && this.rnd() < 0.01) { c *= this.rel('dice'); this.emit('coin', e.x, e.y, { n: c }); }
    this.pay(c); this.emit('die', e.x, e.y, { d: d.id, col, elite: e.elite, coin: d.id === 'gilded' || e.elite || e.boss ? c : 0, boss: e.boss });
    if (s.burst && !this.bursting) { this.bursting = true; for (const o of this.enemies) if (!o.dead && !o.boss && (o.x - e.x) ** 2 + (o.y - e.y) ** 2 < 49) this.hurt(o, e.max * s.burst, col, true); this.bursting = false; }
    if (d.id === 'pod') { this.emit('blast', e.x, e.y, { r: 12, col: '#8fe07a' }); for (const o of this.enemies) if (!o.dead && o.def.id !== 'pod' && (o.x - e.x) ** 2 + (o.y - e.y) ** 2 < 144) this.hurt(o, o.max * (o.boss ? 0.06 : 0.35), '#8fe07a', true); }
    if (d.id === 'cluster') for (let i = 0; i < 4; i++) this.spawn(ENEMY.mote, false, [e.x + this.rnd() * 5 - 2.5, e.y + this.rnd() * 5 - 2.5]);
    if (e.boss) {
      const other = d.id === 'twin' ? this.enemies.find(o => o.def.id === 'twin' && !o.dead && o !== e && o.wave === e.wave) : undefined; if (this.rel('trophy')) for (const k in r.cds) r.cds[k] *= 1 - this.rel('trophy') / 100;
      if (this.focus === e) this.focus = null; this.cracks = this.cracks.filter(k => k.boss !== e);
      if (d.id === 'twin' && other && other.hp < other.max * 0.25) { this.emit('together', other.x, other.y); this.kill(other, col); return; }
      if (e.mk && !other) { this.finale = d.name; this.emit('finale', e.x, e.y, { name: d.name }); }
      if (d.id === 'twin' && other) { other.spd *= 2; other.dmg *= 2; other.hp = Math.min(other.max, other.hp + other.max * 0.25); this.emit('rage', other.x, other.y); }
      if (!other) { this.bossAlive = this.enemies.find(o => o.boss && !o.dead)?.def ?? null; r.bosses.push(e.wave); this.onBoss?.(e.wave); } // a slow kill still counts for the wave it came from
    }
  }
  private push(e: Enemy, f: number) { if (e.def.id === 'anchor') return; if (this.rel('ram') && !e.dead) this.hurt(e, this.s.dmg * this.rel('ram') * e.firm, '#ffd9a0', true); if (e.dead) return; if (e.boss) f *= 0.15; f *= e.firm; e.firm *= 0.86; /* each push works less, so nothing can be juggled forever */ const d = Math.hypot(e.x, e.y) || 1, nd = Math.min(this.spawnR, d + f); e.x *= nd / d; e.y *= nd / d; }
  private damageTower(n: number, x: number, y: number, by: Enemy | null, who: string) {
    const r = this.run, s = this.s; if (this.on('stasis')) n *= 0.7;
    if (by) n *= 1 - s.chill; if (this.rel('moss')) n *= 1 - Math.min(0.4, this.rel('moss') / 1000 * (r.wave - r.startWave)); n = Math.max(n * 0.05, n * (1 - s.defP) - s.defA); this.taken += n; r.took[who] = (r.took[who] ?? 0) + n; this.killer = who; if (by?.coat) { this.gum = Math.min(5, this.gum + 1); this.gumT = 4; }
    if (this.skin > 0) { const k = Math.min(n, this.skin); this.skin -= k; n -= k; }
    if (this.wallHp > 0) { this.wallHp -= n; if (this.wallHp <= 0) { this.wallT = s.wallR; this.emit('wallbreak', 0, 0); } } else r.hp -= n;
    this.calmT = 0; if (this.rel('spite')) for (const o of this.enemies) if (!o.dead && Math.hypot(o.x, o.y) < 14) this.hurt(o, n * this.rel('spite'), '#ff9d9d', true);
    this.emit('ouch', x, y, { n });
    if (by && s.thorns) this.hurt(by, by.max * s.thorns * (this.tide > 0.5 ? 2 : 1) * (by.boss ? 0.1 : 1) * (this.rel('barb') && this.rnd() < s.critC ? 1 + this.rel('barb') : 1), '#ffffff', true);
    if (r.hp <= 0) { if (this.rnd() < s.defy) { r.hp = s.hp * 0.1; this.emit('defy', 0, 0); } else if (this.rel('phoenix') && !r.phoenix) { r.phoenix = true; r.hp = s.hp * this.rel('phoenix') / 100; this.emit('defy', 0, 0); } else { r.hp = 0; this.dead = true; this.emit('dead', 0, 0); } }
  }
  private fire(x: number, y: number, mul: number) {
    const s = this.s, near: { e: Enemy; d: number }[] = [];
    for (const e of this.enemies) { if (e.dead) continue; const d = Math.hypot(e.x, e.y); if (d <= s.range + e.def.r) near.push({ e, d }); }
    if (!near.length) return false;
    near.sort((a, b) => (a.e === this.focus ? -1 : b.e === this.focus ? 1 : a.d - b.d)); const n = this.rnd() < s.msC ? s.msT : 1;
    if (n > 1 && this.twist === 'pods') { let k = 1; for (let i = 1; i < near.length && k < n; i++) if (near[i].e.def.id === 'pod') { const q = near[i]; near.splice(i, 1); near.splice(k++, 0, q); } } // spare shots go for pods
    for (let i = 0; i < Math.min(n, near.length); i++) this.shots.push({ x, y, px: x, py: y, t: near[i].e, tx: 0, ty: 0, mul, b: this.rnd() < s.bC ? s.bT : 0, last: 0, kind: 0, dead: false, echo: x !== 0 || y !== 0 });
    this.emit('shoot', x, y, { a: Math.atan2(near[0].e.y - y, near[0].e.x - x) }); return true;
  }
  private hitShot(p: Shot, e: Enemy) {
    const s = this.s;
    if (p.kind === 1) { this.hurt(e, s.dmg * (1 + s.critC * (s.critF - 1)) * p.mul, '#c5f26b', true); this.emit('blast', e.x, e.y, { r: 3, col: '#c5f26b' }); if (this.asp('seekers', 0)) this.blast(e.x, e.y, 5, s.dmg * (1 + s.critC * (s.critF - 1)) * p.mul * 0.5, '#c5f26b'); if (this.fuse('thunderbirds')) this.chain(e.x, e.y, 4, this.power * this.uv('arc', 0), 18, '#7dd3fc', e.id); p.dead = true; return; }
    const r0 = this.run; let n = s.dmg * p.mul * (p.echo && this.asp('echo', 0) && (e.boss || e.hp >= e.max) ? 2 : 1) * (1 + s.dpm * Math.hypot(e.x, e.y)), c = 0;
    if (this.rnd() < s.critC) { n *= s.critF; c = 1; if (this.rnd() < s.scC) { n *= s.scM; c = 2; } }
    if (!c && r0.lo.tr?.includes('crit')) n *= 0.1; if (this.rel('tenth') && ++this.shotN % 10 === 0) n *= this.rel('tenth'); if (p.hops) n *= Math.pow(1 + this.rel('prism') / 100, p.hops);
    if (s.rend) e.rend = Math.min(s.rend * 20, e.rend + s.rend);
    const done = this.hurt(e, n, c === 2 ? '#ffffff' : c ? '#ffe3a8' : '#dfe6ff', false, c);
    if (s.steal) this.heal(done * s.steal);
    if (!e.dead && this.rnd() < s.knC) this.push(e, s.knF);
    if (p.b > 0) { let b: Enemy | null = null, bd = 18 * 18; for (const o of this.enemies) { if (o.dead || o === e || o.id === p.last) continue; const d = ((o.x - e.x) ** 2 + (o.y - e.y) ** 2) * (o.def.id === 'pod' ? 0.05 : 1); if (d < bd) { bd = d; b = o; } } if (b) { p.b--; p.hops = (p.hops ?? 0) + 1; p.last = e.id; p.t = b; return; } }
    p.dead = true;
  }

  step(dt = DT) {
    if (this.dead) return; const r = this.run, s = this.s; r.time += dt; this.waveT += dt;
    while (this.queue.length && this.queue[this.queue.length - 1].at <= this.waveT) { const q = this.queue.pop()!; this.spawn(q.d, q.elite); }
    // Autopilot
    if (this.auto.on) { for (let i = 0; i < 12; i++) { const b = (this.want ??= this.plan()); if (!b || b.cost > r.cash || !(b.over ? this.charge(b.id) : this.buy(b.id))) break; } }
    if (this.auto.perks && r.choices.length) this.autoPerks();
    // Crystal
    if (s.regen) this.heal(s.regen * dt * (this.on('stasis') && this.asp('stasis', 1) ? 5 : 1));
    if (this.wallHp <= 0 && s.wallH > 0) { this.wallT -= dt; if (this.wallT <= 0) { this.wallHp = s.wallH * s.hp; this.emit('wall', 0, 0); } }
    if (this.wallHp > 0) this.wallHp = Math.min(this.wallHp, s.wallH * s.hp);
    this.surge -= dt; this.fireT -= dt; if (this.gum && (this.gumT -= dt) <= 0) this.gum = 0;
    this.tide = Math.max(0, Math.min(1, this.tide + (this.isTide(r.wave) && this.waveT > 1.5 && this.waveT < (this.isBoss(r.wave) ? 40 : 15) ? dt : -dt) / 1.5)); this.spin += dt * s.orbS * 1.15;
    this.calmT = Math.min(10, this.calmT + dt); this.conductT -= dt;
    const rate = s.aspd * (1 + this.rel('calm') / 100 * this.calmT) * (this.conductT > 0 ? 1 + this.rel('conduct') / 100 : 1) * (1 - 0.08 * this.gum) * (this.surge > 0 ? 3 : 1) * (this.bossAlive?.id === 'heart' ? 0.67 : 1);
    // Past eight volleys a second, shots merge into heavier ones. Same damage, far less work for the phone.
    const vol = Math.min(8, rate), heavy = rate / vol;
    let guard = 0;
    while (this.fireT <= 0 && guard++ < 4) { if (!this.fire(0, 0, heavy)) { this.fireT = 0; break; } this.fireT += 1 / vol; if (this.rnd() < s.rfC * heavy && this.surge <= 0) { this.surge = s.rfD; this.emit('surge', 0, 0); } }
    if (this.on('echo')) { this.echoT -= dt; if (this.echoT <= 0) { const a = r.time * 0.9; if (this.fire(Math.cos(a) * 9, Math.sin(a) * 9, this.uv('echo', 0) * heavy)) this.echoT = 1 / vol; else this.echoT = 0; } }
    if (s.shkR > 0) { this.shk -= dt; if (this.shk <= 0) { this.shk = s.shkF; this.emit('pulse', 0, 0, { r: s.shkR }); for (const e of this.enemies) if (Math.hypot(e.x, e.y) < s.shkR) this.push(e, 7); } }
    if (s.mineN > 0) { this.mineT -= dt; if (this.mineT <= 0) { this.mineT = 60 / s.mineN; const a = this.rnd() * 6.28, d = this.mineSpot(); if (this.mines.length < 40) this.mines.push({ x: Math.cos(a) * d, y: Math.sin(a) * d, dmg: s.dmg * s.mineD, life: 40, big: false }); } }
    this.stepUlts(dt);

    this.stepCracks(dt);
    // Enemies
    const E = this.enemies, stasis = this.on('stasis'), slow = 1 - this.uv('stasis', 0), stopR = this.wallHp > 0 ? 7.5 : TR;
    const wards: Enemy[] = []; for (const e of E) { e.ward = false; if (!this.on('eclipse')) e.trapped = false; if (e.def.id === 'ward') wards.push(e); }
    for (const w of wards) for (const e of E) if (e !== w && (e.x - w.x) ** 2 + (e.y - w.y) ** 2 < 81) e.ward = true;
    for (let i = 0, n = E.length; i < n; i++) {
      const e = E[i]; if (e.dead) continue; e.px = e.x; e.py = e.y; e.flash = Math.max(0, e.flash - dt * 7); e.burnT -= dt; e.orbT -= dt; e.tick += dt; e.life += dt;
      const d = Math.hypot(e.x, e.y) || 1, id = e.def.id; let v = e.spd;
      if (stasis && d < s.range && id !== 'anchor') { v *= e.boss ? (1 + slow) / 2 : slow; e.slowT = 0.2; } else e.slowT = 0;
      if (id === 'gilded') { const a = 0.75; const nx = -e.x / d, ny = -e.y / d; if (e.life < 9) { const k = d > 20 ? 1 : 0; e.x += (nx * k * 0.7 - ny * a) * v * dt; e.y += (ny * k * 0.7 + nx * a) * v * dt; } else { e.x -= nx * v * dt * 1.6; e.y -= ny * v * dt * 1.6; if (d > this.spawnR + 4) e.dead = true; } continue; }
      if (id === 'phantom' && e.tick > 3) { e.tick = 0; const nd = Math.max(6, d - 8), a = Math.atan2(e.y, e.x) + (this.rnd() - 0.5) * 0.7; this.emit('blink', e.x, e.y); e.x = Math.cos(a) * nd; e.y = Math.sin(a) * nd; e.px = e.x; e.py = e.y; continue; }
      if (id === 'mender' && e.tick > 2) { e.tick = 0; this.emit('healring', e.x, e.y); for (const o of E) if (!o.dead && o !== e && (o.x - e.x) ** 2 + (o.y - e.y) ** 2 < 100) o.hp = Math.min(o.max, o.hp + o.max * (o.boss ? 0.01 : 0.12)); }
      if (id === 'pod') { if (e.tick > 1) { e.tick = 0; let any = false; for (const o of E) if (!o.dead && o.def.id !== 'pod' && o.hp < o.max && Math.hypot(o.x, o.y) < s.range + 4) { o.hp = Math.min(o.max, o.hp + o.max * (o.boss ? 0.01 : 0.05)); any = true; } if (any) this.emit('healring', e.x, e.y); } continue; }
      if (id === 'hive' && e.tick > 2.6 && d > 8) { e.tick = 0; for (let k = 0; k < 2; k++) this.spawn(ENEMY.splinter, false, [e.x + this.rnd() * 6 - 3, e.y + this.rnd() * 6 - 3]); }
      if (id === 'comet') v *= e.tick % 6 > 4.4 ? 5 : 0.8;
      if (id === 'mirror') { const was = e.shield; e.shield = e.tick % 6 > 4; if (e.shield && !was) this.emit('shield', e.x, e.y); }
      if (e.boss) {
        const f = e.hp / e.max, king = id === 'king', quiet = !this.cracks.length, near = d < s.range;
        if (e.stun > 0) { e.stun -= dt; v = 0; e.atkT = Math.max(e.atkT, 0.3); }
        if (id === 'cantor' || king) { const want = f < 0.34 ? 2 : f < 0.67 ? 1 : 0; if (want > e.phase && quiet) { e.phase++; this.seals(e); } e.hush -= dt; e.shield = e.hush > 0; if (e.shield) { v = 0; e.atkT = Math.max(e.atkT, 0.3); } }
        if ((id === 'eater' || king) && near && quiet && e.stun <= 0 && e.tick > 8) { e.tick = 0; if (id === 'eater') e.phase = 1; if (!king || r.wave % 2 || this.rnd() < 0.5) this.steal(e); else this.keystone(e); }
        if (id === 'eater' && !Object.keys(r.lo.ult).length) e.phase = 1;
        if (id === 'minster' && near && quiet && e.stun <= 0) { e.grow -= dt; if (e.grow <= 0) { e.grow = 7; e.phase = 1; this.keystone(e); } }
      }
      const stop = e.def.ranged ? Math.min(e.def.ranged, s.range - 3) : stopR + e.def.r;
      if (d > stop) { const m = Math.min(v * dt, d - stop + 0.01); e.x -= e.x / d * m; e.y -= e.y / d * m; }
      else {
        e.atkT -= dt;
        if (e.atkT <= 0) {
          e.atkT = e.def.ranged ? 2 : 1; const dm = e.dmg * Math.pow(1.04, Math.min(60, e.hits++));
          if (e.def.ranged) { this.bolts.push({ x: e.x, y: e.y, px: e.x, py: e.y, dmg: dm, dead: false, by: id }); this.emit('lens', e.x, e.y); }
          else { this.damageTower(dm, e.x, e.y, id === 'volatile' ? null : e, id); if (id === 'volatile') { e.dead = true; this.emit('blast', e.x, e.y, { r: 6, col: '#ff5a5a' }); } if (id === 'leech' && !e.dead) e.hp = Math.min(e.max, e.hp + e.max * 0.25); if (this.dead) return; }
        }
      }
      if (s.orbs && e.orbT <= 0 && Math.abs(d - s.orbR) < e.def.r + 1.6) for (let k = 0; k < s.orbs; k++) { const a = Math.atan2(e.y, e.x) - this.spin - k * 6.28319 / s.orbs, gap = Math.abs(a - 6.28319 * Math.round(a / 6.28319)) * s.orbR; /* half a step of travel is added so fast orbs cannot skip past */ if (gap < e.def.r + 1.6 + s.orbS * 1.15 * s.orbR * dt / 2) { e.orbT = 0.7; if (this.rel('ember')) this.blast(e.x, e.y, 5, s.dmg * this.rel('ember'), '#ffb07a'); this.hurt(e, Math.min(e.max * (e.boss ? 0.015 : 0.34), s.dmg * (1 + s.critC * (s.critF - 1)) * ORB_HITS), '#b8fff2', true); break; } }
    }
    // Shots
    for (const p of this.shots) {
      p.px = p.x; p.py = p.y;
      if (!p.t || p.t.dead) { if (p.kind === 1) p.t = this.strongest(); else { let b: Enemy | null = null, bd = 144; for (const o of E) { if (o.dead) continue; const d = (o.x - p.x) ** 2 + (o.y - p.y) ** 2; if (d < bd) { bd = d; b = o; } } p.t = b; } if (!p.t) { p.dead = true; continue; } }
      const e = p.t, dx = e.x - p.x, dy = e.y - p.y, d = Math.hypot(dx, dy), m = (p.kind ? 60 : 95) * dt;
      if (d <= m + e.def.r * 0.6) { p.x = e.x; p.y = e.y; this.hitShot(p, e); } else { p.x += dx / d * m; p.y += dy / d * m; }
    }
    for (const b of this.bolts) { b.px = b.x; b.py = b.y; const d = Math.hypot(b.x, b.y), m = 26 * dt; if (d < stopR + m) { b.dead = true; if (this.rnd() < s.refl) { const o = this.strongest(); if (o) { this.hurt(o, b.dmg * 4, '#ff9d9d', true); this.emit('deflect', o.x, o.y); } continue; } this.damageTower(b.dmg, b.x, b.y, null, b.by); if (this.dead) return; } else { b.x -= b.x / d * m; b.y -= b.y / d * m; } }
    for (let i = this.mines.length; i--;) { const m = this.mines[i]; m.life -= dt; let hit = m.life <= 0; if (!hit) for (const e of E) if (!e.dead && (e.x - m.x) ** 2 + (e.y - m.y) ** 2 < (e.def.r + 1.5) ** 2) { hit = true; if (this.rnd() * 100 < this.rel('regrow')) { m.life = 40; const a = this.rnd() * 6.28, d = this.mineSpot(); this.mines.push({ ...m, x: Math.cos(a) * d, y: Math.sin(a) * d }); } this.mines.splice(i, 1); this.blast(m.x, m.y, (m.big ? 6 : 4) * (this.fuse('frost') ? 2 : 1), m.dmg * (m.big && this.asp('bloom', 1) ? 2 : 1), '#f5a3ff'); if (m.big && this.asp('bloom', 0)) for (const o of E) if ((o.x - m.x) ** 2 + (o.y - m.y) ** 2 < 64) this.push(o, 8); break; } if (m.life <= 0) this.mines.splice(this.mines.indexOf(m), 1); }
    clean(this.enemies); clean(this.shots); clean(this.bolts);
    if (!this.queue.length && ((!this.enemies.length && this.waveT > 1) || this.waveT > (this.enemies.some(e => e.mk) ? 80 : 24))) this.endWave();
  }
  /** Autopilot weighs overcharge against ordinary upgrades. */
  private plan() {
    const r = this.run, b = nextBuy(this.auto, r.total, r.lo.ws, r.levels, 'cash'); let best: typeof this.want = b, bs = b ? b.cost / (this.auto[UPG[b.id].tab] * UPG[b.id].w) : Infinity;
    if (this.auto.atk) for (const id in r.lo.ult) { const l = r.over[id] ?? 0, c = overCost(l), q = c / (this.auto.atk * 2); if (l < OVER_MAX && q < bs) { bs = q; best = { id, cost: c, over: true }; } }
    return best;
  }
  private pickPerk() {
    const pref = ['perk', 'dmg', 'hp', 'aspd', 'coins', 'orb', 'def', 'split', 'bounce', 'crit', 'critF', 'free', 'ultc', 'ultd', 'cash', 'thorn', 'surge', 'regen', 'reach', 'shell'];
    const c = [...this.run.choices].sort((a, b) => (PERK[a].trade ? 99 : pref.indexOf(a)) - (PERK[b].trade ? 99 : pref.indexOf(b))); return c[0];
  }
}
function clean(a: { dead: boolean }[]) { let j = 0; for (let i = 0; i < a.length; i++) if (!a[i].dead) a[j++] = a[i]; a.length = j; }
