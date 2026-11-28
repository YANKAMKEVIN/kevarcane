import { enemyDef } from "../../data/enemies";
import { FUSION_INFO } from "../../engine/combat";
import type { EnemyState, GameEvent, RunState } from "../../engine/types";
import type { App } from "../app";
import { audio } from "../audio";
import { h, wait } from "../dom";
import { PRISM_RGB } from "../fx/particles";
import { STATUS_META, type DisplayUnit } from "./combat-widgets";

/** Ce dont l'animateur a besoin de la vue de combat. */
export interface CombatHost {
  readonly app: App;
  readonly enemyZone: HTMLElement;
  readonly playerZone: HTMLElement;
  readonly handEl: HTMLElement;
  readonly meter: HTMLElement;
  readonly hudSlot: HTMLElement;
  readonly banner: HTMLElement;
  enemyEl(e: EnemyState): HTMLElement;
  speed(ms: number): number;
  scale(): number;
}

/**
 * Rejoue visuellement les événements du moteur (dégâts, Fusions, morts…)
 * sur un modèle d'affichage, sans jamais modifier l'état du jeu.
 */
export class CombatFx {
  /** Modèle d'affichage : PV/bouclier montrés, mis à jour au fil de l'animation. */
  readonly dm = new Map<number | "player", DisplayUnit>();
  private enemyPhase = false;
  private before: RunState | null = null;

  constructor(private v: CombatHost) {}

  private get app() { return this.v.app; }
  private get run(): RunState { return this.v.app.run!; }
  private get enemyZone() { return this.v.enemyZone; }
  private get playerZone() { return this.v.playerZone; }
  private get handEl() { return this.v.handEl; }
  private get meter() { return this.v.meter; }
  private get hudSlot() { return this.v.hudSlot; }
  private get banner() { return this.v.banner; }
  private speed(ms: number) { return this.v.speed(ms); }
  private scale() { return this.v.scale(); }
  private enemyEl(e: EnemyState) { return this.v.enemyEl(e); }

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

  showBanner(text: string, ms = 800, cls = "") {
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
