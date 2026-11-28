import { cardDef } from "../data/cards";
import type { CardInst, RunState } from "../engine/types";

/** Barèmes du bot : valeur d'une carte, d'une amélioration, d'un talisman. */

export const CARD_RATING: Record<string, number> = {
  // Braise
  etincelle: 0.5, trait_braise: 2.5, souffle: 4.5, brasier: 4, lame_rouge: 3, cendres: 4.5,
  detonation: 1.5, feu_interieur: 6, fournaise: 2, volcan: 7,
  // Marée
  garde_ecume: 0.5, vague: 4, ressac: 3, givre: 5.5, maree_haute: 4, courant: 3.5,
  pluie_cristal: 3, tempete: 6, miroir_eau: 4, abysses: 4,
  // Sève
  fouet_ronce: 1, ecorce: 1.5, bourgeon: 2, racines: 5, pollen: 3.5, spore: 4,
  seve_vive: 4.5, croissance: 3.5, coeur_chene: 6, floraison: 5,
  // Éclat
  facette: 1, lentille: 3, surcharge: 4, rayon_or: 3, kaleidoscope: 4, diffraction: 5,
  cristallisation: 2, arc_en_ciel: 3.5, aube: 4, eclipse: 6,
  felure: -8, cendre_froide: -8,
};

const UPGRADE_GAIN: Record<string, number> = {
  croissance: 6, aube: 6, kaleidoscope: 4, courant: 3.5, lentille: 3, feu_interieur: 4,
  fournaise: 4, volcan: 4, eclipse: 4, tempete: 4, diffraction: 3.5, coeur_chene: 3.5,
  abysses: 3.5, facette: 3, racines: 3, givre: 3, brasier: 3, cendres: 3, souffle: 3,
  seve_vive: 3, spore: 3, pollen: 2.5, surcharge: 2.5, maree_haute: 3, trait_braise: 2.5,
  rayon_or: 3, ecorce: 2.5, fouet_ronce: 2.2, etincelle: 2, garde_ecume: 2, miroir_eau: 3,
  arc_en_ciel: 3, floraison: 3, detonation: 2.5, cristallisation: 2, pluie_cristal: 2,
  vague: 2, ressac: 2, bourgeon: 1.5, lame_rouge: 2,
};

export const RELIC_VALUE: Record<string, number> = {
  couronne: 10, plume: 7, coquillage: 5, gland: 5, graine: 5, oeil: 5, sablier: 4,
  braise: 4, dague: 4, miroir: 4, tisane: 3, sceau: 2.5, bourse: 1.5, carte_ciel: 1.5, lanterne: 3,
};

const count = (run: RunState, pred: (id: string) => boolean) => run.deck.filter((c) => pred(c.id)).length;

/** Intérêt d'ajouter cette carte au deck actuel (≤ 0 : mieux vaut passer). */
export function pickValue(run: RunState, card: CardInst): number {
  const d = cardDef(card.id);
  let v = CARD_RATING[card.id] ?? 2;
  if (card.up) v += (UPGRADE_GAIN[card.id] ?? 2) * 0.5;
  const copies = count(run, (id) => id === card.id);
  if (d.type === "pouvoir") v -= copies * 2;
  else v -= copies * 0.6;
  if (card.id === "detonation") v += Math.min(3, count(run, (id) => ["brasier", "cendres", "volcan", "fournaise"].includes(id)) * 1.2);
  const aoe = count(run, (id) => ["souffle", "tempete", "diffraction", "cendres", "fournaise"].includes(id));
  if (aoe < 2 && ["souffle", "tempete", "diffraction", "cendres"].includes(card.id)) v += 1;
  const blocks = count(run, (id) => cardDef(id).effects.some((e) => e.k === "block"));
  if (blocks < 6 && d.effects.some((e) => e.k === "block")) v += 0.8;
  // plus le deck grossit, plus une carte moyenne le dilue
  const threshold = 2.6 + Math.max(0, run.deck.length - 14) * 0.22;
  return v - threshold;
}

export function upgradeValue(card: CardInst): number {
  return card.up || cardDef(card.id).unplayable ? -1 : UPGRADE_GAIN[card.id] ?? 2;
}

/** Ordre de retrait chez le marchand (plus haut = à retirer d'abord). */
export function removeValue(card: CardInst): number {
  if (cardDef(card.id).unplayable) return 10;
  const base: Record<string, number> = { etincelle: 5, garde_ecume: 4, fouet_ronce: 2, ecorce: 1.5, facette: 0.5 };
  return (base[card.id] ?? -1) - (card.up ? 2.5 : 0);
}
