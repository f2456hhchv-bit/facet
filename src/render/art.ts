/** All art is drawn in code. Sprites are painted once, then reused. */
export type Cv = HTMLCanvasElement;
export const cv = (w: number, h = w): [Cv, CanvasRenderingContext2D] => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')!]; };
const rng = (s: number) => () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t ^= t + Math.imul(t ^ (t >>> 7), 61 | t); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const glows = new Map<string, Cv>();
export function glow(col: string): Cv { let g = glows.get(col); if (!g) { const [c, x] = cv(64); const r = x.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, col); r.addColorStop(0.25, col + '88'); r.addColorStop(1, col + '00'); x.fillStyle = r; x.fillRect(0, 0, 64, 64); glows.set(col, (g = c)); } return g; }

type P = [number, number][];
const ngon = (n: number, r: number | number[], off = 0, sx = 1): P => Array.from({ length: n }, (_, i) => { const a = off + (i / n) * 6.2832, q = Array.isArray(r) ? r[i % r.length] : r; return [Math.cos(a) * q * sx, Math.sin(a) * q]; });
/** Outlines face +x, which is always turned towards the crystal. */
const SHAPES: Record<string, { p: P; core: [number, number]; hue: number; mark?: string }> = {
  shard: { p: [[1.1, 0], [0.1, .72], [-.9, .3], [-.7, -.45], [.2, -.7]], core: [.1, .05], hue: 262 },
  splinter: { p: [[1.35, 0], [-.5, .42], [-.9, .1], [-.6, -.38]], core: [-.1, .02], hue: 330 },
  slab: { p: [[.8, .75], [-.55, .95], [-.95, .35], [-.9, -.5], [-.4, -.95], [.85, -.7]], core: [0, .1], hue: 225 },
  lens: { p: ngon(12, 1), core: [.25, 0], hue: 355, mark: 'eye' },
  cluster: { p: ngon(8, [1.05, .62], .39), core: [0, 0], hue: 285 },
  volatile: { p: ngon(14, [1.12, .68]), core: [0, 0], hue: 12, mark: 'ember' },
  ward: { p: ngon(5, 1), core: [.1, 0], hue: 200, mark: 'ring' },
  phantom: { p: [[1.05, 0], [0, .85], [-1.05, .55], [-.45, 0], [-1.05, -.55], [0, -.85]], core: [.15, 0], hue: 175 },
  mender: { p: [[1, .34], [.34, .34], [.34, 1], [-.34, 1], [-.34, .34], [-1, .34], [-1, -.34], [-.34, -.34], [-.34, -1], [.34, -1], [.34, -.34], [1, -.34]], core: [0, 0], hue: 140 },
  leech: { p: [[1.05, .55], [.2, 1], [-.75, .7], [-1.05, 0], [-.75, -.7], [.2, -1], [1.05, -.55], [.25, -.3], [.1, 0], [.25, .3]], core: [-.4, 0], hue: 345 },
  anchor: { p: [[.9, .9], [-.9, .9], [-.6, 0], [-.9, -.9], [.9, -.9], [.6, 0]], core: [0, 0], hue: 245 },
  gilded: { p: ngon(6, [1, .86]), core: [.15, .1], hue: 42, mark: 'gold' },
  mote: { p: [[1, 0], [-.6, .75], [-.6, -.75]], core: [-.05, 0], hue: 285 },
  pod: { p: ngon(10, [1.1, .72]), core: [0, 0], hue: 105, mark: 'cells' },
  monolith: { p: [[1, .45], [.45, 1], [-.6, 1], [-1.05, .5], [-1.05, -.5], [-.6, -1], [.45, -1], [1, -.45]], core: [.1, 0], hue: 255, mark: 'eye' },
  hive: { p: ngon(12, [1.05, .78]), core: [0, 0], hue: 325, mark: 'cells' },
  comet: { p: [[1.3, 0], [.4, .62], [-.6, .75], [-1.3, .3], [-.8, 0], [-1.3, -.3], [-.6, -.75], [.4, -.62]], core: [.3, 0], hue: 205, mark: 'ember' },
  mirror: { p: ngon(10, [1, .9]), core: [.1, .1], hue: 190, mark: 'ring' },
  cantor: { p: ngon(16, [1.05, .9, .74, .9]), core: [.12, 0], hue: 48, mark: 'ring' },
  twin: { p: [[1.05, .2], [.5, .95], [-.5, .8], [-1.05, .1], [-.6, -.6], [.3, -.7]], core: [.1, .1], hue: 172, mark: 'eye' },
  eater: { p: [[1.1, .7], [.2, 1.02], [-.8, .8], [-1.1, 0], [-.8, -.8], [.2, -1.02], [1.1, -.7], [.35, -.2], [.35, .2]], core: [-.35, 0], hue: 22, mark: 'ember' },
  minster: { p: [[.95, .3], [1.12, .62], [.6, .7], [.45, 1.1], [-.2, .8], [-1, .95], [-1, -.95], [-.2, -.8], [.45, -1.1], [.6, -.7], [1.12, -.62], [.95, -.3]], core: [-.1, 0], hue: 222, mark: 'ring' },
  king: { p: ngon(20, [1.18, .82, .95, .82]), core: [0, 0], hue: 268, mark: 'void' },
  heart: { p: ngon(18, [1.08, .8]), core: [0, 0], hue: 275, mark: 'void' },
};
export interface Sprite { body: Cv[]; rim: Cv; size: number }
const sprites = new Map<string, Sprite>();
export function enemySprite(id: string, elite: boolean): Sprite {
  const k = id + elite, had = sprites.get(k); if (had) return had;
  const s = SHAPES[id], boss = ['monolith', 'hive', 'comet', 'mirror', 'heart', 'cantor', 'twin', 'eater', 'minster', 'king'].includes(id), R = boss ? 92 : 38, S = Math.ceil(R * 3), gold = s.mark === 'gold', hue = elite ? 42 : s.hue, body: Cv[] = [];
  const paint = (x: CanvasRenderingContext2D, crack: number) => {
    const r = rng(id.length * 97 + id.charCodeAt(0)); x.translate(S / 2, S / 2); x.lineJoin = 'round'; const n = s.p.length, C = [s.core[0] * R, s.core[1] * R];
    for (let i = 0; i < n; i++) {
      const a = s.p[i], b = s.p[(i + 1) % n], mx = (a[0] + b[0]) / 2, L = (gold ? 46 : 19) + (gold ? 26 : 18) * Math.max(0, mx) + r() * (gold ? 14 : 8);
      const g = x.createLinearGradient(C[0], C[1], (a[0] + b[0]) / 2 * R, (a[1] + b[1]) / 2 * R); g.addColorStop(0, `hsl(${hue} ${gold ? 80 : 34}% ${L * .7}%)`); g.addColorStop(1, `hsl(${hue + r() * 18 - 9} ${gold ? 85 : 38}% ${L * 1.35}%)`);
      x.fillStyle = g; x.beginPath(); x.moveTo(C[0], C[1]); x.lineTo(a[0] * R, a[1] * R); x.lineTo(b[0] * R, b[1] * R); x.closePath(); x.fill(); x.strokeStyle = `hsl(${hue} 40% ${gold ? 80 : 34}% / .55)`; x.lineWidth = boss ? 1.6 : 1; x.stroke();
    }
    x.beginPath(); s.p.forEach((p, i) => (i ? x.lineTo(p[0] * R, p[1] * R) : x.moveTo(p[0] * R, p[1] * R))); x.closePath(); x.strokeStyle = `hsl(${hue} ${elite || gold ? 90 : 45}% ${elite || gold ? 68 : 50}%)`; x.lineWidth = boss ? 3.5 : 2.4; x.stroke();
    const disc = (q: number, c: string) => { x.fillStyle = c; x.beginPath(); x.arc(C[0], C[1], R * q, 0, 7); x.fill(); };
    if (s.mark === 'eye') { disc(.46, '#0a0610'); disc(.3, '#ff5a5a'); disc(.13, '#ffe5dc'); }
    if (s.mark === 'ember') { disc(.4, '#ff6b3a66'); disc(.24, '#ffb07a'); disc(.1, '#fff4e4'); }
    if (s.mark === 'void') { disc(.5, '#020104'); x.strokeStyle = '#d9a8ff'; x.lineWidth = 3; x.stroke(); disc(.12, '#d9a8ff'); }
    if (s.mark === 'ring') { x.strokeStyle = `hsl(${hue} 80% 74%)`; x.lineWidth = boss ? 4 : 2.4; x.beginPath(); x.arc(C[0], C[1], R * .42, 0, 7); x.stroke(); }
    if (s.mark === 'cells') for (let i = 0; i < 7; i++) { const a = i * 1.047, q = i ? R * .46 : 0; x.fillStyle = id === 'pod' ? '#d6ff8f99' : '#ff8fc088'; x.beginPath(); ngon(6, R * .17).forEach((p, j) => (j ? x.lineTo(p[0] + Math.cos(a) * q, p[1] + Math.sin(a) * q) : x.moveTo(p[0] + Math.cos(a) * q, p[1] + Math.sin(a) * q))); x.fill(); }
    if (crack) { x.save(); x.beginPath(); s.p.forEach((p, i) => (i ? x.lineTo(p[0] * R, p[1] * R) : x.moveTo(p[0] * R, p[1] * R))); x.clip(); x.strokeStyle = '#f3ecff'; x.lineWidth = boss ? 2.6 : 1.7; for (let i = 0; i < crack * 3; i++) { let a = r() * 6.28, px = C[0], py = C[1]; x.beginPath(); x.moveTo(px, py); for (let j = 0; j < 4; j++) { a += r() * 1.2 - .6; px += Math.cos(a) * R * .3; py += Math.sin(a) * R * .3; x.lineTo(px, py); } x.globalAlpha = .75; x.stroke(); } x.restore(); }
  };
  for (let c = 0; c < 3; c++) { const [q, x] = cv(S); paint(x, c); body.push(q); }
  const [rim, x] = cv(S); x.translate(S / 2, S / 2); x.lineCap = 'round';
  s.p.forEach((a, i) => { const b = s.p[(i + 1) % s.p.length], nx = b[1] - a[1], ny = a[0] - b[0], f = nx / (Math.hypot(nx, ny) || 1); if (f < .1) return; x.beginPath(); x.moveTo(a[0] * R, a[1] * R); x.lineTo(b[0] * R, b[1] * R); x.strokeStyle = `rgba(255,246,230,${f})`; x.lineWidth = boss ? 6 : 4; x.stroke(); });
  const sp = { body, rim, size: S / R }; sprites.set(k, sp); return sp;
}

/** Leaded-glass floor, brightest near the crystal. */
export function floor(hue: number): Cv {
  const N = 1100, [c, x] = cv(N), r = rng(Math.round(hue) + 5), G = 17, st = N / (G - 1), pts: number[][][] = [];
  for (let j = 0; j <= G; j++) { pts.push([]); for (let i = 0; i <= G; i++) pts[j].push([(i - .5) * st + (r() - .5) * st * .75, (j - .5) * st + (r() - .5) * st * .75]); }
  x.fillStyle = `hsl(${hue} 35% 4%)`; x.fillRect(0, 0, N, N);
  for (let j = 0; j < G; j++) for (let i = 0; i < G; i++) { const a = pts[j][i], b = pts[j][i + 1], d = pts[j + 1][i], e = pts[j + 1][i + 1], flip = r() > .5; for (const t of flip ? [[a, b, d], [b, e, d]] : [[a, b, e], [a, e, d]]) {
    const mx = (t[0][0] + t[1][0] + t[2][0]) / 3 - N / 2, my = (t[0][1] + t[1][1] + t[2][1]) / 3 - N / 2, f = Math.max(0, 1 - Math.hypot(mx, my) / (N * .47)), v = r(), odd = v > .86 ? 55 : v < .12 ? -48 : 0;
    x.fillStyle = `hsl(${hue + odd + r() * 26 - 13} ${36 + 22 * f}% ${3.5 + f * f * (12 + r() * 12)}%)`; x.beginPath(); x.moveTo(t[0][0], t[0][1]); x.lineTo(t[1][0], t[1][1]); x.lineTo(t[2][0], t[2][1]); x.closePath(); x.fill(); x.strokeStyle = `hsl(${hue} 40% 2.5%)`; x.lineWidth = 4; x.stroke(); x.strokeStyle = `hsl(${hue} 60% 75% / ${.03 + f * .1})`; x.lineWidth = .8; x.stroke();
  } }
  return c;
}
export function rays(): Cv | null { const [c, x] = cv(512); if (!x.createConicGradient) return null; const g = x.createConicGradient(0, 256, 256), r = rng(9); let a = 0; g.addColorStop(0, 'rgba(255,255,255,0)'); while (a < .93) { const w = .012 + r() * .035, q = r() * .5 + .2; g.addColorStop(a + .004, 'rgba(255,255,255,0)'); g.addColorStop(a + w / 2, `rgba(255,250,240,${q})`); g.addColorStop(a + w, 'rgba(255,255,255,0)'); a += w + r() * .05; } g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 512, 512); x.globalCompositeOperation = 'destination-in'; const m = x.createRadialGradient(256, 256, 10, 256, 256, 256); m.addColorStop(0, '#fff'); m.addColorStop(1, 'transparent'); x.fillStyle = m; x.fillRect(0, 0, 512, 512); return c; }

export interface Look { dmg: number; hp: number; crit: number; thorn: number; aspd: number }
/** The crystal's shape is its build: spikes for damage, core for health, bright facets for crit, barbs for thorns. */
export function crystal(x: CanvasRenderingContext2D, R: number, t: number, k: Look, power = 1, hurt = 0) {
  const n = 8, light = t * .5; x.save(); x.lineJoin = 'round';
  if (k.thorn > 0) { const m = 16; x.fillStyle = '#e9e2ff'; for (let i = 0; i < m; i++) { const a = (i / m) * 6.2832 - t * .15, r1 = R * (1.0 + k.thorn * .75); x.globalAlpha = .75; x.beginPath(); x.moveTo(Math.cos(a) * r1, Math.sin(a) * r1); x.lineTo(Math.cos(a + .09) * R * .7, Math.sin(a + .09) * R * .7); x.lineTo(Math.cos(a - .09) * R * .7, Math.sin(a - .09) * R * .7); x.fill(); } x.globalAlpha = 1; }
  const star = (rot: number, ro: number, ri: number, alpha: number, sat: number) => { x.globalAlpha = alpha; for (let i = 0; i < n * 2; i++) { const a = rot + (i / (n * 2)) * 6.2832, b = rot + ((i + 1) / (n * 2)) * 6.2832, ra = i % 2 ? ri : ro, rb = i % 2 ? ro : ri, mid = (a + b) / 2, f = (Math.cos((mid - light) * 1 + (i % 2 ? .9 : -.4)) + 1) / 2, L = 40 + 50 * f * power; x.fillStyle = `hsl(${(mid * 57.3 + t * 24 + 360) % 360} ${sat * (1 - f * .45)}% ${L - hurt * 14}%)`; x.beginPath(); x.moveTo(0, 0); x.lineTo(Math.cos(a) * ra, Math.sin(a) * ra); x.lineTo(Math.cos(b) * rb, Math.sin(b) * rb); x.closePath(); x.fill(); x.strokeStyle = 'rgba(255,255,255,.5)'; x.lineWidth = R * .022; x.stroke(); } };
  star(-t * .12, R * (.92 + k.dmg * .5), R * .5, .55, 60); star(t * .2, R * (1 + k.dmg * .75), R * (.6 + k.hp * .08), .95, 42);
  const rc = R * (.36 + k.hp * .24); x.globalAlpha = 1; for (let i = 0; i < 8; i++) { const a = t * .2 + .2 + i * .7854, b = a + .7854, f = (Math.cos(a + .39 - light) + 1) / 2; x.fillStyle = hurt > .05 ? `hsl(${355} ${70 * hurt}% ${86 + 10 * f - hurt * 20}%)` : `hsl(${40 + k.crit * 10} ${20 + 50 * k.crit}% ${70 + 28 * f}%)`; x.beginPath(); x.moveTo(0, 0); x.lineTo(Math.cos(a) * rc, Math.sin(a) * rc); x.lineTo(Math.cos(b) * rc, Math.sin(b) * rc); x.fill(); }
  x.strokeStyle = '#ffffff'; x.lineWidth = R * .035; x.beginPath(); for (let i = 0; i < 8; i++) { const a = t * .2 + .2 + i * .7854; x.lineTo(Math.cos(a) * rc, Math.sin(a) * rc); } x.closePath(); x.stroke();
  if (k.crit > .1) { const g = (Math.sin(t * 1.7) + 1) / 2, a = Math.floor(t / 1.8) * 2.1, q = R * (.25 + k.crit * .6) * g; x.translate(Math.cos(a) * R * .8, Math.sin(a) * R * .8); x.fillStyle = '#fff'; x.beginPath(); for (let i = 0; i < 8; i++) { const b = i * .7854, z = i % 2 ? q * .12 : q; x.lineTo(Math.cos(b) * z, Math.sin(b) * z); } x.fill(); }
  x.restore();
}
