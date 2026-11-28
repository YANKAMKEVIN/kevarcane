import { describe, expect, it } from "vitest";
import { botChoose, playFullRun } from "../src/bot/bot";
import { checkInvariants } from "../src/bot/invariants";
import { dispatch, isOver, newRun } from "../src/engine/run";
import type { RunState } from "../src/engine/types";

function invariants(run: RunState) {
  expect(() => checkInvariants(run)).not.toThrow();
}

describe("bot : parcours complets", () => {
  it("joue 8 voyages entiers sans erreur ni état invalide", () => {
    for (let s = 1; s <= 8; s++) {
      const r = playFullRun(newRun(s * 1009), 20000, invariants);
      expect(r.result).not.toBe("bloque");
    }
  }, 120_000);
  it("gagne une part nette des voyages (seuil de non-régression, mesuré à 80 %)", () => {
    let wins = 0;
    for (let s = 1; s <= 40; s++) if (playFullRun(newRun(s * 1009)).result === "victoire") wins++;
    expect(wins / 40).toBeGreaterThanOrEqual(0.6);
  }, 120_000);
  it("est déterministe", () => {
    const a = playFullRun(newRun(4242));
    const b = playFullRun(newRun(4242));
    expect(a).toEqual(b);
  }, 60_000);
  it("termine le jeu (victoire sur le Souverain) sur une graine connue", () => {
    const run = newRun(WIN_SEED);
    let steps = 0;
    while (!isOver(run) && steps++ < 20000) dispatch(run, botChoose(run));
    expect(run.screen).toBe("victoire");
    expect(run.act).toBe(3);
  }, 60_000);
});

// graine sur laquelle le bot gagne (vérifiée par scripts/simulate.ts)
export const WIN_SEED = 293003;
