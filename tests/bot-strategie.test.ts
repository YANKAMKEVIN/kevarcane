import { describe, expect, it } from "vitest";
import { botChoose } from "../src/bot/bot";
import { evalPosition } from "../src/bot/evaluate";
import { pickValue, removeValue, upgradeValue } from "../src/bot/ratings";
import { searchTurn } from "../src/bot/search";
import { hiddenInfoClone, simClone } from "../src/bot/sim";
import { mkCard, newRun } from "../src/engine/run";
import { MAP_ROWS } from "../src/engine/map";
import type { RunState } from "../src/engine/types";
import { hand, setup } from "./helpers";

/** Le bot de recherche : loyauté (aucune lecture de l'aléa futur) et décisions de base. */

function combatRun(seed = 7): RunState {
  const run = setup({ seed, deck: ["etincelle", "etincelle", "garde_ecume", "garde_ecume", "fouet_ronce", "ecorce", "vague", "courant", "brasier", "givre"], enemies: ["golem"] });
  return run;
}

describe("bot : loyauté", () => {
  it("ne modifie pas l'état qu'on lui montre", () => {
    const run = combatRun();
    const before = structuredClone(run);
    botChoose(run);
    expect(run).toEqual(before);
  });

  it("décide pareil quel que soit l'ordre caché de la pioche et l'état de l'aléa", () => {
    for (const seed of [3, 11, 29, 57]) {
      const a = combatRun(seed);
      hand(a, ["courant", "etincelle", "garde_ecume", "brasier", "vague"], 3);
      const b = structuredClone(a);
      b.combat!.draw.reverse();
      b.rng.s = (b.rng.s ^ 0xdeadbeef) >>> 0;
      const c = structuredClone(a);
      c.combat!.draw.push(c.combat!.draw.shift()!);
      expect(searchTurn(b).plan).toEqual(searchTurn(a).plan);
      expect(searchTurn(c).plan).toEqual(searchTurn(a).plan);
    }
  });

  it("ses simulations utilisent un aléa privé, jamais celui du voyage", () => {
    const run = combatRun();
    const sim = hiddenInfoClone(run);
    expect(sim.rng).not.toBe(run.rng);
    expect(sim.rng.s).not.toBe(run.rng.s);
    expect([...sim.combat!.draw].map((x) => x.uid).sort()).toEqual([...run.combat!.draw].map((x) => x.uid).sort());
  });

  it("la copie de simulation est indépendante de l'original", () => {
    const run = combatRun();
    const sim = simClone(run, { s: 1 });
    sim.combat!.enemies[0]!.hp = 1;
    sim.combat!.player.st.strength = 9;
    sim.stats.turns = 999;
    expect(run.combat!.enemies[0]!.hp).toBeGreaterThan(1);
    expect(run.combat!.player.st.strength).toBe(0);
    expect(run.stats.turns).not.toBe(999);
  });
});

describe("bot : combat", () => {
  it("achève un ennemi à portée plutôt que de se défendre", () => {
    const run = combatRun();
    run.combat!.enemies[0]!.hp = 6;
    run.combat!.enemies[0]!.block = 0;
    hand(run, ["garde_ecume", "etincelle", "garde_ecume"], 1);
    const { plan } = searchTurn(run);
    expect(run.combat!.hand.find((h) => h.uid === plan[0]!.uid)!.id).toBe("etincelle");
  });

  it("se protège quand le coup annoncé serait mortel", () => {
    const run = combatRun();
    const e = run.combat!.enemies[0]!;
    e.moveId = "ecrasement";
    e.hp = 45;
    run.combat!.player.hp = 10;
    hand(run, ["etincelle", "garde_ecume", "etincelle"], 2);
    const { plan } = searchTurn(run);
    const ids = plan.map((p) => run.combat!.hand.find((h) => h.uid === p.uid)!.id);
    expect(ids).toContain("garde_ecume");
  });

  it("une victoire vaut plus que n'importe quelle position, une défaite moins", () => {
    const run = combatRun();
    const win = simClone(run, { s: 1 });
    win.combat!.outcome = "win";
    const lose = simClone(run, { s: 1 });
    lose.combat!.outcome = "lose";
    const mid = evalPosition(run, run);
    expect(evalPosition(win, run)).toBeGreaterThan(mid);
    expect(evalPosition(lose, run)).toBeLessThan(mid);
  });
});

describe("bot : hors combat", () => {
  it("se soigne au feu avant le boss quand il manque des PV, sinon améliore", () => {
    const run = newRun(5);
    const feu = run.map.nodes.find((n) => n.row === MAP_ROWS - 2)!;
    run.pos = feu.id;
    run.screen = "feu";
    run.hp = 40;
    expect(botChoose(run).t).toBe("restHeal");
    run.hp = run.maxHp;
    expect(botChoose(run).t).toBe("restUpgrade");
  });

  it("préfère améliorer une bonne carte plutôt qu'une carte de base", () => {
    const run = newRun(5);
    expect(upgradeValue(mkCard(run, "croissance"))).toBeGreaterThan(upgradeValue(mkCard(run, "etincelle")));
    expect(upgradeValue(mkCard(run, "croissance", true))).toBeLessThan(0);
  });

  it("retire d'abord les fardeaux, puis les attaques de base", () => {
    const run = newRun(5);
    expect(removeValue(mkCard(run, "felure"))).toBeGreaterThan(removeValue(mkCard(run, "etincelle")));
    expect(removeValue(mkCard(run, "etincelle"))).toBeGreaterThan(removeValue(mkCard(run, "garde_ecume")));
    expect(removeValue(mkCard(run, "volcan"))).toBeLessThan(0);
  });

  it("prend une bonne carte, passe une carte faible quand le deck est gros", () => {
    const run = newRun(5);
    expect(pickValue(run, mkCard(run, "croissance"))).toBeGreaterThan(0);
    for (let i = 0; i < 14; i++) run.deck.push(mkCard(run, "vague"));
    expect(pickValue(run, mkCard(run, "trait_braise"))).toBeLessThan(0);
  });

  it("choisit le meilleur talisman de boss et passe les cartes sans intérêt", () => {
    const run = newRun(5);
    run.screen = "reward";
    run.reward = { gold: 0, goldTaken: true, cards: null, relic: null, relicChoices: ["sceau", "couronne", "miroir"] };
    expect(botChoose(run)).toEqual({ t: "takeRelic", index: 1 });
    for (let i = 0; i < 20; i++) run.deck.push(mkCard(run, "vague"));
    run.reward = { gold: 0, goldTaken: true, cards: [mkCard(run, "trait_braise"), mkCard(run, "bourgeon"), mkCard(run, "facette")], relic: null, relicChoices: null };
    expect(botChoose(run)).toEqual({ t: "skipCards" });
  });

  it("chez le marchand, retire une Fêlure en priorité", () => {
    const run = newRun(5);
    run.deck.push(mkCard(run, "felure"));
    run.gold = 80;
    run.screen = "shop";
    run.shop = { cards: [], relics: [], removePrice: 75, removeUsed: false };
    const a = botChoose(run);
    expect(a.t).toBe("removeCard");
    expect(run.deck.find((c) => c.uid === (a as { uid: number }).uid)!.id).toBe("felure");
  });

  it("évite une élite quand ses PV sont bas", () => {
    let checked = 0;
    for (let seed = 1; seed < 400 && checked < 5; seed++) {
      const run = newRun(seed);
      const starts = run.map.nodes.filter((n) => n.row === 4 && n.type === "elite");
      for (const el of starts) {
        const parent = run.map.nodes.find((n) => n.next.includes(el.id) && n.next.some((id) => run.map.nodes[id]!.type !== "elite"));
        if (!parent) continue;
        run.pos = parent.id;
        run.hp = 18;
        const a = botChoose(run);
        expect(a.t).toBe("node");
        expect(run.map.nodes.find((n) => n.id === (a as { id: number }).id)!.type).not.toBe("elite");
        checked++;
        break;
      }
    }
    expect(checked).toBeGreaterThan(0);
  });
});
