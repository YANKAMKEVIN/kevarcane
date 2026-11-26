import { startCombat } from "../src/engine/combat";
import { mkCard, newRun } from "../src/engine/run";
import type { RunState } from "../src/engine/types";

/** Voyage de test avec un deck et des ennemis imposés, main contrôlée. */
export function setup(opts: { deck?: string[]; enemies?: string[]; relics?: string[]; seed?: number } = {}): RunState {
  const run = newRun(opts.seed ?? 42);
  if (opts.deck) run.deck = opts.deck.map((id) => mkCard(run, id));
  if (opts.relics) run.relics = opts.relics;
  startCombat(run, "normal", opts.enemies ?? ["golem"]);
  return run;
}

/** Remplace la main par les cartes données (dans l'ordre) et fixe l'énergie. */
export function hand(run: RunState, ids: string[], energy = 10) {
  const c = run.combat!;
  c.hand = ids.map((id) => mkCard(run, id));
  c.player.energy = energy;
  return [...c.hand];
}
