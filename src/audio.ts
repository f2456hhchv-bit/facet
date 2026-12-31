/** Small glassy synth. Nothing plays until the first tap, as phones require. */
export class Sound {
  private c: AudioContext | null = null; private out!: GainNode; private last: Record<string, number> = {}; private n = 0; on = true;
  unlock() { if (!this.on) return; try { if (!this.c) { this.c = new AudioContext(); this.out = this.c.createGain(); this.out.gain.value = .16; const k = this.c.createDynamicsCompressor(); this.out.connect(k); k.connect(this.c.destination); } if (this.c.state === 'suspended') void this.c.resume(); } catch { this.c = null; } }
  suspend() { void this.c?.suspend().catch(() => {}); }
  private tone(f: number, d: number, g: number, type: OscillatorType = 'sine', to = f, wait = 0) { const c = this.c!, o = c.createOscillator(), v = c.createGain(), t = c.currentTime + wait; o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + d); v.gain.setValueAtTime(0.0001, t); v.gain.exponentialRampToValueAtTime(g, t + .006); v.gain.exponentialRampToValueAtTime(.0001, t + d); o.connect(v); v.connect(this.out); o.start(t); o.stop(t + d + .02); }
  play(k: string) {
    if (!this.on || !this.c || this.c.state !== 'running') return; const gap: Record<string, number> = { shoot: .11, die: .055, ouch: .15, buy: .03 }, t = this.c.currentTime; if (t - (this.last[k] ?? -9) < (gap[k] ?? .1)) return; this.last[k] = t;
    const P = [1047, 1175, 1397, 1568, 1760, 2093];
    switch (k) {
      case 'shoot': this.tone(2400, .05, .05, 'sine', 1500); break;
      case 'die': { const f = P[this.n++ * 5 % 6] * (Math.random() < .3 ? 2 : 1); this.tone(f, .22, .2); this.tone(f * 2.76, .1, .08); break; }
      case 'ouch': this.tone(190, .16, .5, 'triangle', 70); break;
      case 'buy': this.tone(880, .07, .22, 'triangle'); this.tone(1320, .1, .18, 'triangle', 1320, .04); break;
      case 'no': this.tone(170, .1, .25, 'triangle', 130); break;
      case 'ult': [523, 784, 1175].forEach((f, i) => this.tone(f, .5, .26, 'triangle', f * 1.01, i * .05)); break;
      case 'fusion': [392, 587, 880, 1319, 1760].forEach((f, i) => this.tone(f, .8, .26, 'triangle', f, i * .06)); break;
      case 'boss': [98, 147].forEach((f, i) => this.tone(f, .9, .6, 'sawtooth', f * .7, i * .18)); break;
      case 'bossdie': [1568, 1175, 880, 587].forEach((f, i) => this.tone(f, .6, .3, 'sine', f * .97, i * .05)); this.tone(110, .5, .6, 'triangle', 40); break;
      case 'dead': [880, 698, 523, 349, 233].forEach((f, i) => this.tone(f, .9, .32, 'sine', f * .94, i * .11)); break;
      case 'crack': this.tone(1760, .16, .34, 'triangle', 2637); this.tone(3520, .1, .12); break;
      case 'perk': [784, 988, 1175].forEach((f, i) => this.tone(f, .3, .2, 'sine', f, i * .07)); break;
    }
  }
}
