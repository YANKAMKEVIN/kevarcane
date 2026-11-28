import { describe, expect, it } from "vitest";
import { cardDef } from "../src/data/cards";
import { EVENTS } from "../src/data/events";
import { RELICS } from "../src/data/relics";
import { startCombat } from "../src/engine/combat";
import { IllegalAction, dispatch, mkCard, newRun } from "../src/engine/run";
import type { RunState } from "../src/engine/types";

function win(run: RunState) {
  const c = run.combat!;
  for (const e of c.enemies) {
    e.hp = 1;
    e.block = 0;
  }
  c.hand = [mkCard(run, "souffle")];
  c.player.energy = 5;
  dispatch(run, { t: "play", uid: c.hand[0]!.uid });
}

function bossRun(act: 1 | 2 | 3): RunState {
  const run = newRun(20 + act);
  run.act = act;
  const boss = run.map.nodes.find((n) => n.type === "boss")!;
  run.pos = boss.id;
  startCombat(run, "boss", ["reine_mirage"]);
  return run;
}

describe("récompenses", () => {
  it("combat normal : 12-20 pièces, 3 cartes distinctes non améliorées à l'acte 1, pas de talisman", () => {
    for (let s = 1; s <= 30; s++) {
      const run = newRun(s);
      startCombat(run, "normal", ["nomade"]);
      win(run);
      const r = run.reward!;
      expect(r.gold).toBeGreaterThanOrEqual(12);
      expect(r.gold).toBeLessThanOrEqual(20);
      expect(new Set(r.cards!.map((c) => c.id)).size).toBe(3);
      for (const c of r.cards!) {
        expect(c.up).toBe(false);
        expect(["commune", "rare", "legendaire"]).toContain(cardDef(c.id).rarity);
      }
      expect(r.relic).toBeNull();
    }
  });
  it("élite : talisman garanti (s'il en reste)", () => {
    const run = newRun(2);
    startCombat(run, "elite", ["sentinelle"]);
    win(run);
    expect(run.reward!.relic).not.toBeNull();
    dispatch(run, { t: "takeRelic" });
    expect(run.relics).toHaveLength(2);
    expect(() => dispatch(run, { t: "takeRelic" })).toThrow(IllegalAction);
  });
  it("boss : 3 talismans au choix (boss ou rares), puis transition d'acte", () => {
    const run = bossRun(1);
    win(run);
    const r = run.reward!;
    expect(r.gold).toBeGreaterThanOrEqual(90);
    expect(r.relicChoices).toHaveLength(3);
    for (const id of r.relicChoices!) expect(["boss", "rare"]).toContain(RELICS.find((x) => x.id === id)!.rarity);
    const chosen = r.relicChoices![2]!;
    dispatch(run, { t: "takeRelic", index: 2 });
    expect(run.relics).toContain(chosen);
    expect(r.relicChoices).toBeNull();
    dispatch(run, { t: "leave" });
    expect(run.screen).toBe("acte");
  });
  it("boss de l'acte 3 : victoire ; plus aucune action ensuite", () => {
    const run = bossRun(3);
    win(run);
    dispatch(run, { t: "leave" });
    expect(run.screen).toBe("victoire");
    expect(() => dispatch(run, { t: "nextAct" })).toThrow(IllegalAction);
  });
  it("partir sans prendre l'or le donne quand même", () => {
    const run = newRun(5);
    startCombat(run, "normal", ["nomade"]);
    win(run);
    const g = run.gold + run.reward!.gold;
    dispatch(run, { t: "leave" });
    expect(run.gold).toBe(g);
  });
  it("défaite : écran de défaite, PV à 0, combat effacé", () => {
    const run = newRun(6);
    startCombat(run, "normal", ["golem"]);
    const c = run.combat!;
    c.enemies[0]!.moveId = "ecrasement";
    c.enemies[0]!.st.strength = 999;
    c.hand = [];
    dispatch(run, { t: "endTurn" });
    expect(run.screen).toBe("defaite");
    expect(run.hp).toBe(0);
    expect(run.combat).toBeNull();
    expect(() => dispatch(run, { t: "leave" })).toThrow(IllegalAction);
  });
  it("cartes améliorées possibles à l'acte 3", () => {
    let ups = 0;
    for (let s = 1; s <= 40; s++) {
      const run = newRun(s);
      run.act = 3;
      startCombat(run, "normal", ["chevalier"]);
      win(run);
      ups += run.reward!.cards!.filter((c) => c.up).length;
    }
    expect(ups).toBeGreaterThan(0);
  });
});

describe("événements", () => {
  it("un choix trop cher est refusé", () => {
    const run = newRun(1);
    run.gold = 10;
    run.screen = "evenement";
    run.event = { id: "verrier", resolved: null };
    expect(() => dispatch(run, { t: "eventChoice", index: 0 })).toThrow(IllegalAction);
  });
  it("on ne quitte pas un événement avant d'avoir choisi, ni ne choisit deux fois", () => {
    const run = newRun(1);
    run.screen = "evenement";
    run.event = { id: "oasis", resolved: null };
    expect(() => dispatch(run, { t: "leave" })).toThrow(IllegalAction);
    dispatch(run, { t: "eventChoice", index: 0 });
    expect(() => dispatch(run, { t: "eventChoice", index: 1 })).toThrow(IllegalAction);
  });
  it("retirer des cartes de base ne descend jamais sous 5 cartes", () => {
    const run = newRun(1);
    run.deck = run.deck.slice(0, 5);
    run.screen = "evenement";
    run.event = { id: "bibliotheque", resolved: null };
    dispatch(run, { t: "eventChoice", index: 1 });
    expect(run.deck).toHaveLength(5);
  });
  it("perdre des PV max ne tue pas et garde PV ≤ PV max", () => {
    const run = newRun(1);
    run.maxHp = 15;
    run.hp = 15;
    run.screen = "evenement";
    run.event = { id: "bibliotheque", resolved: null };
    dispatch(run, { t: "eventChoice", index: 0 });
    expect(run.maxHp).toBe(10);
    expect(run.hp).toBe(10);
  });
  it("les événements ne se répètent pas tant qu'il en reste de nouveaux", () => {
    const run = newRun(3);
    const seen: string[] = [];
    for (let i = 0; i < EVENTS.length; i++) {
      const n = run.map.nodes.find((x) => x.row === 0)!;
      n.type = "evenement";
      run.screen = "map";
      run.pos = null;
      dispatch(run, { t: "node", id: n.id });
      seen.push(run.event!.id);
    }
    expect(new Set(seen).size).toBe(EVENTS.length);
  });
});
