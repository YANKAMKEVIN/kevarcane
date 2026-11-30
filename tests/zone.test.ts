import { describe, expect, it } from "vitest";
import { zoneSure } from "../src/ui/zone";

describe("zone sûre de l'écran (encoche et barre d'accueil des iPhone)", () => {
  it("retire les marges de chaque bord et recentre la scène", () => {
    expect(zoneSure(393, 852, { haut: 59, droite: 0, bas: 34, gauche: 0 })).toEqual({ largeur: 393, hauteur: 759, cx: 196.5, cy: 438.5 });
    expect(zoneSure(852, 393, { haut: 0, droite: 59, bas: 21, gauche: 59 })).toEqual({ largeur: 734, hauteur: 372, cx: 426, cy: 186 });
  });
  it("sans marges (navigateur, Android) : toute la fenêtre, centrée comme avant", () => {
    expect(zoneSure(412, 915, { haut: 0, droite: 0, bas: 0, gauche: 0 })).toEqual({ largeur: 412, hauteur: 915, cx: 206, cy: 457.5 });
  });
  it("jamais une zone nulle (fenêtre minuscule pendant une rotation)", () => {
    expect(zoneSure(10, 10, { haut: 20, droite: 20, bas: 20, gauche: 20 }).largeur).toBe(1);
  });
});
