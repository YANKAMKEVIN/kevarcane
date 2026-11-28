import { describe, expect, it } from "vitest";
import { RELICS } from "../src/data/relics";
import { advanceChain } from "../src/engine/resonance";
import { endTurn, playCard, startCombat } from "../src/engine/combat";
import { START_HP, dispatch, mkCard, newRun } from "../src/engine/run";
import type { GameEvent, RunState } from "../src/engine/types";
import { hand, setup } from "./helpers";

/** Un test (au moins) par talisman ; la liste ci-dessous doit rester exhaustive. */
const TESTED = new Set<string>();
const relic = (id: string, name: string, fn: () => void) => {
  TESTED.add(id);
  it(`${id} : ${name}`, fn);
};

function winCombat(run: RunState) {
  const c = run.combat!;
  for (const e of c.enemies) {
    e.hp = 1;
    e.block = 0;
  }
  c.hand = [mkCard(run, "souffle")];
  c.player.energy = 5;
  dispatch(run, { t: "play", uid: c.hand[0]!.uid });
}

describe("talismans", () => {
  relic("lanterne", "les Fusions infligent 4 dégâts de plus à tous", () => {
    const run = setup({ enemies: ["golem", "golem"], relics: ["lanterne"] });
    const c = run.combat!;
    for (const e of c.enemies) e.block = 0;
    const hp = c.enemies.map((e) => e.hp);
    c.chain = { prism: "maree", n: 3 };
    const ev: GameEvent[] = [];
    advanceChain(run, "seve", ev); // Floraison : soin + bouclier, et 4 dégâts grâce à la Lanterne
    c.enemies.forEach((e, i) => expect(hp[i]! - e.hp).toBe(4));
    expect(ev.some((x) => x.e === "relic" && x.id === "lanterne")).toBe(true);
  });
  relic("sablier", "+1 énergie au premier tour seulement", () => {
    const run = setup({ relics: ["sablier"] });
    expect(run.combat!.player.energy).toBe(4);
    hand(run, [], 0);
    endTurn(run);
    expect(run.combat!.player.energy).toBe(3);
  });
  relic("coquillage", "8 de bouclier au début du combat", () => {
    const run = setup({ relics: ["coquillage"] });
    expect(run.combat!.player.block).toBe(8);
  });
  relic("braise", "2 Brûlure à tous les ennemis au début du combat", () => {
    const run = setup({ enemies: ["nomade", "nomade"], relics: ["braise"] });
    for (const e of run.combat!.enemies) expect(e.st.burn).toBe(2);
  });
  relic("gland", "+10 PV max (et PV) à l'obtention", () => {
    const run = newRun(1);
    run.screen = "tresor";
    run.treasure = { relic: "gland", taken: false };
    dispatch(run, { t: "takeRelic" });
    expect(run.maxHp).toBe(START_HP + 10);
    expect(run.hp).toBe(START_HP + 10);
  });
  relic("bourse", "-20 % chez le marchand", () => {
    const a = newRun(9);
    const b = newRun(9);
    b.relics.push("bourse");
    for (const r of [a, b]) {
      const n = r.map.nodes.find((x) => x.row === 0)!;
      n.type = "marchand";
      dispatch(r, { t: "node", id: n.id });
    }
    expect(b.shop!.removePrice).toBe(Math.round(75 * 0.8));
    a.shop!.cards.forEach((it, i) => expect(b.shop!.cards[i]!.price).toBeLessThan(it.price));
  });
  relic("dague", "+4 dégâts à la première attaque du tour", () => {
    const run = setup({ enemies: ["golem"], relics: ["dague"] });
    const e = run.combat!.enemies[0]!;
    e.block = 0;
    const [a, b] = hand(run, ["etincelle", "etincelle"]);
    let hp = e.hp;
    playCard(run, a!.uid, e.uid);
    expect(hp - e.hp).toBe(10);
    hp = e.hp;
    playCard(run, b!.uid, e.uid);
    expect(hp - e.hp).toBe(6);
  });
  relic("tisane", "le repos soigne 12 PV de plus", () => {
    const run = newRun(2);
    run.relics.push("tisane");
    run.hp = 10;
    run.screen = "feu";
    dispatch(run, { t: "restHeal" });
    expect(run.hp).toBe(10 + Math.round(run.maxHp * 0.3) + 12);
  });
  relic("graine", "5 PV après chaque combat gagné", () => {
    const run = newRun(3);
    run.relics.push("graine");
    run.hp = 40;
    startCombat(run, "normal", ["nomade"]);
    winCombat(run);
    expect(run.screen).toBe("reward");
    expect(run.hp).toBe(45);
  });
  relic("carte_ciel", "les élites rapportent 25 pièces de plus", () => {
    const golds = [false, true].map((withRelic) => {
      const run = newRun(4);
      if (withRelic) run.relics.push("carte_ciel");
      startCombat(run, "elite", ["sentinelle"]);
      winCombat(run);
      return run.reward!.gold;
    });
    expect(golds[1]! - golds[0]!).toBe(25);
  });
  relic("plume", "ressuscite une fois avec 40 % des PV", () => {
    const run = setup({ enemies: ["golem"], relics: ["plume"] });
    const e = run.combat!.enemies[0]!;
    e.moveId = "ecrasement";
    e.st.strength = 500;
    hand(run, []);
    endTurn(run);
    expect(run.combat!.player.hp).toBe(Math.floor(START_HP * 0.4));
    expect(run.flags.plumeUsed).toBe(true);
  });
  relic("oeil", "Fusion dès 2 de Résonance", () => {
    const run = setup({ enemies: ["golem"], relics: ["oeil"] });
    run.combat!.chain = { prism: "braise", n: 2 };
    const ev: GameEvent[] = [];
    advanceChain(run, "maree", ev);
    expect(ev.some((x) => x.e === "fusion" && x.id === "vapeur")).toBe(true);
  });
  relic("sceau", "Éclat ajoute 2 de Résonance", () => {
    const run = setup({ relics: ["sceau"] });
    run.combat!.chain = { prism: "seve", n: 1 };
    advanceChain(run, "eclat", []);
    expect(run.combat!.chain).toEqual({ prism: "seve", n: 3 });
  });
  relic("miroir", "pioche 1 carte après chaque Fusion", () => {
    const run = setup({ relics: ["miroir"] });
    hand(run, []);
    run.combat!.chain = { prism: "braise", n: 3 };
    advanceChain(run, "seve", []);
    expect(run.combat!.hand.length).toBe(1);
  });
  relic("couronne", "+1 énergie à chaque tour", () => {
    const run = setup({ relics: ["couronne"] });
    expect(run.combat!.player.energy).toBe(4);
    hand(run, [], 0);
    endTurn(run);
    expect(run.combat!.player.energy).toBe(4);
  });

  it("tous les talismans sont couverts par un test", () => {
    for (const r of RELICS) expect(TESTED.has(r.id), r.id).toBe(true);
  });
  it("un talisman déjà possédé n'est jamais proposé ni doublé", () => {
    const run = newRun(12);
    run.relics = RELICS.filter((r) => r.rarity === "commune" || r.rarity === "rare").map((r) => r.id);
    run.screen = "tresor";
    const n = run.map.nodes.find((x) => x.type === "tresor")!;
    run.screen = "map";
    run.pos = run.map.nodes.find((x) => x.next.includes(n.id))!.id;
    const gold = run.gold;
    dispatch(run, { t: "node", id: n.id });
    expect(run.treasure!.relic).toBe("");
    expect(run.gold).toBe(gold + 75);
  });
});
