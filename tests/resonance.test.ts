import { describe, expect, it } from "vitest";
import { endTurn, fusionOf, playCard } from "../src/engine/combat";
import { advanceChain, fusionThreshold } from "../src/engine/resonance";
import { PRISMS, type GameEvent, type Prism } from "../src/engine/types";
import { hand, setup } from "./helpers";

function arena(relics: string[] = []) {
  const run = setup({ enemies: ["golem", "golem"], relics, deck: Array(10).fill("facette") });
  for (const e of run.combat!.enemies) {
    e.hp = e.maxHp = 400;
    e.block = 0;
  }
  return run;
}

describe("Résonance", () => {
  it("Éclat sur une chaîne vide compte sans fixer de Prisme", () => {
    const run = arena([]);
    advanceChain(run, "eclat", []);
    expect(run.combat!.chain).toEqual({ prism: null, n: 1 });
    advanceChain(run, "braise", []);
    expect(run.combat!.chain).toEqual({ prism: "braise", n: 2 });
  });
  it("Éclat compte pour atteindre le seuil de Fusion", () => {
    const run = arena([]);
    const ev: GameEvent[] = [];
    for (const p of ["braise", "eclat", "braise", "maree"] as Prism[]) advanceChain(run, p, ev);
    expect(ev.filter((x) => x.e === "fusion")).toEqual([{ e: "fusion", id: "vapeur", power: 3 }]);
  });
  it("changer de Prisme sous le seuil repart à 1 sans Fusion", () => {
    const run = arena([]);
    const ev: GameEvent[] = [];
    for (const p of ["seve", "seve", "maree"] as Prism[]) advanceChain(run, p, ev);
    expect(ev.some((x) => x.e === "fusion")).toBe(false);
    expect(run.combat!.chain).toEqual({ prism: "maree", n: 1 });
  });
  it("la puissance de la Fusion est la Résonance atteinte", () => {
    const run = arena(["lanterne"]);
    const c = run.combat!;
    c.chain = { prism: "braise", n: 6 };
    const hp = c.enemies.map((e) => e.hp);
    advanceChain(run, "maree", []);
    c.enemies.forEach((e, i) => expect(hp[i]! - e.hp).toBe(3 * 6 + 4));
  });
  it("Incendie : 2 Brûlure × Résonance à tous", () => {
    const run = arena([]);
    run.combat!.chain = { prism: "seve", n: 4 };
    advanceChain(run, "braise", []);
    for (const e of run.combat!.enemies) expect(e.st.burn).toBe(8);
  });
  it("Floraison : soigne la Résonance et donne 3 Bouclier × Résonance", () => {
    const run = arena([]);
    const p = run.combat!.player;
    p.hp = 30;
    run.combat!.chain = { prism: "seve", n: 5 };
    advanceChain(run, "maree", []);
    expect(p.hp).toBe(35);
    expect(p.block).toBe(15);
  });
  it("chaque paire de Prismes colorés a une Fusion, symétrique", () => {
    const col = PRISMS.filter((p) => p !== "eclat");
    for (const a of col)
      for (const b of col) {
        if (a === b) continue;
        expect(fusionOf(a, b)).not.toBeNull();
        expect(fusionOf(a, b)).toBe(fusionOf(b, a));
      }
    expect(fusionOf("eclat", "braise")).toBeNull();
  });
  it("seuil : 3, 2 avec l'Œil, jamais sous 2", () => {
    expect(fusionThreshold(arena([]))).toBe(3);
    expect(fusionThreshold(arena(["oeil"]))).toBe(2);
    const run = arena(["oeil"]);
    run.combat!.player.powers.cristallisation = 3;
    expect(fusionThreshold(run)).toBe(2);
  });
  it("les statistiques suivent Fusions et Résonance maximale", () => {
    const run = arena([]);
    const cs = hand(run, ["etincelle", "etincelle", "etincelle", "etincelle", "garde_ecume"], 10);
    for (const k of cs) playCard(run, k.uid, run.combat!.enemies[0]!.uid);
    expect(run.stats.maxChain).toBe(4);
    expect(run.stats.fusions).toBe(1);
    expect(run.combat!.fusionsThisCombat).toBe(1);
  });
  it("Prismes joués ce tour : remis à zéro au tour suivant", () => {
    const run = arena([]);
    const cs = hand(run, ["etincelle", "garde_ecume", "facette"], 10);
    for (const k of cs) playCard(run, k.uid, run.combat!.enemies[0]!.uid);
    expect(run.combat!.prismsThisTurn.sort()).toEqual(["braise", "eclat", "maree"]);
    endTurn(run);
    expect(run.combat!.prismsThisTurn).toEqual([]);
    expect(run.combat!.chain).toEqual({ prism: null, n: 0 });
  });
  it("une Fusion qui achève le combat ne pioche pas (Miroir)", () => {
    const run = arena(["miroir"]);
    const c = run.combat!;
    for (const e of c.enemies) e.hp = 1;
    hand(run, []);
    c.chain = { prism: "braise", n: 3 };
    advanceChain(run, "maree", []);
    expect(c.outcome).toBe("win");
    expect(c.hand.length).toBe(0);
  });
});
