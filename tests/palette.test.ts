import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { contrast, deltaE, hex, simulate, type Deficiency } from "./support/vision";

/** Jetons de couleur lus dans la feuille de style du jeu (une seule source de vérité). */
const css = readFileSync(new URL("../src/ui/styles.css", import.meta.url), "utf8");
const token = (name: string) => {
  const m = new RegExp(`--${name}:\\s*(#[0-9a-f]{6})`, "i").exec(css);
  if (!m) throw new Error(`jeton --${name} introuvable`);
  return hex(m[1]!);
};
const DEF: Deficiency[] = ["protanopie", "deutéranopie", "tritanopie"];

describe("palette", () => {
  it("les quatre Prismes (la règle des chaînes et des Fusions) restent distincts pour toutes les vues", () => {
    const prisms = ["braise", "maree", "seve", "eclat"].map((p) => [p, token(p)] as const);
    for (let i = 0; i < prisms.length; i++)
      for (let j = i + 1; j < prisms.length; j++) {
        const [a, ca] = prisms[i]!;
        const [b, cb] = prisms[j]!;
        expect(deltaE(ca, cb), `${a}/${b}`).toBeGreaterThanOrEqual(10);
        for (const d of DEF) expect(deltaE(simulate(ca, d), simulate(cb, d)), `${a}/${b} en ${d}`).toBeGreaterThanOrEqual(10);
      }
  });

  it("le texte se lit sur la nuit du jeu (contraste d'au moins 4,5:1)", () => {
    const night = token("night");
    for (const t of ["ink", "ink-dim", "gold", "gold2", "neutre", "braise", "maree", "seve", "eclat"])
      expect(contrast(token(t), night), `--${t} sur --night`).toBeGreaterThanOrEqual(4.5);
  });

  it("le bouton d'action doré garde un texte brun foncé lisible", () => {
    // dégradé du bouton principal : du plus clair au plus sombre
    for (const c of ["#ffd978", "#e0a43a", "#b9791e"]) expect(contrast(hex("#2a1606"), hex(c))).toBeGreaterThanOrEqual(4.5);
  });

  it("les outils de vision tiennent leurs promesses", () => {
    expect(contrast(hex("#000000"), hex("#ffffff"))).toBeCloseTo(21, 5);
    expect(simulate(hex("#808080"), "protanopie")).toEqual(hex("#808080").map((v) => expect.closeTo(v, 0)) as never);
    expect(() => hex("rouge")).toThrow();
  });
});
