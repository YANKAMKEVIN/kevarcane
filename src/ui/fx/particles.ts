/**
 * Système de particules sur un canvas unique, tableaux préalloués (pas
 * d'allocation par image), plafond adaptatif selon les performances.
 */
interface P {
  x: number; y: number; vx: number; vy: number;
  life: number; max: number; size: number;
  r: number; g: number; b: number;
  kind: 0 | 1 | 2; // 0 = étincelle, 1 = anneau, 2 = éclat de verre
  rot: number; vr: number;
  /** Couleur CSS mise en cache au lancement (aucune chaîne créée par image). */
  css: string;
}

const CSS_CACHE = new Map<string, string>();
function cssColor(c: [number, number, number]): string {
  const k = `${c[0]},${c[1]},${c[2]}`;
  let v = CSS_CACHE.get(k);
  if (!v) {
    v = `rgb(${k})`;
    CSS_CACHE.set(k, v);
  }
  return v;
}

const CAP = 900;

export class Particles {
  private ctx: CanvasRenderingContext2D;
  private pool: P[] = [];
  private live = 0;
  private raf = 0;
  private last = 0;
  private budget = CAP;
  private slowFrames = 0;
  reduced = false;

  constructor(private canvas: HTMLCanvasElement) {
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Canvas 2D indisponible");
    this.ctx = ctx;
    for (let i = 0; i < CAP; i++) this.pool.push({ x: 0, y: 0, vx: 0, vy: 0, life: 0, max: 1, size: 1, r: 255, g: 255, b: 255, kind: 0, rot: 0, vr: 0, css: "#fff" });
    this.resize();
    // Onglet caché : on coupe la boucle d'animation et on oublie les particules.
    document.addEventListener("visibilitychange", () => {
      if (!document.hidden) return;
      if (this.raf) cancelAnimationFrame(this.raf);
      this.raf = 0;
      this.live = 0;
      this.clear();
    });
  }

  private clear() {
    this.ctx.save();
    this.ctx.setTransform(1, 0, 0, 1, 0, 0);
    this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    this.ctx.restore();
  }

  resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const r = this.canvas.getBoundingClientRect();
    const logicalW = this.canvas.offsetWidth || r.width;
    const logicalH = this.canvas.offsetHeight || r.height;
    const scale = (r.width / logicalW) * dpr;
    this.canvas.width = Math.max(1, Math.round(logicalW * scale));
    this.canvas.height = Math.max(1, Math.round(logicalH * scale));
    this.ctx.setTransform(scale, 0, 0, scale, 0, 0);
  }

  private spawn(): P | null {
    if (this.live >= this.budget) return null;
    return this.pool[this.live++] ?? null;
  }

  /** x, y en coordonnées logiques du canvas (px CSS). */
  burst(x: number, y: number, color: [number, number, number], n = 30, speed = 6, kind: 0 | 2 = 0) {
    const count = this.reduced ? Math.ceil(n / 4) : n;
    for (let i = 0; i < count; i++) {
      const p = this.spawn();
      if (!p) break;
      const a = Math.random() * Math.PI * 2;
      const s = (0.3 + Math.random()) * speed;
      p.x = x; p.y = y;
      p.vx = Math.cos(a) * s; p.vy = Math.sin(a) * s - speed * 0.3;
      p.max = p.life = 0.5 + Math.random() * 0.7;
      p.size = kind === 2 ? 4 + Math.random() * 7 : 1.5 + Math.random() * 3.5;
      [p.r, p.g, p.b] = color;
      p.css = cssColor(color);
      p.kind = kind; p.rot = Math.random() * 6; p.vr = (Math.random() - 0.5) * 0.4;
    }
    this.start();
  }

  ring(x: number, y: number, color: [number, number, number], size = 300) {
    const p = this.spawn();
    if (!p) return;
    p.x = x; p.y = y; p.vx = 0; p.vy = 0;
    p.max = p.life = 0.7;
    p.size = size;
    [p.r, p.g, p.b] = color;
    p.css = cssColor(color);
    p.kind = 1;
    this.start();
  }

  private start() {
    if (this.raf || document.hidden) return;
    this.last = performance.now();
    this.raf = requestAnimationFrame(this.frame);
  }

  private frame = (t: number) => {
    const dt = Math.min(0.05, (t - this.last) / 1000);
    this.last = t;
    // Adapte le budget si les images ralentissent (mobile d'entrée de gamme).
    if (dt > 0.03) {
      if (++this.slowFrames > 10) { this.budget = Math.max(150, this.budget * 0.7); this.slowFrames = 0; }
    } else this.slowFrames = Math.max(0, this.slowFrames - 1);
    const ctx = this.ctx;
    this.clear();
    ctx.globalCompositeOperation = "lighter";
    let i = 0;
    while (i < this.live) {
      const p = this.pool[i]!;
      p.life -= dt;
      if (p.life <= 0) {
        // échange avec le dernier vivant
        const lastP = this.pool[this.live - 1]!;
        this.pool[i] = lastP;
        this.pool[this.live - 1] = p;
        this.live--;
        continue;
      }
      const k = p.life / p.max;
      if (p.kind === 1) {
        const rad = p.size * (1 - k) + 10;
        ctx.globalAlpha = k;
        ctx.strokeStyle = p.css;
        ctx.lineWidth = 10 * k + 1;
        ctx.beginPath();
        ctx.arc(p.x, p.y, rad, 0, Math.PI * 2);
        ctx.stroke();
      } else {
        p.vy += 9 * dt * (p.kind === 2 ? 1.6 : 0.6);
        p.vx *= 0.985; p.vy *= 0.985;
        p.x += p.vx * dt * 60; p.y += p.vy * dt * 60;
        p.rot += p.vr;
        ctx.globalAlpha = k;
        ctx.fillStyle = p.css;
        if (p.kind === 2) {
          ctx.save();
          ctx.translate(p.x, p.y);
          ctx.rotate(p.rot);
          ctx.beginPath();
          ctx.moveTo(0, -p.size);
          ctx.lineTo(p.size * 0.5, p.size * 0.6);
          ctx.lineTo(-p.size * 0.6, p.size * 0.3);
          ctx.closePath();
          ctx.fill();
          ctx.restore();
        } else {
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size * (0.4 + k * 0.6), 0, Math.PI * 2);
          ctx.fill();
        }
      }
      i++;
    }
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = "source-over";
    if (this.live > 0) this.raf = requestAnimationFrame(this.frame);
    else this.raf = 0;
  };

  get count() {
    return this.live;
  }
}

export const PRISM_RGB: Record<string, [number, number, number]> = {
  braise: [255, 106, 61],
  maree: [63, 208, 224],
  seve: [95, 220, 138],
  eclat: [255, 224, 138],
  neutre: [220, 210, 255],
};
