import '@fontsource/federo/latin-400.css'; import '@fontsource/barlow-semi-condensed/latin-500.css'; import '@fontsource/barlow-semi-condensed/latin-700.css';
import './style.css';
import { Game } from './game'; import { load, type Save } from './save'; import { Renderer } from './render/renderer'; import { Sound } from './audio'; import { UI } from './ui/ui'; import { TIERS } from './data/tiers';

/** Some browsers block storage. The game still runs, and says so. */
const box = (() => { try { localStorage.setItem('facet.t', '1'); localStorage.removeItem('facet.t'); return localStorage as Pick<Storage, 'getItem' | 'setItem'>; } catch { return { getItem: () => null, setItem: () => { throw new Error('blocked'); } }; } })();
const { save, note } = load(box); const game = new Game(save, box), sound = new Sound();
document.body.innerHTML = '<main id="app"></main>';
let renderer!: Renderer; const lazy = { get r() { return renderer; } };
const ui = new UI(game, new Proxy({} as Renderer, { get: (_, k) => { const v = (lazy.r as any)[k]; return typeof v === 'function' ? v.bind(lazy.r) : v; }, set: (_, k, v) => { (lazy.r as any)[k] = v; return true; } }), sound, (s: Save) => { game.toHome(); game.save = s; game.persist(); ui.applySettings(); game.comeBack(); });
if (matchMedia('(prefers-reduced-motion: reduce)').matches && !save.savedAt) save.settings.motion = false;
renderer = new Renderer(document.querySelector('#cv')!, { ...save.settings }); renderer.sound = k => sound.play(k); ui.applySettings();
game.comeBack(); if (note) game.toast(note); game.persist(); if (!game.saveOk) game.toast('This browser is blocking saves, so progress will be lost when you close it.');

let last = performance.now(), uiT = 0, hidden = false;
const loop = (now: number) => {
  requestAnimationFrame(loop); if (hidden) return; const el = now - last; if (game.save.settings.battery && el < 31) return; last = now; const dt = Math.min(0.1, el / 1000);
  if (game.mode === 'away') game.workAway(14); if (game.mode === 'dead' && game.tryout && !game.tryout.done) game.tryout.work(8);
  const al = ui.blocking ? 1 : game.tick(dt), s = game.save;
  const lv = (id: string) => s.ws[id] ?? 0, k = (id: string) => Math.min(1, Math.log1p(lv(id)) / Math.log1p(160));
  renderer.frame(dt, game.mode === 'run' || game.mode === 'dead' ? game.sim : null, al, { look: { dmg: k('dmg'), hp: k('hp'), crit: Math.min(1, lv('critC') / 50), thorn: Math.min(1, lv('thorns') / 50), aspd: 0 }, hue: TIERS[s.tier].hue });
  uiT += dt; if (uiT > 0.12) { uiT = 0; game.tickLabs(); ui.update(); }
};
requestAnimationFrame(loop);
const hide = () => { if (hidden) return; hidden = true; game.leave(); sound.suspend(); }, back = () => { if (!hidden) return; hidden = false; last = performance.now(); game.comeBack(); if (game.mode === 'run' && !game.paused) sound.unlock(); };
document.addEventListener('visibilitychange', () => (document.hidden ? hide() : back())); addEventListener('pagehide', hide); addEventListener('pageshow', back);
if (import.meta.env.VITE_PWA && 'serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('./sw.js').catch(() => {});
if (import.meta.env.DEV || location.hash === '#debug') (window as any).facet = { game, ui };
