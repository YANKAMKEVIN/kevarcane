import { describe, expect, it } from "vitest";
import { endTurn, fusionOf, fusionThreshold, intentDamage, liveEnemies, playCard, triggerFusion } from "../src/engine/combat";
import { hand, setup } from "./helpers";

const E = (run: ReturnType<typeof setup>) => run.combat!.enemies[0]!;

describe("combat : bases", () => {
  it("démarre avec 5 cartes et 3 énergies", () => {
    const run = setup();
    expect(run.combat!.hand).toHaveLength(5);
    expect(run.combat!.player.energy).toBe(3);
  });
  it("une attaque retire des PV et coûte de l'énergie", () => {
    const run = setup({ enemies: ["scarabee"] });
    const [c] = hand(run, ["etincelle"], 3);
    const hp = E(run).hp;
    playCard(run, c!.uid, E(run).uid);
    expect(E(run).hp).toBe(hp - 6);
    expect(run.combat!.player.energy).toBe(2);
  });
  it("le bouclier absorbe les dégâts ennemis puis disparaît", () => {
    const run = setup({ enemies: ["scarabee"] });
    E(run).moveId = "pince";
    const [c] = hand(run, ["garde_ecume"], 3);
    playCard(run, c!.uid);
    const hp = run.combat!.player.hp;
    endTurn(run);
    expect(run.combat!.player.hp).toBe(hp - (9 - 5));
    expect(run.combat!.player.block).toBe(0);
  });
  it("refuse une carte trop chère", () => {
    const run = setup();
    const [c] = hand(run, ["volcan"], 1);
    expect(() => playCard(run, c!.uid)).toThrow();
  });
  it("les fardeaux sont injouables", () => {
    const run = setup();
    const [c] = hand(run, ["felure"], 3);
    expect(() => playCard(run, c!.uid)).toThrow();
  });
  it("la pioche se reconstitue depuis la défausse", () => {
    const run = setup({ deck: ["etincelle", "etincelle", "etincelle", "etincelle", "etincelle", "etincelle", "etincelle"] });
    for (let i = 0; i < 4; i++) endTurn(run);
    expect(run.combat!.hand.length).toBe(5);
  });
});

describe("Résonance et Fusions", () => {
  it("la Résonance monte avec un même Prisme", () => {
    const run = setup();
    const cs = hand(run, ["etincelle", "etincelle", "trait_braise"]);
    playCard(run, cs[0]!.uid, E(run).uid);
    playCard(run, cs[1]!.uid, E(run).uid);
    expect(run.combat!.chain).toEqual({ prism: "braise", n: 2 });
    const hp = E(run).hp;
    playCard(run, cs[2]!.uid, E(run).uid);
    expect(hp - E(run).hp).toBe(4 + 2 * 3);
  });
  it("Éclat ajoute de la Résonance sans briser la chaîne", () => {
    const run = setup();
    const cs = hand(run, ["etincelle", "facette"]);
    playCard(run, cs[0]!.uid, E(run).uid);
    playCard(run, cs[1]!.uid);
    expect(run.combat!.chain).toEqual({ prism: "braise", n: 2 });
  });
  it("Braise ×3 puis Marée déclenche Vapeur sur tous les ennemis", () => {
    const run = setup({ enemies: ["nomade", "nomade"], relics: [] });
    const cs = hand(run, ["etincelle", "etincelle", "etincelle", "garde_ecume"]);
    const target = run.combat!.enemies[0]!.uid;
    for (let i = 0; i < 3; i++) playCard(run, cs[i]!.uid, target);
    const other = run.combat!.enemies[1]!;
    const hp = other.hp;
    const ev = playCard(run, cs[3]!.uid);
    expect(ev.some((e) => e.e === "fusion" && e.id === "vapeur" && e.power === 3)).toBe(true);
    expect(hp - other.hp).toBe(9);
    expect(run.combat!.chain).toEqual({ prism: "maree", n: 1 });
  });
  it("pas de Fusion sous le seuil", () => {
    const run = setup({ relics: [] });
    const cs = hand(run, ["etincelle", "etincelle", "garde_ecume"]);
    playCard(run, cs[0]!.uid, E(run).uid);
    playCard(run, cs[1]!.uid, E(run).uid);
    expect(playCard(run, cs[2]!.uid).some((e) => e.e === "fusion")).toBe(false);
  });
  it("Œil de verre et Cristallisation abaissent le seuil (minimum 2)", () => {
    const run = setup({ relics: ["oeil"] });
    expect(fusionThreshold(run)).toBe(2);
    run.combat!.player.powers.cristallisation = 3;
    expect(fusionThreshold(run)).toBe(2);
  });
  it("table des Fusions", () => {
    expect(fusionOf("braise", "maree")).toBe("vapeur");
    expect(fusionOf("seve", "braise")).toBe("incendie");
    expect(fusionOf("maree", "seve")).toBe("floraison");
    expect(fusionOf("braise", "eclat")).toBeNull();
  });
  it("Incendie brûle, Floraison soigne et protège", () => {
    const run = setup({ relics: [] });
    triggerFusion(run, "incendie", 4, []);
    expect(E(run).st.burn).toBe(8);
    run.combat!.player.hp = 50;
    triggerFusion(run, "floraison", 4, []);
    expect(run.combat!.player.hp).toBe(54);
    expect(run.combat!.player.block).toBe(12);
  });
  it("la Lanterne ajoute des dégâts aux Fusions", () => {
    const run = setup({ relics: ["lanterne"] });
    const hp = E(run).hp;
    triggerFusion(run, "vapeur", 3, []);
    expect(hp - E(run).hp).toBe(9 + 4);
  });
  it("la chaîne repart à zéro à chaque tour", () => {
    const run = setup();
    const cs = hand(run, ["etincelle"]);
    playCard(run, cs[0]!.uid, E(run).uid);
    endTurn(run);
    expect(run.combat!.chain).toEqual({ prism: null, n: 0 });
  });
});

describe("statuts", () => {
  it("Brûlure : dégâts en début de tour ennemi, puis décroît", () => {
    const run = setup({ enemies: ["golem"] });
    E(run).st.burn = 5;
    const hp = E(run).hp;
    endTurn(run);
    expect(E(run).hp).toBe(hp - 5);
    expect(E(run).st.burn).toBe(4);
  });
  it("Fragilité : +50 % de dégâts subis", () => {
    const run = setup({ enemies: ["golem"] });
    E(run).st.fragile = 2;
    E(run).block = 0;
    const [c] = hand(run, ["fouet_ronce"]);
    const hp = E(run).hp;
    playCard(run, c!.uid, E(run).uid);
    expect(hp - E(run).hp).toBe(10);
  });
  it("Givre : l'ennemi frappe 25 % moins fort", () => {
    const run = setup({ enemies: ["scarabee"] });
    E(run).moveId = "pince";
    E(run).st.frost = 1;
    expect(intentDamage(run, E(run))).toEqual({ per: 6, hits: 1 });
  });
  it("Épines renvoient les dégâts", () => {
    const run = setup({ enemies: ["nomade"] });
    E(run).moveId = "taillade";
    run.combat!.player.st.thorns = 2;
    const hp = E(run).hp;
    hand(run, []);
    endTurn(run);
    expect(hp - E(run).hp).toBe(4);
  });
  it("Force augmente les dégâts des attaques", () => {
    const run = setup();
    run.combat!.player.st.strength = 3;
    E(run).block = 0;
    const [c] = hand(run, ["etincelle"]);
    const hp = E(run).hp;
    playCard(run, c!.uid, E(run).uid);
    expect(hp - E(run).hp).toBe(9);
  });
});

describe("cartes spéciales", () => {
  it("Lentille : la carte suivante s'active deux fois", () => {
    const run = setup();
    E(run).block = 0;
    const cs = hand(run, ["lentille", "etincelle"]);
    playCard(run, cs[0]!.uid);
    const hp = E(run).hp;
    playCard(run, cs[1]!.uid, E(run).uid);
    expect(hp - E(run).hp).toBe(12);
  });
  it("Détonation consomme la Brûlure", () => {
    const run = setup();
    E(run).block = 0;
    E(run).st.burn = 6;
    const [c] = hand(run, ["detonation"]);
    const hp = E(run).hp;
    playCard(run, c!.uid, E(run).uid);
    expect(hp - E(run).hp).toBe(12);
    expect(E(run).st.burn).toBe(0);
  });
  it("Arc-en-ciel compte les Prismes différents", () => {
    const run = setup();
    E(run).block = 0;
    const cs = hand(run, ["etincelle", "garde_ecume", "arc_en_ciel"]);
    playCard(run, cs[0]!.uid, E(run).uid);
    playCard(run, cs[1]!.uid);
    const hp = E(run).hp;
    playCard(run, cs[2]!.uid, E(run).uid);
    expect(hp - E(run).hp).toBe(6 * 3);
  });
  it("les pouvoirs s'activent au début du tour et sont consumés", () => {
    const run = setup();
    const cs = hand(run, ["fournaise", "aube"]);
    playCard(run, cs[0]!.uid);
    playCard(run, cs[1]!.uid);
    expect(run.combat!.exhausted).toHaveLength(2);
    endTurn(run);
    expect(run.combat!.player.energy).toBe(4);
    expect(liveEnemies(run.combat!)[0]!.st.burn).toBeGreaterThanOrEqual(2);
  });
  it("les cartes Consumées quittent le combat", () => {
    const run = setup();
    const [c] = hand(run, ["surcharge"], 0);
    playCard(run, c!.uid);
    expect(run.combat!.player.energy).toBe(2);
    expect(run.combat!.exhausted.map((x) => x.id)).toContain("surcharge");
  });
});

describe("ennemis", () => {
  it("le Golem ouvre par se fortifier puis suit son cycle", () => {
    const run = setup({ enemies: ["golem"] });
    expect(E(run).moveId).toBe("fortifier");
    hand(run, []);
    endTurn(run);
    expect(E(run).moveId).toBe("ecrasement");
  });
  it("les boss passent en phase 2 sous 50 % de PV", () => {
    const run = setup({ enemies: ["reine_mirage"] });
    const ev = triggerFusionDamage(run, E(run).hp - Math.floor(E(run).maxHp * 0.4));
    expect(E(run).phase).toBe(2);
    expect(ev).toBe(true);
  });
  it("tuer le boss fait disparaître ses invocations et gagne le combat", () => {
    const run = setup({ enemies: ["reine_mirage", "nomade"] });
    E(run).hp = 1;
    E(run).block = 0;
    const [c] = hand(run, ["etincelle"]);
    playCard(run, c!.uid, E(run).uid);
    expect(run.combat!.outcome).toBe("win");
    expect(liveEnemies(run.combat!)).toHaveLength(0);
  });
  it("les invocations sont plafonnées à 4 ennemis", () => {
    const run = setup({ enemies: ["reine_mirage", "nomade", "nomade", "nomade"] });
    E(run).moveId = "mirage";
    E(run).st.frost = 0;
    hand(run, []);
    endTurn(run);
    expect(liveEnemies(run.combat!).length).toBeLessThanOrEqual(4);
  });
  it("la défaite est détectée, la Plume ressuscite une fois", () => {
    const run = setup({ enemies: ["golem"], relics: ["plume"] });
    E(run).moveId = "ecrasement";
    E(run).st.strength = 200;
    run.combat!.player.hp = 5;
    hand(run, []);
    endTurn(run);
    expect(run.combat!.outcome).toBeNull();
    expect(run.flags.plumeUsed).toBe(true);
    expect(run.combat!.player.hp).toBe(Math.floor(75 * 0.4));
    hand(run, []);
    E(run).moveId = "ecrasement";
    run.combat!.player.hp = 1;
    endTurn(run);
    expect(run.combat!.outcome).toBe("lose");
  });
});

function triggerFusionDamage(run: ReturnType<typeof setup>, dmg: number): boolean {
  const c = run.combat!;
  const e = c.enemies[0]!;
  e.block = 0;
  const [card] = hand(run, ["volcan"]);
  e.hp = Math.floor(e.maxHp * 0.5) + 10;
  void dmg;
  const ev = playCard(run, card!.uid, e.uid);
  return ev.some((x) => x.e === "phase2");
}
