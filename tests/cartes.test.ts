import { describe, expect, it } from "vitest";
import { CARDS } from "../src/data/cards";
import { cardText, effCost, effEffects, effExhaust, needsTarget } from "../src/engine/cards";
import { canPlay, playCard } from "../src/engine/combat";
import { mkCard } from "../src/engine/run";
import type { CardDef, CardInst, Effect, RunState } from "../src/engine/types";
import { setup } from "./helpers";

/**
 * Chaque carte (normale et améliorée) est jouée dans un combat contrôlé :
 * deux ennemis robustes, sans bouclier ni statut, Résonance à zéro.
 * Les effets attendus sont recalculés à partir des données de la carte.
 */

interface Expect {
  dmgTarget: number;
  dmgOther: number;
  block: number;
  draw: number;
  energy: number;
  heal: number;
  st: Record<string, number>;
  targetSt: Record<string, number>;
  otherSt: Record<string, number>;
  powers: Record<string, number>;
  chainBonus: number;
  echo: boolean;
}

function expected(d: CardDef, effects: Effect[]): Expect {
  const x: Expect = { dmgTarget: 0, dmgOther: 0, block: 0, draw: 0, energy: 0, heal: 0, st: {}, targetSt: {}, otherSt: {}, powers: {}, chainBonus: 0, echo: false };
  // la carte fait monter la Résonance avant ses effets (1 pour tout Prisme)
  let chain = d.prism ? 1 : 0;
  const add = (o: Record<string, number>, k: string, n: number) => (o[k] = (o[k] ?? 0) + n);
  const walk = (es: Effect[]) => {
    for (const e of es) {
      switch (e.k) {
        case "dmg": {
          const per = e.n + (e.perChain ?? 0) * chain;
          const total = per * (e.hits ?? 1);
          x.dmgTarget += total;
          if (e.all) x.dmgOther += total;
          break;
        }
        case "block": x.block += e.n + (e.perChain ?? 0) * chain; break;
        case "draw": x.draw += e.n; break;
        case "energy": x.energy += e.n; break;
        case "heal": x.heal += e.n; break;
        case "burn": case "frost": case "fragile":
          add(x.targetSt, e.k, e.n);
          if (e.all) add(x.otherSt, e.k, e.n);
          break;
        case "strength": case "thorns": add(x.st, e.k, e.n); break;
        case "chain": x.chainBonus += e.n; chain += e.n; break;
        case "echo": x.echo = true; break;
        case "detonate": break; // Brûlure nulle au départ : 0 dégât
        case "rainbow": x.dmgTarget += e.n * (d.prism ? 1 : 0); break;
        case "ifChain": if (chain >= e.min) walk(e.then); break;
        case "power": add(x.powers, e.id, e.n); break;
      }
    }
  };
  walk(effects);
  return x;
}

function arena(): RunState {
  const run = setup({ enemies: ["golem", "golem"], deck: Array(12).fill("facette") });
  const c = run.combat!;
  for (const e of c.enemies) {
    e.hp = e.maxHp = 500;
    e.block = 0;
  }
  c.player.hp = 20;
  c.player.maxHp = 100;
  return run;
}

const playable = CARDS.filter((d) => !d.unplayable);

describe("cartes : chaque carte fait exactement ce que disent ses données", () => {
  for (const d of playable) {
    for (const up of [false, true]) {
      it(`${d.name}${up ? "+" : ""}`, () => {
        const run = arena();
        const c = run.combat!;
        const card: CardInst = mkCard(run, d.id, up);
        c.hand = [card];
        c.player.energy = 5;
        const [t, o] = c.enemies;
        const effects = effEffects(card);
        const x = expected(d, effects);
        const before = { t: t!.hp, o: o!.hp, hand: c.hand.length, energy: c.player.energy, hp: c.player.hp };
        expect(canPlay(run, card)).toBe(true);
        playCard(run, card.uid, t!.uid);
        expect(before.t - t!.hp, "dégâts cible").toBe(x.dmgTarget);
        expect(before.o - o!.hp, "dégâts autre ennemi").toBe(x.dmgOther);
        expect(c.player.block, "bouclier").toBe(x.block);
        expect(c.hand.length, "pioche").toBe(before.hand - 1 + x.draw);
        expect(c.player.energy, "énergie").toBe(before.energy - effCost(card) + x.energy);
        expect(c.player.hp, "soin").toBe(Math.min(c.player.maxHp, before.hp + x.heal));
        for (const k of ["burn", "frost", "fragile"] as const) {
          expect(t!.st[k], `cible ${k}`).toBe(x.targetSt[k] ?? 0);
          expect(o!.st[k], `autre ${k}`).toBe(x.otherSt[k] ?? 0);
        }
        expect(c.player.st.strength).toBe(x.st.strength ?? 0);
        expect(c.player.st.thorns).toBe(x.st.thorns ?? 0);
        expect(c.player.powers).toEqual(x.powers);
        expect(c.chain.n).toBe((d.prism ? 1 : 0) + x.chainBonus);
        expect(c.echo).toBe(x.echo);
        const gone = d.type === "pouvoir" || effExhaust(card);
        expect(c.exhausted.includes(card)).toBe(gone);
        expect(c.discard.includes(card)).toBe(!gone);
      });
    }
  }

  it("chaque carte a un texte non vide, sans « undefined »", () => {
    for (const d of CARDS)
      for (const up of [false, true]) {
        const t = cardText({ uid: 0, id: d.id, up });
        expect(t.length).toBeGreaterThan(5);
        expect(t).not.toMatch(/undefined|NaN/);
      }
  });

  it("l'amélioration change quelque chose (coût, effets ou Consumée)", () => {
    for (const d of playable) {
      const a = { uid: 0, id: d.id, up: false };
      const b = { uid: 0, id: d.id, up: true };
      const same = effCost(a) === effCost(b) && JSON.stringify(effEffects(a)) === JSON.stringify(effEffects(b)) && effExhaust(a) === effExhaust(b);
      expect(same, d.id).toBe(false);
    }
  });

  it("needsTarget : vrai ssi un effet vise un seul ennemi", () => {
    expect(needsTarget({ uid: 0, id: "etincelle", up: false })).toBe(true);
    expect(needsTarget({ uid: 0, id: "souffle", up: false })).toBe(false);
    expect(needsTarget({ uid: 0, id: "garde_ecume", up: false })).toBe(false);
    expect(needsTarget({ uid: 0, id: "detonation", up: false })).toBe(true);
    expect(needsTarget({ uid: 0, id: "lame_rouge", up: false })).toBe(true);
    expect(needsTarget({ uid: 0, id: "pollen", up: false })).toBe(false);
  });
});

describe("cartes : interactions", () => {
  it("Lame rougeoyante frappe deux fois à Résonance 2+", () => {
    const run = arena();
    const c = run.combat!;
    const t = c.enemies[0]!;
    c.chain = { prism: "braise", n: 1 };
    const card = mkCard(run, "lame_rouge");
    c.hand = [card];
    const hp = t.hp;
    playCard(run, card.uid, t.uid);
    expect(hp - t.hp).toBe(6);
  });
  it("Détonation : 2× la Brûlure (3× améliorée) puis la retire", () => {
    for (const [up, mult] of [[false, 2], [true, 3]] as const) {
      const run = arena();
      const c = run.combat!;
      const t = c.enemies[0]!;
      t.st.burn = 7;
      const card = mkCard(run, "detonation", up);
      c.hand = [card];
      const hp = t.hp;
      playCard(run, card.uid, t.uid);
      expect(hp - t.hp).toBe(7 * mult);
      expect(t.st.burn).toBe(0);
    }
  });
  it("Éclipse profite de la Résonance accumulée", () => {
    const run = arena();
    const c = run.combat!;
    const t = c.enemies[0]!;
    c.chain = { prism: "maree", n: 3 };
    const card = mkCard(run, "eclipse");
    c.hand = [card];
    const hp = t.hp;
    playCard(run, card.uid, t.uid);
    expect(hp - t.hp).toBe(10 + 5 * 4);
  });
  it("la cible par défaut est le premier ennemi vivant", () => {
    const run = arena();
    const c = run.combat!;
    c.enemies[0]!.dead = true;
    const card = mkCard(run, "etincelle");
    c.hand = [card];
    const hp = c.enemies[1]!.hp;
    playCard(run, card.uid, 999);
    expect(hp - c.enemies[1]!.hp).toBe(6);
  });
  it("la main est plafonnée à 10 cartes", () => {
    const run = arena();
    const c = run.combat!;
    c.hand = Array.from({ length: 10 }, () => mkCard(run, "facette"));
    const k = mkCard(run, "kaleidoscope");
    c.hand[0] = k;
    playCard(run, k.uid);
    expect(c.hand.length).toBeLessThanOrEqual(10);
  });
});
