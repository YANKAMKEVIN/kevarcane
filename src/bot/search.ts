import { cardDef } from "../data/cards";
import { effCost, needsTarget } from "../engine/cards";
import { endTurn, liveEnemies, playCard } from "../engine/combat";
import type { Action, RunState } from "../engine/types";
import { evalPosition } from "./evaluate";
import { hiddenInfoClone, simClone } from "./sim";

/**
 * Recherche des séquences de cartes du tour. Chaque fin de séquence est
 * évaluée après un tour ennemi simulé (aléa privé : les intentions aléatoires
 * et la pioche suivante sont tirées au hasard, pas lues dans le futur).
 */

export const SEARCH_BUDGET = 900;

/** Réglages de la recherche ; les niveaux du bot (`profiles.ts`) les font varier. */
export interface SearchOptions {
  /** Nombre maximal de positions examinées pour le tour. */
  budget: number;
  /** Longueur maximale d'une suite de cartes envisagée d'un coup (1 = carte par carte). */
  depth: number;
  /** Simule le tour ennemi pour noter une fin de tour (sinon : ignore les coups à venir). */
  lookahead: boolean;
}

export const STRONG: SearchOptions = { budget: SEARCH_BUDGET, depth: 99, lookahead: true };

type Play = Extract<Action, { t: "play" }>;

function candidatePlays(run: RunState): Play[] {
  const c = run.combat!;
  const live = liveEnemies(c);
  const out: Play[] = [];
  const seen = new Set<string>();
  for (const card of c.hand) {
    const d = cardDef(card.id);
    if (d.unplayable || effCost(card) > c.player.energy) continue;
    const key = `${card.id}${card.up ? "+" : ""}`;
    if (seen.has(key)) continue;
    seen.add(key);
    if (needsTarget(card) && live.length > 1) for (const e of live) out.push({ t: "play", uid: card.uid, target: e.uid });
    else out.push({ t: "play", uid: card.uid, target: live[0]?.uid });
  }
  return out;
}

/** Identifie une position réelle : un plan reste valable tant qu'elle est celle prévue. */
export function planKey(run: RunState): string {
  const c = run.combat!;
  if (c.outcome) return "fin";
  return `${run.seed}:${run.stats.floors}:${c.turn}:${c.player.energy}:${c.hand.map((h) => h.uid).join(",")}:${c.enemies.map((e) => e.hp).join(",")}`;
}

function stateKey(run: RunState): string {
  const c = run.combat!;
  const p = c.player;
  const hand = c.hand.map((h) => h.id + (h.up ? "+" : "")).sort().join(",");
  const en = c.enemies.map((e) => `${e.hp}/${e.block}/${e.st.burn}/${e.st.frost}/${e.st.fragile}/${e.st.strength}`).join(";");
  const pw = Object.entries(p.powers).map(([k, n]) => k + n).join("");
  return `${hand}|${p.energy}|${p.hp}/${p.block}/${p.st.strength}/${p.st.thorns}|${en}|${c.chain.prism}${c.chain.n}|${c.prismsThisTurn.join("")}|${c.echo}|${c.attacksThisTurn}|${pw}|${c.draw.length}`;
}

/** Valeur d'une fin de tour à partir de cet état. */
function leafValue(state: RunState, root: RunState, lookahead = true): number {
  const c = state.combat!;
  if (c.outcome || !lookahead) return evalPosition(state, root);
  const sim = simClone(state, { ...state.rng });
  endTurn(sim);
  return evalPosition(sim, root);
}

export interface TurnPlan {
  score: number;
  plan: Play[];
  /** État attendu après chaque action (pour savoir si le plan tient encore). */
  keys: string[];
}

export function searchTurn(run: RunState, opts: Partial<SearchOptions> = {}): TurnPlan {
  const { budget, depth, lookahead } = { ...STRONG, ...opts };
  const root = hiddenInfoClone(run);
  let left = budget;
  let best: TurnPlan = { score: leafValue(root, root, lookahead), plan: [], keys: [] };
  const seen = new Set<string>();
  const dfs = (state: RunState, plan: Play[], keys: string[]) => {
    for (const a of candidatePlays(state)) {
      if (left <= 0) return;
      const sim = simClone(state, { ...state.rng });
      playCard(sim, a.uid, a.target);
      const key = stateKey(sim);
      if (seen.has(key)) continue;
      seen.add(key);
      left--;
      const p2 = [...plan, a];
      const k2 = [...keys, planKey(sim)];
      const sc = leafValue(sim, root, lookahead);
      if (sc > best.score + 1e-6) best = { score: sc, plan: p2, keys: k2 };
      if (!sim.combat!.outcome && p2.length < depth) dfs(sim, p2, k2);
    }
  };
  dfs(root, [], []);
  return best;
}
