import { describe, expect, it } from "vitest";
import { GUIDE_TIPS, guideActive, guideStep } from "../src/engine/guide";
import { reachable } from "../src/engine/map";
import { dispatch, newRun } from "../src/engine/run";
import { hand, setup } from "./helpers";

describe("guide du premier voyage", () => {
  it("ne vise que le tout premier voyage, tant qu'aucune carte n'a été jouée", () => {
    expect(guideActive({ runs: 0 })).toBe(true);
    expect(guideActive({ runs: 1 })).toBe(true);
    expect(guideActive({ runs: 1, tutorialDone: false })).toBe(true);
    expect(guideActive({ runs: 1, tutorialDone: true })).toBe(false);
    // ancienne sauvegarde sans le drapeau : une joueuse qui a déjà voyagé n'est plus guidée
    expect(guideActive({ runs: 4 })).toBe(false);
  });

  it("rien à montrer sans voyage", () => {
    expect(guideStep(null)).toBeNull();
  });

  it("sur la carte : désigne un combat de départ, puis plus rien une fois parti", () => {
    const run = newRun(7);
    const step = guideStep(run)!;
    expect(step.kind).toBe("node");
    expect(step.tip).toBe(GUIDE_TIPS.node);
    const node = run.map.nodes.find((n) => step.kind === "node" && n.id === step.id)!;
    expect(reachable(run.map, null)).toContain(node);
    expect(node.type).toBe("combat");
    // sans combat au départ, la première salle accessible
    for (const n of reachable(run.map, null)) n.type = "feu";
    const fallback = guideStep(run)!;
    expect(fallback.kind === "node" && fallback.id).toBe(reachable(run.map, null)[0]!.id);
    for (const n of run.map.nodes) n.next = [];
    run.map.nodes.filter((n) => n.row === 0).forEach((n) => (n.type = "boss"));
    run.pos = run.map.nodes[0]!.id;
    expect(guideStep(run)).toBeNull();
  });

  it("aucune salle de départ : pas de main", () => {
    const run = newRun(8);
    run.map.nodes = run.map.nodes.filter((n) => n.row !== 0);
    expect(guideStep(run)).toBeNull();
  });

  it("en combat : une attaque jouable d'abord, sinon la première carte jouable", () => {
    const run = setup({ enemies: ["scarabee"] });
    const [sort, attaque] = hand(run, ["cendres", "etincelle"]);
    expect(guideStep(run)).toEqual({ kind: "card", uid: attaque!.uid, tip: GUIDE_TIPS.card });
    hand(run, ["cendres", "felure"]);
    expect(guideStep(run)).toMatchObject({ kind: "card", uid: run.combat!.hand[0]!.uid });
    expect(sort).toBeDefined();
    hand(run, ["felure"]);
    expect(guideStep(run)).toBeNull();
  });

  it("avec plusieurs ennemis, la carte choisie mène la main sur la cible", () => {
    const run = setup({ enemies: ["nomade", "nomade"] });
    const [atk] = hand(run, ["etincelle"]);
    expect(guideStep(run, atk!.uid)).toEqual({ kind: "enemy", uid: run.combat!.enemies[0]!.uid, tip: GUIDE_TIPS.enemy });
    // une seule cible : on retouche la carte pour la jouer
    run.combat!.enemies[0]!.dead = true;
    expect(guideStep(run, atk!.uid)).toMatchObject({ kind: "card", uid: atk!.uid });
  });

  it("s'efface après le premier tour ou plus loin dans le voyage", () => {
    const run = setup({ enemies: ["scarabee"] });
    hand(run, ["etincelle"]);
    run.combat!.turn = 2;
    expect(guideStep(run)).toBeNull();
    run.combat!.turn = 1;
    run.stats.floors = 3;
    expect(guideStep(run)).toBeNull();
    run.stats.floors = 1;
    run.screen = "reward";
    expect(guideStep(run)).toBeNull();
  });

  it("le vrai premier voyage : la carte désignée se joue", () => {
    const run = newRun(101);
    const node = guideStep(run)!;
    if (node.kind !== "node") throw new Error("combat attendu");
    dispatch(run, { t: "node", id: node.id });
    const step = guideStep(run)!;
    expect(step.kind).toBe("card");
    const energy = run.combat!.player.energy;
    const live = run.combat!.enemies.filter((e) => !e.dead);
    dispatch(run, { t: "play", uid: step.kind === "card" ? step.uid : -1, target: live[0]!.uid });
    expect(run.combat!.player.energy).toBeLessThan(energy);
  });
});
