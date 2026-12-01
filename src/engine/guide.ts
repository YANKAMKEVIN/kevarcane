import { cardDef } from "../data/cards";
import { needsTarget } from "./cards";
import { canPlay } from "./combat";
import { reachable } from "./map";
import type { RunState } from "./types";

/**
 * Premier voyage guidé : quoi désigner du doigt selon l'état, sans DOM.
 * Une seule chose à la fois : un combat sur la carte, puis une carte de la main,
 * puis (avec plusieurs ennemis) la cible. Le guidage s'arrête à la première carte jouée.
 */
export type GuideStep =
  | { kind: "node"; id: number; tip: string }
  | { kind: "card"; uid: number; tip: string }
  | { kind: "enemy"; uid: number; tip: string };

export const GUIDE_TIPS = {
  node: "Touche un combat pour partir.",
  card: "Glisse cette carte vers le haut.",
  enemy: "Touche l'ennemi à frapper.",
} as const;

/** Le guidage ne concerne que le tout premier voyage, tant qu'aucune carte n'a été jouée. */
export function guideActive(profile: { runs: number; tutorialDone?: boolean }): boolean {
  return profile.tutorialDone !== true && profile.runs <= 1;
}

export function guideStep(run: RunState | null, selected: number | null = null): GuideStep | null {
  if (!run) return null;
  if (run.screen === "map" && run.pos === null && run.stats.floors === 0) {
    const nodes = reachable(run.map, null);
    const node = nodes.find((n) => n.type === "combat") ?? nodes[0];
    return node ? { kind: "node", id: node.id, tip: GUIDE_TIPS.node } : null;
  }
  const c = run.combat;
  if (run.screen !== "combat" || !c || c.turn !== 1 || run.stats.floors > 1) return null;
  const live = c.enemies.filter((e) => !e.dead);
  const chosen = selected !== null ? c.hand.find((x) => x.uid === selected) : undefined;
  if (chosen && needsTarget(chosen) && live.length > 1) return { kind: "enemy", uid: live[0]!.uid, tip: GUIDE_TIPS.enemy };
  const playable = c.hand.filter((x) => canPlay(run, x));
  // une attaque d'abord : le premier geste fait mal à l'ennemi, on le voit tout de suite
  const card = playable.find((x) => cardDef(x.id).type === "attaque") ?? playable[0];
  return card ? { kind: "card", uid: card.uid, tip: GUIDE_TIPS.card } : null;
}
