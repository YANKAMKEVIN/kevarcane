import { describe, expect, it } from "vitest";
import { MAP_ROWS, TREASURE_ROW, generateMap, reachable, startNodes } from "../src/engine/map";
import { createRng } from "../src/engine/rng";

describe("carte du voyage", () => {
  for (const seed of [1, 2, 3, 99, 1234, 777777]) {
    it(`graine ${seed} : structure valide`, () => {
      const m = generateMap(createRng(seed));
      const boss = m.nodes.filter((n) => n.type === "boss");
      expect(boss).toHaveLength(1);
      expect(boss[0]!.row).toBe(MAP_ROWS - 1);
      expect(startNodes(m).length).toBeGreaterThanOrEqual(2);
      // tous les nœuds sont atteignables depuis le départ et mènent au boss
      const seen = new Set<number>();
      const stack = startNodes(m).map((n) => n.id);
      while (stack.length) {
        const id = stack.pop()!;
        if (seen.has(id)) continue;
        seen.add(id);
        stack.push(...m.nodes[id]!.next);
      }
      expect(seen.size).toBe(m.nodes.length);
      for (const n of m.nodes) {
        if (n.type !== "boss") expect(n.next.length).toBeGreaterThan(0);
        for (const to of n.next) expect(m.nodes[to]!.row).toBe(n.row + 1);
        if (n.row === 0) expect(n.type).toBe("combat");
        if (n.row === TREASURE_ROW) expect(n.type).toBe("tresor");
        if (n.row === MAP_ROWS - 2) expect(n.type).toBe("feu");
        if (n.type === "elite") expect(n.row).toBeGreaterThanOrEqual(4);
      }
    });
  }
  it("pas de chemins qui se croisent", () => {
    for (let seed = 1; seed < 40; seed++) {
      const m = generateMap(createRng(seed));
      const edges = m.nodes.flatMap((n) => n.next.map((t) => ({ r: n.row, a: n.col, b: m.nodes[t]!.col })));
      for (const e1 of edges)
        for (const e2 of edges) if (e1.r === e2.r && e1.r < MAP_ROWS - 2) expect((e1.a < e2.a && e1.b > e2.b)).toBe(false);
    }
  });
  it("reachable(null) = nœuds de départ", () => {
    const m = generateMap(createRng(5));
    expect(reachable(m, null)).toEqual(startNodes(m));
  });
});
