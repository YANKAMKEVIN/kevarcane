import { describe, expect, it } from "vitest";
import { RUN_LOSE_TITLE, RUN_WIN_TITLE, WIN_TITLES, nextGoal, performanceLine, winTitle } from "../src/engine/praise";
import { newRun } from "../src/engine/run";

describe("mots de victoire et d'échec", () => {
  it("6 à 8 titres de victoire, tous différents, qui changent d'un combat à l'autre", () => {
    expect(WIN_TITLES.length).toBeGreaterThanOrEqual(6);
    expect(WIN_TITLES.length).toBeLessThanOrEqual(8);
    expect(new Set(WIN_TITLES).size).toBe(WIN_TITLES.length);
    const run = newRun(5);
    const seen = new Set<string>();
    for (let f = 1; f <= 16; f++) {
      run.stats.floors = f;
      run.stats.kills = f + 1;
      seen.add(winTitle(run));
    }
    expect(seen.size).toBeGreaterThanOrEqual(6);
    for (const t of seen) expect(WIN_TITLES).toContain(t);
    expect(RUN_WIN_TITLE).not.toBe(RUN_LOSE_TITLE);
  });

  it("la victoire nomme ce qui a été fait", () => {
    const run = newRun(9);
    run.screen = "victoire";
    Object.assign(run.stats, { floors: 45, kills: 1, fusions: 7, maxChain: 6 });
    expect(performanceLine(run, { actName: "La Citadelle d'Éclipse" })).toBe("Trois contrées en 45 étapes : 1 ennemi vaincu, 7 Fusions, Résonance 6 au plus fort.");
    Object.assign(run.stats, { floors: 1, kills: 2, fusions: 1 });
    expect(performanceLine(run, { actName: "" })).toContain("1 étape : 2 ennemis vaincus, 1 Fusion,");
  });

  it("l'échec dit pourquoi, et face à qui", () => {
    const run = newRun(9);
    run.screen = "defaite";
    run.stats.floors = 4;
    const act = "Les Dunes d'Opale";
    expect(performanceLine(run, { actName: act, foes: ["Scarabée d'opale"] })).toBe("Tes PV sont tombés à zéro face à Scarabée d'opale, à l'étape 4 de Les Dunes d'Opale.");
    expect(performanceLine(run, { actName: act, foes: ["A", "B", "C"] })).toContain("face à A, B et C,");
    expect(performanceLine(run, { actName: act, foes: [] })).toContain("en plein combat");
    expect(performanceLine(run, { actName: act })).toContain("en plein combat");
    expect(performanceLine(run, { actName: act, abandoned: true })).toBe("Voyage abandonné à l'étape 4, dans Les Dunes d'Opale.");
    run.stats.floors = 0;
    expect(performanceLine(run, { actName: act, abandoned: true })).toBe("Voyage abandonné avant la première étape, dans Les Dunes d'Opale.");
  });

  it("ce qui attend la joueuse : record, contrée suivante ou points à gagner", () => {
    expect(nextGoal(320, { bestScore: 0, bestAct: 1 }, 1, false, "La Sylve de Verre")).toBe("Premier record : 320 points. À battre au prochain voyage.");
    expect(nextGoal(0, { bestScore: 0, bestAct: 1 }, 1, false)).toBe("Ton premier record t'attend au prochain voyage.");
    expect(nextGoal(900, { bestScore: 500, bestAct: 2 }, 2, false)).toBe("Nouveau record : 900 points (l'ancien : 500).");
    expect(nextGoal(400, { bestScore: 500, bestAct: 2 }, 2, false, "La Citadelle d'Éclipse")).toBe("Prochain cap : La Citadelle d'Éclipse. Record à battre : 500 points.");
    expect(nextGoal(400, { bestScore: 500, bestAct: 3 }, 2, false, "La Citadelle d'Éclipse")).toBe("Encore 101 points pour battre ton record (500).");
    expect(nextGoal(1500, { bestScore: 2000, bestAct: 3 }, 3, true)).toBe("Encore 501 points pour battre ton record (2000).");
  });
});
