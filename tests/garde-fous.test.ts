import { describe, expect, it } from "vitest";
import { checkInvariants } from "../src/bot/invariants";
import { RELICS, relicDef } from "../src/data/relics";
import { cardName } from "../src/engine/cards";
import { mkCard, newRun, score } from "../src/engine/run";
import { setup } from "./helpers";

describe("Talismans : recherche par identifiant", () => {
  it("retrouve chaque talisman et refuse un identifiant inconnu", () => {
    for (const r of RELICS) expect(relicDef(r.id)).toBe(r);
    expect(() => relicDef("licorne")).toThrow(/Talisman inconnu/);
  });
});

describe("Nom affiché des cartes", () => {
  it("ajoute un + aux cartes améliorées", () => {
    const run = newRun(1);
    const c = mkCard(run, run.deck[0]!.id);
    const base = cardName(c);
    c.up = true;
    expect(cardName(c)).toBe(base + "+");
  });
});

describe("Score de fin de voyage", () => {
  it("compte étages, ennemis, Fusions, chaîne, acte et victoire", () => {
    const run = newRun(2);
    run.stats.floors = 3;
    run.stats.kills = 2;
    run.stats.fusions = 1;
    run.stats.maxChain = 4;
    run.act = 2;
    expect(score(run)).toBe(30 + 10 + 8 + 60 + 150);
    run.screen = "victoire";
    expect(score(run)).toBe(30 + 10 + 8 + 60 + 150 + 500);
  });
});

describe("Invariants vérifiés par le bot", () => {
  const casse: [string, (r: ReturnType<typeof setup>) => void, RegExp][] = [
    ["PV au-dessus du maximum", (r) => (r.hp = r.maxHp + 1), /PV .* > PV max/],
    ["PV négatifs", (r) => (r.hp = -1), /PV négatifs/],
    ["or négatif", (r) => (r.gold = -5), /or négatif/],
    ["valeur non finie", (r) => (r.gold = Number.NaN), /non finie/],
    ["uid en double", (r) => (r.deck[1]!.uid = r.deck[0]!.uid), /double dans le deck/],
    ["uid trop grand", (r) => (r.deck[0]!.uid = r.nextUid + 3), /nextUid/],
    ["talisman en double", (r) => (r.relics = ["oeil", "oeil"]), /talisman en double/],
    ["combat absent", (r) => (r.combat = null), /sans combat/],
    ["énergie négative", (r) => (r.combat!.player.energy = -1), /énergie négative/],
    ["main trop grande", (r) => (r.combat!.hand = Array.from({ length: 11 }, () => mkCard(r, "eclat"))), /main de 11/],
    ["ennemi vivant à 0 PV", (r) => (r.combat!.enemies[0]!.hp = 0), /vivant à 0/],
    ["carte dans deux piles", (r) => r.combat!.discard.push(r.combat!.hand[0]!), /deux piles/],
  ];
  it("une position saine passe", () => expect(() => checkInvariants(setup())).not.toThrow());
  for (const [nom, abime, attendu] of casse) {
    it(`signale : ${nom}`, () => {
      const r = setup();
      abime(r);
      expect(() => checkInvariants(r)).toThrow(attendu);
    });
  }
});
