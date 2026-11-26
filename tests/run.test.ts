import { describe, expect, it } from "vitest";
import { EVENTS } from "../src/data/events";
import { reachable } from "../src/engine/map";
import { IllegalAction, START_GOLD, START_HP, dispatch, legalActions, newRun } from "../src/engine/run";
import type { RunState } from "../src/engine/types";

function firstNode(run: RunState) {
  return reachable(run.map, run.pos)[0]!;
}

describe("voyage", () => {
  it("nouveau voyage : état initial", () => {
    const run = newRun(1);
    expect(run.hp).toBe(START_HP);
    expect(run.gold).toBe(START_GOLD);
    expect(run.relics).toEqual(["lanterne"]);
    expect(run.screen).toBe("map");
    expect(new Set(run.deck.map((c) => c.uid)).size).toBe(run.deck.length);
  });
  it("refuse les actions illégales", () => {
    const run = newRun(1);
    expect(() => dispatch(run, { t: "endTurn" })).toThrow(IllegalAction);
    expect(() => dispatch(run, { t: "node", id: 9999 })).toThrow(IllegalAction);
  });
  it("entrer dans un combat puis le gagner mène aux récompenses", () => {
    const run = newRun(3);
    dispatch(run, { t: "node", id: firstNode(run).id });
    expect(run.screen).toBe("combat");
    for (const e of run.combat!.enemies) e.hp = 1;
    run.combat!.player.energy = 99;
    while (run.screen === "combat") {
      const play = legalActions(run).find((a) => a.t === "play");
      dispatch(run, play ?? { t: "endTurn" });
    }
    expect(run.screen).toBe("reward");
    expect(run.reward!.cards).toHaveLength(3);
    const gold = run.gold;
    dispatch(run, { t: "takeGold" });
    expect(run.gold).toBe(gold + run.reward!.gold);
    expect(() => dispatch(run, { t: "takeGold" })).toThrow();
    const deck = run.deck.length;
    dispatch(run, { t: "takeCard", index: 1 });
    expect(run.deck.length).toBe(deck + 1);
    dispatch(run, { t: "leave" });
    expect(run.screen).toBe("map");
  });
  it("feu de camp : soin ou amélioration", () => {
    const run = newRun(4);
    run.screen = "feu";
    run.hp = 10;
    dispatch(run, { t: "restHeal" });
    expect(run.hp).toBe(10 + Math.round(run.maxHp * 0.3));
    run.screen = "feu";
    const c = run.deck[0]!;
    dispatch(run, { t: "restUpgrade", uid: c.uid });
    expect(c.up).toBe(true);
    run.screen = "feu";
    expect(() => dispatch(run, { t: "restUpgrade", uid: c.uid })).toThrow();
  });
  it("marchand : achats, retrait unique, or insuffisant", () => {
    const run = newRun(5);
    // force un marchand
    const node = firstNode(run);
    node.type = "marchand";
    dispatch(run, { t: "node", id: node.id });
    expect(run.screen).toBe("shop");
    run.gold = 1000;
    const deck = run.deck.length;
    dispatch(run, { t: "buyCard", index: 0 });
    expect(run.deck.length).toBe(deck + 1);
    expect(() => dispatch(run, { t: "buyCard", index: 0 })).toThrow();
    dispatch(run, { t: "removeCard", uid: run.deck[0]!.uid });
    expect(() => dispatch(run, { t: "removeCard", uid: run.deck[0]!.uid })).toThrow();
    dispatch(run, { t: "buyRelic", index: 0 });
    expect(run.relics.length).toBe(2);
    run.gold = 0;
    expect(() => dispatch(run, { t: "buyCard", index: 1 })).toThrow();
    dispatch(run, { t: "leave" });
    expect(run.screen).toBe("map");
  });
  it.each(EVENTS.map((e) => [e.id]))("événement %s : chaque choix s'applique sans erreur", (id) => {
    const ev = EVENTS.find((e) => e.id === id)!;
    ev.choices.forEach((_, i) => {
      const run = newRun(10 + i);
      run.gold = 200;
      run.screen = "evenement";
      run.event = { id, resolved: null };
      dispatch(run, { t: "eventChoice", index: i });
      expect(run.hp).toBeGreaterThan(0);
      expect(run.hp).toBeLessThanOrEqual(run.maxHp);
      if (run.screen === "evenement") {
        dispatch(run, { t: "leave" });
        expect(run.screen).toBe("map");
      } else expect(run.screen).toBe("combat");
    });
  });
  it("le Gland de cristal augmente les PV max", () => {
    const run = newRun(6);
    run.screen = "tresor";
    run.treasure = { relic: "gland", taken: false };
    dispatch(run, { t: "takeRelic" });
    expect(run.maxHp).toBe(START_HP + 10);
  });
  it("après le boss : transition d'acte avec soin partiel", () => {
    const run = newRun(7);
    run.screen = "acte";
    run.hp = 20;
    dispatch(run, { t: "nextAct" });
    expect(run.act).toBe(2);
    expect(run.pos).toBeNull();
    expect(run.hp).toBe(20 + Math.round((run.maxHp - 20) * 0.75));
  });
  it("legalActions ne propose que des actions valides", () => {
    const run = newRun(8);
    for (let step = 0; step < 300 && run.screen !== "defaite" && run.screen !== "victoire"; step++) {
      const acts = legalActions(run);
      expect(acts.length).toBeGreaterThan(0);
      for (const a of acts.slice(0, 6)) expect(() => dispatch(structuredClone(run), a)).not.toThrow();
      dispatch(run, acts[step % acts.length]!);
    }
  });
});
