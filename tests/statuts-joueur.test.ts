import { describe, expect, it } from "vitest";
import { endTurn, playCard } from "../src/engine/combat";
import { dispatch, newRun } from "../src/engine/run";
import { hand, setup } from "./helpers";

const E = (run: ReturnType<typeof setup>) => run.combat!.enemies[0]!;

/** Corrections de bugs : chaque test échouait avant la correction. */
describe("malus subis par le joueur", () => {
  it("Givre : les cartes du joueur infligent 25 % de dégâts en moins", () => {
    const run = setup({ enemies: ["golem"] });
    E(run).block = 0;
    run.combat!.player.st.frost = 1;
    const [c] = hand(run, ["fouet_ronce"]);
    const hp = E(run).hp;
    playCard(run, c!.uid, E(run).uid);
    expect(hp - E(run).hp).toBe(Math.floor(7 * 0.75));
  });

  it("Givre réduit aussi Détonation et Arc-en-ciel", () => {
    const run = setup({ enemies: ["golem"] });
    E(run).block = 0;
    E(run).st.burn = 10;
    run.combat!.player.st.frost = 2;
    const [d] = hand(run, ["detonation"]);
    const hp = E(run).hp;
    playCard(run, d!.uid, E(run).uid);
    expect(hp - E(run).hp).toBe(Math.floor(20 * 0.75));
    const [a] = hand(run, ["arc_en_ciel"]);
    const hp2 = E(run).hp;
    playCard(run, a!.uid, E(run).uid);
    // un seul Prisme (Éclat) joué ce tour après Braise : 2 Prismes
    expect(hp2 - E(run).hp).toBe(Math.floor(6 * 2 * 0.75));
  });

  it("une Fragilité infligée par un ennemi s'applique à son attaque suivante", () => {
    const run = setup({ enemies: ["sentinelle"] });
    const p = run.combat!.player;
    p.hp = p.maxHp = 200;
    E(run).moveId = "regard"; // 7 dégâts + 1 Fragilité
    hand(run, []);
    endTurn(run);
    expect(p.st.fragile).toBe(1);
    expect(E(run).moveId).toBe("rayon"); // 15 dégâts
    const hp = p.hp;
    hand(run, []);
    endTurn(run);
    expect(hp - p.hp).toBe(Math.floor(15 * 1.5));
    expect(p.st.fragile).toBe(0);
  });

  it("un Givre infligé par un ennemi affaiblit le tour suivant du joueur, puis s'use", () => {
    const run = setup({ enemies: ["nomade"] });
    E(run).moveId = "sable"; // 4 dégâts + 1 Givre
    hand(run, []);
    endTurn(run);
    expect(run.combat!.player.st.frost).toBe(1);
    hand(run, []);
    endTurn(run);
    expect(run.combat!.player.st.frost).toBe(0);
  });

  it("les malus durables décroissent d'un par tour", () => {
    const run = setup({ enemies: ["golem"] });
    const p = run.combat!.player;
    p.st.frost = 3;
    p.st.fragile = 2;
    E(run).moveId = "fortifier";
    hand(run, []);
    endTurn(run);
    expect(p.st.frost).toBe(2);
    expect(p.st.fragile).toBe(1);
  });
});

describe("phase 2 des boss", () => {
  for (const [boss, first] of [["reine_mirage", "solaire"], ["arbre_prisme", "prismes"], ["souverain", "nuit"]] as const) {
    it(`${boss} : la phase 2 commence par le premier coup de son cycle (${first})`, () => {
      const run = setup({ enemies: [boss] });
      const e = E(run);
      run.combat!.player.hp = run.combat!.player.maxHp = 999;
      e.block = 0;
      e.hp = Math.floor(e.maxHp * 0.5) + 2;
      const [c] = hand(run, ["etincelle"]);
      playCard(run, c!.uid, e.uid);
      expect(e.phase).toBe(2);
      hand(run, []);
      endTurn(run);
      expect(e.moveId).toBe(first);
    });
  }
});

describe("événement à combat", () => {
  it("l'événement est refermé quand il déclenche un combat", () => {
    const run = newRun(5);
    run.screen = "evenement";
    run.event = { id: "duelliste", resolved: null };
    dispatch(run, { t: "eventChoice", index: 0 });
    expect(run.screen).toBe("combat");
    expect(run.event).toBeNull();
    expect(run.combat!.kind).toBe("elite");
  });
});
