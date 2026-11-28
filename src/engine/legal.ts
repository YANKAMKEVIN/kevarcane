import { canUpgrade } from "./cards";
import { canPlay, liveEnemies } from "./combat";
import { eventDef } from "../data/events";
import { reachable } from "./map";
import type { Action, RunState } from "./types";

/** Actions légales sur chaque écran (bot, tests, garde-fous). */

export function legalActions(run: RunState): Action[] {
  const out: Action[] = [];
  switch (run.screen) {
    case "map":
      for (const n of reachable(run.map, run.pos)) out.push({ t: "node", id: n.id });
      break;
    case "combat": {
      const c = run.combat;
      if (!c) break;
      for (const card of c.hand) {
        if (!canPlay(run, card)) continue;
        const live = liveEnemies(c);
        for (const e of live) out.push({ t: "play", uid: card.uid, target: e.uid });
      }
      out.push({ t: "endTurn" });
      break;
    }
    case "reward": {
      const r = run.reward;
      if (!r) break;
      if (!r.goldTaken) out.push({ t: "takeGold" });
      r.cards?.forEach((_, i) => out.push({ t: "takeCard", index: i }));
      if (r.cards) out.push({ t: "skipCards" });
      if (r.relicChoices) r.relicChoices.forEach((_, i) => out.push({ t: "takeRelic", index: i }));
      else if (r.relic) out.push({ t: "takeRelic" });
      out.push({ t: "leave" });
      break;
    }
    case "feu":
      out.push({ t: "restHeal" });
      for (const c of run.deck) if (canUpgrade(c)) out.push({ t: "restUpgrade", uid: c.uid });
      break;
    case "shop": {
      const s = run.shop;
      if (!s) break;
      s.cards.forEach((it, i) => !it.sold && run.gold >= it.price && out.push({ t: "buyCard", index: i }));
      s.relics.forEach((it, i) => !it.sold && run.gold >= it.price && out.push({ t: "buyRelic", index: i }));
      if (!s.removeUsed && run.gold >= s.removePrice && run.deck.length > 5)
        for (const c of run.deck) out.push({ t: "removeCard", uid: c.uid });
      out.push({ t: "leave" });
      break;
    }
    case "evenement": {
      const e = run.event;
      if (!e) break;
      if (e.resolved === null)
        eventDef(e.id).choices.forEach((ch, i) => (!ch.needGold || run.gold >= ch.needGold) && out.push({ t: "eventChoice", index: i }));
      else out.push({ t: "leave" });
      break;
    }
    case "tresor":
      if (run.treasure && !run.treasure.taken && run.treasure.relic) out.push({ t: "takeRelic" });
      out.push({ t: "leave" });
      break;
    case "acte":
      out.push({ t: "nextAct" });
      break;
  }
  return out;
}

export function isOver(run: RunState): boolean {
  return run.screen === "victoire" || run.screen === "defaite";
}

/** Score de fin de voyage. */
export function score(run: RunState): number {
  const s = run.stats;
  return s.floors * 10 + s.kills * 5 + s.fusions * 8 + s.maxChain * 15 + (run.screen === "victoire" ? 500 : 0) + (run.act - 1) * 150;
}

