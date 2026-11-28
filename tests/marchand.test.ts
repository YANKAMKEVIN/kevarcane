import { describe, expect, it } from "vitest";
import { RELICS } from "../src/data/relics";
import { cardDef } from "../src/data/cards";
import { IllegalAction, dispatch, legalActions, newRun } from "../src/engine/run";
import type { RunState } from "../src/engine/types";

function shopRun(seed: number): RunState {
  const run = newRun(seed);
  const n = run.map.nodes.find((x) => x.row === 0)!;
  n.type = "marchand";
  dispatch(run, { t: "node", id: n.id });
  return run;
}

describe("marchand", () => {
  it("5 cartes distinctes et 2 talismans non possédés, prix cohérents avec la rareté", () => {
    for (let seed = 1; seed <= 60; seed++) {
      const run = shopRun(seed);
      const s = run.shop!;
      expect(s.cards).toHaveLength(5);
      expect(new Set(s.cards.map((c) => c.card.id)).size).toBe(5);
      for (const it of s.cards) {
        const r = cardDef(it.card.id).rarity;
        const [lo, hi] = r === "commune" ? [44, 58] : r === "rare" ? [72, 86] : [139, 153];
        expect(it.price, `${it.card.id} ${r}`).toBeGreaterThanOrEqual(lo);
        expect(it.price).toBeLessThanOrEqual(hi);
        expect(it.card.up).toBe(false);
      }
      expect(s.relics).toHaveLength(2);
      expect(new Set(s.relics.map((r) => r.id)).size).toBe(2);
      for (const it of s.relics) {
        expect(run.relics).not.toContain(it.id);
        const r = RELICS.find((x) => x.id === it.id)!;
        expect(["commune", "rare"]).toContain(r.rarity);
      }
      expect(s.removePrice).toBe(75);
    }
  });
  it("la boutique est déterministe à graine égale", () => {
    expect(shopRun(77).shop).toEqual(shopRun(77).shop);
  });
  it("acheter débite l'or exact et ajoute la carte au deck", () => {
    const run = shopRun(3);
    run.gold = 500;
    const it = run.shop!.cards[2]!;
    dispatch(run, { t: "buyCard", index: 2 });
    expect(run.gold).toBe(500 - it.price);
    expect(run.deck.at(-1)).toEqual(it.card);
    expect(it.sold).toBe(true);
  });
  it("un talisman acheté est gagné (effet immédiat du Gland compris)", () => {
    const run = shopRun(4);
    run.gold = 999;
    run.shop!.relics[0] = { id: "gland", price: 100, sold: false };
    const max = run.maxHp;
    dispatch(run, { t: "buyRelic", index: 0 });
    expect(run.relics).toContain("gland");
    expect(run.maxHp).toBe(max + 10);
    expect(() => dispatch(run, { t: "buyRelic", index: 0 })).toThrow(IllegalAction);
  });
  it("retrait : une seule fois, jamais sous 5 cartes, refusé sans or", () => {
    const run = shopRun(5);
    run.gold = 0;
    expect(() => dispatch(run, { t: "removeCard", uid: run.deck[0]!.uid })).toThrow(IllegalAction);
    run.gold = 999;
    run.deck = run.deck.slice(0, 5);
    expect(() => dispatch(run, { t: "removeCard", uid: run.deck[0]!.uid })).toThrow(IllegalAction);
    expect(legalActions(run).some((a) => a.t === "removeCard")).toBe(false);
  });
  it("index hors limites et actions étrangères refusés", () => {
    const run = shopRun(6);
    run.gold = 999;
    expect(() => dispatch(run, { t: "buyCard", index: 9 })).toThrow(IllegalAction);
    expect(() => dispatch(run, { t: "buyRelic", index: -1 })).toThrow(IllegalAction);
    expect(() => dispatch(run, { t: "endTurn" })).toThrow(IllegalAction);
  });
  it("les actions légales ne proposent que ce qui est abordable", () => {
    const run = shopRun(7);
    run.gold = 60;
    for (const a of legalActions(run)) {
      if (a.t === "buyCard") expect(run.shop!.cards[a.index]!.price).toBeLessThanOrEqual(60);
      if (a.t === "buyRelic") expect(run.shop!.relics[a.index]!.price).toBeLessThanOrEqual(60);
    }
  });
});
