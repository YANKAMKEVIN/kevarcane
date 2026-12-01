import { guideActive, guideStep, type GuideStep } from "../engine/guide";
import type { App } from "./app";
import { h } from "./dom";

/**
 * Main fantôme du premier voyage : elle désigne la cible (`.is-guide`), le reste s'assombrit
 * (`.is-dim`, par `filter` : les entrées animées en `both` écrasent `opacity`), et une ligne dit
 * quoi faire. La main ne prend aucun toucher (`pointer-events: none`) : on touche à travers elle.
 */
const HAND_SVG = `<svg viewBox="0 0 60 72" width="60" height="72" aria-hidden="true">
<path d="M24 3c-3.3 0-6 2.7-6 6v29l-4.6-4.4c-2.4-2.3-6.2-2.2-8.4.3-2 2.2-2 5.6 0 7.9L19 57c3.6 4 8.7 6.3 14 6.3h3.5C46.7 63.3 55 55 55 44.8V30.5c0-3-2.4-5.5-5.5-5.5-1.4 0-2.7.5-3.6 1.4-.6-2.5-2.9-4.4-5.6-4.4-1.6 0-3 .6-4 1.7-.9-2.2-3-3.7-5.5-3.7-.7 0-1.3.1-1.9.3V9c0-3.3-2.6-6-5.9-6z"
 fill="#fffaf0" stroke="#1a0f2e" stroke-width="3" stroke-linejoin="round"/>
<path d="M36 33v12M44.5 33v12M28 33v12" stroke="#1a0f2e" stroke-width="2.4" stroke-linecap="round" opacity=".45"/>
</svg>`;
/** Bout de l'index dans le dessin (60 × 72) : c'est lui qui se pose sur la cible. */
const TIP = { x: 24, y: 3 };

function clearGuide(root: ParentNode) {
  root.querySelectorAll(".guide-hand, .guide-tip").forEach((e) => e.remove());
  root.querySelectorAll(".is-guide, .is-dim").forEach((e) => e.classList.remove("is-guide", "is-dim"));
}

function hand(kind: GuideStep["kind"], x: number, y: number): HTMLElement {
  const el = h("div", { class: `guide-hand g-${kind}`, "data-test": "main-guide", style: `left:${x - TIP.x}px;top:${y - TIP.y}px` });
  el.innerHTML = HAND_SVG;
  return el;
}

/** Carte du voyage : la main sur le combat conseillé, les autres départs s'effacent. */
export function guideMap(app: App, screen: HTMLElement): void {
  const canvas = screen.querySelector<HTMLElement>(".map-canvas");
  if (!canvas) return;
  clearGuide(screen);
  const step = guideActive(app.save.profile) ? guideStep(app.run) : null;
  if (step?.kind !== "node") return;
  const node = canvas.querySelector<HTMLElement>(`[data-node="${step.id}"]`);
  if (!node) return;
  node.classList.add("is-guide");
  for (const n of canvas.querySelectorAll<HTMLElement>(".map-node:not(.is-guide)")) n.classList.add("is-dim");
  canvas.append(hand("node", parseFloat(node.style.left), parseFloat(node.style.top)));
  screen.append(h("p", { class: "guide-tip", role: "status" }, step.tip));
}

/** Combat : la main sur la carte à jouer, puis sur l'ennemi si la carte attend une cible. */
export function guideCombat(app: App, screen: HTMLElement, selected: number | null, scale: () => number): void {
  clearGuide(screen);
  const step = guideActive(app.save.profile) ? guideStep(app.run, selected) : null;
  if (!step || step.kind === "node") return;
  const sel = step.kind === "card" ? `.card.in-hand[data-uid="${step.uid}"]` : `.enemy[data-enemy="${step.uid}"]`;
  const target = screen.querySelector<HTMLElement>(sel);
  if (!target) return;
  target.classList.add("is-guide");
  if (step.kind === "card") for (const c of screen.querySelectorAll<HTMLElement>(".card.in-hand:not(.is-guide)")) c.classList.add("is-dim");
  screen.append(h("p", { class: "guide-tip g-combat", role: "status" }, step.tip));
  // On pose la main une fois la carte arrivée (distribution, sélection) : sa place est alors connue.
  requestAnimationFrame(() => void Promise.all(target.getAnimations().filter((a) => a.effect?.getTiming().iterations !== Infinity).map((a) => a.finished.catch(() => null))).then(() => {
    if (!target.isConnected || !target.classList.contains("is-guide")) return;
    const s = scale() || 1;
    const r = target.getBoundingClientRect();
    const o = screen.getBoundingClientRect();
    const sprite = step.kind === "enemy" ? target.querySelector<HTMLElement>(".enemy-sprite")?.getBoundingClientRect() ?? r : r;
    const x = (sprite.left + sprite.width / 2 - o.left) / s;
    const y = (sprite.top + sprite.height * (step.kind === "card" ? 0.45 : 0.5) - o.top) / s;
    screen.querySelector(".guide-hand")?.remove();
    screen.append(hand(step.kind, x, y));
  }));
}
