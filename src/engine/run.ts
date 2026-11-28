import { CARDS, STARTER_DECK } from "../data/cards";
import { ENCOUNTERS } from "../data/enemies";
import { EVENTS, eventDef } from "../data/events";
import { RELICS } from "../data/relics";
import { canUpgrade, effCost } from "./cards";
import { canPlay, endTurn, has, playCard, startCombat } from "./combat";
import { applyRunEffects, buildShop, cardChoices, gainGold, gainRelic, mkCard, randomRelic } from "./loot";
import { generateMap, nodeById, reachable } from "./map";
import { createRng, int, pick } from "./rng";
import type { Action, GameEvent, RunState } from "./types";

export { isOver, legalActions, score } from "./legal";
export { mkCard, priceMult, randomCardId, randomRelic } from "./loot";

export const START_HP = 75;
export const START_GOLD = 99;

export function newRun(seed: number): RunState {
  const rng = createRng(seed);
  const run: RunState = {
    seed,
    rng,
    act: 1,
    map: generateMap(rng),
    pos: null,
    visited: [],
    hp: START_HP,
    maxHp: START_HP,
    gold: START_GOLD,
    deck: [],
    relics: ["lanterne"],
    screen: "map",
    combat: null,
    reward: null,
    shop: null,
    event: null,
    treasure: null,
    nextUid: 1,
    flags: { plumeUsed: false, seenEvents: [] },
    stats: { floors: 0, kills: 0, fusions: 0, maxChain: 0, damageDealt: 0, goldEarned: 0, turns: 0 },
  };
  for (const id of STARTER_DECK) run.deck.push(mkCard(run, id));
  return run;
}

// ───────────────────────── Navigation ─────────────────────────

function enterNode(run: RunState, id: number): GameEvent[] {
  const node = nodeById(run.map, id);
  run.pos = id;
  run.visited.push(id);
  run.stats.floors++;
  const enc = ENCOUNTERS[run.act];
  switch (node.type) {
    case "combat": {
      const group = node.row < 3 ? pick(run.rng, enc.easy) : pick(run.rng, enc.normal);
      return startCombat(run, "normal", group);
    }
    case "elite":
      return startCombat(run, "elite", pick(run.rng, enc.elite));
    case "boss":
      return startCombat(run, "boss", enc.boss);
    case "feu":
      run.screen = "feu";
      return [];
    case "marchand":
      run.shop = buildShop(run);
      run.screen = "shop";
      return [];
    case "tresor": {
      const r = randomRelic(run);
      run.treasure = { relic: r ?? "", taken: false };
      if (!r) gainGold(run, 75);
      run.screen = "tresor";
      return [];
    }
    case "evenement": {
      let pool = EVENTS.filter((e) => !run.flags.seenEvents.includes(e.id));
      if (!pool.length) pool = [...EVENTS];
      const ev = pick(run.rng, pool);
      run.flags.seenEvents.push(ev.id);
      run.event = { id: ev.id, resolved: null };
      run.screen = "evenement";
      return [];
    }
  }
}

function afterCombat(run: RunState) {
  const c = run.combat;
  if (!c || !c.outcome) return;
  if (c.outcome === "lose") {
    run.hp = 0;
    run.screen = "defaite";
    run.combat = null;
    return;
  }
  run.hp = Math.max(1, c.player.hp);
  if (has(run, "graine")) run.hp = Math.min(run.maxHp, run.hp + 5);
  const kind = c.kind;
  const gold =
    kind === "boss" ? int(run.rng, 90, 110) : kind === "elite" ? int(run.rng, 28, 38) + (has(run, "carte_ciel") ? 25 : 0) : int(run.rng, 12, 20);
  run.reward = {
    gold,
    goldTaken: false,
    cards: cardChoices(run, kind),
    relic: kind === "elite" ? randomRelic(run) : null,
    relicChoices: null,
  };
  if (kind === "boss") {
    const choices: string[] = [];
    for (let i = 0; i < 3; i++) {
      const pool = RELICS.filter((r) => (r.rarity === "boss" || r.rarity === "rare") && !run.relics.includes(r.id) && !choices.includes(r.id));
      if (pool.length) choices.push(pick(run.rng, pool).id);
    }
    run.reward.relicChoices = choices.length ? choices : null;
  }
  run.combat = null;
  run.screen = "reward";
}

function leaveReward(run: RunState) {
  const node = run.pos !== null ? nodeById(run.map, run.pos) : null;
  run.reward = null;
  if (node?.type === "boss") run.screen = run.act === 3 ? "victoire" : "acte";
  else run.screen = "map";
}

// ───────────────────────── Dispatch ─────────────────────────

export class IllegalAction extends Error {}

function fail(msg: string): never {
  throw new IllegalAction(msg);
}

type Handler = (run: RunState, a: Action) => GameEvent[];

function onMap(run: RunState, a: Action): GameEvent[] {
  if (a.t !== "node") fail(`Action ${a.t} impossible sur la carte`);
  if (!reachable(run.map, run.pos).some((n) => n.id === a.id)) fail(`Nœud ${a.id} inaccessible`);
  return enterNode(run, a.id);
}

function onCombat(run: RunState, a: Action): GameEvent[] {
  let ev: GameEvent[];
  if (a.t === "play") {
    const c = run.combat;
    const card = c?.hand.find((h) => h.uid === a.uid);
    if (!c || !card || !canPlay(run, card)) fail("Carte injouable");
    ev = playCard(run, a.uid, a.target);
  } else if (a.t === "endTurn") ev = endTurn(run);
  else fail(`Action ${a.t} impossible en combat`);
  if (run.combat?.outcome) afterCombat(run);
  return ev;
}

function onReward(run: RunState, a: Action): GameEvent[] {
  const r = run.reward;
  if (!r) fail("Pas de récompense");
  switch (a.t) {
    case "takeGold":
      if (r.goldTaken) fail("Or déjà pris");
      r.goldTaken = true;
      gainGold(run, r.gold);
      break;
    case "takeCard": {
      const c = r.cards?.[a.index];
      if (!c) fail("Carte absente");
      run.deck.push(c);
      r.cards = null;
      break;
    }
    case "skipCards":
      r.cards = null;
      break;
    case "takeRelic":
      if (r.relicChoices) {
        const id = r.relicChoices[a.index ?? 0];
        if (!id) fail("Talisman absent");
        gainRelic(run, id);
        r.relicChoices = null;
      } else if (r.relic) {
        gainRelic(run, r.relic);
        r.relic = null;
      } else fail("Pas de talisman");
      break;
    case "leave":
      if (!r.goldTaken) gainGold(run, r.gold);
      leaveReward(run);
      break;
    default:
      fail(`Action ${a.t} impossible`);
  }
  return [];
}

function onRest(run: RunState, a: Action): GameEvent[] {
  if (a.t === "restHeal") {
    const amt = Math.round(run.maxHp * 0.3) + (has(run, "tisane") ? 12 : 0);
    run.hp = Math.min(run.maxHp, run.hp + amt);
  } else if (a.t === "restUpgrade") {
    const c = run.deck.find((x) => x.uid === a.uid);
    if (!c || !canUpgrade(c)) fail("Carte non améliorable");
    c.up = true;
  } else fail(`Action ${a.t} impossible au feu`);
  run.screen = "map";
  return [];
}

function onShop(run: RunState, a: Action): GameEvent[] {
  const s = run.shop;
  if (!s) fail("Pas de marchand");
  switch (a.t) {
    case "buyCard": {
      const it = s.cards[a.index];
      if (!it || it.sold || run.gold < it.price) fail("Achat impossible");
      run.gold -= it.price;
      it.sold = true;
      run.deck.push(it.card);
      break;
    }
    case "buyRelic": {
      const it = s.relics[a.index];
      if (!it || it.sold || run.gold < it.price) fail("Achat impossible");
      run.gold -= it.price;
      it.sold = true;
      gainRelic(run, it.id);
      break;
    }
    case "removeCard": {
      const idx = run.deck.findIndex((c) => c.uid === a.uid);
      if (s.removeUsed || run.gold < s.removePrice || idx < 0 || run.deck.length <= 5) fail("Retrait impossible");
      run.gold -= s.removePrice;
      s.removeUsed = true;
      run.deck.splice(idx, 1);
      break;
    }
    case "leave":
      run.shop = null;
      run.screen = "map";
      break;
    default:
      fail(`Action ${a.t} impossible chez le marchand`);
  }
  return [];
}

function onEvent(run: RunState, a: Action): GameEvent[] {
  const e = run.event;
  if (!e) fail("Pas d'événement");
  if (a.t === "eventChoice" && e.resolved === null) {
    const ch = eventDef(e.id).choices[a.index];
    if (!ch) fail("Choix absent");
    if (ch.needGold && run.gold < ch.needGold) fail("Pas assez d'or");
    e.resolved = ch.label;
    return applyRunEffects(run, ch.effects);
  }
  if (a.t === "leave" && e.resolved !== null) {
    run.event = null;
    run.screen = "map";
    return [];
  }
  fail(`Action ${a.t} impossible pendant l'événement`);
}

function onTreasure(run: RunState, a: Action): GameEvent[] {
  const t = run.treasure;
  if (!t) fail("Pas de trésor");
  if (a.t === "takeRelic" && !t.taken && t.relic) {
    t.taken = true;
    gainRelic(run, t.relic);
    return [{ e: "relic", id: t.relic }];
  }
  if (a.t === "leave") {
    run.treasure = null;
    run.screen = "map";
    return [];
  }
  fail(`Action ${a.t} impossible au trésor`);
}

function onActEnd(run: RunState, a: Action): GameEvent[] {
  if (a.t !== "nextAct" || run.act === 3) fail("Action impossible");
  run.act = (run.act + 1) as 2 | 3;
  run.map = generateMap(run.rng);
  run.pos = null;
  run.visited = [];
  run.hp = Math.min(run.maxHp, run.hp + Math.round((run.maxHp - run.hp) * 0.75));
  run.screen = "map";
  return [];
}

const over: Handler = () => fail("Le voyage est terminé");

const HANDLERS: Record<RunState["screen"], Handler> = {
  map: onMap,
  combat: onCombat,
  reward: onReward,
  feu: onRest,
  shop: onShop,
  evenement: onEvent,
  tresor: onTreasure,
  acte: onActEnd,
  victoire: over,
  defaite: over,
};

/** Applique une action au voyage. Lève IllegalAction si elle n'est pas permise. */
export function dispatch(run: RunState, a: Action): GameEvent[] {
  return HANDLERS[run.screen](run, a);
}

export { CARDS, effCost };
