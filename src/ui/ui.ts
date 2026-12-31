import type { Game } from '../game'; import type { Sound } from '../audio'; import type { Renderer } from '../render/renderer';
import { UPGRADES, UPG } from '../data/upgrades'; import { ULTS, ULT, FUSIONS, ASPECTS, ASPECT_ONE, ASPECT_BOTH, ULT_SLOTS, ULT_MAX, OVER_MAX, overCost, overStep, ultUnlockCost, ultXpFor, ultCap, breakCost } from '../data/ultimates'; import { CARDS, CARD_MAX, CARD_SLOTS } from '../data/cards'; import { LABS, LAB, LAB_SLOTS, labCost } from '../data/labs'; import { TIERS, TIER_UNLOCK } from '../data/tiers'; import { PERK, PERK_FROM } from '../data/perks'; import { RELICS, RELIC, RELIC_MAX, RELIC_SLOTS, TRADE_FROM, nextMark, markBoss } from '../data/relics'; import { RULE, TRIAL_FROM, TRIAL_WINS } from '../data/trials';
import { ENEMIES, ENEMY } from '../data/enemies';
import { MASTERY, MASTERY_MAX } from '../data/mastery'; import { STARS, STAR, starCost, ROAD, roadCores, RECUT_FROM } from '../data/stars'; import { ENDLESS, CUT } from '../data/upgrades';
import { cashCost, coinCost, masteryCost } from '../sim/stats'; import { shares } from '../sim/report'; import { sourceName } from '../data/sources'; import { PRESETS } from '../sim/autopilot'; import { exportSave, importSave, freshSave, type Save } from '../save';
import { big, show, dur } from '../fmt'; import { ICON } from './icons'; import type { Tab } from '../data/types';
type Page = 'tower' | 'shop' | 'ult' | 'cards' | 'labs' | 'more' | 'road' | 'recut' | 'relics';
const $ = (s: string) => document.querySelector(s) as HTMLElement;
const TABS: [Tab, string][] = [['atk', 'Attack'], ['def', 'Defence'], ['utl', 'Utility']];
const price = (i: string, n: string | number) => `<span class="pr ${i}">${ICON[i]}${n}</span>`;

export class UI {
  page: Page = 'tower'; tab: Tab | 'ult' = 'atk'; amount = 1; private sig = ''; private scroll: Record<string, number> = {}; private modalSig = ''; private armed = ''; private hold = 0; private full = false; private ultSig = ''; private toasts: [string, string][] = []; private toasting = false;
  constructor(private g: Game, private r: Renderer, private snd: Sound, private replace: (s: Save) => void) {
    $('#app').innerHTML = `
    <section id="stage"><canvas id="cv" aria-label="The arena"></canvas>
      <div id="hud"><div class="money"><b id="cash"></b><span id="coins"></span><span id="cores"></span></div>
        <div class="ctl"><button data-a="slower" aria-label="Slower">−</button><button data-a="pause" id="pause" aria-label="Pause"></button><button data-a="faster" aria-label="Faster">+</button></div></div>
      <div id="title"><h1>FACET</h1><p id="sub"></p></div><div id="ults"></div><div id="boss" hidden></div><div id="toast" role="status"></div>
      <div id="bar"><div class="hp"><i id="hpf"></i><span id="hpt"></span></div><div class="wv"><b id="wv"></b><span id="wi"></span><i id="wf"></i></div></div></section>
    <section id="panel"><div id="body"></div><nav>${([['tower', 'Tower'], ['shop', 'Workshop'], ['ult', 'Ultimates'], ['cards', 'Cards'], ['labs', 'Labs'], ['more', 'More']] as const).map(([k, n]) => `<button data-p="${k}">${ICON[k]}<span>${n}</span><em></em></button>`).join('')}</nav></section>
    <div id="modal" hidden></div>`;
    g.toast = (t, k = '') => { this.toasts.push([t, k]); if (k === 'core' || k === 'unlock') this.snd.play('perk'); this.nextToast(); };
    const app = $('#app');
    app.addEventListener('click', e => { const b = (e.target as HTMLElement).closest('button') as HTMLButtonElement | null; if (!b) return; if (this.hold > 1) { this.hold = 0; return; } this.hold = 0; this.act(b); });
    $('#cv').addEventListener('pointerdown', e => { const w = this.r.toWorld((e as PointerEvent).clientX, (e as PointerEvent).clientY), hit = g.tap(w.x, w.y, w.rad); if (hit) this.buzz(hit === 'crack' ? 18 : 8); if (hit === 'focus') this.snd.play('buy'); });
    // Hold to keep buying. Moving a finger to scroll cancels it.
    let timer = 0, sx = 0, sy = 0; const stop = () => { clearTimeout(timer); clearInterval(timer); timer = 0; };
    app.addEventListener('pointerdown', e => { snd.unlock(); this.hold = 0; const b = (e.target as HTMLElement).closest('[data-up],[data-ws],[data-star],[data-over],[data-ut]') as HTMLButtonElement | null; stop(); if (!b) return; sx = e.clientX; sy = e.clientY; timer = window.setTimeout(() => { timer = window.setInterval(() => { this.hold = 2; if (!this.act(b)) stop(); }, 90); }, 380); });
    app.addEventListener('pointermove', e => { if (timer && Math.hypot(e.clientX - sx, e.clientY - sy) > 9) stop(); }); for (const n of ['pointerup', 'pointercancel', 'pointerleave']) app.addEventListener(n, stop);
    app.addEventListener('contextmenu', e => { if (!(e.target as HTMLElement).closest('textarea')) e.preventDefault(); });
    addEventListener('keydown', e => { if ((e.target as HTMLElement).tagName === 'TEXTAREA') return; if (e.key === ' ' && (e.target as HTMLElement).tagName !== 'BUTTON' && g.mode === 'run') { e.preventDefault(); g.paused = !g.paused; } });
  }
  private nextToast(waited = 0) { if (this.toasting || !this.toasts.length) return; if (this.r.announcing && this.g.mode === 'run' && waited < 14) { this.toasting = true; setTimeout(() => { this.toasting = false; this.nextToast(waited + 1); }, 250); return; } this.toasting = true; const [t, k] = this.toasts.shift()!, el = $('#toast'); el.textContent = t; el.className = 'on ' + k; setTimeout(() => { el.className = ''; setTimeout(() => { this.toasting = false; this.nextToast(); }, 260); }, 1700 + t.length * 22); }
  private buzz(n = 8) { if (this.g.save.settings.haptics) navigator.vibrate?.(n); }

  /** One place for every button. Returns whether anything happened. */
  private act(b: HTMLButtonElement): boolean {
    const g = this.g, s = g.save, d = b.dataset; let ok = true, buy = false;
    if (d.p) { if (d.p === this.page && g.mode === 'run' && d.p === 'tower') this.full = !this.full; else this.full = false; this.go(d.p as Page); return true; }
    if (d.tab) { this.scroll[this.key()] = $('#body').scrollTop; this.tab = d.tab as Tab | 'ult'; this.sig = ''; }
    else if (d.up) { buy = true; ok = false; const n = this.amount || 999; for (let i = 0; i < n && g.sim?.buy(d.up); i++) ok = true; }
    else if (d.ws) { buy = true; const n = this.amount || 9999; ok = ((s.ws[d.ws] ?? 0) >= UPG[d.ws].max ? g.buyMastery(d.ws, n) : g.buyWs(d.ws, n)) > 0; }
    else if (d.star) { buy = true; ok = g.buyStar(d.star, this.amount || 9999) > 0; }
    else if (d.a === 'later') { this.later = true; }
    else if (d.rtake) { ok = g.takeRelic(d.rtake); this.snd.play('fusion'); this.sig = ''; }
    else if (d.rtr) { buy = true; if (this.armed === d.rtr) { this.armed = ''; ok = g.startTrade(d.rtr); if (ok) $('#body').scrollTop = 0; } else { this.armed = d.rtr; setTimeout(() => { this.armed = ''; this.sig = ''; }, 3500); } this.sig = ''; }
    else if (d.rto !== undefined) { ok = g.endTrade(d.rto || null); if (ok && d.rto) this.snd.play('fusion'); this.sig = ''; }
    else if (d.req) { ok = g.equipRelic(d.req); this.sig = ''; if (!ok) g.toast('Every slot is taken. Take one out first.'); }
    else if (d.go) this.go(d.go as Page);
    else if (d.over) { buy = true; ok = false; const n = this.amount || 999; for (let i = 0; i < n && g.sim?.charge(d.over); i++) ok = true; }
    else if (d.ueq) { ok = g.equipUlt(d.ueq); this.sig = ''; if (!ok) g.toast('Every slot is taken. Take one out first.'); }
    else if (d.ubr) { buy = true; ok = g.breakUlt(d.ubr); this.sig = ''; }
    else if (d.urs) { ok = g.resetUlt(d.urs); this.sig = ''; }
    else if (d.uas) { ok = g.setAspect(d.uas, Number(d.i) as 0 | 1); this.sig = ''; }
    else if (d.cast) ok = !!g.sim?.cast(d.cast);
    else if (d.ul) { buy = true; ok = g.unlockUlt(d.ul); if (ok) this.sig = ''; }
    else if (d.ut) { buy = true; ok = g.raiseUlt(d.ut, Number(d.i) as 0 | 1 | 2); }
    else if (d.card) { buy = true; ok = g.buyCard(d.card); this.sig = ''; }
    else if (d.eq) { ok = g.equip(d.eq); this.sig = ''; if (!ok) g.toast('All card slots are full. Take one out first.'); }
    else if (d.lab) { buy = true; ok = g.startLab(d.lab); this.sig = ''; }
    else if (d.rep) { const j = s.jobs.find(x => x.id === d.rep); if (j) j.repeat = !j.repeat; g.persist(); this.sig = ''; }
    else if (d.perk) { g.sim?.takePerk(d.perk); this.snd.play('perk'); }
    else if (d.tier) { s.tier = Number(d.tier); g.persist(); this.sig = ''; }
    else if (d.pre) { Object.assign(s.auto, PRESETS[d.pre]); g.persist(); this.sig = ''; }
    else if (d.w) { const t = d.w as Tab; s.auto[t] = Math.max(0, Math.min(9, s.auto[t] + Number(d.n))); g.persist(); this.sig = ''; }
    else if (d.set) { const k = d.set as keyof Save['settings']; s.settings[k] = !s.settings[k]; this.applySettings(); g.persist(); this.sig = ''; }
    else switch (d.a) {
      case 'start': case 'quick': this.scroll = {}; this.later = false; g.start(d.a === 'quick'); if (d.a === 'quick' && !s.auto.on) { g.paused = true; g.toast('Spend your cash, then press play'); } this.r.reset(); { const t = TIERS[s.tier]; if (t.twistName) this.r.announce(t.name, t.twistName, '#d9c8ff'); } this.go('tower'); break;
      case 'trial': this.scroll = {}; g.startTrial(); this.r.reset(); this.go('tower'); this.r.announce('The trial', 'Today', '#ffe08a'); break;
      case 'pause': if (g.mode === 'run') g.paused = !g.paused; break;
      case 'slower': s.speed = Math.max(1, s.speed - .5); break;
      case 'faster': { const m = g.sim?.s.speed ?? 3; if (s.speed >= m) { ok = false; g.toast(`Top speed is ×${m}. The Clockwork lab raises it.`); } else s.speed = Math.min(m, s.speed + .5); break; }
      case 'amt': this.amount = this.amount === 1 ? 5 : this.amount === 5 ? 0 : 1; this.sig = ''; break;
      case 'auto': s.auto.on = !s.auto.on; g.persist(); this.sig = ''; break;
      case 'aperk': s.auto.perks = !s.auto.perks; g.persist(); this.sig = ''; break;
      case 'ault': s.auto.ult = s.auto.ult === 'off' ? 'auto' : s.auto.ult === 'auto' ? 'sync' : 'off'; g.persist(); this.sig = ''; break;
      case 'all': { buy = true; const n = g.spendAll(); ok = n > 0; if (n) g.toast(`Bought ${n} ${n > 1 ? 'upgrades' : 'upgrade'}`); break; }
      case 'end': if (this.armed === 'end') { this.armed = ''; g.endRun(); } else { this.armed = 'end'; setTimeout(() => { this.armed = ''; this.sig = ''; }, 3500); } this.sig = ''; break;
      case 'claim': { const n = g.claimRoad(); ok = n > 0; if (n) g.toast(`+${n} cores`, 'core'); this.sig = ''; break; }
      case 'rest': g.sim?.autoPerks(); this.snd.play('perk'); break;
      case 'recut': if (this.armed === 'recut') { this.armed = ''; const n = g.recut(); if (n) { g.toast(`Recut. +${n} carats`, 'core'); this.snd.play('fusion'); } } else { this.armed = 'recut'; setTimeout(() => { this.armed = ''; this.sig = ''; }, 4000); } this.sig = ''; break;
      case 'home': g.toHome(); this.r.reset(); this.go('tower'); break;
      case 'shuffle': buy = true; ok = g.shuffleRelics(); this.sig = ''; break;
      case 'relic': g.toHome(); this.r.reset(); this.go('relics'); break;
      case 'spend': { const a = g.tryout?.advice; if (a?.id) this.tab = UPG[a.id].tab; } g.toHome(); this.r.reset(); this.go('shop'); break;
      case 'stand': g.resumeAfterAway(); this.r.reset(); if (g.sim) this.r.announce(s.run?.lastStand ? 'Last stand' : 'Wave ' + g.sim.run.wave, '', '#fff'); this.go('tower'); break;
      case 'autohelp': this.go('more'); requestAnimationFrame(() => $('#autopilot')?.scrollIntoView()); break;
      case 'copy': { const t = $('#code') as HTMLTextAreaElement; t.value = exportSave(s); t.select(); navigator.clipboard?.writeText(t.value).then(() => g.toast('Save code copied'), () => g.toast('Select the code and copy it by hand')); break; }
      case 'load': { const t = $('#code') as HTMLTextAreaElement; try { const n = importSave(t.value); this.replace(n); g.toast('Save loaded'); } catch (e) { ok = false; g.toast((e as Error).message); } this.sig = ''; break; }
      case 'wipe': if (this.armed === 'wipe') { this.armed = ''; this.replace(freshSave()); g.toast('Started again from nothing'); } else { this.armed = 'wipe'; setTimeout(() => { this.armed = ''; this.sig = ''; }, 3500); } this.sig = ''; break;
      default: ok = false;
    }
    if (buy) { this.snd.play(ok ? 'buy' : 'no'); if (ok) { this.buzz(); b.classList.remove('pop'); void b.offsetWidth; b.classList.add('pop'); } }
    this.update(); return ok;
  }
  applySettings() { const s = this.g.save.settings; this.snd.on = s.sound; if (s.sound) this.snd.unlock(); else this.snd.suspend(); const was = this.r.o.battery; this.r.o = { motion: s.motion, numbers: s.numbers, battery: s.battery }; if (was !== s.battery) this.r.resize(); document.documentElement.classList.toggle('still', !s.motion); }
  private key() { return this.page + (this.page === 'tower' || this.page === 'shop' ? this.tab : '') + this.g.mode; }
  private lastKey = ''; private later = false;
  /** The bar across the top of the arena during a landmark fight. */
  private bossBar() {
    const sim = this.g.sim, el = $('#boss'), l = this.g.mode === 'run' && sim ? sim.enemies.filter(e => e.mk && !e.dead) : []; el.hidden = !l.length; if (!l.length || !sim) return;
    const id = l[0].def.id, k = sim.cracks[0]?.kind, tip = k === 'seal' ? 'Tap the three seals' : k === 'light' ? 'Tap the lights before it eats them' : k === 'key' ? 'Tap the keystone' : l.some(e => e.stun > 0) ? 'Stunned. It takes half as much again' : id === 'twin' ? (l.length > 1 ? 'Tap one to focus it. Finish them together' : 'Enraged') : sim.focus ? 'Focused' : 'Tap it to focus your shots';
    this.html('#boss', `<b>${l[0].def.name}</b>${l.map(e => `<i class="${e === sim.focus ? 'fo' : ''}"><u style="width:${Math.max(0, e.hp / e.max * 100).toFixed(1)}%"></u></i>`).join('')}<span class="${k ? 'go' : ''}">${tip}</span>`);
  }
  go(p: Page) { if (this.lastKey) this.scroll[this.lastKey] = this.lastKey.endsWith(this.g.mode) ? $('#body').scrollTop : 0; this.page = p; this.sig = ''; this.update(); }

  // --- Pages (built once per change, then only their numbers are refreshed) -----
  private build() {
    const g = this.g, s = g.save, run = g.mode === 'run', T = g.total; let h = '';
    if (this.tab === 'ult' && !(run && this.page === 'tower')) this.tab = 'atk';
    const four = run && this.page === 'tower' && Object.keys(g.sim!.run.lo.ult).length > 0;
    const seg = `<div class="seg ${four ? 'four' : ''}">${TABS.map(([k, n]) => `<button data-tab="${k}" class="${k} ${this.tab === k ? 'on' : ''}">${n}</button>`).join('')}${four ? `<button data-tab="ult" class="ult ${this.tab === 'ult' ? 'on' : ''}">Ults</button>` : ''}<button data-a="amt" class="amt" aria-label="Buy amount">${this.amount ? '×' + this.amount : 'Max'}</button></div>`;
    const tiles = (attr: string) => { const l = UPGRADES.filter(u => u.tab === this.tab), open = l.filter(u => T >= u.at), next = l.filter(u => T < u.at); return `<div class="grid ${this.tab}">${open.map(u => `<button class="tile" data-${attr}="${u.id}" title="${u.desc}"><span class="n">${u.name}<small></small></span><span class="v"></span>${attr === 'ws' ? `<span class="d">${u.desc}</span>` : ''}<span class="c"><i></i><b></b></span></button>`).join('')}</div>${next.length ? `<p class="next">${[...new Set(next.map(u => u.at))].slice(0, 3).map(a => `<b>Wave ${a}:</b> ${next.filter(u => u.at === a).map(u => u.name).join(', ')}`).join('<br>')}</p>` : ''}`; };
    if (this.page === 'tower' && run) h = `<div class="auto"><button data-a="auto" class="sw ${s.auto.on ? 'on' : ''}">Autopilot<i></i></button><button data-a="aperk" class="sw ${s.auto.perks ? 'on' : ''}">Auto perks<i></i></button><button data-a="autohelp" class="lnk">Priorities</button></div>${seg}${this.tab === 'ult' ? `<p class="hint">Overcharge lasts for this run only.</p><div class="grid ult">${Object.keys(g.sim!.run.lo.ult).map(id => `<button class="tile" data-over="${id}" style="--c:${ULT[id].colour}"><span class="n">${ULT[id].name}<small></small></span><span class="v"></span><span class="d">${ULT[id].tracks[0].name} +${overStep(id) * 100}% per level</span><span class="c"><i></i><b></b></span></button>`).join('')}</div>` : tiles('up')}<div id="held"></div><button data-a="end" class="ghost">${this.armed === 'end' ? 'Tap again to end this run' : 'End run and bank coins'}</button>`;
    else if (this.page === 'tower') {
      const q = g.quickWave(), t = TIERS[s.tier];
      h = `<div class="home"><button data-a="start" class="cta">Begin at wave 1</button>${q ? `<button data-a="quick" class="cta alt">Quick start at wave ${q}<small>Skipped coins pay out when you near your best</small></button>` : `<p class="hint">${T ? 'Reach wave 30 to unlock quick start.' : 'Enemies close in. The crystal fires by itself. You choose how it grows.'}</p>`}
      <div class="head"><h2>Highest waves</h2><b class="ct">${big(T)} in total</b></div>
      <div class="tiers">${TIERS.map((x, i) => `<button data-tier="${i}" style="--h:${x.hue}" class="${i === s.tier ? 'on' : ''}" ${g.tierOpen(i) ? '' : 'disabled'} aria-label="Tier ${i + 1}, ${x.name}, ${g.tierOpen(i) ? (s.best[i] ? 'highest wave ' + s.best[i] : 'not played yet') : 'locked'}"><small>Tier ${i + 1}</small>${g.tierOpen(i) ? (s.best[i] ? `<b>${s.best[i].toLocaleString('en-GB')}</b>` : '<em>Not played</em>') : '<em>Locked</em>'}</button>`).join('')}</div><h2>Tier ${s.tier + 1}: ${t.name}</h2><p class="hint">${t.rule} Coins ×${t.coin}.${s.tier + 1 < TIERS.length && !g.tierOpen(s.tier + 1) ? ` Reach wave ${TIER_UNLOCK} here to open tier ${s.tier + 2}.` : ''}</p>${this.trialCard()}${this.markCard()}${this.roadCard()}</div>`;
    } else if (this.page === 'shop') h = `<div class="head"><h2>Workshop</h2><span class="row" style="margin:0"><button data-go="recut" class="mini">Recut</button>${run ? '' : '<button data-a="all" class="mini">Spend for me</button>'}</span></div>${run ? '<p class="deal">Closed until this run ends. You can look, but not buy.</p>' : '<p class="hint">Permanent levels. Every run starts with them.</p>'}${seg}${tiles('ws')}`;
    else if (this.page === 'ult') {
      const own = Object.keys(s.ult).length, c = ultUnlockCost(own), sl = g.ultSlots, nx = ULT_SLOTS[sl], eq = g.equipped, dis = run ? 'disabled' : '';
      const card = (u: typeof ULTS[0]) => {
        const l = s.ult[u.id], q = s.uq[u.id]; if (!l) return `<article style="--u:${u.colour}"><div class="ico">${ICON[u.id]}</div><div class="tx"><h3>${u.name}</h3><p>${u.desc}</p></div><button class="get" data-ul="${u.id}" ${run || s.cores < c ? 'disabled' : ''}>${price('core', c)}</button></article>`;
        const on = eq.includes(u.id), pt = g.points(u.id), cap = ultCap(q.br), stop = q.lv >= cap && q.lv < ULT_MAX, a = g.aspects(u.id);
        return `<article style="--u:${u.colour}" class="own ${on ? 'eq' : ''}"><div class="ico">${ICON[u.id]}</div><div class="tx"><h3>${u.name} <small>Level ${q.lv}</small></h3><p>${u.desc}</p></div><button class="get" data-ueq="${u.id}" ${dis}>${on ? 'Take out' : 'Equip'}</button>
        <div class="wide">${stop ? `<button class="mini br" data-ubr="${u.id}" ${run || s.cores < breakCost(q.br) ? 'disabled' : ''}>Open levels ${q.lv + 1} to ${q.lv + 10} ${price('core', breakCost(q.br))}</button>` : q.lv >= ULT_MAX ? '<p>Fully mastered.</p>' : `<div class="pb"><i style="width:${Math.min(1, q.xp / ultXpFor(q.lv)) * 100}%;background:var(--u)"></i></div><p>${Math.floor(q.xp)} of ${ultXpFor(q.lv)} experience. ${on ? 'It learns each time it fires.' : 'Equip it to earn more.'}</p>`}</div>
        <div class="tr">${u.tracks.map((t, i) => { const x = l[i], mx = x >= t.max; return `<button data-ut="${u.id}" data-i="${i}" ${run || mx || pt < 1 ? 'disabled' : ''}><span>${t.name} ${x}</span><b>${show(t.v(x), t.fmt)}</b><em>${mx ? 'Max' : pt > 0 ? `to ${show(t.v(x + 1), t.fmt)}` : 'No points'}</em></button>`; }).join('')}</div>
        <div class="wide pts"><p>${pt ? `<b>${pt} ${pt > 1 ? 'points' : 'point'} to spend</b>` : 'Each level gives one point.'}</p>${q.lv - pt > 0 ? `<button class="lnk" data-urs="${u.id}" ${dis}>Reset points</button>` : ''}</div>
        <div class="asps">${ASPECTS[u.id].map((x, k) => `<button data-uas="${u.id}" data-i="${k}" class="${a[k] ? 'on' : ''}" ${run || q.lv < ASPECT_ONE || q.lv >= ASPECT_BOTH ? 'disabled' : ''}><b>${x[0]}</b>${x[1]}</button>`).join('')}<p>${q.lv < ASPECT_ONE ? `Choose one of these at level ${ASPECT_ONE}.` : q.lv < ASPECT_BOTH ? `One at a time. Both from level ${ASPECT_BOTH}.` : 'Both are active.'}</p></div></article>`;
      };
      const mine = ULTS.filter(u => s.ult[u.id]).sort((x, y) => Number(eq.includes(y.id)) - Number(eq.includes(x.id))), rest = ULTS.filter(u => !s.ult[u.id]);
      h = `<div class="head"><h2>Ultimates</h2>${own ? `<button data-a="ault" class="mini">${{ off: 'Fire by hand', auto: 'Fire when ready', sync: 'Wait for fusions' }[s.auto.ult]}</button>` : ''}</div><div class="slots">${ULT_SLOTS.map((w, i) => { const id = eq[i]; return `<span class="${i < sl ? 'open' : ''}" ${id ? `style="--u:${ULT[id].colour}"` : ''}>${id ? ICON[id] : i < sl ? 'Empty' : `<small>Wave ${w}</small>`}</span>`; }).join('')}</div>${run ? '<p class="deal">Locked until this run ends. Use the Ults tab in your run to overcharge them with cash.</p>' : `<p class="hint">You can carry ${sl} of 4. ${nx ? `The next slot opens at ${nx} total best waves. You have ${T}.` : ''}</p>`}
      ${mine.length ? `<div class="list">${mine.map(card).join('')}</div>` : ''}${rest.length ? `<h2>${own ? 'Still to unlock' : 'Choose your first'}</h2><p class="hint">Cores come from first wins against bosses, and from the road. Each new ultimate costs more than the last.</p><div class="list">${rest.map(card).join('')}</div>` : ''}
      <h2>Fusions</h2><p class="hint">Carry both halves and fire them together.</p><div class="fus">${FUSIONS.map(f => `<div class="${eq.includes(f.a) && eq.includes(f.b) ? 'own' : ''}"><span style="color:${ULT[f.a].colour}">${ICON[f.a]}</span><span style="color:${ULT[f.b].colour}">${ICON[f.b]}</span><p><b>${f.name}</b> ${ULT[f.a].name} and ${ULT[f.b].name}. ${f.desc}</p></div>`).join('')}</div>`;
    } else if (this.page === 'road') {
      const w = g.roadWaiting(), n = w.reduce((a, x) => a + x.cores, 0), tot = s.best.reduce((a, b) => a + ROAD.filter(x => b >= x).length, 0);
      h = `<button data-go="tower" class="lnk">Back</button><h2>The road</h2><p class="hint">${tot} of ${ROAD.length * TIERS.length} goals reached. Each one pays cores.</p>${n ? `<button data-a="claim" class="cta alt">Claim ${n} cores</button>` : ''}${TIERS.map((t, i) => g.tierOpen(i) ? `<h3 class="rt" style="--h:${t.hue}">Tier ${i + 1}: ${t.name} <small>Best ${s.best[i]}</small></h3><div class="rd" style="--h:${t.hue}">${ROAD.map((x, k) => `<span class="${s.best[i] >= x ? 'f' : ''}"><b>${x}</b><small>${roadCores(k, i)}</small></span>`).join('')}</div>` : '').join('')}<p class="hint">The small number is the reward in cores.</p>`;
    } else if (this.page === 'recut') {
      const n = g.recutGain, keep = 4 * (s.stars.keep ?? 0);
      h = `<button data-go="shop" class="lnk">Back to Workshop</button><div class="head"><h2>Recut</h2><b class="ct">${big(s.carats)} carats</b></div><p class="hint">Break the crystal down and start sharper. You climb back far faster than before.</p>${g.recutOpen ? `<div class="deal"><p><b>You gain</b> ${big(n)} carats, spent below on permanent power.</p><p><b>You keep</b> ultimates, cores, cards, labs, tiers, best waves${keep ? ` and ${keep}% of Workshop levels` : ''}.</p><p><b>You lose</b> coins, ${keep ? 'other ' : ''}Workshop levels and mastery. Quick start resets until you climb again.</p></div><button data-a="recut" class="cta alt" ${n >= 5 && !run ? '' : 'disabled'}>${run ? 'Finish your run first' : n < 5 ? 'Earn more coins first' : this.armed === 'recut' ? 'Tap again to recut' : `Recut for ${big(n)} carats`}</button>` : `<p class="deal">Opens at ${RECUT_FROM} total best waves. You have ${T}.</p>`}
      <div class="seg one"><button data-a="amt" class="amt">Buy ${this.amount ? '×' + this.amount : 'max'}</button></div>${['Power', 'Fortune', 'Memory'].map(gr => `<h2>${gr}</h2><div class="list lab">${STARS.filter(x => x.group === gr).map(x => `<article class="own"><div class="tx"><h3>${x.name} <small>${s.stars[x.id] ?? 0}/${x.max}</small></h3><p>${x.desc}</p></div><button class="get" data-star="${x.id}"></button></article>`).join('')}</div>`).join('')}`;
    } else if (this.page === 'relics') {
      const sl = g.relicSlots, eq = g.relics, nx = RELIC_SLOTS[sl], own = RELICS.filter(x => s.rel[x.id]), un = RELICS.filter(x => !s.rel[x.id]), p = s.picks[0], tr = s.trade;
      const shuf = run ? '' : `<button data-a="shuffle" class="mini shuf" ${s.coins < g.shufflePrice ? 'disabled' : ''}>Shuffle all three ${price('coin', big(g.shufflePrice))}</button><p class="hint">Each shuffle doubles the price until you choose.</p>`;
      const txt = (id: string, k: number) => RELIC[id].desc(RELIC[id].n(k));
      h = `<div class="duo"><button data-go="cards">Cards</button><button class="on">Relics</button></div>${p ? `<div class="pick"><h2>Choose a relic</h2><p class="hint">${run ? 'Finish your run first.' : s.picks.length > 1 ? `${s.picks.length} choices waiting.` : 'The other two may return later.'}</p>${p.map(id => { const k = s.rel[id] ?? 0; return `<button data-rtake="${id}" class="perk" ${run ? 'disabled' : ''}><b>${RELIC[id].name} <small>${k ? `Rank ${k} to ${k + 1}` : RELIC[id].kind}</small></b>${txt(id, k + 1)}</button>`; }).join('')}${shuf}</div>` : tr ? `<div class="pick"><h2>Trade ${RELIC[tr.from].name}</h2><p class="hint">${run ? 'Finish your run first.' : `Your new relic keeps rank ${s.rel[tr.from]}.`}</p>${tr.opts.map(id => `<button data-rto="${id}" class="perk" ${run ? 'disabled' : ''}><b>${RELIC[id].name} <small>${RELIC[id].kind}</small></b>${txt(id, s.rel[tr.from])}</button>`).join('')}${shuf}<button data-rto="" class="ghost" ${run ? 'disabled' : ''}>Keep ${RELIC[tr.from].name}</button></div>` : ''}
      <p class="hint">Carrying ${eq.length} of ${sl}. ${nx ? `Next slot at ${nx} total best waves. You have ${T}.` : ''} Relics come from landmark bosses and daily trials.${run ? ' Locked until this run ends.' : ''}</p>
      ${own.length ? `<div class="list">${own.sort((a, b) => Number(eq.includes(b.id)) - Number(eq.includes(a.id))).map(x => `<article class="own rel ${eq.includes(x.id) ? 'eq' : ''}" style="--u:#ffc766"><div class="tx"><h3>${x.name} <small>${x.kind}, rank ${s.rel[x.id]}/${RELIC_MAX}</small></h3><p>${txt(x.id, s.rel[x.id])}</p></div><button class="get" data-req="${x.id}" ${run ? 'disabled' : ''}>${eq.includes(x.id) ? 'Take out' : 'Equip'}</button>${T >= TRADE_FROM && !p && !tr && un.length && !run ? `<button class="mini trd" data-rtr="${x.id}" ${s.coins < g.tradePrice(x.id) ? 'disabled' : ''}>${this.armed === x.id ? 'Tap again to trade' : `Trade for another ${price('coin', big(g.tradePrice(x.id)))}`}</button>` : ''}</article>`).join('')}</div>${T < TRADE_FROM ? `<p class="hint">At ${TRADE_FROM} total best waves you can trade a relic for a different one and keep its rank.</p>` : ''}` : ''}
      <h2>${own.length ? 'Still to find' : 'What you could find'}</h2><dl class="foe">${un.map(x => `<dt>${x.name}</dt><dd>${txt(x.id, 1)}</dd>`).join('')}</dl>`;
    } else if (this.page === 'cards') {
      const sl = g.slots, nx = CARD_SLOTS[sl];
      h = `<div class="duo"><button class="on">Cards</button><button data-go="relics">Relics${s.picks.length ? ' ◆' : ''}</button></div><p class="hint">${sl ? `${Math.min(s.equip.length, sl)} of ${sl} slots in use.` : ''} ${nx ? `Next slot at ${nx} total waves. You have ${T}.` : ''} ${run ? 'Changes apply to your next run.' : ''}</p><div class="cards">${CARDS.map(c => { const l = s.cards[c.id] ?? 0, on = s.equip.includes(c.id), open = T >= c.at; return `<div class="card ${on ? 'on' : ''} ${open ? '' : 'lock'}"><h3>${c.name}</h3><p>${open ? c.desc : `Unlocks at ${c.at} total waves`}</p>${open ? `<div class="pips">${Array.from({ length: CARD_MAX }, (_, i) => `<i class="${i < l ? 'f' : ''}"></i>`).join('')}</div><div class="row">${l ? `<button data-eq="${c.id}">${on ? 'Take out' : 'Equip'}</button>` : ''}${l < CARD_MAX ? `<button data-card="${c.id}" class="buy">${l ? price('coin', big(g.cardPrice(c.id))) : 'Claim'}</button>` : '<span class="mx">Max</span>'}</div>` : ''}</div>`; }).join('')}</div>`;
    } else if (this.page === 'labs') {
      const sl = g.labSlots, nx = LAB_SLOTS[sl];
      h = `<h2>Labs</h2><p class="hint">Research runs in real time, even while the game is closed. ${sl ? `${s.jobs.length} of ${sl} slots busy.` : ''} ${nx ? `Next slot at ${nx} total waves. You have ${T}.` : ''}</p>${s.jobs.map(j => `<div class="job" data-job="${j.id}"><h3>${LAB[j.id].name}<span></span></h3><div class="pb"><i></i></div><button data-rep="${j.id}" class="sw ${j.repeat ? 'on' : ''}">Keep repeating<i></i></button></div>`).join('')}<div class="list lab">${LABS.map(l => { const lv = s.labs[l.id] ?? 0, open = T >= l.at, busy = s.jobs.some(j => j.id === l.id); return `<article class="${open ? 'own' : ''}"><div class="tx"><h3>${l.name} <small>${lv}/${l.max}</small></h3><p>${open ? l.desc : `Unlocks at ${l.at} total waves`}</p></div>${open && lv < l.max ? `<button class="get" data-lab="${l.id}" ${busy ? 'disabled' : ''}>${busy ? 'Busy' : price('coin', big(labCost(l, lv)))}<small>${dur(g.labTime(l.id))}</small></button>` : ''}</article>`; }).join('')}</div>`;
    } else {
      const a = s.auto, set = s.settings, sw = (k: string, n: string, v: boolean) => `<button data-set="${k}" class="sw ${v ? 'on' : ''}">${n}<i></i></button>`;
      h = `<h2 id="autopilot">Autopilot</h2><p class="hint">Spends cash in a run when switched on, and always while the game is closed. Higher numbers get more of the money.</p><div class="pre">${Object.keys(PRESETS).map(p => `<button data-pre="${p}" class="${TABS.every(([t]) => PRESETS[p][t] === a[t]) ? 'on' : ''}">${p}</button>`).join('')}</div>${TABS.map(([t, n]) => `<div class="step ${t}"><span>${n}</span><button data-w="${t}" data-n="-1" aria-label="Less ${n}">−</button><b>${a[t]}</b><button data-w="${t}" data-n="1" aria-label="More ${n}">+</button></div>`).join('')}
      <h2>Rush</h2><p class="hint">From 100 total best waves, waves that barely scratch you are skipped and paid in full. Keep clearing cleanly to skip more at once.</p>
      <h2>While you are away</h2><p class="hint">The run climbs to the wave it cannot beat and holds there, earning a tenth of normal coins at ×1 speed. When you come back, you watch the last stand.</p>
      <h2>Settings</h2><div class="sets">${sw('sound', 'Sound', set.sound)}${'vibrate' in navigator ? sw('haptics', 'Vibration', set.haptics) : ''}${sw('numbers', 'Damage numbers', set.numbers)}${sw('motion', 'Screen shake and motion', set.motion)}${sw('battery', 'Battery saver', set.battery)}</div>
      <h2>Records</h2><dl><dt>Runs</dt><dd>${s.stats.runs}</dd><dt>Enemies shattered</dt><dd>${big(s.stats.kills)}</dd><dt>Time in the dark</dt><dd>${dur(s.stats.time)}</dd><dt>Coins earned while away</dt><dd>${big(s.stats.away)}</dd></dl>
      <h2>Enemies</h2><dl class="foe">${ENEMIES.map(e => `<dt>${e.name}</dt><dd>${e.desc}</dd>`).join('')}</dl>
      <h2>Your save</h2><p class="hint">Progress lives in this browser only. Keep a copy of the code somewhere safe.</p><textarea id="code" rows="3" spellcheck="false" aria-label="Save code" placeholder="Copy your code, or paste one here to load it"></textarea><div class="row"><button data-a="copy" class="mini">Copy save</button><button data-a="load" class="mini">Load code</button><button data-a="wipe" class="mini bad">${this.armed === 'wipe' ? 'Tap again to erase' : 'Erase all'}</button></div><p class="hint">FACET v0.08</p>`;
    }
    const b = $('#body'), k = this.key(), at = k === this.lastKey ? b.scrollTop : this.scroll[k] ?? 0; // redrawing the same page keeps your place
    this.lastKey = k; b.innerHTML = h; b.scrollTop = at;
  }
  private trialCard() {
    const g = this.g; if (!g.trialOpen) return `<h2>Daily trial</h2><p class="hint">Opens at ${TRIAL_FROM} total best waves.</p>`; const t = g.trialInfo, left = TRIAL_WINS - t.wins % TRIAL_WINS;
    return `<h2>Daily trial</h2><div class="deal">${t.rules.map(k => `<p><b>${RULE[k].name}.</b> ${RULE[k].desc}</p>`).join('')}<p><b>On loan:</b> <span style="color:${ULT[t.loan].colour}">${ULT[t.loan].name}</span></p><div class="tg">${t.goals.map((w, i) => `<span class="${i < t.got ? 'f' : ''}"><b>Wave ${w}</b><small>${i < t.got ? 'Done' : `${t.cores[i]} cores`}</small></span>`).join('')}</div></div><button data-a="trial" class="cta alt">${t.got > 2 ? 'Play it again' : 'Enter the trial'}</button><p class="hint">${left} more full ${left > 1 ? 'clears' : 'clear'} for a relic. Coins are a fifth of normal here. Try as often as you like. A new trial comes each midnight.</p>`;
  }
  private markCard() {
    const g = this.g, s = g.save, t = s.tier; let w = nextMark(0); while (s.marks[t]?.includes(w)) w = nextMark(w); const e = ENEMY[markBoss(w)];
    return `<h2>Next landmark</h2><div class="deal"><p><b>${e.name}, wave ${w}</b></p><p>${e.desc.replace(/^Landmark, [^.]*\. /, '')} ${w > 50 || !t ? 'Beat it for a choice of relics.' : 'Past the first tier, relics start at wave 100.'}</p></div>`;
  }
  /** The next few goals, nearest first. */
  private roadCard() {
    const g = this.g, s = g.save, w = g.roadWaiting().reduce((a, x) => a + x.cores, 0), nx = TIERS.map((_, t) => ({ t, i: ROAD.findIndex(x => x > s.best[t]) })).filter(x => x.i >= 0 && g.tierOpen(x.t)).sort((a, b) => ROAD[a.i] - s.best[a.t] - ROAD[b.i] + s.best[b.t]).slice(0, 3);
    return `<div class="head" style="margin-top:20px"><h2 style="margin:0">The road</h2><button data-go="road" class="mini">All goals</button></div>${w ? `<button data-a="claim" class="cta alt">Claim ${w} cores</button>` : ''}${nx.map(x => `<div class="goal"><p>Tier ${x.t + 1}, wave ${ROAD[x.i]}</p>${price('core', roadCores(x.i, x.t))}<div class="pb"><i style="width:${s.best[x.t] / ROAD[x.i] * 100}%"></i></div></div>`).join('')}`;
  }
  private modal() {
    this.bossBar(); const c = $('.ctl').getBoundingClientRect(); this.r.top = c.height ? c.bottom : 0;
    const g = this.g, m = $('#modal'), r = g.sim?.run; let sig = '', h = '';
    if (g.mode === 'run' && r?.choices.length && !g.save.auto.perks) { sig = 'p' + r.nextPerk + r.choices.join(); h = `<div class="box"><h2>Choose a perk</h2><p class="hint">It lasts until this run ends.</p>${r.choices.map(c => `<button data-perk="${c}" class="perk ${PERK[c].trade ? 'trade' : ''}"><b>${PERK[c].name}${PERK[c].max > 1 ? ` <small>${r.perks[c] ?? 0}/${PERK[c].max}</small>` : PERK[c].trade ? ' <small>Trade-off</small>' : ''}</b>${PERK[c].desc}</button>`).join('')}${r.wave >= r.nextPerk + 8 ? '<button data-a="rest" class="ghost">Several are waiting. Choose them all for me</button>' : ''}</div>`; }
    else if (g.mode === 'away') { sig = 'a'; h = `<div class="box mid"><h2>Catching up</h2><p class="hint">Your crystal has reached wave <b id="aw"></b>.</p><div class="pb"><i id="ap"></i></div></div>`; }
    else if (g.mode === 'return' && g.awayRes) { const a = g.awayRes; sig = 'r'; h = `<div class="box mid"><p class="hint">You were away for ${dur(a.seconds)}</p><h2 class="huge">+${big(a.coins)} coins</h2><p>${a.to > a.from ? `Your run climbed from wave ${a.from} to wave ${a.to}.` : `Your run stayed on wave ${a.to}.`} ${a.held ? `It could not get past that, so it held the line${a.heldSecs > 60 ? ' for ' + dur(a.heldSecs) : ''}.` : 'It is still going.'}</p><button data-a="stand" class="cta">${a.held ? 'Watch the last stand' : 'Carry on'}</button></div>`; }
    else if (g.mode === 'dead' && g.death?.trial) { const d = g.death, t = g.death.trial; sig = 't' + g.save.stats.runs; h = `<div class="box mid"><p class="hint">The trial ended on</p><h2 class="huge">Wave ${d.wave}</h2><div class="tg">${t.goals.map((w, i) => `<span class="${i < t.got ? 'f' : ''}"><b>Wave ${w}</b><small>${i < t.got ? 'Done' : 'Missed'}</small></span>`).join('')}</div><dl><dt>Coins banked</dt><dd>${big(d.coins)}</dd></dl><button data-a="trial" class="cta">Try again</button><div class="row"><button data-a="spend" class="mini">Spend coins</button><button data-a="home" class="mini">Home</button></div></div>`; }
    else if (g.mode === 'dead' && g.death && g.save.picks.length && !this.later) { const p = g.save.picks[0], s = g.save; sig = 'rw' + p.join() + (s.coins >= g.shufflePrice); h = `<div class="box mid gift"><p class="hint">The landmark left something behind</p><h2>Choose a relic</h2>${p.map(id => { const k = s.rel[id] ?? 0; return `<button data-rtake="${id}" class="perk"><b>${RELIC[id].name} <small>${k ? `Rank ${k} to ${k + 1}` : RELIC[id].kind}</small></b>${RELIC[id].desc(RELIC[id].n(k + 1))}</button>`; }).join('')}<button data-a="shuffle" class="mini shuf" ${s.coins < g.shufflePrice ? 'disabled' : ''}>Shuffle all three ${price('coin', big(g.shufflePrice))}</button><button data-a="later" class="lnk">Decide later</button></div>`; }
    else if (g.mode === 'dead' && g.death) { const d = g.death; sig = 'd' + g.save.stats.runs; h = `<div class="box mid"><p class="hint">${d.lastStand ? 'The last stand ended on' : 'The light went out on'}</p><h2 class="huge">Wave ${d.wave}</h2><p>${d.best ? (d.prev ? `A new best, up from ${d.prev}.` : 'Your first mark on the dark.') : `Your best is ${g.save.best[d.tier]}.`}</p><dl><dt>Coins banked</dt><dd>${big(d.coins)}</dd><dt>Shattered</dt><dd>${d.kills}</dd><dt>Survived</dt><dd>${dur(d.time)}</dd></dl>${this.report()}${g.save.picks.length ? '<button data-a="relic" class="cta alt">Choose your relic</button>' : ''}<button data-a="spend" class="cta" ${g.save.picks.length ? 'style="margin-top:8px"' : ''}>Spend coins</button><div class="row"><button data-a="start" class="mini">Run again</button>${g.quickWave() ? `<button data-a="quick" class="mini">Quick start at ${g.quickWave()}</button>` : ''}<button data-a="home" class="mini">Home</button></div></div>`; }
    if (sig !== this.modalSig) { this.modalSig = sig; m.hidden = !sig; m.innerHTML = h; this.cache.delete('#adv'); if (sig) (m.querySelector('.cta') as HTMLElement | null)?.focus({ preventScroll: true }); }
    if (g.mode === 'dead') this.advise();
    if (g.mode === 'away' && g.away) { $('#aw').textContent = String(g.away.wave); $('#ap').style.width = g.away.progress * 100 + '%'; }
  }
  /** What hurt you, what did your damage, and what the replays say to buy. */
  private report() {
    const d = this.g.death!, bars = (l: { id: string; pct: number }[], name: (id: string) => string, c: string) => l.map(x => `<p class="rb"><span>${name(x.id)}</span><i style="--w:${x.pct}%;--c:${c}"></i><b>${x.pct}%</b></p>`).join('');
    const hit = shares(d.took), out = shares(d.dealt), foe = (id: string) => ENEMY[id]?.name ?? 'Other', top = hit[0] && ENEMY[hit[0].id]; if (!hit.length && !out.length) return '';
    return `<div class="rep">${hit.length ? `<h3>What hurt you</h3>${bars(hit, foe, '#ff7a7a')}<p class="hint">${d.boss && !d.quit ? `${d.boss.name} still had ${Math.max(1, Math.round(d.boss.left * 100))}% health.` : top ? `${top.name}: ${top.desc}` : ''}</p>` : ''}${out.length ? `<h3>Where your damage came from</h3>${bars(out, sourceName, '#ffe3a8')}` : ''}<div id="adv"></div></div>`;
  }
  private advise() {
    const t = this.g.tryout, e = document.querySelector('#adv'); if (!e || !t) return; const a = t.advice, n = (x: { id: string; levels: number }) => `<b>${UPG[x.id].name}</b> (+${x.levels} ${x.levels > 1 ? 'levels' : 'level'})`;
    this.html('#adv', !t.done ? `<h3>What to buy next</h3><p class="hint">Replaying your last waves with each upgrade you can afford. ${Math.round(t.progress * 100)}%</p>` : !a ? '' : `<h3>What to buy next</h3><p>${a.id ? `${n(a)} helped most when your last waves were replayed.${a.next ? ` ${n(a.next)} came second.` : ''}` : 'No single upgrade you can afford stood out in the replays. Spread your coins, mostly on Attack.'}</p>`);
  }
  /** True while a choice is on screen, so the game waits. */
  get blocking() { return !!this.g.sim?.run.choices.length && !this.g.save.auto.perks; }

  update() {
    const g = this.g, s = g.save, sim = g.sim, r = sim?.run, live = !!sim && (g.mode === 'run' || g.mode === 'dead'), set = (q: string, t: string) => { const e = $(q); if (e && e.textContent !== t) e.textContent = t; };
    const app = $('#app'); app.classList.toggle('live', live); app.classList.toggle('tight', !live && this.page !== 'tower'); app.classList.toggle('full', this.full && g.mode === 'run'); app.style.setProperty('--h', String(TIERS[r?.tier ?? s.tier].hue));
    const sig = [this.key(), this.amount, g.total, g.slots, s.jobs.length, s.jobs.map(j => s.labs[j.id]).join(), Object.keys(s.ult).length, g.ultSlots, this.page === 'ult' ? JSON.stringify([s.uq, s.ult, s.ultEq, s.cores]) : '', s.tier, g.roadWaiting().length, s.picks.length, JSON.stringify([s.rel, s.relEq, s.trial, s.marks, s.picks, s.trade]), this.page === 'relics' ? big(s.coins) : '', g.trialInfo.day, this.page === 'recut' ? big(g.recutGain) + s.recuts : '', s.best.join(), g.quickWave()].join('|'); if (sig !== this.sig) { this.sig = sig; this.build(); }
    this.modal();
    const money = s.coins + (live && g.mode === 'run' ? r!.coins - (s.run?.coins ?? r!.coins) : 0);
    set('#cash', live ? '$' + big(r!.cash) : ''); this.html('#coins', ICON.coin + big(money)); this.html('#cores', ICON.core + s.cores + (s.frags ? `<small>+${s.frags}/10</small>` : '')); set('#sub', g.total ? `Best wave ${s.best[s.tier]}` : 'Hold back the dark');
    this.html('#pause', (g.paused ? ICON.play : ICON.pause) + `<span>×${s.speed}</span>`); $('#pause').classList.toggle('on', g.paused); $('#pause').setAttribute('aria-label', g.paused ? 'Resume' : 'Pause');
    if (live && sim && r) {
      $('#hpf').style.width = Math.max(0, r.hp / sim.s.hp) * 100 + '%'; set('#hpt', `${big(r.hp)} / ${big(sim.s.hp)}`); this.html('#wv', `Wave ${r.wave}${r.trial || !g.bestAtStart ? '' : `<small>${r.wave > g.bestAtStart ? 'New best' : 'Best ' + g.bestAtStart}</small>`}`);
      if (this.page === 'tower' && $('#held')) { const ids = Object.keys(r.perks).filter(k => r.perks[k]), at = r.wave < PERK_FROM ? PERK_FROM : Math.ceil(r.nextPerk), t = `<h2>Perks this run</h2><p class="hint">${ids.length ? '' : 'None yet. '}Next at wave ${Math.max(at, r.wave + 1)}. ${s.auto.perks ? 'Auto perks picks for you.' : 'The game stops so you can pick.'}</p>${ids.map(k => `<p class="pk ${PERK[k].trade ? 'trade' : ''}"><b>${PERK[k].name}${r.perks[k] > 1 ? ' ×' + r.perks[k] : ''}</b><span>${PERK[k].desc}${r.perks[k] > 1 ? ' each' : ''}</span></p>`).join('')}`; const e = $('#held'); if (e.dataset.t !== t) { e.dataset.t = t; e.innerHTML = t; } } set('#wi', r.trial ? `Goal ${r.trial.goals.find(x => x > r.wave) ?? 'met'}` : r.lastStand && r.wave === r.wall ? 'Last stand' : sim.isMark(r.wave) ? 'Landmark' : sim.tide > .5 ? 'High tide' : sim.isBoss(r.wave) ? 'Boss' : `${sim.enemies.length} left`); $('#wf').style.width = Math.min(1, sim.waveT / 24) * 100 + '%';
      const us = Object.keys(r.lo.ult).join(); if (us !== this.ultSig) { this.ultSig = us; $('#ults').innerHTML = Object.keys(r.lo.ult).map(id => `<button data-cast="${id}" style="--u:${ULT[id].colour}" aria-label="${ULT[id].name}">${ICON[id]}</button>`).join(''); }
      document.querySelectorAll<HTMLElement>('#ults button').forEach(b => { const id = b.dataset.cast!, cd = r.cds[id] ?? 0, on = sim.on(id), full = sim.uv(id, 2) * sim.s.ultCd; b.style.setProperty('--p', String(on ? 1 : Math.max(0, 1 - cd / full))); b.className = on ? 'act' : cd > 0 ? '' : 'rdy'; });
    }
    // Upgrade tiles
    if (this.page === 'tower' && sim && r) document.querySelectorAll<HTMLElement>('[data-up]').forEach(b => { const id = b.dataset.up!, u = UPG[id], mx = sim.level(id) >= u.max, c = cashCost(id, r.levels[id] ?? 0); this.lv(b, sim.level(id)); this.tile(b, id === 'orbR' ? show(sim.s.orbR, 'm') : show(sim.s[id], u.fmt), mx ? 'Max' : '$' + big(c), mx ? 1 : r.cash / c, mx); });
    if (this.page === 'tower' && sim && r) document.querySelectorAll<HTMLElement>('[data-over]').forEach(b => { const id = b.dataset.over!, l = r.over[id] ?? 0, mx = l >= OVER_MAX, c = overCost(l); this.lv(b, l); this.tile(b, show(sim.uv(id, 0), ULT[id].tracks[0].fmt), mx ? 'Max' : '$' + big(c), mx ? 1 : r.cash / c, mx); });
    if (this.page === 'shop') document.querySelectorAll<HTMLElement>('[data-ws]').forEach(b => {
      (b as HTMLButtonElement).disabled = !g.shopOpen; const id = b.dataset.ws!, u = UPG[id], l = s.ws[id] ?? 0, top = l >= u.max, M = MASTERY[id], ml = s.ms[id] ?? 0, mx = top && (!M || ml >= MASTERY_MAX), c = top && M ? masteryCost(id, ml, s.stars.cheap) : coinCost(id, l, s.stars.cheap), cut = ENDLESS.has(id);
      this.lv(b, l); this.kid(b, '.d', top && M ? `Mastery ${ml}: ${M.desc} per level` : cut ? `${u.desc} Bonus ×1.25 at level ${(Math.floor(l / CUT) + 1) * CUT}.` : u.desc); b.classList.toggle('mas', top && !!M);
      this.tile(b, top ? show(u.v(l), u.fmt) : `${show(u.v(l), u.fmt)} → ${show(u.v(l + 1), u.fmt)}`, mx ? 'Max' : big(c), mx ? 1 : s.coins / c, mx); });
    if (this.page === 'recut') document.querySelectorAll<HTMLButtonElement>('[data-star]').forEach(b => { const d = STAR[b.dataset.star!], l = s.stars[d.id] ?? 0, mx = l >= d.max, c = starCost(d, l), t = mx ? 'Max' : big(c); if (b.dataset.t !== t) { b.dataset.t = t; b.innerHTML = mx ? '<span class="mx">Max</span>' : price('core', t); } b.disabled = mx || s.carats < c || !g.shopOpen; const sm = b.parentElement!.querySelector('small')!; if (sm.textContent !== `${l}/${d.max}`) sm.textContent = `${l}/${d.max}`; });
    if (this.page === 'labs') { const n = Date.now(); s.jobs.forEach(j => { const e = document.querySelector<HTMLElement>(`[data-job="${j.id}"]`); if (!e) return; this.kid(e, 'h3 span', dur((j.end - n) / 1000) + ' left'); (e.querySelector('.pb i') as HTMLElement).style.width = Math.min(1, (n - j.start) / (j.end - j.start)) * 100 + '%'; }); document.querySelectorAll<HTMLButtonElement>('[data-lab]').forEach(b => { const id = b.dataset.lab!; b.disabled = s.jobs.some(j => j.id === id) || s.jobs.length >= g.labSlots || s.coins < labCost(LAB[id], s.labs[id] ?? 0); }); }
    if (this.page === 'cards') document.querySelectorAll<HTMLButtonElement>('[data-card]').forEach(b => { const id = b.dataset.card!; b.disabled = !!s.cards[id] && s.coins < g.cardPrice(id); });
    // Badges: something here can be bought right now
    const can: Record<string, boolean> = { tower: !live && g.roadWaiting().length > 0, shop: !live && UPGRADES.some(u => g.total >= u.at && (s.ws[u.id] ?? 0) < u.max && coinCost(u.id, s.ws[u.id] ?? 0) <= s.coins), ult: !live && ((Object.keys(s.ult).length < 10 && s.cores >= ultUnlockCost(Object.keys(s.ult).length)) || g.equipped.some(k => g.points(k) > 0)), cards: s.picks.length > 0 || !!s.trade || CARDS.some(c => g.total >= c.at && !s.cards[c.id]), labs: g.labSlots > s.jobs.length && LABS.some(l => g.total >= l.at && !s.jobs.some(j => j.id === l.id) && (s.labs[l.id] ?? 0) < l.max && s.coins >= labCost(l, s.labs[l.id] ?? 0)) };
    document.querySelectorAll<HTMLElement>('nav button').forEach(b => { const p = b.dataset.p!; b.className = ((p === this.page || (p === 'tower' && this.page === 'road') || (p === 'shop' && this.page === 'recut') || (p === 'cards' && this.page === 'relics')) ? 'on ' : '') + (can[p] ? 'dot' : ''); });
  }
  private cache = new Map<string, string>();
  private html(q: string, t: string) { if (this.cache.get(q) !== t) { this.cache.set(q, t); $(q).innerHTML = t; } }
  private kid(b: HTMLElement, q: string, t: string) { const e = b.querySelector(q)!; if (e.textContent !== t) e.textContent = t; }
  private lv(b: HTMLElement, l: number) { this.kid(b, '.n small', l ? ` ${l}` : ''); }
  private tile(b: HTMLElement, v: string, c: string, f: number, mx: boolean) { this.kid(b, '.v', v); this.kid(b, '.c b', c); (b.querySelector('.c i') as HTMLElement).style.transform = `scaleX(${Math.min(1, f)})`; b.classList.toggle('can', f >= 1 && !mx); b.classList.toggle('max', mx); }
}
