import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { buildFixtures, serialize } from "../natif/outils/fixtures";

/**
 * La version native (Kotlin Multiplatform) se teste contre natif/spec/*.json.
 * Si les règles, les données ou la sauvegarde du jeu web changent, ce test échoue tant que
 * les fixtures n'ont pas été régénérées (npm run natif:fixtures) : la CI native suit alors.
 */
describe("fixtures de conformité de la version native", () => {
  const built = buildFixtures();
  for (const [name, data] of Object.entries(built)) {
    it(`natif/spec/${name}.json est à jour`, () => {
      const onDisk = readFileSync(new URL(`../natif/spec/${name}.json`, import.meta.url), "utf8");
      expect(onDisk === serialize(data)).toBe(true);
    });
  }

  it("couvre des voyages gagnés, des défaites, des actions refusées et chaque écran", () => {
    const runs = built.voyages as { final: { screen: string }; steps: { x?: boolean }[] }[];
    const ends = new Set(runs.map((r) => r.final.screen));
    expect(ends.has("victoire")).toBe(true);
    expect(ends.has("defaite")).toBe(true);
    const steps = runs.flatMap((r) => r.steps);
    expect(steps.length).toBeGreaterThan(4000);
    expect(steps.some((s) => s.x)).toBe(true);
  });
});
