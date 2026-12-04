import { relicDef } from "../data/relics";
import { cardDef } from "../data/cards";
import { enemyDef } from "../data/enemies";
import { dispatch, newRun, score } from "../engine/run";
import type { Action, GameEvent, RunState } from "../engine/types";
import { SaveStore, type KV, type SaveData } from "../save/save";
import { artUrl } from "./assets";
import { audio } from "./audio";
import { cardEl } from "./card";
import { activatable, clear, h } from "./dom";
import { Particles } from "./fx/particles";
import { CombatView } from "./screens/combat";
import { renderMap } from "./screens/map";
import { renderScreen } from "./screens/misc";
import { renderTitle } from "./screens/title";
import { margesDe, zoneSure } from "./zone";

export const STAGE_W = 720;
export const STAGE_H = 1280;
/** Titre et carte du voyage en paysage : scène large (le tirage à côté du titre, le chemin de gauche à droite). */
export const STAGE_W_PAYSAGE = 1280;
export const STAGE_H_PAYSAGE = 720;
/** Au-delà de ce rapport largeur / hauteur, le titre et la carte passent en paysage. */
export const SEUIL_PAYSAGE = 1.25;

const ACT_BG: Record<number, string> = { 1: "fond_dunes", 2: "fond_sylve", 3: "fond_citadelle" };
export const ACT_NAME: Record<number, string> = { 1: "Les Dunes d'Opale", 2: "La Sylve de Verre", 3: "La Citadelle d'Éclipse" };

export class App {
  readonly stage: HTMLElement;
  /** Porte les marges de l'encoche et de la barre d'accueil (env(safe-area-inset-*)). */
  readonly zone: HTMLElement;
  readonly bg: HTMLElement;
  readonly layer: HTMLElement;
  readonly overlay: HTMLElement;
  readonly fx: Particles;
  readonly store: SaveStore;
  save: SaveData;
  run: RunState | null;
  combat: CombatView | null = null;
  busy = false;
  onTitle = true;
  /** Fin de voyage : ennemis du dernier combat perdu (null : voyage abandonné) et records d'avant. */
  lastFoes: string[] | null = [];
  lastBest: { bestScore: number; bestAct: number } | null = null;
  /** Multiplicateur global des durées d'animation (tests : ~0). */
  animScale = 1;
  /** Le titre ou la carte sont dessinés en paysage (scène 1280 × 720). */
  paysage = false;

  constructor(root: HTMLElement, kv: KV) {
    this.store = new SaveStore(kv);
    const loaded = this.store.load();
    this.save = loaded.data;
    this.run = this.save.run;
    audio.setVolumes(this.save.settings.sfx, this.save.settings.music);
    this.bg = h("div", { class: "bg" });
    this.layer = h("div", { class: "layer" });
    const canvas = h("canvas", { class: "fx" });
    this.overlay = h("div", { class: "overlay" });
    this.stage = h("div", { class: "stage", id: "stage" }, this.bg, this.layer, canvas, this.overlay);
    const backdrop = h("div", { class: "backdrop" });
    this.zone = h("div", { class: "zone-sure", "aria-hidden": "true" });
    root.append(backdrop, this.zone, this.stage);
    this.fx = new Particles(canvas);
    this.fx.reduced = this.save.settings.reducedMotion;
    document.documentElement.classList.toggle("reduced", this.save.settings.reducedMotion);
    const fit = () => this.fit();
    window.addEventListener("resize", fit);
    window.addEventListener("orientationchange", fit);
    this.fit();
    // différé : le premier render() vide la couche d'overlay
    if (loaded.source === "backup") queueMicrotask(() => this.toast("Sauvegarde restaurée depuis la copie de secours."));
    document.addEventListener("pointerdown", () => audio.unlock(), { once: true });
    document.addEventListener("keydown", () => audio.unlock(), { once: true });
    // Échap ferme la fenêtre ouverte la plus récente
    document.addEventListener("keydown", (e) => {
      if (e.key !== "Escape") return;
      const top = [...this.overlay.querySelectorAll<HTMLElement>(".modal")].pop();
      if (!top) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      top.querySelector<HTMLElement>(".btn-x")?.click();
    });
    // expose pour les tests de bout en bout
    (window as unknown as { __kev: App }).__kev = this;
  }

  fit(rerender = true) {
    // La scène tient dans la zone sûre (hors encoche et barre d'accueil), centrée dessus.
    const z = zoneSure(window.innerWidth, window.innerHeight, margesDe(this.zone));
    const vw = z.largeur;
    const vh = z.hauteur;
    this.stage.style.left = `${z.cx}px`;
    this.stage.style.top = `${z.cy}px`;
    const large = this.onTitle || !this.run || this.run.screen === "map";
    const paysage = large && vh > 0 && vw / vh >= SEUIL_PAYSAGE;
    const change = paysage !== this.paysage;
    this.paysage = paysage;
    this.stage.classList.toggle("paysage", paysage);
    if (paysage) {
      this.stage.style.height = `${STAGE_H_PAYSAGE}px`;
      this.stage.style.transform = `translate(-50%, -50%) scale(${Math.min(vw / STAGE_W_PAYSAGE, vh / STAGE_H_PAYSAGE)})`;
      this.fx.resize();
      if (change && rerender && this.layer.childElementCount) this.render();
      return;
    }
    // Les téléphones très hauts utilisent toute la hauteur (scène allongée).
    const hgt = vw / vh < STAGE_W / STAGE_H ? Math.min(1560, Math.round((STAGE_W * vh) / vw)) : STAGE_H;
    this.stage.style.height = `${hgt}px`;
    const s = Math.min(vw / STAGE_W, vh / hgt);
    this.stage.style.transform = `translate(-50%, -50%) scale(${s})`;
    this.fx.resize();
    if (change && rerender && this.layer.childElementCount) this.render();
  }

  setBackground(id: string, extraClass = "") {
    const url = artUrl(id);
    this.bg.className = `bg ${extraClass} bg-${id}`;
    this.bg.style.backgroundImage = url ? `url(${url})` : "";
    const back = document.querySelector<HTMLElement>(".backdrop");
    if (back) back.style.backgroundImage = url ? `url(${url})` : "";
  }

  persist() {
    this.save.run = this.run;
    this.store.save(this.save);
  }

  /** Graine imposée (paramètre d'URL ?seed=…), sinon aléatoire. */
  fixedSeed: number | null = null;

  newGame(seed = this.fixedSeed ?? (Date.now() ^ (Math.random() * 1e9)) >>> 0) {
    this.run = newRun(seed);
    this.lastFoes = [];
    this.lastBest = null;
    this.save.profile.runs++;
    this.onTitle = false;
    this.persist();
    audio.startMusic(1);
    this.render();
  }

  continueGame() {
    this.onTitle = false;
    audio.startMusic(this.run?.act ?? 1);
    this.render();
  }

  toTitle() {
    this.onTitle = true;
    this.render();
  }

  /** Applique une action joueur, sauvegarde, puis anime / ré-affiche. */
  async act(a: Action): Promise<void> {
    if (!this.run || this.busy) return;
    const before = this.run.screen;
    const snapshot = before === "combat" ? structuredClone(this.run) : null;
    let ev: GameEvent[];
    try {
      ev = dispatch(this.run, a);
    } catch (e) {
      console.warn(e);
      return;
    }
    this.trackProfile(ev);
    // première carte jouée : le guidage du premier voyage s'arrête et ne revient plus
    if (a.t === "play") this.save.profile.tutorialDone = true;
    if (snapshot && this.run.screen === "defaite")
      this.lastFoes = snapshot.combat?.enemies.filter((e) => !e.dead).map((e) => enemyDef(e.id).name) ?? [];
    this.persist();
    if (this.combat && snapshot && (before === "combat" || this.run.screen === "combat")) {
      this.busy = true;
      try {
        await this.combat.animate(snapshot, ev);
      } finally {
        this.busy = false;
      }
      if (this.run.screen === "combat") {
        this.combat.refresh();
        return;
      }
      await this.combat.outro(this.run.screen === "defaite" ? "lose" : "win");
    }
    if (this.run.screen === "victoire" || this.run.screen === "defaite") this.finishRun();
    this.render();
  }

  private trackProfile(ev: GameEvent[]) {
    for (const e of ev) if (e.e === "fusion") this.save.profile.totalFusions++;
    if (this.run) {
      const seen = new Set(this.save.profile.seenCards);
      for (const c of this.run.deck) seen.add(c.id);
      this.save.profile.seenCards = [...seen];
    }
  }

  private finishRun() {
    if (!this.run) return;
    const p = this.save.profile;
    this.lastBest = { bestScore: p.bestScore, bestAct: p.bestAct };
    const sc = score(this.run);
    p.bestScore = Math.max(p.bestScore, sc);
    p.bestAct = Math.max(p.bestAct, this.run.act);
    if (this.run.screen === "victoire") p.wins++;
    audio.play(this.run.screen === "victoire" ? "victory" : "defeat");
  }

  abandon() {
    if (!this.run) return;
    this.run.screen = "defaite";
    this.lastFoes = null;
    this.finishRun();
    this.persist();
    this.render();
  }

  endRunToTitle() {
    this.run = null;
    this.persist();
    this.toTitle();
  }

  render() {
    this.fit(false);
    clear(this.layer);
    clear(this.overlay);
    this.combat = null;
    if (this.onTitle || !this.run) {
      this.setBackground("fond_titre", "title");
      this.layer.append(renderTitle(this));
      return;
    }
    const run = this.run;
    audio.setAct(run.act);
    switch (run.screen) {
      case "map":
        this.setBackground("fond_carte", "map");
        this.layer.append(renderMap(this));
        break;
      case "combat":
        this.setBackground(ACT_BG[run.act] ?? "fond_dunes", "combat");
        this.combat = new CombatView(this);
        this.layer.append(this.combat.el);
        break;
      default:
        this.layer.append(renderScreen(this));
    }
  }

  // ───────────── Overlays partagés ─────────────

  toast(msg: string) {
    const t = h("div", { class: "toast" }, msg);
    this.overlay.append(t);
    setTimeout(() => t.remove(), 2600);
  }

  modal(title: string, body: HTMLElement, onClose?: () => void): HTMLElement {
    const close = () => {
      m.remove();
      onClose?.();
    };
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const x = h("button", { class: "btn-x", "aria-label": "Fermer", onclick: close }, "✕");
    const m = h(
      "div",
      { class: "modal", role: "dialog", "aria-modal": "true", "aria-label": title, onclick: (e: Event) => e.target === m && close() },
      h("div", { class: "modal-box" }, h("div", { class: "modal-head" }, h("h2", {}, title), x), body),
    );
    this.overlay.append(m);
    // le clavier entre dans la fenêtre, puis revient d'où il venait
    x.focus({ preventScroll: true });
    new MutationObserver((_, obs) => {
      if (m.isConnected) return;
      obs.disconnect();
      if (opener?.isConnected && !this.overlay.querySelector(".modal")) opener.focus({ preventScroll: true });
    }).observe(this.overlay, { childList: true });
    return m;
  }

  showDeck(title = "Ton deck", onPick?: (uid: number) => void, filter?: (uid: number) => boolean) {
    if (!this.run) return;
    const order = { attaque: 0, sort: 1, pouvoir: 2, fardeau: 3 } as const;
    const cards = [...this.run.deck].sort((a, b) => {
      const da = cardDef(a.id), db = cardDef(b.id);
      return order[da.type] - order[db.type] || (da.prism ?? "").localeCompare(db.prism ?? "") || da.name.localeCompare(db.name);
    });
    const grid = h("div", { class: "deck-grid" });
    let m: HTMLElement | null = null;
    for (const c of cards) {
      const ok = !filter || filter(c.uid);
      const el = cardEl(c, { playable: ok, small: true });
      if (onPick && ok) {
        el.addEventListener("click", () => {
          audio.play("click");
          m?.remove();
          onPick(c.uid);
        });
        activatable(el);
      }
      grid.append(el);
    }
    m = this.modal(`${title} (${this.run.deck.length})`, grid);
  }

  showRelic(id: string) {
    const r = relicDef(id);
    const url = artUrl(r.art);
    this.modal(r.name, h("div", { class: "relic-detail" }, h("div", { class: "relic-big", style: url ? `background-image:url(${url})` : "" }), h("p", {}, r.text)));
  }
}
