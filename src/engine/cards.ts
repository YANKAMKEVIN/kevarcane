import { cardDef } from "../data/cards";
import type { CardDef, CardInst, Effect } from "./types";

export function effCost(c: CardInst): number {
  const d = cardDef(c.id);
  return c.up && d.up.cost !== undefined ? d.up.cost : d.cost;
}

export function effEffects(c: CardInst): Effect[] {
  const d = cardDef(c.id);
  return c.up && d.up.effects ? d.up.effects : d.effects;
}

export function effExhaust(c: CardInst): boolean {
  const d = cardDef(c.id);
  if (c.up && d.up.exhaust !== undefined) return d.up.exhaust;
  return d.exhaust === true;
}

export function canUpgrade(c: CardInst): boolean {
  const d = cardDef(c.id);
  return !c.up && !d.unplayable;
}

export function cardName(c: CardInst): string {
  return cardDef(c.id).name + (c.up ? "+" : "");
}

const POWER_TEXT: Record<string, (n: number) => string> = {
  fournaise: (n) => `Au début de chaque tour, inflige ${n} Brûlure à tous les ennemis.`,
  abysses: (n) => `À la fin de chaque tour, gagne ${n} Bouclier.`,
  croissance: (n) => `Au début de chaque tour, gagne ${n} Force.`,
  cristallisation: () => `Les Fusions se déclenchent avec 1 Résonance de moins.`,
  aube: (n) => `Au début de chaque tour, gagne ${n} énergie.`,
};

function one(e: Effect): string {
  switch (e.k) {
    case "dmg": {
      const base = `Inflige ${e.n}${e.perChain ? ` (+${e.perChain}/Résonance)` : ""} dégâts`;
      const hits = e.hits && e.hits > 1 ? ` ${e.hits} fois` : "";
      return `${base}${e.all ? " à tous les ennemis" : ""}${hits}.`;
    }
    case "block":
      return `Gagne ${e.n}${e.perChain ? ` (+${e.perChain}/Résonance)` : ""} Bouclier.`;
    case "draw":
      return `Pioche ${e.n} carte${e.n > 1 ? "s" : ""}.`;
    case "energy":
      return `Gagne ${e.n} énergie.`;
    case "burn":
      return `Applique ${e.n} Brûlure${e.all ? " à tous les ennemis" : ""}.`;
    case "frost":
      return `Applique ${e.n} Givre${e.all ? " à tous les ennemis" : ""}.`;
    case "fragile":
      return `Applique ${e.n} Fragilité${e.all ? " à tous les ennemis" : ""}.`;
    case "heal":
      return `Soigne ${e.n} PV.`;
    case "strength":
      return `Gagne ${e.n} Force.`;
    case "thorns":
      return `Gagne ${e.n} Épines.`;
    case "chain":
      return `+${e.n} Résonance supplémentaire.`;
    case "echo":
      return `La prochaine carte jouée ce tour s'active deux fois.`;
    case "detonate":
      return `Inflige ${e.mult}× la Brûlure de la cible en dégâts, puis retire sa Brûlure.`;
    case "rainbow":
      return `Inflige ${e.n} dégâts par Prisme différent joué ce tour.`;
    case "ifChain":
      return `Résonance ${e.min}+ : ${e.then.map(one).join(" ").replace(/\.$/, "")}.`;
    case "power":
      return (POWER_TEXT[e.id] ?? (() => ""))(e.n);
  }
}

export function describeEffects(effects: Effect[]): string {
  return effects.map(one).join(" ");
}

export function cardText(c: CardInst): string {
  const d: CardDef = cardDef(c.id);
  if (d.unplayable) return "Injouable. Encombre ta main.";
  let t = describeEffects(effEffects(c));
  if (effExhaust(c)) t += " Consumée.";
  return t;
}

/** Les cartes qui ciblent un seul ennemi. */
export function needsTarget(c: CardInst): boolean {
  const walk = (es: Effect[]): boolean =>
    es.some((e) => {
      if (e.k === "ifChain") return walk(e.then);
      if (e.k === "dmg" || e.k === "burn" || e.k === "frost" || e.k === "fragile") return !e.all;
      return e.k === "detonate" || e.k === "rainbow";
    });
  return walk(effEffects(c));
}
