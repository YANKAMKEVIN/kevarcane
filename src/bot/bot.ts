import { dispatch, isOver, legalActions } from "../engine/run";
import type { Action, RunState } from "../engine/types";
import { BOT_LEVELS, type BotLevel } from "./profiles";
import { planKey, searchTurn, STRONG, type SearchOptions } from "./search";
import { chooseOther } from "./strategy";

/**
 * Bot : sert aux tests (parcours complet), à l'équilibrage et au mode démo.
 * Il ne triche pas : il ne lit que l'état visible (sa pioche est remélangée
 * dans ses simulations, les intentions aléatoires sont tirées avec un aléa
 * privé). Combat : `search.ts` ; le reste : `strategy.ts`.
 */

export { evalPosition } from "./evaluate";

let cached: { plan: Action[]; keys: string[] } | null = null;
let level: SearchOptions = BOT_LEVELS.fort;

/** Change le niveau de jeu en combat (par défaut : « fort »). */
export function setBotLevel(name: BotLevel): void {
  level = BOT_LEVELS[name];
  cached = null;
}

function chooseCombat(run: RunState, legal: Action[]): Action {
  if (!legal.some((a) => a.t === "play")) return { t: "endTurn" };
  // le plan tient tant que la position réelle est celle prévue (même pioche, mêmes PV)
  if (cached && cached.keys[0] === planKey(run)) {
    cached.keys.shift();
    const a = cached.plan.shift();
    if (!a) cached = null;
    // plan du tour entier épuisé : fin du tour ; plan partiel (niveaux plus faibles) : on cherche la suite
    if (a || level.depth >= STRONG.depth) return a ?? { t: "endTurn" };
  }
  const { plan, keys } = searchTurn(run, level);
  cached = null;
  if (!plan.length) return { t: "endTurn" };
  const first = plan.shift()!;
  cached = { plan, keys };
  return first;
}

export function botChoose(run: RunState): Action {
  const legal = legalActions(run);
  if (!legal.length) throw new Error(`Aucune action légale sur l'écran ${run.screen}`);
  if (run.screen !== "combat") {
    cached = null;
    return chooseOther(run, legal);
  }
  return chooseCombat(run, legal);
}

export interface BotResult {
  result: "victoire" | "defaite" | "bloque";
  act: number;
  floors: number;
  steps: number;
  maxChain: number;
  fusions: number;
}

/** Joue un voyage entier. `onStep` permet aux tests de vérifier des invariants. */
export function playFullRun(run: RunState, maxSteps = 20000, onStep?: (r: RunState) => void): BotResult {
  let steps = 0;
  while (!isOver(run) && steps < maxSteps) {
    dispatch(run, botChoose(run));
    onStep?.(run);
    steps++;
  }
  return {
    result: run.screen === "victoire" ? "victoire" : run.screen === "defaite" ? "defaite" : "bloque",
    act: run.act,
    floors: run.stats.floors,
    steps,
    maxChain: run.stats.maxChain,
    fusions: run.stats.fusions,
  };
}
