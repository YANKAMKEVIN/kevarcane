import { cardDef } from "../data/cards";
import { effCost } from "../engine/cards";
import { intentDamage, liveEnemies } from "../engine/combat";
import { nodeById, reachable } from "../engine/map";
import { dispatch, isOver, legalActions } from "../engine/run";
import type { Action, RunState } from "../engine/types";

/**
 * Bot heuristique : sert aux tests (parcours complet), à l'équilibrage
 * et au mode démo. Il ne triche pas : il n'utilise que l'état visible.
 */

/** Évalue un état de combat du point de vue du joueur (plus haut = mieux). */
export function evalCombat(run: RunState): number {
  const c = run.combat;
  if (!c) return run.screen === "defaite" ? -1e6 : 1e6;
  if (c.outcome === "win") return 1e6 + c.player.hp * 10;
  if (c.outcome === "lose") return -1e6;
  const p = c.player;
  let incoming = 0;
  let v = 0;
  for (const e of liveEnemies(c)) {
    const i = intentDamage(run, e);
    if (i) incoming += i.per * i.hits;
    v -= e.hp + e.block * 0.5;
    v += e.st.burn * 1.6 + e.st.fragile * 2 + e.st.frost * 1.5 - e.st.strength * 3;
    v -= 12; // chaque ennemi vivant pèse
  }
  const taken = Math.max(0, incoming - p.block);
  v -= taken * (p.hp - taken <= 0 ? 50 : 1.7);
  v += Math.min(p.block, incoming) * 0.1;
  v += p.hp * 1.2 + p.st.strength * 5 + p.st.thorns * 2;
  for (const n of Object.values(p.powers)) v += (n ?? 0) * 9;
  v += c.hand.length * 0.5;
  return v;
}

const SEARCH_BUDGET = 1500;

function candidatePlays(run: RunState): Extract<Action, { t: "play" }>[] {
  const c = run.combat!;
  const live = liveEnemies(c);
  // cibles candidates : la plus faible et la plus menaçante
  const weakest = [...live].sort((a, b) => a.hp + a.block - (b.hp + b.block))[0];
  const scariest = [...live].sort((a, b) => (intentDamage(run, b)?.per ?? 0) * (intentDamage(run, b)?.hits ?? 0) - (intentDamage(run, a)?.per ?? 0) * (intentDamage(run, a)?.hits ?? 0))[0];
  const targets = [...new Set([weakest?.uid, scariest?.uid].filter((x): x is number => x !== undefined))];
  const out: Extract<Action, { t: "play" }>[] = [];
  const seen = new Set<string>();
  for (const card of c.hand) {
    if (cardDef(card.id).unplayable || effCost(card) > c.player.energy) continue;
    for (const t of targets) {
      const key = `${card.id}:${card.up}:${t}`;
      if (seen.has(key)) continue;
      seen.add(key);
      out.push({ t: "play", uid: card.uid, target: t });
    }
  }
  return out;
}

/** Recherche en profondeur des séquences de cartes du tour (budget borné). */
function searchTurn(run: RunState): { score: number; plan: Action[] } {
  let budget = SEARCH_BUDGET;
  let best = { score: evalCombat(run), plan: [] as Action[] };
  const dfs = (state: RunState, plan: Action[]) => {
    if (budget-- <= 0 || !state.combat || state.combat.outcome) return;
    for (const a of candidatePlays(state)) {
      const sim = structuredClone(state);
      dispatch(sim, a);
      const p2 = [...plan, a];
      const sc = evalCombat(sim);
      if (sc > best.score + 0.01) best = { score: sc, plan: p2 };
      if (sim.combat && !sim.combat.outcome) dfs(sim, p2);
      if (budget <= 0) return;
    }
  };
  dfs(run, []);
  return best;
}

let cachedPlan: { key: string; plan: Action[] } | null = null;

function planKey(run: RunState): string {
  const c = run.combat!;
  return `${run.seed}:${run.stats.floors}:${c.turn}:${c.hand.map((h) => h.uid).join(",")}:${c.player.energy}`;
}

function chooseCombat(run: RunState, legal: Action[]): Action {
  if (!legal.some((a) => a.t === "play")) return { t: "endTurn" };
  if (cachedPlan && cachedPlan.key === planKey(run) && cachedPlan.plan.length) {
    const a = cachedPlan.plan.shift()!;
    const sim = structuredClone(run);
    try {
      dispatch(sim, a);
      cachedPlan.key = planKey(sim.combat ? sim : run);
      return a;
    } catch {
      cachedPlan = null;
    }
  }
  const { plan } = searchTurn(run);
  if (!plan.length) return { t: "endTurn" };
  const first = plan.shift()!;
  const sim = structuredClone(run);
  dispatch(sim, first);
  cachedPlan = sim.combat ? { key: planKey(sim), plan } : null;
  return first;
}

function cardPickValue(id: string): number {
  const d = cardDef(id);
  const r = { base: 0, commune: 1, rare: 2, legendaire: 3, fardeau: -5 }[d.rarity];
  return r + (d.type === "pouvoir" ? 0.5 : 0);
}

function chooseOther(run: RunState, legal: Action[]): Action {
  switch (run.screen) {
    case "map": {
      const opts = reachable(run.map, run.pos);
      const lowHp = run.hp < run.maxHp * 0.45;
      const pref = (t: string) =>
        ({ feu: lowHp ? 10 : 2, elite: lowHp ? -5 : 4, marchand: run.gold > 150 ? 6 : 1, tresor: 8, evenement: 3, combat: 3, boss: 0 })[t] ?? 0;
      const best = [...opts].sort((a, b) => pref(b.type) - pref(a.type))[0]!;
      return { t: "node", id: best.id };
    }
    case "reward": {
      const r = run.reward!;
      if (!r.goldTaken) return { t: "takeGold" };
      if (r.relicChoices || r.relic) return { t: "takeRelic", index: 0 };
      if (r.cards) {
        let bi = -1;
        let bv = 0.9;
        r.cards.forEach((c, i) => {
          const v = cardPickValue(c.id) + (c.up ? 0.3 : 0);
          if (v > bv) {
            bv = v;
            bi = i;
          }
        });
        return bi >= 0 && run.deck.length < 26 ? { t: "takeCard", index: bi } : { t: "skipCards" };
      }
      return { t: "leave" };
    }
    case "feu": {
      if (run.hp < run.maxHp * 0.6) return { t: "restHeal" };
      const up = legal.find((a) => a.t === "restUpgrade" && cardDef(run.deck.find((c) => c.uid === a.uid)!.id).rarity !== "base");
      return up ?? legal.find((a) => a.t === "restUpgrade") ?? { t: "restHeal" };
    }
    case "shop": {
      const relic = legal.find((a) => a.t === "buyRelic");
      if (relic) return relic;
      const rem = legal.find((a) => a.t === "removeCard" && ["felure", "cendre_froide", "etincelle", "garde_ecume"].includes(run.deck.find((c) => c.uid === a.uid)!.id));
      if (rem) return rem;
      const card = legal.find((a) => a.t === "buyCard" && cardPickValue(run.shop!.cards[a.index]!.card.id) >= 2);
      return card ?? { t: "leave" };
    }
    case "evenement": {
      const choices = legal.filter((a) => a.t === "eventChoice");
      if (!choices.length) return { t: "leave" };
      return choices[0]!;
    }
    case "tresor":
      return legal[0]!;
    case "acte":
      return { t: "nextAct" };
    default:
      return legal[0]!;
  }
}

export function botChoose(run: RunState): Action {
  const legal = legalActions(run);
  if (!legal.length) throw new Error(`Aucune action légale sur l'écran ${run.screen}`);
  return run.screen === "combat" ? chooseCombat(run, legal) : chooseOther(run, legal);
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
  void nodeById;
  return {
    result: run.screen === "victoire" ? "victoire" : run.screen === "defaite" ? "defaite" : "bloque",
    act: run.act,
    floors: run.stats.floors,
    steps,
    maxChain: run.stats.maxChain,
    fusions: run.stats.fusions,
  };
}
