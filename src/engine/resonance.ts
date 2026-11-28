import { applyStatus, cb, drawCards, gainBlock, has, heal, hurtEnemy, liveEnemies } from "./combat-core";
import type { FusionId, GameEvent, Prism, RunState } from "./types";

/** Résonance (chaîne d'un même Prisme) et Fusions (changement de Prisme au seuil). */

export function fusionThreshold(run: RunState): number {
  const c = cb(run);
  let t = 3;
  if (has(run, "oeil")) t -= 1;
  t -= c.player.powers.cristallisation ?? 0;
  return Math.max(2, t);
}

export function fusionOf(a: Prism, b: Prism): FusionId | null {
  const key = [a, b].sort().join("+");
  switch (key) {
    case "braise+maree":
      return "vapeur";
    case "braise+seve":
      return "incendie";
    case "maree+seve":
      return "floraison";
    default:
      return null;
  }
}

export const FUSION_INFO: Record<FusionId, { name: string; text: string; colors: [Prism, Prism] }> = {
  vapeur: { name: "Vapeur", text: "Braise + Marée : 3 dégâts × Résonance à tous les ennemis.", colors: ["braise", "maree"] },
  incendie: { name: "Incendie", text: "Braise + Sève : 2 Brûlure × Résonance à tous les ennemis.", colors: ["braise", "seve"] },
  floraison: { name: "Floraison", text: "Marée + Sève : soigne la Résonance et gagne 3 Bouclier × Résonance.", colors: ["maree", "seve"] },
};

export function advanceChain(run: RunState, prism: Prism | null, ev: GameEvent[]) {
  const c = cb(run);
  if (prism === null) return;
  if (!c.prismsThisTurn.includes(prism)) c.prismsThisTurn.push(prism);
  const ch = c.chain;
  if (prism === "eclat") {
    ch.n += 1 + (has(run, "sceau") ? 1 : 0);
  } else if (ch.prism === null || ch.prism === prism) {
    ch.prism = prism;
    ch.n += 1;
  } else {
    const fusion = fusionOf(ch.prism, prism);
    if (fusion && ch.n >= fusionThreshold(run)) triggerFusion(run, fusion, ch.n, ev);
    ch.prism = prism;
    ch.n = 1;
  }
  run.stats.maxChain = Math.max(run.stats.maxChain, ch.n);
  ev.push({ e: "chain", prism: ch.prism, n: ch.n });
}

export function triggerFusion(run: RunState, id: FusionId, power: number, ev: GameEvent[]) {
  const c = cb(run);
  c.fusionsThisCombat++;
  run.stats.fusions++;
  ev.push({ e: "fusion", id, power });
  const bonus = has(run, "lanterne") ? 4 : 0;
  if (id === "vapeur") {
    for (const e of liveEnemies(c)) hurtEnemy(run, e, 3 * power + bonus, ev, false);
  } else if (id === "incendie") {
    for (const e of liveEnemies(c)) applyStatus(e.st, "burn", 2 * power, e.uid, ev);
    if (bonus) for (const e of liveEnemies(c)) hurtEnemy(run, e, bonus, ev, false);
  } else {
    heal(run, power, ev);
    gainBlock(run, 3 * power, ev);
    if (bonus) for (const e of liveEnemies(c)) hurtEnemy(run, e, bonus, ev, false);
  }
  if (has(run, "lanterne")) ev.push({ e: "relic", id: "lanterne" });
  if (has(run, "miroir") && !c.outcome) {
    ev.push({ e: "relic", id: "miroir" });
    drawCards(run, 1, ev);
  }
}
