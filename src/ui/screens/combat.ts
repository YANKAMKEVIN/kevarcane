import { cardDef } from "../../data/cards";
import { enemyDef } from "../../data/enemies";
import { needsTarget } from "../../engine/cards";
import { FUSION_INFO, canPlay, fusionOf, fusionThreshold, intentDamage, moveOf } from "../../engine/combat";
import type { CombatState, EnemyState, GameEvent, Intent, Prism, RunState, Statuses } from "../../engine/types";
import type { App } from "../app";
import { artUrl } from "../assets";
import { audio } from "../audio";
import { cardEl } from "../card";
import { clear, h, wait } from "../dom";
import { PRISM_RGB } from "../fx/particles";
import { hud } from "../hud";
import { ICON } from "../icons";

const INTENT_ICON: Record<Intent, string> = {
  attaque: ICON.sword, defense: ICON.shield, buff: ICON.up, malus: ICON.skull,
  attaque_malus: ICON.sword, invocation: ICON.plus, inconnu: ICON.eye,
};
const STATUS_META: Record<keyof Statuses, { icon: string; label: string; cls: string }> = {
  burn: { icon: ICON.flame, label: "Brûlure", cls: "st-burn" },
  frost: { icon: ICON.snow, label: "Givre", cls: "st-frost" },
  fragile: { icon: ICON.crack, label: "Fragilité", cls: "st-fragile" },
  strength: { icon: ICON.fist, label: "Force", cls: "st-str" },
  thorns: { icon: ICON.thorn, label: "Épines", cls: "st-thorns" },
};
const PRISM_NAME: Record<Prism, string> = { braise: "Braise", maree: "Marée", seve: "Sève", eclat: "Éclat" };
const POWER_LABEL: Record<string, string> = { fournaise: "Fournaise", abysses: "Abysses", croissance: "Croissance", cristallisation: "Cristallisation", aube: "Aube" };

interface DisplayUnit { hp: number; maxHp: number; block: number; st: Statuses; dead: boolean }

export class CombatView {
  readonly el: HTMLElement;
  private enemyZone = h("div", { class: "enemy-zone" });
  private playerZone = h("div", { class: "player-zone" });
  private meter = h("div", { class: "resonance" });
  private handEl = h("div", { class: "hand" });
  private controls = h("div", { class: "controls" });
  private hudSlot = h("div", { class: "hud-slot" });
  private banner = h("div", { class: "banner" });
  private selected: number | null = null;
  private drag: { uid: number; el: HTMLElement; x0: number; y0: number; moved: boolean; pid: number } | null = null;
  private hoverTarget: number | null = null;
  private dm = new Map<number | "player", DisplayUnit>();

  constructor(private app: App) {
    this.el = h("section", { class: "screen combat-screen" }, this.hudSlot, this.enemyZone, h("div", { class: "player-row" }, this.playerZone, this.controls), this.meter, this.handEl, this.banner);
    this.refresh();
    window.addEventListener("keydown", this.onKey);
    if (app.save.profile.runs <= 1 && this.run.stats.floors <= 1 && this.c.turn === 1) this.showTutorial();
    queueMicrotask(() => this.showBanner(this.c.kind === "boss" ? enemyDef(this.c.enemies[0]!.id).name : this.c.kind === "elite" ? "Combat d'élite" : "Combat", 900));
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
  private speed(ms: number) {
    return ms * this.app.animScale * (this.app.save.settings.fastMode ? 0.45 : 1);
  }

  private onKey = (e: KeyboardEvent) => {
    if (!this.el.isConnected) {
      window.removeEventListener("keydown", this.onKey);
      return;
    }
    if (this.app.busy || !this.run.combat) return;
    if (e.key === "e" || e.key === "E" || e.key === "Enter") void this.endTurn();
    const n = Number(e.key);
    if (n >= 1 && n <= 9) {
      const card = this.c.hand[n - 1];
      if (card) this.tryPlay(card.uid, this.c.enemies.find((x) => !x.dead)?.uid);
    }
  };

  // ───────────────────────── Rendu ─────────────────────────

  refresh() {
    if (!this.run.combat) return;
    const c = this.c;
    clear(this.hudSlot);
    this.hudSlot.append(hud(this.app, { hp: c.player.hp, maxHp: c.player.maxHp }));
    this.dm.clear();
    this.renderEnemies();
    this.renderPlayer();
    this.renderMeter();
    this.renderHand();
    this.renderControls();
  }

  private renderEnemies() {
    clear(this.enemyZone);
    const live = this.c.enemies.filter((e) => !e.dead);
    this.enemyZone.dataset.count = String(live.length);
    for (const e of live) this.enemyZone.append(this.enemyEl(e));
  }

  private enemyEl(e: EnemyState): HTMLElement {
    const d = enemyDef(e.id);
    const url = artUrl(d.art);
    this.dm.set(e.uid, { hp: e.hp, maxHp: e.maxHp, block: e.block, st: { ...e.st }, dead: e.dead });
    const m = moveOf(e);
    const dmg = intentDamage(this.run, e);
    const intent = h("div", { class: `intent i-${m.intent}`, title: m.name },
      h("span", { class: "intent-ico" }),
      dmg ? h("span", { class: "intent-num" }, dmg.hits > 1 ? `${dmg.per}×${dmg.hits}` : String(dmg.per)) : null);
    (intent.firstChild as HTMLElement).innerHTML = INTENT_ICON[m.intent];
    const el = h("div", {
      class: `enemy tier-${d.tier}${e.phase === 2 ? " phase2" : ""}`,
      "data-enemy": e.uid,
      onclick: () => this.onEnemyClick(e.uid),
    },
    intent,
    h("div", { class: "enemy-sprite" }, url ? h("img", { src: url, alt: d.name, draggable: "false" }) : h("div", { class: "sprite-fallback" }, d.name.slice(0, 1))),
    h("div", { class: "enemy-info" },
      h("div", { class: "enemy-name" }, d.name),
      this.hpBar(e.hp, e.maxHp, e.block),
      this.statusRow(e.st)),
    h("div", { class: "intent-tip" }, m.name));
    return el;
  }

  private hpBar(hp: number, max: number, block: number): HTMLElement {
    return h("div", { class: `hpbar${block > 0 ? " has-block" : ""}` },
      h("div", { class: "hp-lag", style: `width:${(100 * Math.max(0, hp)) / max}%` }),
      h("div", { class: "hp-fill", style: `width:${(100 * Math.max(0, hp)) / max}%` }),
      h("span", { class: "hp-text" }, `${Math.max(0, hp)}/${max}`),
      this.blockBadge(block));
  }

  private blockBadge(block: number): HTMLElement {
    const i = h("i", {});
    i.innerHTML = ICON.shield;
    return h("span", { class: "block-badge" }, i, h("b", {}, String(block)));
  }

  private statusRow(st: Statuses, powers?: Record<string, number | undefined>): HTMLElement {
    const row = h("div", { class: "status-row" });
    for (const k of Object.keys(STATUS_META) as (keyof Statuses)[]) {
      if (st[k] <= 0) continue;
      const meta = STATUS_META[k];
      const b = h("span", { class: `status ${meta.cls}`, title: meta.label }, h("i", {}), h("b", {}, String(st[k])));
      (b.firstChild as HTMLElement).innerHTML = meta.icon;
      row.append(b);
    }
    if (powers)
      for (const [k, v] of Object.entries(powers)) {
        if (!v) continue;
        row.append(h("span", { class: "status st-power", title: POWER_LABEL[k] ?? k }, h("i", {}, "✦"), h("b", {}, POWER_LABEL[k] ? `${POWER_LABEL[k]} ${v}` : String(v))));
      }
    return row;
  }

  private renderPlayer() {
    clear(this.playerZone);
    const p = this.c.player;
    this.dm.set("player", { hp: p.hp, maxHp: p.maxHp, block: p.block, st: { ...p.st }, dead: false });
    const url = artUrl("heroine");
    this.playerZone.append(
      h("div", { class: "hero", "data-player": "1" },
        h("div", { class: "hero-sprite" }, url ? h("img", { src: url, alt: "L'Arcaniste", draggable: "false" }) : h("div", { class: "sprite-fallback hero-fb" }, "✦")),
        h("div", { class: "hero-info" },
          h("div", { class: "enemy-name" }, "L'Arcaniste"),
          this.hpBar(p.hp, p.maxHp, p.block),
          this.statusRow(p.st, p.powers))),
    );
  }

  private renderMeter() {
    clear(this.meter);
    const ch = this.c.chain;
    const thr = fusionThreshold(this.run);
    const segs = Math.max(thr, Math.min(10, ch.n + 1));
    const prism = ch.prism ?? (ch.n > 0 ? "eclat" : "neutre");
    const bar = h("div", { class: `res-bar p-${prism}` });
    for (let i = 0; i < segs; i++) bar.append(h("span", { class: `seg${i < ch.n ? " on" : ""}${i === thr - 1 ? " thr" : ""}` }));
    let hint = "Enchaîne un même Prisme pour faire monter la Résonance";
    if (ch.prism && ch.n >= thr) {
      const others = (["braise", "maree", "seve"] as Prism[]).filter((p) => p !== ch.prism);
      hint = others.map((o) => `${PRISM_NAME[o]} → ${FUSION_INFO[fusionOf(ch.prism!, o)!].name}`).join("  ·  ");
    } else if (ch.n > 0) hint = `Encore ${Math.max(0, thr - ch.n)} pour une Fusion`;
    this.meter.append(
      h("div", { class: "res-head" },
        h("span", { class: "res-label" }, "Résonance"),
        h("span", { class: `res-count p-${prism}` }, `${ch.n}`),
        ch.prism ? h("span", { class: `res-prism p-${ch.prism}` }, PRISM_NAME[ch.prism]) : null),
      bar,
      h("div", { class: `res-hint${ch.prism && ch.n >= thr ? " ready" : ""}` }, hint));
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

  private scale(): number {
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
    if (!d.moved) {
      // toucher : sélection puis cible
      const card = this.c.hand.find((x) => x.uid === d.uid);
      if (!card) return;
      if (this.selected === d.uid) {
        if (!needsTarget(card) || this.c.enemies.filter((x) => !x.dead).length === 1) this.tryPlay(d.uid);
        else this.select(null);
      } else this.select(d.uid);
      return;
    }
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

  // ───────────────────────── Animation des événements ─────────────────────────

  private pos(target: number | "player"): { x: number; y: number } {
    const el = target === "player" ? this.playerZone.querySelector<HTMLElement>(".hero-sprite") : this.enemyZone.querySelector<HTMLElement>(`[data-enemy="${target}"] .enemy-sprite`);
    const st = this.app.stage.getBoundingClientRect();
    const s = this.scale();
    if (!el) return { x: 360, y: 400 };
    const r = el.getBoundingClientRect();
    return { x: (r.left + r.width / 2 - st.left) / s, y: (r.top + r.height / 2 - st.top) / s };
  }

  private unitEl(target: number | "player"): HTMLElement | null {
    return target === "player" ? this.playerZone.querySelector(".hero") : this.enemyZone.querySelector(`[data-enemy="${target}"]`);
  }

  private float(target: number | "player", text: string, cls: string) {
    const p = this.pos(target);
    const f = h("div", { class: `float ${cls}`, style: `left:${p.x + (Math.random() - 0.5) * 60}px;top:${p.y - 40}px` }, text);
    this.app.overlay.append(f);
    setTimeout(() => f.remove(), 1200);
  }

  private updateBars(target: number | "player") {
    const u = this.dm.get(target);
    const el = this.unitEl(target);
    if (!u || !el) return;
    const pct = (100 * Math.max(0, u.hp)) / u.maxHp;
    const fill = el.querySelector<HTMLElement>(".hp-fill");
    const lag = el.querySelector<HTMLElement>(".hp-lag");
    if (fill) fill.style.width = `${pct}%`;
    if (lag) setTimeout(() => (lag.style.width = `${pct}%`), 350);
    const txt = el.querySelector(".hp-text");
    if (txt) txt.textContent = `${Math.max(0, u.hp)}/${u.maxHp}`;
    const bar = el.querySelector(".hpbar");
    bar?.classList.toggle("has-block", u.block > 0);
    const bb = el.querySelector(".block-badge b");
    if (bb) bb.textContent = String(u.block);
    if (target === "player") {
      const hhp = this.hudSlot.querySelector('[data-hud="hp"]');
      if (hhp) hhp.textContent = `${Math.max(0, u.hp)}/${u.maxHp}`;
    }
  }

  private shake(strength: "s" | "m" | "l") {
    if (this.app.save.settings.reducedMotion) return;
    this.app.stage.classList.remove("shake-s", "shake-m", "shake-l");
    void this.app.stage.offsetWidth;
    this.app.stage.classList.add(`shake-${strength}`);
  }

  private showBanner(text: string, ms = 800, cls = "") {
    this.banner.className = `banner show ${cls}`;
    this.banner.textContent = text;
    setTimeout(() => this.banner.classList.remove("show"), ms);
  }

  private async fusionFx(id: keyof typeof FUSION_INFO, power: number) {
    const info = FUSION_INFO[id];
    const [a, b] = info.colors;
    audio.play("fusion");
    this.shake("l");
    const flash = h("div", { class: `fusion-flash f-${id}` });
    const title = h("div", { class: `fusion-title f-${id}` }, h("span", { class: "ft-name" }, info.name), h("span", { class: "ft-power" }, `×${power}`));
    this.app.overlay.append(flash, title);
    const live = [...this.enemyZone.querySelectorAll<HTMLElement>(".enemy")];
    const center = { x: 360, y: live.length ? this.pos(Number(live[0]!.dataset.enemy)).y : 420 };
    this.app.fx.ring(center.x, center.y, PRISM_RGB[a]!, 520);
    this.app.fx.ring(center.x, center.y, PRISM_RGB[b]!, 380);
    this.app.fx.burst(center.x, center.y, PRISM_RGB[a]!, 70 + power * 10, 11);
    this.app.fx.burst(center.x, center.y, PRISM_RGB[b]!, 70 + power * 10, 9, 2);
    for (const en of live) {
      const p = this.pos(Number(en.dataset.enemy));
      this.app.fx.burst(p.x, p.y, PRISM_RGB[id === "floraison" ? "seve" : a]!, 30, 7, 2);
    }
    await wait(this.speed(id === "floraison" ? 650 : 800));
    setTimeout(() => { flash.remove(); title.remove(); }, 900);
  }

  /** Rejoue visuellement la liste d'événements à partir de l'état d'avant l'action. */
  async animate(before: RunState, events: GameEvent[]): Promise<void> {
    const pc = before.combat;
    if (!pc) return;
    // modèle d'affichage initialisé depuis l'instantané
    this.dm.set("player", { hp: pc.player.hp, maxHp: pc.player.maxHp, block: pc.player.block, st: { ...pc.player.st }, dead: false });
    for (const e of pc.enemies) this.dm.set(e.uid, { hp: e.hp, maxHp: e.maxHp, block: e.block, st: { ...e.st }, dead: e.dead });
    this.enemyPhase = false;
    this.before = before;
    for (const ev of events) await this.step(ev);
  }

  private enemyPhase = false;
  private before: RunState | null = null;

  private async step(ev: GameEvent): Promise<void> {
    switch (ev.e) {
      case "play": return this.fxPlay(ev);
      case "chain": return this.fxChain(ev);
      case "fusion": return this.fusionFx(ev.id, ev.power);
      case "turn": return this.fxTurn(ev);
      case "enemyMove": return this.fxEnemyMove(ev);
      case "damage": return this.fxDamage(ev);
      case "block": return this.fxBlock(ev);
      case "heal": return this.fxHeal(ev);
      case "status": return this.fxStatus(ev);
      case "death": return this.fxDeath(ev);
      case "summon": return this.fxSummon(ev);
      case "phase2":
        this.showBanner(ev.line, 1600, "phase");
        this.shake("m");
        return wait(this.speed(900));
      case "relic": return this.fxRelic(ev.id);
      case "revive":
        this.showBanner("La Plume de phénix s'embrase !", 1400, "phase");
        this.app.fx.burst(this.pos("player").x, this.pos("player").y, PRISM_RGB.braise!, 120, 10);
        return wait(this.speed(900));
      case "outcome": return wait(this.speed(300));
      default: return;
    }
  }

  private async fxPlay(ev: Extract<GameEvent, { e: "play" }>) {
    audio.play("card");
    const el = this.handEl.querySelector<HTMLElement>(`[data-uid="${ev.uid}"]`);
    if (el) {
      el.classList.remove("dragging", "selected");
      el.classList.add("played");
      const p = el.getBoundingClientRect();
      const st = this.app.stage.getBoundingClientRect();
      const s = this.scale();
      this.app.fx.burst((p.left + p.width / 2 - st.left) / s, (p.top - st.top) / s, PRISM_RGB[ev.prism ?? "neutre"]!, 26, 5);
      setTimeout(() => el.remove(), 400);
    }
    await wait(this.speed(160));
  }

  private fxChain(ev: Extract<GameEvent, { e: "chain" }>) {
    const count = this.meter.querySelector(".res-count");
    if (count) {
      count.textContent = String(ev.n);
      count.className = `res-count p-${ev.prism ?? "eclat"} pop`;
    }
    this.meter.querySelectorAll(".seg").forEach((sg, i) => sg.classList.toggle("on", i < ev.n));
    const bar = this.meter.querySelector(".res-bar");
    if (bar) bar.className = `res-bar p-${ev.prism ?? "eclat"}`;
    if (ev.n >= 2) audio.play("chain");
  }

  private async fxTurn(ev: Extract<GameEvent, { e: "turn" }>) {
    if (ev.who === "enemy") {
      this.enemyPhase = true;
      this.showBanner("Tour ennemi", 700, "enemy");
      await wait(this.speed(500));
    } else if (this.enemyPhase) {
      this.showBanner("Ton tour", 700);
      audio.play("turn");
      await wait(this.speed(300));
    }
  }

  private async fxEnemyMove(ev: Extract<GameEvent, { e: "enemyMove" }>) {
    const el = this.unitEl(ev.uid);
    el?.classList.remove("lunge");
    void el?.offsetWidth;
    el?.classList.add("lunge");
    const enemy = this.before?.combat?.enemies.find((x) => x.uid === ev.uid) ?? this.run.combat?.enemies.find((x) => x.uid === ev.uid);
    const mv = enemy ? enemyDef(enemy.id).moves.find((m) => m.id === ev.moveId) : null;
    if (mv) this.float(ev.uid, mv.name, "f-move");
    await wait(this.speed(320));
  }

  private async fxDamage(ev: Extract<GameEvent, { e: "damage" }>) {
    const u = this.dm.get(ev.target);
    if (u) {
      u.block = Math.max(0, u.block - ev.blocked);
      u.hp -= ev.amount;
      this.updateBars(ev.target);
    }
    if (ev.amount > 0) {
      const el = this.unitEl(ev.target);
      el?.classList.remove("hit");
      void el?.offsetWidth;
      el?.classList.add("hit");
      const big = ev.amount >= 15;
      this.float(ev.target, `-${ev.amount}`, big ? "f-dmg big" : "f-dmg");
      audio.play(big ? "bighit" : "hit");
      if (ev.target === "player") this.shake(big ? "m" : "s");
      else if (big) this.shake("s");
      const p = this.pos(ev.target);
      this.app.fx.burst(p.x, p.y, ev.target === "player" ? [255, 80, 90] : [255, 230, 200], 10 + Math.min(30, ev.amount), 6);
    } else if (ev.blocked > 0) {
      this.float(ev.target, "Bloqué", "f-block");
      audio.play("block");
    }
    await wait(this.speed(this.enemyPhase ? 220 : 110));
  }

  private async fxBlock(ev: Extract<GameEvent, { e: "block" }>) {
    const u = this.dm.get(ev.target);
    if (u) {
      u.block += ev.amount;
      this.updateBars(ev.target);
    }
    if (ev.amount > 0) {
      this.float(ev.target, `+${ev.amount}`, "f-block");
      audio.play("block");
    }
    await wait(this.speed(90));
  }

  private async fxHeal(ev: Extract<GameEvent, { e: "heal" }>) {
    const u = this.dm.get(ev.target);
    if (u) {
      u.hp += ev.amount;
      this.updateBars(ev.target);
    }
    if (ev.amount > 0) {
      this.float(ev.target, `+${ev.amount}`, "f-heal");
      audio.play("heal");
      const p = this.pos(ev.target);
      this.app.fx.burst(p.x, p.y, PRISM_RGB.seve!, 24, 4);
    }
    await wait(this.speed(90));
  }

  private async fxStatus(ev: Extract<GameEvent, { e: "status" }>) {
    const meta = STATUS_META[ev.status];
    this.float(ev.target, `${meta.label} ${ev.amount > 0 ? "+" : ""}${ev.amount}`, `f-status ${meta.cls}`);
    if (ev.status === "burn") audio.play("burn");
    await wait(this.speed(70));
  }

  private async fxDeath(ev: Extract<GameEvent, { e: "death" }>) {
    const u = this.dm.get(ev.target);
    if (u) u.dead = true;
    audio.play("death");
    const el = this.unitEl(ev.target);
    if (el) {
      const p = this.pos(ev.target);
      el.classList.add("dying");
      this.app.fx.burst(p.x, p.y, [200, 180, 255], 60, 8, 2);
    }
    await wait(this.speed(380));
  }

  private async fxSummon(ev: Extract<GameEvent, { e: "summon" }>) {
    const e = this.run.combat?.enemies.find((x) => x.uid === ev.uid);
    if (e) {
      const el = this.enemyEl(e);
      el.classList.add("summoned");
      this.enemyZone.append(el);
      this.enemyZone.dataset.count = String(this.enemyZone.querySelectorAll(".enemy:not(.dying)").length);
    }
    await wait(this.speed(400));
  }

  private fxRelic(id: string) {
    const icon = this.hudSlot.querySelector<HTMLElement>(`[data-relic="${id}"]`);
    icon?.classList.remove("proc");
    void icon?.offsetWidth;
    icon?.classList.add("proc");
  }

  async outro(result: "win" | "lose") {
    if (result === "win") {
      this.showBanner("Victoire", 1100, "win");
      audio.play("victory");
      this.app.fx.burst(360, 420, PRISM_RGB.eclat!, 120, 10);
    } else {
      this.showBanner("Défaite", 1300, "enemy");
    }
    await wait(this.speed(1100));
  }
}
