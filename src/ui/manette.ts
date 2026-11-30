import { EtatManette, lireManette, voisine, type Commande, type Direction } from "../input/manette";
import type { App } from "./app";
import { focusables, topModal } from "./focus";
import { openMenu } from "./hud";

/**
 * Manette : la croix (ou le stick) déplace le focus vers la cible voisine à l'écran,
 * A valide comme Entrée, B revient comme Échap, X finit le tour, Start ouvre le menu.
 * La lecture ne tourne que lorsqu'une manette est branchée et que l'onglet est visible.
 */
export class Manette {
  private readonly etats = new Map<number, EtatManette>();
  private readonly cmds: Commande[] = [];
  private raf = 0;

  constructor(private readonly app: App) {
    window.addEventListener("gamepadconnected", () => this.demarrer());
    window.addEventListener("gamepaddisconnected", (e) => this.etats.delete(e.gamepad.index));
    document.addEventListener("visibilitychange", () => (document.hidden ? this.arreter() : this.demarrer()));
    // la souris ou le doigt reprennent la main : plus de contour imposé
    document.addEventListener("pointerdown", () => document.documentElement.classList.remove("manette"));
    this.demarrer();
  }

  private pads(): (Gamepad | null)[] {
    return typeof navigator.getGamepads === "function" ? navigator.getGamepads() : [];
  }

  private demarrer() {
    if (this.raf || document.hidden || !this.pads().some(Boolean)) return;
    this.raf = requestAnimationFrame(this.tick);
  }

  private arreter() {
    cancelAnimationFrame(this.raf);
    this.raf = 0;
    // au retour, ce qui est resté enfoncé ne déclenche rien
    for (const e of this.etats.values()) e.absorber = true;
  }

  private tick = (t: number) => {
    const pads = this.pads();
    // image suivante demandée d'abord : une commande qui échoue n'arrête pas la lecture
    this.raf = pads.some(Boolean) && !document.hidden ? requestAnimationFrame(this.tick) : 0;
    for (const pad of pads) {
      if (!pad) continue;
      let etat = this.etats.get(pad.index);
      if (!etat) this.etats.set(pad.index, (etat = new EtatManette()));
      for (const c of lireManette(etat, pad, t, this.cmds)) this.executer(c);
    }
  };

  /** Applique une commande (publique pour les tests de bout en bout). */
  executer(c: Commande) {
    document.documentElement.classList.add("manette");
    const actif = document.activeElement instanceof HTMLElement && document.activeElement !== document.body ? document.activeElement : null;
    switch (c.t) {
      case "aller":
        return this.aller(actif, c.dir);
      case "valider":
        if (!actif || !this.dansLaZone(actif)) return this.aller(null, "bas");
        if (actif.matches("button, input, a[href]")) return actif.click();
        return touche(actif, "Enter");
      case "retour":
        return touche(actif ?? document.body, "Escape");
      case "finTour":
        if (!topModal(this.app.overlay)) touche(document.body, "e");
        return;
      case "menu":
        if (topModal(this.app.overlay)) return touche(actif ?? document.body, "Escape");
        if (!this.app.busy) openMenu(this.app);
        return;
    }
  }

  private zone(): ParentNode {
    return topModal(this.app.overlay) ?? this.app.stage;
  }

  private dansLaZone(el: HTMLElement): boolean {
    const z = this.zone();
    return z instanceof Node && z.contains(el);
  }

  private aller(actif: HTMLElement | null, dir: Direction) {
    // un curseur (volume) se règle avec gauche et droite
    if (actif instanceof HTMLInputElement && actif.type === "range" && (dir === "gauche" || dir === "droite")) {
      actif.value = String(Number(actif.value) + (dir === "droite" ? 10 : -10));
      actif.dispatchEvent(new Event("input", { bubbles: true }));
      return;
    }
    const liste = focusables(this.zone());
    if (!liste.length) return;
    if (!actif || !liste.includes(actif)) return liste[0]!.focus();
    const boites = liste.map((el) => {
      const r = el.getBoundingClientRect();
      return { x: r.left, y: r.top, w: r.width, h: r.height };
    });
    const i = voisine(boites[liste.indexOf(actif)]!, boites, dir);
    if (i >= 0) liste[i]!.focus();
  }
}

function touche(cible: EventTarget, key: string) {
  cible.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true }));
}
