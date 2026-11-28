import { describe, expect, it } from "vitest";
import { botChoose, playFullRun } from "../src/bot/bot";
import { dispatch, isOver, newRun } from "../src/engine/run";
import type { RunState } from "../src/engine/types";

function invariants(run: RunState) {
  expect(run.hp).toBeLessThanOrEqual(run.maxHp);
  expect(run.gold).toBeGreaterThanOrEqual(0);
  const uids = run.deck.map((c) => c.uid);
  expect(new Set(uids).size).toBe(uids.length);
  const c = run.combat;
  if (c) {
    expect(c.player.energy).toBeGreaterThanOrEqual(0);
    expect(c.player.hp).toBeLessThanOrEqual(c.player.maxHp);
    expect(c.hand.length).toBeLessThanOrEqual(10);
    for (const e of c.enemies) expect(e.hp).toBeLessThanOrEqual(e.maxHp);
    const all = [...c.draw, ...c.hand, ...c.discard, ...c.exhausted].map((x) => x.uid);
    expect(new Set(all).size).toBe(all.length);
  }
}

describe("bot : parcours complets", () => {
  it("joue 8 voyages entiers sans erreur ni état invalide", () => {
    for (let s = 1; s <= 8; s++) {
      const r = playFullRun(newRun(s * 1009), 20000, invariants);
      expect(r.result).not.toBe("bloque");
    }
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
