import { describe, expect, it } from "vitest";
import { MAP_ROWS, generateMap } from "../src/engine/map";
import { createRng } from "../src/engine/rng";
import { newRun } from "../src/engine/run";
import type { MapState } from "../src/engine/types";

/** Génération de la carte : propriétés vérifiées sur 300 graines. */
function paths(m: MapState): number {
  // nombre de chemins départ → boss (programmation dynamique)
  const count = new Map<number, number>();
  const byRow = [...m.nodes].sort((a, b) => b.row - a.row);
  for (const n of byRow) count.set(n.id, n.type === "boss" ? 1 : n.next.reduce((s, id) => s + (count.get(id) ?? 0), 0));
  return m.nodes.filter((n) => n.row === 0).reduce((s, n) => s + count.get(n.id)!, 0);
}

describe("carte du voyage : graines", () => {
  it("même graine → même carte ; graines différentes → cartes différentes", () => {
    expect(generateMap(createRng(42))).toEqual(generateMap(createRng(42)));
    const sigs = new Set<string>();
    for (let s = 1; s <= 50; s++) sigs.add(JSON.stringify(generateMap(createRng(s)).nodes));
    expect(sigs.size).toBe(50);
  });
  it("la carte d'un voyage dépend de sa graine", () => {
    expect(newRun(7).map).toEqual(newRun(7).map);
    expect(newRun(7).map).not.toEqual(newRun(8).map);
  });
  it("300 graines : règles de placement respectées", () => {
    const totals: Record<string, number> = {};
    for (let seed = 1; seed <= 300; seed++) {
      const m = generateMap(createRng(seed * 31 + 5));
      const byId = new Map(m.nodes.map((n) => [n.id, n]));
      expect(m.nodes.filter((n) => n.type === "boss")).toHaveLength(1);
      expect(paths(m)).toBeGreaterThanOrEqual(2);
      for (const n of m.nodes) {
        totals[n.type] = (totals[n.type] ?? 0) + 1;
        expect(n.col).toBeGreaterThanOrEqual(0);
        expect(n.col).toBeLessThan(m.cols);
        expect(n.row).toBeLessThan(MAP_ROWS);
        if (n.type === "marchand") expect(n.row).toBeGreaterThanOrEqual(3);
        for (const id of n.next) {
          const ch = byId.get(id)!;
          expect(Math.abs(ch.col - n.col) <= 1 || ch.type === "boss").toBe(true);
          // pas deux élites / marchands d'affilée ; pas deux feux d'affilée avant le dernier étage
          if (["elite", "marchand"].includes(n.type)) expect(ch.type).not.toBe(n.type);
          if (n.type === "feu" && ch.row !== MAP_ROWS - 2) expect(ch.type).not.toBe("feu");
        }
      }
    }
    // chaque type de salle apparaît
    for (const t of ["combat", "elite", "feu", "marchand", "evenement", "tresor", "boss"]) expect(totals[t] ?? 0).toBeGreaterThan(0);
  });
});
