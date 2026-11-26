import { describe, expect, it } from "vitest";
import { createRng, int, next, pick, seedFromString, shuffle, weighted } from "../src/engine/rng";

describe("rng", () => {
  it("est déterministe pour une même graine", () => {
    const a = createRng(123), b = createRng(123);
    for (let i = 0; i < 100; i++) expect(next(a)).toBe(next(b));
  });
  it("reste dans les bornes", () => {
    const r = createRng(7);
    for (let i = 0; i < 1000; i++) {
      const v = int(r, 3, 9);
      expect(v).toBeGreaterThanOrEqual(3);
      expect(v).toBeLessThanOrEqual(9);
    }
  });
  it("mélange sans perdre d'éléments", () => {
    const arr = Array.from({ length: 50 }, (_, i) => i);
    expect([...shuffle(createRng(1), [...arr])].sort((x, y) => x - y)).toEqual(arr);
  });
  it("respecte les poids nuls", () => {
    const r = createRng(9);
    for (let i = 0; i < 200; i++) expect(weighted(r, [["a", 0], ["b", 1]])).toBe("b");
  });
  it("pick refuse un tableau vide et seedFromString est stable", () => {
    expect(() => pick(createRng(1), [])).toThrow();
    expect(seedFromString("kev")).toBe(seedFromString("kev"));
    expect(seedFromString("kev")).not.toBe(seedFromString("vek"));
  });
  it("survit à la sérialisation JSON", () => {
    const r = createRng(55);
    next(r);
    const copy = JSON.parse(JSON.stringify(r));
    expect(next(copy)).toBe(next(r));
  });
});
