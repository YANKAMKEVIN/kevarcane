import { describe, expect, it } from "vitest";
import { vitrailArcane, vitrailImposte, type Motif } from "../src/ui/identite/vitrail";

const MOTIFS: Motif[] = ["prisme", "route", "livre", "balance", "etoile", "lanterne"];
const PALETTE = ["#3b1e6d", "#e24c9b", "#2fb7b0", "#f1d27a"];
const PLOMB = "#150b26";
const couleurs = (svg: string) => new Set([...svg.matchAll(/fill="(#[0-9a-f]{6})"/g)].map((m) => m[1]!));
const points = (svg: string) => [...svg.matchAll(/points="([^"]+)"/g)].map((m) => m[1]!);

describe("vitraux des lames", () => {
  it("chaque arcane est un SVG décoratif, serti de plomb, aux pièces bien formées", () => {
    for (const m of MOTIFS) {
      const svg = vitrailArcane(m);
      expect(svg.startsWith("<svg "), m).toBe(true);
      expect(svg).toContain('aria-hidden="true"');
      expect(svg).toContain(`stroke="${PLOMB}"`);
      // douze quartiers rayonnants + les pièces du motif
      expect(points(svg).length, m).toBeGreaterThan(12);
      for (const p of points(svg)) {
        const sommets = p.split(" ");
        expect(sommets.length, `${m} : pièce « ${p} »`).toBeGreaterThanOrEqual(3);
        for (const s of sommets) expect(s, `${m} : sommet`).toMatch(/^-?\d+(\.\d+)?,-?\d+(\.\d+)?$/);
      }
    }
  });

  it("chaque motif est distinct et porte au moins deux couleurs vives de la palette", () => {
    expect(new Set(MOTIFS.map(vitrailArcane)).size).toBe(MOTIFS.length);
    for (const m of MOTIFS) {
      const vives = ["#e24c9b", "#2fb7b0", "#f1d27a"].filter((c) => couleurs(vitrailArcane(m)).has(c));
      expect(vives.length, m).toBeGreaterThanOrEqual(2);
    }
  });

  it("la lame qu'on tire porte le Prisme aux quatre couleurs de la palette", () => {
    const c = couleurs(vitrailArcane("prisme"));
    for (const p of PALETTE) expect(c.has(p), p).toBe(true);
  });

  it("l'imposte du titre couvre la scène en paysage et n'emploie que la palette", () => {
    const svg = vitrailImposte();
    expect(svg).toContain('width="1280"');
    expect(svg).toContain('aria-hidden="true"');
    // un losange par pas de 60 px, plus les triangles du haut et du bas
    expect(points(svg).length).toBe(3 * (Math.ceil(1280 / 60) + 1));
    const permises = new Set([...PALETTE, PLOMB, "#7a4fd0", "#24104a", "#4d2a8c"]);
    for (const c of couleurs(svg)) expect(permises.has(c), c).toBe(true);
    expect(vitrailImposte(720, 96, 60)).toContain('viewBox="0 0 720 96"');
  });
});
