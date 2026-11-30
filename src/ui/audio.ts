/** Sons synthétisés en WebAudio : aucun fichier, poids nul, latence minimale. */
type Sfx = "card" | "hit" | "bighit" | "block" | "fusion" | "coin" | "click" | "heal" | "burn" | "death" | "turn" | "victory" | "defeat" | "chain";

class Audio {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private musicGain: GainNode | null = null;
  sfxVol = 0.8;
  musicVol = 0.5;
  private musicTimer: number | null = null;
  private act = 1;
  /** Tampons de bruit réutilisés (un par durée) : pas d'allocation à chaque son. */
  private noiseBufs = new Map<number, AudioBuffer>();

  constructor() {
    // Onglet caché : on suspend le contexte audio (musique et sons), reprise au retour.
    if (typeof document !== "undefined")
      document.addEventListener("visibilitychange", () => this.sleep(document.hidden));
  }

  /** Coupe (vrai) ou rend (faux) le son : onglet caché, appli Android passée derrière. */
  sleep(on: boolean) {
    if (!this.ctx) return;
    if (on) void this.ctx.suspend();
    else void this.ctx.resume();
  }

  private ensure(): AudioContext | null {
    if (this.ctx) return this.ctx;
    const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return null;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.connect(this.ctx.destination);
    this.musicGain = this.ctx.createGain();
    this.musicGain.gain.value = this.musicVol * 0.18;
    this.musicGain.connect(this.ctx.destination);
    return this.ctx;
  }

  unlock() {
    const c = this.ensure();
    if (c && c.state === "suspended") void c.resume();
  }

  setVolumes(sfx: number, music: number) {
    this.sfxVol = sfx;
    this.musicVol = music;
    if (this.musicGain) this.musicGain.gain.value = music * 0.18;
  }

  private tone(freq: number, dur: number, type: OscillatorType, vol: number, when = 0, slideTo?: number) {
    const c = this.ensure();
    if (!c || !this.master || this.sfxVol <= 0) return;
    const t = c.currentTime + when;
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol * this.sfxVol, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(this.master);
    o.start(t);
    o.stop(t + dur + 0.05);
  }

  private noise(dur: number, vol: number, freq: number, when = 0) {
    const c = this.ensure();
    if (!c || !this.master || this.sfxVol <= 0) return;
    const t = c.currentTime + when;
    let buf = this.noiseBufs.get(dur);
    if (!buf) {
      const len = Math.floor(c.sampleRate * dur);
      buf = c.createBuffer(1, len, c.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
      this.noiseBufs.set(dur, buf);
    }
    const src = c.createBufferSource();
    src.buffer = buf;
    const f = c.createBiquadFilter();
    f.type = "bandpass";
    f.frequency.value = freq;
    f.Q.value = 0.8;
    const g = c.createGain();
    g.gain.value = vol * this.sfxVol;
    src.connect(f).connect(g).connect(this.master);
    src.start(t);
  }

  play(s: Sfx) {
    switch (s) {
      case "card": this.noise(0.18, 0.35, 2400); this.tone(660, 0.12, "sine", 0.08, 0, 990); break;
      case "hit": this.noise(0.12, 0.5, 900); this.tone(140, 0.15, "triangle", 0.3, 0, 60); break;
      case "bighit": this.noise(0.3, 0.7, 600); this.tone(90, 0.35, "sawtooth", 0.25, 0, 40); break;
      case "block": this.tone(1200, 0.25, "triangle", 0.12); this.tone(1800, 0.2, "sine", 0.06, 0.02); break;
      case "heal": [523, 659, 784].forEach((f, i) => this.tone(f, 0.4, "sine", 0.08, i * 0.06)); break;
      case "burn": this.noise(0.4, 0.3, 3200); break;
      case "chain": this.tone(880, 0.15, "sine", 0.08, 0, 1320); break;
      case "fusion":
        this.noise(0.8, 0.6, 400);
        [261, 329, 392, 523, 659, 784].forEach((f, i) => this.tone(f, 1.1, "sawtooth", 0.05, i * 0.04));
        this.tone(60, 0.9, "sine", 0.4, 0, 30);
        break;
      case "coin": this.tone(1568, 0.08, "square", 0.05); this.tone(2093, 0.18, "square", 0.05, 0.07); break;
      case "click": this.tone(900, 0.05, "sine", 0.06); break;
      case "death": this.noise(0.6, 0.5, 300); this.tone(220, 0.6, "triangle", 0.15, 0, 55); break;
      case "turn": this.tone(440, 0.2, "sine", 0.06); this.tone(554, 0.25, "sine", 0.05, 0.1); break;
      case "victory": [523, 659, 784, 1047].forEach((f, i) => this.tone(f, 0.6, "triangle", 0.1, i * 0.12)); break;
      case "defeat": [392, 330, 262, 196].forEach((f, i) => this.tone(f, 0.7, "triangle", 0.1, i * 0.18)); break;
    }
  }

  /** Musique d'ambiance générative (arpèges doux), une tonalité par acte. */
  startMusic(act: number) {
    this.act = act;
    const c = this.ensure();
    if (!c || this.musicTimer !== null) return;
    const scales: Record<number, number[]> = {
      1: [220, 261.6, 293.7, 329.6, 392, 440],
      2: [196, 233.1, 261.6, 293.7, 349.2, 392],
      3: [174.6, 207.7, 233.1, 261.6, 311.1, 349.2],
    };
    let step = 0;
    const tick = () => {
      if (!this.ctx || !this.musicGain || this.musicVol <= 0 || this.ctx.state !== "running") return;
      const sc = scales[this.act] ?? scales[1]!;
      const t = this.ctx.currentTime;
      const f = sc[(step * 3 + (step >> 2)) % sc.length]!;
      const o = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      o.type = "sine";
      o.frequency.value = f * (step % 8 === 0 ? 0.5 : 1);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.5, t + 0.08);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 2.4);
      o.connect(g).connect(this.musicGain);
      o.start(t);
      o.stop(t + 2.5);
      step++;
    };
    this.musicTimer = window.setInterval(tick, 520);
  }

  setAct(act: number) {
    this.act = act;
  }
}

export const audio = new Audio();
