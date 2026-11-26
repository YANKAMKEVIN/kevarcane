import { describe, expect, it } from "vitest";
import { CARDS, STARTER_DECK, cardDef } from "../src/data/cards";
import { ENCOUNTERS, ENEMIES, enemyDef } from "../src/data/enemies";
import { EVENTS } from "../src/data/events";
import { RELICS } from "../src/data/relics";
import { cardText, effCost, effEffects } from "../src/engine/cards";

describe("données", () => {
  it("ids uniques partout", () => {
    for (const list of [CARDS, ENEMIES, RELICS, EVENTS]) {
      const ids = list.map((x) => x.id);
      expect(new Set(ids).size).toBe(ids.length);
    }
  });
  it("40 cartes jouables + des fardeaux", () => {
    expect(CARDS.filter((c) => !c.unplayable)).toHaveLength(40);
    expect(CARDS.filter((c) => c.unplayable).length).toBeGreaterThan(0);
  });
  it("chaque Prisme a au moins 8 cartes", () => {
    for (const p of ["braise", "maree", "seve", "eclat"]) expect(CARDS.filter((c) => c.prism === p).length).toBeGreaterThanOrEqual(8);
  });
  it.each(CARDS.filter((c) => !c.unplayable).map((c) => [c.id]))("%s : texte généré et amélioration réelle", (id) => {
    const base = { uid: 1, id, up: false }, up = { uid: 2, id, up: true };
    expect(cardText(base).length).toBeGreaterThan(5);
    expect(cardText(base)).not.toMatch(/undefined|NaN/);
    const changed = cardText(up) !== cardText(base) || effCost(up) !== effCost(base);
    expect(changed).toBe(true);
    expect(effEffects(up).length).toBeGreaterThan(0);
  });
  it("deck de départ valide", () => {
    expect(STARTER_DECK.length).toBeGreaterThanOrEqual(10);
    for (const id of STARTER_DECK) expect(cardDef(id).rarity).toBe("base");
  });
  it("chaque ennemi a une IA cohérente", () => {
    for (const e of ENEMIES) {
      const moves = new Set(e.moves.map((m) => m.id));
      const check = (ai: typeof e.ai) => (ai.type === "cycle" ? ai.order : ai.weights.map(([m]) => m)).forEach((m) => expect(moves.has(m), `${e.id}:${m}`).toBe(true));
      check(e.ai);
      if (e.phase2) check(e.phase2.ai);
      if (e.opener) expect(moves.has(e.opener)).toBe(true);
      expect(e.hp[0]).toBeLessThanOrEqual(e.hp[1]);
    }
  });
  it("les rencontres référencent des ennemis du bon acte", () => {
    for (const act of [1, 2, 3] as const) {
      const enc = ENCOUNTERS[act];
      for (const g of [...enc.easy, ...enc.normal, ...enc.elite, [enc.boss[0]!]]) for (const id of g) expect(enemyDef(id).act).toBe(act);
      expect(enemyDef(enc.boss[0]!).tier).toBe("boss");
    }
  });
  it("les invocations et cartes ajoutées existent", () => {
    for (const e of ENEMIES)
      for (const m of e.moves)
        for (const fx of m.effects) {
          if (fx.k === "summon") expect(() => enemyDef(fx.id)).not.toThrow();
          if (fx.k === "addCard") expect(() => cardDef(fx.id)).not.toThrow();
        }
  });
  it("chaque événement propose au moins 2 choix", () => {
    for (const e of EVENTS) expect(e.choices.length).toBeGreaterThanOrEqual(2);
  });
});
