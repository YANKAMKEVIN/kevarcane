// Manette : appuis (un bouton agit une fois), directions répétées, navigation spatiale.
import { describe, expect, it } from "vitest";
import { DELAI_REPETITION, EtatManette, RYTHME_REPETITION, lireManette, voisine, type PadLu } from "../src/input/manette";

function pad(boutons: number[] = [], axes: number[] = [0, 0]): PadLu {
  return { buttons: Array.from({ length: 17 }, (_, i) => ({ pressed: boutons.includes(i) })), axes };
}

/** État déjà lu une fois à vide (manette branchée, rien d'enfoncé). */
function pret(): EtatManette {
  const e = new EtatManette();
  lireManette(e, pad(), 0);
  return e;
}

describe("manette : boutons", () => {
  it("A, B, X et Start donnent valider, retour, fin du tour et menu, une seule fois par appui", () => {
    const e = pret();
    expect(lireManette(e, pad([0]), 10)).toEqual([{ t: "valider" }]);
    expect(lireManette(e, pad([0]), 20)).toEqual([]);
    expect(lireManette(e, pad([]), 30)).toEqual([]);
    expect(lireManette(e, pad([0]), 40)).toEqual([{ t: "valider" }]);
    expect(lireManette(e, pad([1]), 50)).toEqual([{ t: "retour" }]);
    expect(lireManette(e, pad([2]), 60)).toEqual([{ t: "finTour" }]);
    expect(lireManette(e, pad([9]), 70)).toEqual([{ t: "menu" }]);
  });

  it("deux boutons enfoncés ensemble donnent deux commandes", () => {
    const e = pret();
    expect(lireManette(e, pad([0, 1]), 10)).toEqual([{ t: "valider" }, { t: "retour" }]);
  });

  it("ce qui est déjà enfoncé au branchement (ou au retour sur l'onglet) est ignoré jusqu'au relâchement", () => {
    const e = new EtatManette();
    expect(lireManette(e, pad([0], [0, 1]), 0)).toEqual([]);
    expect(lireManette(e, pad([0], [0, 1]), 1000)).toEqual([]);
    expect(lireManette(e, pad([], [0, 0]), 1100)).toEqual([]);
    expect(lireManette(e, pad([0]), 1200)).toEqual([{ t: "valider" }]);
    e.absorber = true;
    expect(lireManette(e, pad([0, 1]), 1300)).toEqual([]);
    expect(lireManette(e, pad([0]), 1400)).toEqual([]);
    expect(lireManette(e, pad([0, 1]), 1500)).toEqual([{ t: "retour" }]);
    // une direction tenue avant de quitter l'onglet ne se répète pas au retour
    lireManette(e, pad([], [0, 0]), 1600);
    expect(lireManette(e, pad([13]), 1700)).toHaveLength(1);
    e.absorber = true;
    expect(lireManette(e, pad([13]), 1800)).toEqual([]);
    expect(lireManette(e, pad([13]), 5000)).toEqual([]);
    lireManette(e, pad(), 5100);
    expect(lireManette(e, pad([13]), 5200)).toEqual([{ t: "aller", dir: "bas" }]);
  });

  it("les boutons inconnus ou absents ne font rien", () => {
    const e = pret();
    expect(lireManette(e, { buttons: [], axes: [] }, 10)).toEqual([]);
    expect(lireManette(e, pad([3, 4, 5, 8]), 20)).toEqual([]);
  });

  it("le tableau de sortie est réutilisé (pas d'allocation par image)", () => {
    const e = pret();
    const out: ReturnType<typeof lireManette> = [];
    expect(lireManette(e, pad([0]), 10, out)).toBe(out);
    expect(out).toHaveLength(1);
    lireManette(e, pad([0]), 20, out);
    expect(out).toHaveLength(0);
  });
});

describe("manette : directions", () => {
  it("la croix donne les quatre directions", () => {
    for (const [b, dir] of [[12, "haut"], [13, "bas"], [14, "gauche"], [15, "droite"]] as const) {
      const e = pret();
      expect(lireManette(e, pad([b]), 10)).toEqual([{ t: "aller", dir }]);
    }
  });

  it("le stick compte au-delà du seuil, sur son axe dominant", () => {
    const e = pret();
    expect(lireManette(e, pad([], [0.3, -0.2]), 10)).toEqual([]);
    expect(lireManette(e, pad([], [0.9, 0.4]), 20)).toEqual([{ t: "aller", dir: "droite" }]);
    expect(lireManette(e, pad([], [0, 0]), 30)).toEqual([]);
    expect(lireManette(e, pad([], [-0.2, -0.8]), 40)).toEqual([{ t: "aller", dir: "haut" }]);
    expect(lireManette(e, pad([], [-0.7, 0.1]), 50)).toEqual([{ t: "aller", dir: "gauche" }]);
    expect(lireManette(e, pad([], [0.1, 0.7]), 60)).toEqual([{ t: "aller", dir: "bas" }]);
  });

  it("une direction tenue se répète après un délai, puis à rythme régulier", () => {
    const e = pret();
    const t0 = 100;
    expect(lireManette(e, pad([13]), t0)).toHaveLength(1);
    expect(lireManette(e, pad([13]), t0 + DELAI_REPETITION - 1)).toEqual([]);
    expect(lireManette(e, pad([13]), t0 + DELAI_REPETITION)).toEqual([{ t: "aller", dir: "bas" }]);
    expect(lireManette(e, pad([13]), t0 + DELAI_REPETITION + RYTHME_REPETITION - 1)).toEqual([]);
    expect(lireManette(e, pad([13]), t0 + DELAI_REPETITION + RYTHME_REPETITION)).toHaveLength(1);
  });

  it("changer de direction agit tout de suite", () => {
    const e = pret();
    lireManette(e, pad([13]), 10);
    expect(lireManette(e, pad([15]), 20)).toEqual([{ t: "aller", dir: "droite" }]);
  });
});

describe("navigation spatiale", () => {
  // grille 3 × 2 de boutons de 100 × 50, espacés de 20
  const b = (c: number, r: number) => ({ x: c * 120, y: r * 70, w: 100, h: 50 });
  const grille = [b(0, 0), b(1, 0), b(2, 0), b(0, 1), b(1, 1), b(2, 1)];

  it("va vers la voisine dans la direction demandée", () => {
    expect(voisine(grille[0]!, grille, "droite")).toBe(1);
    expect(voisine(grille[0]!, grille, "bas")).toBe(3);
    expect(voisine(grille[4]!, grille, "haut")).toBe(1);
    expect(voisine(grille[4]!, grille, "gauche")).toBe(3);
  });

  it("préfère la cible alignée à une cible en biais plus proche", () => {
    const cibles = [{ x: 0, y: 0, w: 10, h: 10 }, { x: 60, y: 60, w: 10, h: 10 }, { x: 100, y: 0, w: 10, h: 10 }];
    expect(voisine(cibles[0]!, cibles, "droite")).toBe(2);
  });

  it("une cible large qui chevauche l'axe passe avant une cible alignée plus lointaine", () => {
    const croix = { x: 650, y: 0, w: 46, h: 46 };
    const curseur = { x: 380, y: 100, w: 300, h: 40 };
    const caseLoin = { x: 660, y: 300, w: 30, h: 30 };
    expect(voisine(croix, [caseLoin, curseur], "bas")).toBe(1);
    expect(voisine(curseur, [croix, caseLoin], "haut")).toBe(0);
  });

  it("renvoie -1 au bord", () => {
    expect(voisine(grille[2]!, grille, "droite")).toBe(-1);
    expect(voisine(grille[0]!, grille, "haut")).toBe(-1);
    expect(voisine(grille[0]!, [], "bas")).toBe(-1);
  });
});
