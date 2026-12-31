import { MURK, type Sim, Ev } from '../sim/sim';
import { ULT } from '../data/ultimates'; import { TIERS } from '../data/tiers';
import { big } from '../fmt';
import { cv, glow, enemySprite, floor, rays, crystal, type Cv, type Look } from './art';
interface Bit { x: number; y: number; vx: number; vy: number; a: number; va: number; s: number; col: string; l: number; m: number }
interface Txt { x: number; y: number; t: string; col: string; l: number; m: number; s: number }
interface Ring { x: number; y: number; r: number; to: number; col: string; l: number; m: number; w: number }
interface Bolt { pts: number[][]; col: string; l: number }
export interface RenderOpts { motion: boolean; numbers: boolean; battery: boolean }
export class Renderer {
  private x: CanvasRenderingContext2D; private w = 0; private h = 0; private dpr = 1; private bits: Bit[] = []; private txt: Txt[] = []; private rings: Ring[] = []; private bolts: Bolt[] = [];
  private shake = 0; private flash = 0; private flashCol = '#ffffff'; private hurt = 0; private recoil = 0; private view = 40; private floorHue = -1; private floorCv!: Cv; private raysCv: Cv | null; private t = 0; private slow = 0; private q = 1; private banner = { t: '', s: '', l: 0, col: '#fff' }; private vig!: Cv;
  sound: (k: string, v?: number) => void = () => {};
  constructor(private c: HTMLCanvasElement, public o: RenderOpts) { this.x = c.getContext('2d', { alpha: false })!; this.raysCv = rays(); this.resize(); new ResizeObserver(() => this.resize()).observe(c); }
  resize() { const b = this.c.getBoundingClientRect(); this.dpr = Math.min(this.o.battery ? 1 : 2, devicePixelRatio || 1) * this.q; this.w = Math.max(50, b.width); this.h = Math.max(50, b.height); this.c.width = Math.round(this.w * this.dpr); this.c.height = Math.round(this.h * this.dpr); const [v, x] = cv(256); const g = x.createRadialGradient(128, 128, 70, 128, 128, 182); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(3,1,8,.82)'); x.fillStyle = g; x.fillRect(0, 0, 256, 256); this.vig = v; }
  private seen = false;
  reset() { this.seen = false; this.bits = []; this.txt = []; this.rings = []; this.bolts = []; this.banner.l = 0; this.flash = 0; this.shake = 0; }
  private map = { s: 1, x: 0, y: 0 }; private drama = 0; /** Where the buttons at the top end, in pixels. */ top = 0;
  /** Screen point to metres from the crystal. */
  toWorld(px: number, py: number) { const b = this.c.getBoundingClientRect(), m = this.map; return { x: (px - b.left - m.x) / m.s, y: (py - b.top - m.y) / m.s, rad: 34 / m.s }; }
  get announcing() { return this.banner.l > 0.2; }
  announce(t: string, s = '', col = '#fff') { this.banner = { t, s, l: 2.2, col }; }
  private cap() { return this.o.battery ? 90 : 320 * this.q; }
  private shatter(x: number, y: number, col: string, n: number, pow: number, s = 1) { for (let i = 0; i < n && this.bits.length < this.cap(); i++) { const a = Math.random() * 6.28, v = pow * (.3 + Math.random()); this.bits.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, a, va: Math.random() * 14 - 7, s: s * (.35 + Math.random() * .7), col: Math.random() < .35 ? '#ffffff' : col, l: 0, m: .35 + Math.random() * .5 }); } }
  private text(x: number, y: number, t: string, col: string, s = 1) { if (this.txt.length > 34) this.txt.shift(); this.txt.push({ x: x + Math.random() * 2 - 1, y, t, col, l: 0, m: .75, s }); }
  private bump(n: number) { if (this.o.motion) this.shake = Math.min(1.6, this.shake + n); }
  private pulse(col: string, n: number) { if (this.o.motion) { this.flash = Math.max(this.flash, n); this.flashCol = col; } }
  private consume(e: Ev) {
    const on = this.o.numbers;
    switch (e.k) {
      case 'die': this.shatter(e.x, e.y, e.col, e.boss ? 60 : e.d === 'mote' ? 4 : 9, e.boss ? 30 : 17, e.boss ? 2.6 : 1); this.sound(e.boss ? 'bossdie' : 'die'); if (e.boss) { this.bump(1.3); this.pulse('#ffffff', .5); this.rings.push({ x: e.x, y: e.y, r: 2, to: 34, col: '#fff', l: 0, m: .7, w: 1.2 }); } if (e.coin) this.text(e.x, e.y - 2, '+' + big(e.coin), '#ffc766', 1.25); break;
      case 'hit': if (e.crit && on) this.text(e.x, e.y - 1.5, big(e.n), e.col, e.crit === 2 ? 1.35 : 1); if (this.bits.length < this.cap() * .6) this.shatter(e.x, e.y, e.col, e.crit ? 3 : 1, 12, .55); break;
      case 'coin': this.text(e.x, e.y, '+' + big(e.n), '#ffc766'); break;
      case 'shoot': this.recoil = 1; this.sound('shoot'); break;
      case 'ouch': this.hurt = 1; this.bump(.12); this.shatter(e.x * .8, e.y * .8, '#ff5a5a', 3, 11, .7); if (on && e.n >= 1) this.text(0, 5, '−' + big(e.n), '#ff7a7a'); this.sound('ouch'); break;
      case 'bolt': this.bolts.push({ pts: e.pts, col: e.col, l: 0 }); break;
      case 'blast': this.rings.push({ x: e.x, y: e.y, r: .5, to: e.r, col: e.col, l: 0, m: .32, w: .9 }); this.shatter(e.x, e.y, e.col, 5, 16, .8); this.bump(.07); break;
      case 'pulse': this.rings.push({ x: 0, y: 0, r: 3, to: e.r, col: '#d8f6ff', l: 0, m: .45, w: .7 }); break;
      case 'healring': this.rings.push({ x: e.x, y: e.y, r: 1, to: 10, col: '#7cf0a4', l: 0, m: .5, w: .35 }); break;
      case 'shield': this.rings.push({ x: e.x, y: e.y, r: 7, to: 4.5, col: '#aef4ff', l: 0, m: .4, w: .6 }); break;
      case 'blink': this.shatter(e.x, e.y, '#6ff0d8', 5, 9, .7); break;
      case 'surge': this.rings.push({ x: 0, y: 0, r: 3, to: 9, col: '#ffe3a8', l: 0, m: .35, w: .5 }); break;
      case 'ult': { const u = ULT[e.id]; this.pulse(u.colour, .3); this.bump(.35); this.rings.push({ x: 0, y: 0, r: 3, to: 26, col: u.colour, l: 0, m: .6, w: .8 }); this.sound('ult'); break; }
      case 'fusion': this.announce(e.name, 'Fusion', '#ffe9c4'); this.pulse('#ffe9c4', .5); this.bump(.7); this.sound('fusion'); break;
      case 'wave': if (e.boss) this.sound('boss'); break;
      case 'boss': { const lm = /^The /.test(e.name); this.announce(e.name, lm ? 'Landmark' : 'Boss', lm ? '#ffe08a' : '#ff8f8f'); if (lm) { this.banner.l = 3; this.bump(1); this.sound('boss'); } break; }
      case 'crack': this.shatter(e.x, e.y, '#ffe08a', 14, 18, 1.1); this.rings.push({ x: e.x, y: e.y, r: 1, to: 7, col: '#ffe08a', l: 0, m: .3, w: .8 }); this.bump(.25); this.sound('crack'); break;
      case 'broke': this.text(e.x, e.y - 7, e.t, '#ffe08a', 1.5); this.shatter(e.x, e.y, '#ffffff', 34, 24, 1.6); this.rings.push({ x: e.x, y: e.y, r: 3, to: 20, col: '#ffffff', l: 0, m: .5, w: 1.2 }); this.pulse('#ffe08a', .5); this.bump(.8); this.sound('perk'); break;
      case 'summon': this.rings.push({ x: e.x, y: e.y, r: 14, to: 3, col: '#ff6b6b', l: 0, m: .5, w: 1 }); this.text(e.x, e.y - 7, 'It calls for help', '#ff8f8f', 1.3); this.sound('boss'); break;
      case 'gulp': this.shatter(e.x, e.y, '#ff8a4c', 8, 10, .9); this.sound('ouch'); break;
      case 'together': this.text(e.x, e.y - 7, 'Together', '#ffe08a', 1.6); break;
      case 'finale': this.announce(e.name + ' falls', 'Landmark cleared', '#ffe08a'); this.banner.l = 3; for (let i = 0; i < 3; i++) this.rings.push({ x: e.x, y: e.y, r: 2, to: 24 + i * 22, col: i % 2 ? '#ffffff' : '#ffe08a', l: -i * .1, m: .9, w: 2 }); this.shatter(e.x, e.y, '#ffe08a', 110, 40, 3); this.pulse('#ffffff', 1); this.bump(1.6); this.sound('fusion'); break;
      case 'mend': this.rings.push({ x: 0, y: 0, r: 14, to: 3, col: '#7cf0a4', l: 0, m: .6, w: .7 }); this.text(0, -6, 'Mended', '#7cf0a4', 1.1); break;
      case 'skip': this.text(0, -7, '+' + big(e.n) + ' skipped coins', '#ffc766', 1.3); break;
      case 'rush': this.announce(`+${e.n} ${e.n > 1 ? 'waves' : 'wave'}`, 'Rush', '#ffe3a8'); this.rings.push({ x: 0, y: 0, r: 4, to: this.view * 1.2, col: '#ffe3a8', l: 0, m: .8, w: 1 }); break;
      case 'sing': this.rings.push({ x: e.x, y: e.y, r: 3, to: 16, col: '#ffe08a', l: 0, m: .8, w: 1 }); this.pulse('#ffe08a', .3); this.bump(.5); this.sound('boss'); break;
      case 'eat': this.rings.push({ x: e.x, y: e.y, r: 26, to: 3, col: '#ff8a4c', l: 0, m: .6, w: .9 }); this.sound('boss'); break;
      case 'rage': this.shatter(e.x, e.y, '#ff5a5a', 24, 20, 1.2); this.text(e.x, e.y - 6, 'Enraged', '#ff7a7a', 1.3); this.bump(.6); break;
      case 'tide': if (!this.seen) { this.seen = true; this.announce('The tide comes in', 'Drowned Nave', '#8fdcff'); } break;
      case 'chip': this.shatter(e.x, e.y, '#ffbe4d', 2, 9, .6); break;
      case 'uncoat': this.shatter(e.x, e.y, '#ffbe4d', 8, 15, 1); break;
      case 'defy': this.announce('Defied', 'Death', '#fff'); this.pulse('#ffffff', .7); this.bump(1); break;
      case 'wallbreak': this.shatter(0, 0, '#bfe9ff', 36, 26, 1.2); this.bump(.6); this.sound('bossdie'); break;
      case 'dead': this.shatter(0, 0, '#ffffff', 120, 34, 2); this.bump(1.6); this.pulse('#ffffff', .9); this.sound('dead'); break;
    }
  }
  look(s: Record<string, number>, lv: (id: string) => number): Look { const k = (n: number, m: number) => Math.min(1, Math.log1p(n) / Math.log1p(m)); return { dmg: k(lv('dmg'), 160), hp: k(lv('hp'), 160), crit: Math.min(1, s.critC * 1.4), thorn: Math.min(1, s.thorns * 1.8), aspd: Math.min(1, s.aspd / 6) }; }
  frame(dt: number, sim: Sim | null, al: number, home: { look: Look; hue: number }) {
    const x = this.x, m = this.o.motion; this.t += dt;
    if (dt > .026 && !this.o.battery) { this.slow++; if (this.slow > 90 && this.q > .6) { this.q -= .2; this.slow = 0; this.resize(); } } else this.slow = Math.max(0, this.slow - .3);
    if (sim) { for (const e of sim.ev) this.consume(e); sim.ev.length = 0; }
    const hue = sim ? TIERS[sim.run.tier].hue : home.hue; if (hue !== this.floorHue) { this.floorHue = hue; this.floorCv = floor(hue); }
    const want = sim ? sim.s.range * 1.12 : 17; this.view += (want - this.view) * Math.min(1, dt * 3);
    const S = Math.min(this.w, this.h) / 2 / this.view, sh = this.shake * 5; this.shake = Math.max(0, this.shake - dt * 3.2);
    const cx = this.w / 2 + (Math.random() - .5) * sh, cy = this.h * (sim ? .5 : .46) + (Math.random() - .5) * sh; const sc = this.dpr * S; this.map = { s: S, x: this.w / 2, y: this.h * (sim ? .5 : .46) };
    x.setTransform(sc, 0, 0, sc, cx * this.dpr, cy * this.dpr); x.globalAlpha = 1; x.globalCompositeOperation = 'source-over';
    const cover = Math.max(this.w, this.h) / S * 1.12; x.drawImage(this.floorCv, -cover / 2, -cover / 2, cover, cover);
    x.globalCompositeOperation = 'lighter';
    if (this.raysCv) { x.save(); x.rotate(m ? this.t * .04 : 0); x.globalAlpha = .17; const R = this.view * 1.15; x.drawImage(this.raysCv, -R, -R, R * 2, R * 2); x.rotate(m ? -this.t * .09 : .5); x.globalAlpha = .1; x.drawImage(this.raysCv, -R * .8, -R * .8, R * 1.6, R * 1.6); x.restore(); }
    if (this.flash > .01) { x.globalAlpha = this.flash * .5; const g = glow(this.flashCol), R = this.view * 1.6; x.drawImage(g, -R, -R, R * 2, R * 2); this.flash *= Math.exp(-dt * 5); }
    x.globalAlpha = .4; x.drawImage(glow('#cfc4ff'), -13, -13, 26, 26);
    x.globalCompositeOperation = 'source-over'; x.globalAlpha = 1;
    const lm = !!sim && !sim.dead && (sim.enemies.some(e => e.mk) || (sim.isMark(sim.run.wave) && sim.waveT < 3)); this.drama += ((lm ? 1 : 0) - this.drama) * Math.min(1, dt * 2.5);
    if (this.drama > .02) { x.fillStyle = `rgba(4,1,9,${.52 * this.drama})`; x.fillRect(-cover / 2, -cover / 2, cover, cover); }
    if (sim) this.world(sim, al, S);
    // Crystal
    this.recoil *= Math.exp(-dt * 12); this.hurt *= Math.exp(-dt * 5);
    if (!sim?.dead) {
      const pulse = 1 + this.recoil * .06 + (m ? Math.sin(this.t * 2) * .015 : 0), R = (sim ? 4.1 * Math.max(1, this.view / 44) : 5.2) * pulse, L = sim ? this.look(sim.s, id => sim.level(id)) : home.look, hp = sim ? sim.run.hp / sim.s.hp : 1;
      crystal(x, R, m ? this.t : 2, L, .55 + .45 * hp, this.hurt); x.globalCompositeOperation = 'lighter'; x.globalAlpha = .16 + this.recoil * .22; x.drawImage(glow('#ffe9c8'), -R * 1.5, -R * 1.5, R * 3, R * 3); x.globalCompositeOperation = 'source-over'; x.globalAlpha = 1;
    }
    this.fx(dt); x.setTransform(this.dpr, 0, 0, this.dpr, 0, 0); x.drawImage(this.vig, 0, 0, this.w, this.h);
    if (this.banner.l > 0) { const b = this.banner; b.l -= dt; const a = Math.min(1, b.l * 1.6, Math.max(0, 3 - b.l) * 5 + (b.l < 2.2 ? (2.2 - b.l) * 5 : 0)); x.globalAlpha = Math.max(0, a); x.textAlign = 'center'; const y = Math.max(this.h * .27, this.top + 52); x.font = '600 15px "Barlow Semi Condensed",sans-serif'; x.fillStyle = '#d9d0ee'; x.fillText(b.s, this.w / 2, y - 26); x.font = `${Math.min(38, this.w / 11)}px Federo,serif`; x.lineWidth = 5; x.strokeStyle = 'rgba(8,4,16,.8)'; x.strokeText(b.t, this.w / 2, y + 6); x.fillStyle = b.col; x.fillText(b.t, this.w / 2, y + 6); x.globalAlpha = 1; }
  }
  private world(sim: Sim, al: number, S: number) {
    const x = this.x, s = sim.s, t = this.t, px = 1 / S;
    // Range edge: a ring of short glass strokes
    x.strokeStyle = 'rgba(226,214,255,.34)'; x.lineWidth = 1.6 * px; x.setLineDash([2.2, 1.1]); x.lineDashOffset = this.o.motion ? t * .6 : 0; x.beginPath(); x.arc(0, 0, s.range, 0, 7); x.stroke(); x.setLineDash([]);
    if (sim.on('stasis')) { x.fillStyle = 'rgba(142,240,228,.1)'; x.beginPath(); x.arc(0, 0, s.range, 0, 7); x.fill(); x.strokeStyle = 'rgba(142,240,228,.7)'; x.lineWidth = 2 * px; for (let i = 0; i < 6; i++) { const a = i * 1.047 + t * .1; x.beginPath(); x.moveTo(Math.cos(a) * 6, Math.sin(a) * 6); x.lineTo(Math.cos(a) * s.range, Math.sin(a) * s.range); x.stroke(); } }
    if (sim.on('aurum')) { x.globalCompositeOperation = 'lighter'; x.globalAlpha = .22 + Math.sin(t * 5) * .05; const R = s.range * 1.1; x.drawImage(glow('#ffb52e'), -R, -R, R * 2, R * 2); x.globalAlpha = 1; x.globalCompositeOperation = 'source-over'; }
    for (const q of sim.mines) { x.save(); x.translate(q.x, q.y); x.rotate(q.x + t * .4); const r = q.big ? 1.5 : 1.05; x.fillStyle = '#7d3f96'; x.strokeStyle = '#f7c1ff'; x.lineWidth = 1.4 * px; x.beginPath(); for (let i = 0; i < 6; i++) x.lineTo(Math.cos(i * 1.047) * r, Math.sin(i * 1.047) * r); x.closePath(); x.fill(); x.stroke(); x.fillStyle = '#ffe9ff'; x.beginPath(); x.arc(0, 0, r * .3, 0, 7); x.fill(); x.restore(); }
    if (sim.on('eclipse')) { const { x: ex, y: ey } = sim.eclipse; x.save(); x.translate(ex, ey); x.globalCompositeOperation = 'lighter'; x.globalAlpha = .8; x.drawImage(glow('#8b5cf6'), -17, -17, 34, 34); x.globalCompositeOperation = 'source-over'; x.globalAlpha = 1; x.fillStyle = '#030107'; x.beginPath(); x.arc(0, 0, 4.4, 0, 7); x.fill(); x.lineWidth = .55; for (let i = 0; i < 3; i++) { x.strokeStyle = ['#efe4ff', '#b794ff', '#7c4ddb'][i]; x.beginPath(); x.arc(0, 0, 4.8 + i * 1.7, t * (3 - i) + i, t * (3 - i) + i + 4.1); x.stroke(); } x.restore(); }
    if (sim.on('beam')) { x.globalCompositeOperation = 'lighter'; for (let k = 0; k < (sim.fuse('twins') ? 2 : 1); k++) { x.save(); x.rotate(sim.beamA + k * Math.PI); const L = s.range + 8; for (const [w, c] of [[4.4, 'rgba(255,90,160,.22)'], [2.2, 'rgba(255,158,196,.5)'], [.8, 'rgba(255,255,255,.95)']] as const) { x.fillStyle = c; x.beginPath(); x.moveTo(2, -w * .25); x.lineTo(L, -w / 2); x.lineTo(L, w / 2); x.lineTo(2, w * .25); x.fill(); } x.restore(); } x.globalCompositeOperation = 'source-over'; }
    // Pods feed everything near the crystal through thin roots
    for (const q of sim.enemies) if (q.def.id === 'pod' && !q.dead) { x.globalCompositeOperation = 'lighter'; x.globalAlpha = .5; x.drawImage(glow('#7be05a'), q.x - 7, q.y - 7, 14, 14); x.globalAlpha = 1; x.globalCompositeOperation = 'source-over'; x.strokeStyle = 'rgba(160,240,120,.38)'; x.lineWidth = 1.3 * px; let n = 0; for (const o of sim.enemies) { if (o.dead || o.def.id === 'pod' || o.hp >= o.max || Math.hypot(o.x, o.y) > s.range + 4) continue; if (n++ > 6) break; x.beginPath(); x.moveTo(q.x, q.y); x.quadraticCurveTo((q.x + o.x) / 2 + Math.sin(t * 2 + n) * 3, (q.y + o.y) / 2 + Math.cos(t * 2 + n) * 3, o.x, o.y); x.stroke(); } }
    // Enemies
    for (const e of sim.enemies) {
      const X = e.px + (e.x - e.px) * al, Y = e.py + (e.y - e.py) * al, d = Math.hypot(X, Y), sp = enemySprite(e.def.id, e.elite), r = e.def.r * (e.elite ? 1.3 : 1) * (e.boss ? 1.1 : 1.28) * Math.max(1, this.view / 46), z = r * sp.size, f = e.hp / e.max;
      x.save(); x.translate(X, Y); if (e.def.id === 'phantom') x.globalAlpha = .55 + Math.sin(t * 6 + e.id) * .2;
      if (e.ward) { x.strokeStyle = 'rgba(125,211,252,.75)'; x.lineWidth = 1.5 * px; x.beginPath(); x.arc(0, 0, r * 1.35, 0, 7); x.stroke(); }
      const a = Math.atan2(-Y, -X) + Math.sin(t * 1.5 + e.id) * .1; x.rotate(e.def.id === 'gilded' ? t * 2 : a); x.drawImage(sp.body[f > .66 ? 0 : f > .33 ? 1 : 2], -z / 2, -z / 2, z, z);
      x.globalCompositeOperation = 'lighter'; x.globalAlpha = Math.min(1, Math.max(.4, 1.4 - d / (s.range * 1.05)) + e.flash * .5); x.drawImage(sp.rim, -z / 2, -z / 2, z, z); if (e.flash > .3) { x.globalAlpha = e.flash * .5; x.drawImage(sp.body[0], -z / 2, -z / 2, z, z); }
      if (e.coat > 0) { x.globalCompositeOperation = 'source-over'; x.globalAlpha = .5; x.fillStyle = '#f0a02c'; x.beginPath(); for (let i = 0; i < 7; i++) x.lineTo(Math.cos(i * .898) * r * 1.2, Math.sin(i * .898) * r * 1.2); x.closePath(); x.fill(); x.globalAlpha = 1; x.strokeStyle = '#ffdc8a'; x.lineWidth = 2 * px; const k = e.coat / (e.boss ? 40 : 4); x.beginPath(); x.arc(0, 0, r * 1.38, 0, 6.283 * k); x.stroke(); x.globalCompositeOperation = 'lighter'; }
      if (e.slowT > 0) { x.globalAlpha = .4; x.drawImage(glow('#8ef0e4'), -r * 1.4, -r * 1.4, r * 2.8, r * 2.8); }
      x.restore();
      if (e.boss && !e.mk) { x.fillStyle = 'rgba(6,3,14,.8)'; x.fillRect(X - 5, Y - r - 2.6, 10, 1.1); x.fillStyle = e.shield ? '#aef4ff' : '#ff6b6b'; x.fillRect(X - 5, Y - r - 2.6, 10 * Math.max(0, f), 1.1); if (e.def.id === 'monolith') { x.strokeStyle = '#d9ccff'; x.lineWidth = .55; for (let i = 0; i < Math.ceil(f * 4); i++) { x.beginPath(); x.arc(X, Y, r * 1.28, i * 1.571 + t * .5, i * 1.571 + t * .5 + 1.25); x.stroke(); } } if (e.shield) { x.strokeStyle = '#c9f7ff'; x.lineWidth = .5; x.beginPath(); x.arc(X, Y, r * 1.35, 0, 7); x.stroke(); } }
    }
    // High water: dark past the line where shots lose their force
    if (sim.tide > .01) { const R = MURK * (3 - 2 * sim.tide), far = this.view * 3; x.fillStyle = `rgba(16,84,128,${.46 * sim.tide})`; x.beginPath(); x.rect(-far, -far, far * 2, far * 2); x.arc(0, 0, R, 0, 6.2832, true); x.fill(); for (let k = 0; k < 4; k++) { const q = R + ((k * 9 - (this.o.motion ? t * 3 : 0)) % 36 + 36) % 36 * (k ? 1 : 0); x.strokeStyle = `rgba(150,226,255,${(k ? .2 : .75) * sim.tide})`; x.lineWidth = (k ? 1.4 : 2.4) * px; x.beginPath(); for (let i = 0; i <= 60; i++) { const a = i * .10472, w = q + Math.sin(a * 9 + t * 2 + k) * .45; x.lineTo(Math.cos(a) * w, Math.sin(a) * w); } x.stroke(); } }
    for (let i = 0; i < sim.gum; i++) { const a = i * 1.257 + .5; x.fillStyle = 'rgba(240,160,44,.75)'; x.strokeStyle = '#ffdc8a'; x.lineWidth = 1.4 * px; x.beginPath(); x.arc(Math.cos(a) * 3.6, Math.sin(a) * 3.6, 1.3, 0, 7); x.fill(); x.stroke(); }
    if (sim.focus && !sim.focus.dead) { const e = sim.focus, R = e.def.r * 1.9; x.strokeStyle = '#ffe08a'; x.lineWidth = 2.4 * px; for (let i = 0; i < 4; i++) { const a = i * 1.571 + t * .8; x.beginPath(); x.arc(e.x, e.y, R, a, a + .8); x.stroke(); } }
    for (const e of sim.enemies) if (e.stun > 0) { x.strokeStyle = 'rgba(255,224,138,.8)'; x.lineWidth = 2 * px; x.beginPath(); for (let i = 0; i < 10; i++) { const a = i * .628 + t * 3, q = e.def.r * (i % 2 ? 1.35 : 1.65); x.lineTo(e.x + Math.cos(a) * q, e.y + Math.sin(a) * q); } x.closePath(); x.stroke(); }
    // Things to tap: a bright gem with a ring that runs down
    for (const c of sim.cracks) { const k = Math.max(0, c.t / c.max), z = 13 * px * (1 + Math.sin(t * 9) * .1), light = c.kind === 'light'; x.save(); x.translate(c.x, c.y); x.globalCompositeOperation = 'lighter'; x.drawImage(glow(light ? '#9fd8ff' : '#ffc94d'), -z * 3, -z * 3, z * 6, z * 6); x.globalCompositeOperation = 'source-over'; x.fillStyle = light ? '#e4f5ff' : '#fff3c9'; x.beginPath(); for (let i = 0; i < 8; i++) { const a = i * .7854 + t, q = i % 2 ? z * .42 : z; x.lineTo(Math.cos(a) * q, Math.sin(a) * q); } x.closePath(); x.fill(); x.strokeStyle = light ? '#9fd8ff' : '#ffc94d'; x.lineWidth = 3 * px; x.beginPath(); x.arc(0, 0, z * 1.75, -1.571, -1.571 + 6.283 * k); x.stroke(); x.restore(); }
    x.globalCompositeOperation = 'lighter';
    for (const b of sim.bolts) { const X = b.px + (b.x - b.px) * al, Y = b.py + (b.y - b.py) * al; x.drawImage(glow('#ff4d4d'), X - 1.9, Y - 1.9, 3.8, 3.8); }
    x.lineCap = 'round'; for (const p of sim.shots) { const X = p.px + (p.x - p.px) * al, Y = p.py + (p.y - p.py) * al, dx = p.x - p.px, dy = p.y - p.py, k = p.kind ? 1.6 : .9; if (p.px === 0 && p.py === 0 && p.kind) continue; x.strokeStyle = p.kind ? 'rgba(197,242,107,.85)' : 'rgba(255,248,232,.9)'; x.lineWidth = p.kind ? .75 : .42; x.beginPath(); x.moveTo(X - dx * k, Y - dy * k); x.lineTo(X, Y); x.stroke(); }
    for (const q of sim.meteors) { const k = q.t / .45; x.strokeStyle = 'rgba(157,180,255,.8)'; x.lineWidth = .9 * (1 - k) + .3; x.beginPath(); x.moveTo(q.x + k * 14, q.y - k * 34); x.lineTo(q.x + k * 14 + 3, q.y - k * 34 - 8); x.stroke(); x.lineWidth = 1 * px; x.beginPath(); x.arc(q.x, q.y, 5.5 * k + .5, 0, 7); x.stroke(); }
    if (sim.ring >= 0) { x.strokeStyle = 'rgba(255,138,92,.85)'; x.lineWidth = 1.5; x.beginPath(); x.arc(0, 0, sim.ring, 0, 7); x.stroke(); x.strokeStyle = 'rgba(255,220,196,.9)'; x.lineWidth = .4; x.stroke(); }
    x.globalCompositeOperation = 'source-over';
    if (s.orbs) { x.strokeStyle = 'rgba(126,226,208,.16)'; x.lineWidth = 1.2 * px; x.beginPath(); x.arc(0, 0, s.orbR, 0, 7); x.stroke(); }
    for (let k = 0; k < s.orbs; k++) { const a = sim.spin + k * 6.2832 / s.orbs, X = Math.cos(a) * s.orbR, Y = Math.sin(a) * s.orbR; x.save(); x.translate(X, Y); x.rotate(a * 2); x.fillStyle = '#56c9b6'; x.strokeStyle = '#e3fff9'; x.lineWidth = 1.4 * px; x.beginPath(); for (let i = 0; i < 6; i++) x.lineTo(Math.cos(i * 1.047) * 1.7, Math.sin(i * 1.047) * 1.7); x.closePath(); x.fill(); x.stroke(); x.restore(); }
    if (sim.on('echo')) { const a = sim.run.time * .9; x.save(); x.translate(Math.cos(a) * 9, Math.sin(a) * 9); x.globalAlpha = .7; crystal(x, 1.9, -t, { dmg: .4, hp: .2, crit: 0, thorn: 0, aspd: 0 }, .9); x.restore(); }
    if (sim.wallHp > 0) { const f = sim.wallHp / (s.wallH * s.hp); x.strokeStyle = `rgba(191,233,255,${.3 + .6 * f})`; x.lineWidth = .7; x.beginPath(); for (let i = 0; i <= 12; i++) x.lineTo(Math.cos(i * .5236) * 6.8, Math.sin(i * .5236) * 6.8); x.stroke(); }
  }
  private fx(dt: number) {
    const x = this.x; let j = 0;
    for (const b of this.bits) { b.l += dt; if (b.l >= b.m) continue; this.bits[j++] = b; b.x += b.vx * dt; b.y += b.vy * dt; b.vx *= 1 - 2.5 * dt; b.vy *= 1 - 2.5 * dt; b.a += b.va * dt; const k = 1 - b.l / b.m, s = b.s * (.4 + k * .6), c = Math.cos(b.a) * s, q = Math.sin(b.a) * s; x.globalAlpha = k; x.fillStyle = b.col; x.beginPath(); x.moveTo(b.x + c, b.y + q); x.lineTo(b.x - q * .6 - c * .5, b.y + c * .6 - q * .5); x.lineTo(b.x + q * .5 - c * .4, b.y - c * .5 - q * .4); x.fill(); } this.bits.length = j;
    x.globalCompositeOperation = 'lighter'; j = 0; for (const r of this.rings) { r.l += dt; if (r.l >= r.m) continue; this.rings[j++] = r; if (r.l < 0) continue; const k = r.l / r.m; x.globalAlpha = 1 - k; x.strokeStyle = r.col; x.lineWidth = r.w * (1 - k * .7); x.beginPath(); x.arc(r.x, r.y, r.r + (r.to - r.r) * (1 - (1 - k) ** 2), 0, 7); x.stroke(); } this.rings.length = j;
    j = 0; for (const b of this.bolts) { b.l += dt; if (b.l > .2) continue; this.bolts[j++] = b; x.globalAlpha = 1 - b.l / .2; for (const [w, c] of [[1.1, b.col], [.35, '#ffffff']] as const) { x.strokeStyle = c; x.lineWidth = w; x.beginPath(); b.pts.forEach((p, i) => { if (!i) return x.moveTo(p[0], p[1]); const o = b.pts[i - 1]; for (let n = 1; n < 4; n++) x.lineTo(o[0] + (p[0] - o[0]) * n / 4 + Math.random() * 2.4 - 1.2, o[1] + (p[1] - o[1]) * n / 4 + Math.random() * 2.4 - 1.2); x.lineTo(p[0], p[1]); }); x.stroke(); } } this.bolts.length = j;
    x.globalCompositeOperation = 'source-over'; x.textAlign = 'center'; j = 0; const u = this.view / 34; for (const t of this.txt) { t.l += dt; if (t.l >= t.m) continue; this.txt[j++] = t; const k = t.l / t.m; x.globalAlpha = 1 - k * k; x.font = `700 ${2.5 * t.s * u}px "Barlow Semi Condensed",sans-serif`; x.lineWidth = .5 * u; x.strokeStyle = 'rgba(8,4,16,.85)'; const y = t.y - k * 5 * u; x.strokeText(t.t, t.x, y); x.fillStyle = t.col; x.fillText(t.t, t.x, y); } this.txt.length = j; x.globalAlpha = 1;
  }
}
