import { cardDef } from "../data/cards";
import { nodeById, reachable } from "../engine/map";
import type { Action, MapNode, RunState } from "../engine/types";
import { RELIC_VALUE, pickValue, removeValue, upgradeValue } from "./ratings";

/** Décisions hors combat : chemin, récompenses, feu de camp, marchand, événements. */

// PV perdus en moyenne par type de salle et par acte (mesurés au balayage).
const COMBAT_COST = { 1: 7, 2: 13, 3: 16 } as const;
const ELITE_COST = { 1: 22, 2: 46, 3: 42 } as const;

interface PathState {
  hp: number;
  gold: number;
}

/** Valeur d'un chemin complet jusqu'au boss, en simulant grossièrement les PV. */
function pathValue(run: RunState, path: MapNode[]): number {
  const s: PathState = { hp: run.hp, gold: run.gold };
  const max = run.maxHp;
  let v = 0;
  for (let i = 0; i < path.length; i++) {
    const n = path[i]!;
    switch (n.type) {
      case "combat": {
        const cost = n.row < 3 ? COMBAT_COST[run.act] * 0.6 : COMBAT_COST[run.act];
        s.hp -= cost;
        s.gold += 16;
        v += 9;
        break;
      }
      case "elite":
        s.hp -= ELITE_COST[run.act];
        s.gold += 33;
        v += 24;
        break;
      case "feu": {
        const heal = Math.round(max * 0.3) + (run.relics.includes("tisane") ? 12 : 0);
        if (s.hp < max * 0.6) s.hp = Math.min(max, s.hp + heal);
        else v += 7;
        break;
      }
      case "marchand":
        v += s.gold >= 150 ? 14 : s.gold >= 75 ? 7 : 1;
        s.gold = Math.max(0, s.gold - 150);
        break;
      case "evenement":
        v += 5;
        break;
      case "tresor":
        v += 20;
        break;
      case "boss":
        break;
    }
    // danger : passer sous un seuil coûte cher ; une mort probable perd le
    // chemin, et si tous y mènent, on choisit celui qui la repousse le plus
    if (s.hp <= 0) return -1e4 + i * 60 + v * 0.1;
    if (s.hp < max * 0.3) v -= (max * 0.3 - s.hp) * 1.2;
  }
  return v + s.hp * 0.9;
}

function bestNode(run: RunState): number {
  const starts = reachable(run.map, run.pos);
  let best = { id: starts[0]!.id, v: -Infinity };
  let explored = 0;
  const walk = (n: MapNode, path: MapNode[], first: number) => {
    if (explored > 20000) return;
    const p = [...path, n];
    if (n.type === "boss" || n.next.length === 0) {
      explored++;
      const v = pathValue(run, p);
      if (v > best.v) best = { id: first, v };
      return;
    }
    for (const id of n.next) walk(nodeById(run.map, id), p, first);
  };
  for (const s of starts) walk(s, [], s.id);
  return best.id;
}

function chooseReward(run: RunState): Action {
  const r = run.reward!;
  if (!r.goldTaken) return { t: "takeGold" };
  if (r.relicChoices) {
    let bi = 0;
    r.relicChoices.forEach((id, i) => {
      if ((RELIC_VALUE[id] ?? 2) > (RELIC_VALUE[r.relicChoices![bi]!] ?? 2)) bi = i;
    });
    return { t: "takeRelic", index: bi };
  }
  if (r.relic) return { t: "takeRelic" };
  if (r.cards) {
    let bi = -1;
    let bv = 0;
    r.cards.forEach((c, i) => {
      const v = pickValue(run, c);
      if (v > bv) [bi, bv] = [i, v];
    });
    return bi >= 0 ? { t: "takeCard", index: bi } : { t: "skipCards" };
  }
  return { t: "leave" };
}

function chooseRest(run: RunState): Action {
  const next = run.pos !== null ? nodeById(run.map, run.pos).next.map((id) => nodeById(run.map, id)) : [];
  const bossNext = next.some((n) => n.type === "boss");
  const heal = Math.round(run.maxHp * 0.3) + (run.relics.includes("tisane") ? 12 : 0);
  const missing = run.maxHp - run.hp;
  const wantHeal = bossNext ? missing >= heal * 0.6 : run.hp < run.maxHp * 0.55;
  let best: { uid: number; v: number } | null = null;
  for (const c of run.deck) {
    const v = upgradeValue(c);
    if (v > 0 && (!best || v > best.v)) best = { uid: c.uid, v };
  }
  if (wantHeal || !best) return { t: "restHeal" };
  return { t: "restUpgrade", uid: best.uid };
}

function chooseShop(run: RunState, legal: Action[]): Action {
  const s = run.shop!;
  let best: { a: Action; v: number } = { a: { t: "leave" }, v: 0 };
  const consider = (a: Action, v: number) => {
    if (v > best.v) best = { a, v };
  };
  for (const a of legal) {
    if (a.t === "buyRelic") consider(a, (RELIC_VALUE[s.relics[a.index]!.id] ?? 2) * 1.6);
    else if (a.t === "removeCard") {
      const card = run.deck.find((c) => c.uid === a.uid)!;
      const rv = removeValue(card);
      if (rv > 0) consider(a, rv + 2);
    } else if (a.t === "buyCard") {
      const it = s.cards[a.index]!;
      const pv = pickValue(run, it.card);
      if (pv > 0.8) consider(a, pv * 2 - it.price / 60);
    }
  }
  return best.a;
}

const EVENT_POLICY: Record<string, (run: RunState, n: number) => number> = {
  oasis: (r) => (r.hp < r.maxHp * 0.65 ? 0 : 1),
  caravane: (r) => (r.hp > r.maxHp * 0.6 ? 0 : 1),
  verrier: (r) => (r.gold >= 40 ? 0 : 1),
  autel: () => 0,
  lucioles: () => 0,
  duelliste: (r) => (r.hp > r.maxHp * 0.8 ? 0 : r.gold >= 50 && r.hp < r.maxHp * 0.5 ? 1 : 2),
  bibliotheque: () => 1,
  forge: (r) => (r.hp > r.maxHp * 0.6 ? 0 : 1),
};

function chooseEvent(run: RunState, legal: Action[]): Action {
  const choices = legal.filter((a): a is Extract<Action, { t: "eventChoice" }> => a.t === "eventChoice");
  if (!choices.length) return { t: "leave" };
  const want = EVENT_POLICY[run.event!.id]?.(run, choices.length) ?? 0;
  return choices.find((a) => a.index === want) ?? choices[choices.length - 1]!;
}

export function chooseOther(run: RunState, legal: Action[]): Action {
  switch (run.screen) {
    case "map":
      return { t: "node", id: bestNode(run) };
    case "reward":
      return chooseReward(run);
    case "feu":
      return chooseRest(run);
    case "shop":
      return chooseShop(run, legal);
    case "evenement":
      return chooseEvent(run, legal);
    case "acte":
      return { t: "nextAct" };
    default:
      return legal[0]!;
  }
}

export { cardDef };
