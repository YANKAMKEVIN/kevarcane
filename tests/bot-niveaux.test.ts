import { afterEach, describe, expect, it } from "vitest";
import { botChoose, playFullRun, setBotLevel } from "../src/bot/bot";
import { checkInvariants } from "../src/bot/invariants";
import { BOT_LEVELS, LEVEL_NAMES } from "../src/bot/profiles";
import { searchTurn } from "../src/bot/search";
import { dispatch, newRun } from "../src/engine/run";
import { hand, setup } from "./helpers";

afterEach(() => setBotLevel("fort"));

describe("Niveaux du bot", () => {
  it("quatre niveaux, du plus fort au plus faible", () => {
    expect(LEVEL_NAMES).toEqual(["fort", "applique", "intuitif", "distrait"]);
    const budgets = LEVEL_NAMES.map((n) => BOT_LEVELS[n].budget);
    expect([...budgets].sort((a, b) => b - a)).toEqual(budgets);
  });

  for (const lv of ["applique", "intuitif", "distrait"] as const) {
    it(`niveau ${lv} : voyages terminés sans blocage ni invariant violé`, () => {
      setBotLevel(lv);
      for (const seed of [11, 22, 33]) {
        const r = playFullRun(newRun(seed), 20000, checkInvariants);
        expect(r.result).not.toBe("bloque");
      }
    });
  }

  it("un niveau carte par carte joue tout son tour (il ne s'arrête pas après une carte)", () => {
    setBotLevel("intuitif");
    const run = setup({ enemies: ["golem"] });
    hand(run, ["etincelle", "etincelle", "etincelle"], 3);
    let plays = 0;
    for (let a = botChoose(run); a.t === "play" && plays < 10; a = botChoose(run)) {
      dispatch(run, a);
      plays++;
    }
    expect(plays).toBe(3);
  });

  it("la profondeur limite la longueur du plan", () => {
    const run = setup({ enemies: ["golem"] });
    hand(run, ["etincelle", "etincelle", "etincelle"], 3);
    expect(searchTurn(run, BOT_LEVELS.intuitif).plan.length).toBeLessThanOrEqual(1);
    expect(searchTurn(run, BOT_LEVELS.applique).plan.length).toBeLessThanOrEqual(2);
    expect(searchTurn(run).plan.length).toBe(3);
  });

  it("le niveau le plus fort gagne plus que le plus faible (mêmes graines)", () => {
    const wins = (lv: "fort" | "distrait") => {
      setBotLevel(lv);
      let w = 0;
      for (let i = 1; i <= 12; i++) w += playFullRun(newRun(i * 104729)).act;
      return w;
    };
    expect(wins("fort")).toBeGreaterThan(wins("distrait"));
  });
});
