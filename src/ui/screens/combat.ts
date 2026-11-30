import { cardDef } from "../../data/cards";
import { enemyDef } from "../../data/enemies";
import { needsTarget } from "../../engine/cards";
import { canPlay, fusionOf, fusionThreshold, intentDamage, moveOf } from "../../engine/combat";
import type { CombatState, EnemyState, GameEvent, RunState } from "../../engine/types";
import type { App } from "../app";
import { artUrl } from "../assets";
import { audio } from "../audio";
import { cardEl } from "../card";
import { activatable, clear, h, isInteractiveTarget, wait } from "../dom";
import { hud } from "../hud";
import { CombatFx, type CombatHost } from "./combat-fx";
import { INTENT_ICON, hpBar, resonanceMeter, statusRow } from "./combat-widgets";

/** Écran de combat : rendu de l'état, interactions tactiles et clavier. */
export class CombatView implements CombatHost {
  readonly el: HTMLElement;
  readonly enemyZone = h("div", { class: "enemy-zone" });
  readonly playerZone = h("div", { class: "player-zone" });
  readonly meter = h("div", { class: "resonance" });
  readonly handEl = h("div", { class: "hand" });
  private controls = h("div", { class: "controls" });
  readonly hudSlot = h("div", { class: "hud-slot" });
  readonly banner = h("div", { class: "banner" });
  private selected: number | null = null;
  private drag: { uid: number; el: HTMLElement; x0: number; y0: number; moved: boolean; pid: number } | null = null;
  private hoverTarget: number | null = null;
  private fx: CombatFx = new CombatFx(this);

  constructor(readonly app: App) {
    this.el = h("section", { class: "screen combat-screen" }, this.hudSlot, this.enemyZone, h("div", { class: "player-row" }, this.playerZone, this.controls), this.meter, this.handEl, this.banner);
    this.refresh();
    window.addEventListener("keydown", this.onKey);
    if (app.save.profile.runs <= 1 && this.run.stats.floors <= 1 && this.c.turn === 1) this.showTutorial();
    queueMicrotask(() => this.fx.showBanner(this.c.kind === "boss" ? enemyDef(this.c.enemies[0]!.id).name : this.c.kind === "elite" ? "Combat d'élite" : "Combat", 900));
  }

  private showTutorial() {
    const tip = h("div", { class: "tuto" },
      h("strong", {}, "Glisse une carte vers le haut pour la jouer."),
      h("span", {}, "Enchaîne 3 cartes d'un même Prisme, puis change de couleur : Fusion !"),
      h("button", { class: "btn ghost", onclick: () => tip.remove() }, "Compris"));
    this.el.append(tip);
    setTimeout(() => tip.remove(), 12000);
  }

  private get run(): RunState {
    return this.app.run!;
  }
  private get c(): CombatState {
    return this.run.combat!;
  }
  speed(ms: number) {
    return ms * this.app.animScale * (this.app.save.settings.fastMode ? 0.45 : 1);
  }

  private onKey = (e: KeyboardEvent) => {
    if (!this.el.isConnected) {
      window.removeEventListener("keydown", this.onKey);
      return;
    }
    // une fenêtre ouverte (pioche, menu…) garde la main ; une touche maintenue ne rejoue pas
    if (this.app.busy || !this.run.combat || e.repeat || this.app.overlay.querySelector(".modal")) return;
    if (e.key === "Escape" && this.selected !== null) return this.select(null);
    // Entrée sur un bouton active ce bouton, elle ne doit pas finir le tour en plus
    if (e.key === "e" || e.key === "E" || (e.key === "Enter" && !isInteractiveTarget(e.target))) return void this.endTurn();
    const n = Number(e.key);
    if (n >= 1 && n <= 9) {
      const card = this.c.hand[n - 1];
      if (!card) return;
      const live = this.c.enemies.filter((x) => !x.dead);
      if (needsTarget(card) && live.length > 1 && canPlay(this.run, card)) {
        // plusieurs cibles : on choisit l'ennemi (Tab puis Entrée, ou un clic)
        this.select(card.uid);
        this.focusTarget();
      } else this.tryPlay(card.uid, live[0]?.uid);
    }
  };

  // ───────────────────────── Rendu ─────────────────────────

  refresh() {
    if (!this.run.combat) return;
    const c = this.c;
    clear(this.hudSlot);
    this.hudSlot.append(hud(this.app, { hp: c.player.hp, maxHp: c.player.maxHp }));
    this.fx.dm.clear();
    this.renderEnemies();
    this.renderPlayer();
    this.renderMeter();
    // au clavier, la main redessinée garde le focus à la même place
    const cards = [...this.handEl.children];
    const focused = cards.indexOf(document.activeElement as Element);
    this.renderHand();
    this.renderControls();
    if (focused >= 0) (this.handEl.children[Math.min(focused, this.handEl.children.length - 1)] as HTMLElement | undefined)?.focus({ preventScroll: true });
  }

  private renderEnemies() {
    clear(this.enemyZone);
    const live = this.c.enemies.filter((e) => !e.dead);
    this.enemyZone.dataset.count = String(live.length);
    for (const e of live) this.enemyZone.append(this.enemyEl(e));
  }

  enemyEl(e: EnemyState): HTMLElement {
    const d = enemyDef(e.id);
    const url = artUrl(d.art);
    this.fx.dm.set(e.uid, { hp: e.hp, maxHp: e.maxHp, block: e.block, st: { ...e.st }, dead: e.dead });
    const m = moveOf(e);
    const dmg = intentDamage(this.run, e);
    const intent = h("div", { class: `intent i-${m.intent}`, title: m.name },
      h("span", { class: "intent-ico" }),
      dmg ? h("span", { class: "intent-num" }, dmg.hits > 1 ? `${dmg.per}×${dmg.hits}` : String(dmg.per)) : null);
    (intent.firstChild as HTMLElement).innerHTML = INTENT_ICON[m.intent];
    const el = h("div", {
      class: `enemy tier-${d.tier}${e.phase === 2 ? " phase2" : ""}`,
      "data-enemy": e.uid,
      "aria-label": `${d.name}, ${e.hp} PV sur ${e.maxHp}${e.block ? `, ${e.block} Bouclier` : ""}. Intention : ${m.name}${dmg ? `, ${dmg.per}${dmg.hits > 1 ? ` × ${dmg.hits}` : ""} dégâts` : ""}.`,
      onclick: () => this.onEnemyClick(e.uid),
    },
    intent,
    h("div", { class: "enemy-sprite" }, url ? h("img", { src: url, alt: d.name, draggable: "false" }) : h("div", { class: "sprite-fallback" }, d.name.slice(0, 1))),
    h("div", { class: "enemy-info" },
      h("div", { class: "enemy-name" }, d.name),
      hpBar(e.hp, e.maxHp, e.block),
      statusRow(e.st)),
    h("div", { class: "intent-tip" }, m.name));
    return activatable(el);
  }

  private renderPlayer() {
    clear(this.playerZone);
    const p = this.c.player;
    this.fx.dm.set("player", { hp: p.hp, maxHp: p.maxHp, block: p.block, st: { ...p.st }, dead: false });
    const url = artUrl("heroine");
    this.playerZone.append(
      h("div", { class: "hero", "data-player": "1" },
        h("div", { class: "hero-sprite" }, url ? h("img", { src: url, alt: "L'Arcaniste", draggable: "false" }) : h("div", { class: "sprite-fallback hero-fb" }, "✦")),
        h("div", { class: "hero-info" },
          h("div", { class: "enemy-name" }, "L'Arcaniste"),
          hpBar(p.hp, p.maxHp, p.block),
          statusRow(p.st, p.powers))),
    );
  }

  private renderMeter() {
    clear(this.meter);
    this.meter.append(...resonanceMeter(this.run));
  }

  private renderHand() {
    clear(this.handEl);
    const hand = this.c.hand;
    const n = hand.length;
    const spread = Math.min(104, 470 / Math.max(1, n - 1));
    hand.forEach((card, i) => {
      const playable = canPlay(this.run, card);
      const el = cardEl(card, { playable });
      const off = i - (n - 1) / 2;
      const rot = off * Math.min(5, 26 / Math.max(1, n));
      const x = off * spread;
      const y = Math.abs(off) * Math.abs(off) * 3.2;
      el.style.setProperty("--x", `${x}px`);
      // position de zoom contenue dans l'écran
      const zw = 168 * 1.55;
      el.style.setProperty("--xs", `${Math.max(-(360 - zw / 2 - 8), Math.min(360 - zw / 2 - 8, x))}px`);
      el.style.setProperty("--y", `${y}px`);
      el.style.setProperty("--r", `${rot}deg`);
      el.style.zIndex = String(10 + i);
      el.classList.add("in-hand");
      if (this.selected === card.uid) el.classList.add("selected");
      // aperçu de fusion : la carte qui déclencherait une Fusion brille
      const d = cardDef(card.id);
      const ch = this.c.chain;
      if (playable && d.prism && d.prism !== "eclat" && ch.prism && ch.prism !== d.prism && ch.n >= fusionThreshold(this.run) && fusionOf(ch.prism, d.prism))
        el.classList.add("will-fuse", `fuse-${fusionOf(ch.prism, d.prism)}`);
      else if (playable && d.prism && (d.prism === ch.prism || d.prism === "eclat") && ch.n > 0) el.classList.add("will-chain");
      el.addEventListener("pointerdown", (ev) => this.onCardDown(ev, card.uid, el));
      activatable(el, () => {
        if (this.app.busy) return;
        this.tapCard(card.uid);
        if (this.selected === card.uid && this.enemyZone.classList.contains("choose-target") && this.c.enemies.filter((x) => !x.dead).length > 1) this.focusTarget();
      });
      this.handEl.append(el);
    });
  }

  private renderControls() {
    clear(this.controls);
    const p = this.c.player;
    this.controls.append(
      h("div", { class: "ctrl-top" },
        h("div", { class: "energy", "data-test": "energy", title: "Énergie" }, h("span", {}, `${p.energy}`), h("small", {}, `/${p.maxEnergy}`)),
        h("div", { class: "piles" },
          h("button", { class: "pile", title: "Pioche", onclick: () => this.showPile("Pioche", this.c.draw) }, h("b", {}, String(this.c.draw.length)), h("small", {}, "pioche")),
          h("button", { class: "pile", title: "Défausse", onclick: () => this.showPile("Défausse", this.c.discard) }, h("b", {}, String(this.c.discard.length)), h("small", {}, "défausse")))),
      h("button", { class: "btn end-turn", "data-test": "end-turn", onclick: () => void this.endTurn() }, "Fin du tour"),
    );
  }

  private showPile(title: string, cards: CombatState["draw"]) {
    const grid = h("div", { class: "deck-grid" });
    const sorted = [...cards].sort((a, b) => cardDef(a.id).name.localeCompare(cardDef(b.id).name));
    for (const c of sorted) grid.append(cardEl(c, { small: true }));
    this.app.modal(`${title} (${cards.length})`, grid);
  }

  // ───────────────────────── Interaction ─────────────────────────

  private onCardDown(ev: PointerEvent, uid: number, el: HTMLElement) {
    if (this.app.busy) return;
    ev.preventDefault();
    el.setPointerCapture(ev.pointerId);
    this.drag = { uid, el, x0: ev.clientX, y0: ev.clientY, moved: false, pid: ev.pointerId };
    const move = (e: PointerEvent) => this.onDragMove(e);
    const up = (e: PointerEvent) => {
      el.removeEventListener("pointermove", move);
      el.removeEventListener("pointerup", up);
      el.removeEventListener("pointercancel", up);
      this.onDragEnd(e);
    };
    el.addEventListener("pointermove", move);
    el.addEventListener("pointerup", up);
    el.addEventListener("pointercancel", up);
  }

  scale(): number {
    return this.app.stage.getBoundingClientRect().width / this.app.stage.offsetWidth;
  }

  private onDragMove(e: PointerEvent) {
    const d = this.drag;
    if (!d) return;
    const s = this.scale();
    const dx = (e.clientX - d.x0) / s, dy = (e.clientY - d.y0) / s;
    if (!d.moved && Math.hypot(dx, dy) > 12) {
      d.moved = true;
      d.el.classList.add("dragging");
      this.selected = null;
      this.handEl.classList.add("has-drag");
    }
    if (!d.moved) return;
    d.el.style.setProperty("--dx", `${dx}px`);
    d.el.style.setProperty("--dy", `${dy}px`);
    const card = this.c.hand.find((h2) => h2.uid === d.uid);
    const targeting = card && needsTarget(card);
    const over = document.elementsFromPoint(e.clientX, e.clientY).find((x) => (x as HTMLElement).dataset?.enemy) as HTMLElement | undefined;
    this.hoverTarget = targeting && over ? Number(over.dataset.enemy) : null;
    for (const en of this.enemyZone.querySelectorAll<HTMLElement>(".enemy")) en.classList.toggle("targeted", Number(en.dataset.enemy) === this.hoverTarget);
    d.el.classList.toggle("armed", dy < -150);
  }

  private onDragEnd(e: PointerEvent) {
    const d = this.drag;
    this.drag = null;
    this.handEl.classList.remove("has-drag");
    if (!d) return;
    if (!d.moved) return this.tapCard(d.uid);
    const s = this.scale();
    const dy = (e.clientY - d.y0) / s;
    d.el.classList.remove("dragging", "armed");
    d.el.style.removeProperty("--dx");
    d.el.style.removeProperty("--dy");
    for (const en of this.enemyZone.querySelectorAll<HTMLElement>(".enemy")) en.classList.remove("targeted");
    const card = this.c.hand.find((x) => x.uid === d.uid);
    if (!card) return;
    if (needsTarget(card)) {
      const live = this.c.enemies.filter((x) => !x.dead);
      const t = this.hoverTarget ?? (live.length === 1 && dy < -150 ? live[0]!.uid : null);
      if (t !== null) this.tryPlay(d.uid, t);
    } else if (dy < -150) this.tryPlay(d.uid);
    this.hoverTarget = null;
  }

  private focusTarget() {
    this.enemyZone.querySelector<HTMLElement>(".enemy:not(.dead)")?.focus({ preventScroll: true });
  }

  /** Toucher (ou Entrée au clavier) : sélection, puis jeu ou choix de la cible. */
  private tapCard(uid: number) {
    const card = this.c.hand.find((x) => x.uid === uid);
    if (!card) return;
    if (this.selected !== uid) return this.select(uid);
    const live = this.c.enemies.filter((x) => !x.dead);
    if (!needsTarget(card) || live.length === 1) this.tryPlay(uid);
    else this.select(null);
  }

  private select(uid: number | null) {
    this.selected = uid;
    audio.play("click");
    for (const el of this.handEl.querySelectorAll<HTMLElement>(".card")) el.classList.toggle("selected", Number(el.dataset.uid) === uid);
    const card = uid !== null ? this.c.hand.find((x) => x.uid === uid) : null;
    this.enemyZone.classList.toggle("choose-target", !!card && needsTarget(card));
  }

  private onEnemyClick(uid: number) {
    if (this.selected === null) return;
    const card = this.c.hand.find((x) => x.uid === this.selected);
    if (card && needsTarget(card)) this.tryPlay(card.uid, uid);
  }

  private tryPlay(uid: number, target?: number) {
    const card = this.c.hand.find((x) => x.uid === uid);
    if (!card) return;
    if (!canPlay(this.run, card)) {
      const el = this.handEl.querySelector<HTMLElement>(`[data-uid="${uid}"]`);
      el?.classList.remove("nope");
      void el?.offsetWidth;
      el?.classList.add("nope");
      this.app.toast(cardDef(card.id).unplayable ? "Cette carte est injouable." : "Pas assez d'énergie.");
      return;
    }
    this.selected = null;
    this.enemyZone.classList.remove("choose-target");
    void this.app.act({ t: "play", uid, target });
  }

  private async endTurn() {
    if (this.app.busy || !this.run.combat) return;
    audio.play("turn");
    for (const el of this.handEl.querySelectorAll<HTMLElement>(".card")) el.classList.add("discarding");
    await wait(this.speed(220));
    void this.app.act({ t: "endTurn" });
  }

  // ───────────────────────── Animation (déléguée) ─────────────────────────

  animate(before: RunState, events: GameEvent[]): Promise<void> {
    return this.fx.animate(before, events);
  }

  outro(result: "win" | "lose"): Promise<void> {
    return this.fx.outro(result);
  }
}
