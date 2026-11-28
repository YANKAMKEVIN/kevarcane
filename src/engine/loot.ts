import { REWARD_POOL, cardDef } from "../data/cards";
import { ENCOUNTERS } from "../data/enemies";
import { RELICS } from "../data/relics";
import { canUpgrade } from "./cards";
import { has, startCombat } from "./combat";
import { int, next, pick, shuffle, weighted } from "./rng";
import type { CardInst, GameEvent, Rarity, RunEffect, RunState, ShopState } from "./types";

/** Butin et économie du voyage : cartes, talismans, or, marchand, effets d'événements. */

export function mkCard(run: RunState, id: string, up = false): CardInst {
  return { uid: run.nextUid++, id, up };
}

// ───────────────────────── Générateurs ─────────────────────────

function rollRarity(run: RunState, kind: "normal" | "elite" | "boss" | "shop"): Rarity {
  const table: Record<typeof kind, [Rarity, number][]> = {
    normal: [["commune", 62], ["rare", 33], ["legendaire", 5]],
    elite: [["commune", 42], ["rare", 46], ["legendaire", 12]],
    boss: [["rare", 65], ["legendaire", 35]],
    shop: [["commune", 50], ["rare", 38], ["legendaire", 12]],
  };
  return weighted(run.rng, table[kind]);
}

export function randomCardId(run: RunState, rarity: Rarity, exclude: string[] = []): string {
  let pool = REWARD_POOL.filter((c) => c.rarity === rarity && !exclude.includes(c.id));
  if (pool.length === 0) pool = REWARD_POOL.filter((c) => !exclude.includes(c.id));
  return pick(run.rng, pool).id;
}

export function cardChoices(run: RunState, kind: "normal" | "elite" | "boss"): CardInst[] {
  const ids: string[] = [];
  for (let i = 0; i < 3; i++) ids.push(randomCardId(run, rollRarity(run, kind), ids));
  const upChance = run.act === 1 ? 0 : run.act === 2 ? 0.12 : 0.25;
  return ids.map((id) => mkCard(run, id, next(run.rng) < upChance));
}

export function randomRelic(run: RunState, rarities: string[] = ["commune", "rare"]): string | null {
  const pool = RELICS.filter((r) => rarities.includes(r.rarity) && !run.relics.includes(r.id));
  if (pool.length === 0) return null;
  return pick(run.rng, pool).id;
}

export function gainRelic(run: RunState, id: string) {
  if (run.relics.includes(id)) return;
  run.relics.push(id);
  if (id === "gland") {
    run.maxHp += 10;
    run.hp += 10;
  }
}

export function gainGold(run: RunState, n: number) {
  run.gold = Math.max(0, run.gold + n);
  if (n > 0) run.stats.goldEarned += n;
}

export function priceMult(run: RunState): number {
  return has(run, "bourse") ? 0.8 : 1;
}

export function buildShop(run: RunState): ShopState {
  const ids: string[] = [];
  const cards = [];
  for (let i = 0; i < 5; i++) {
    const r = rollRarity(run, "shop");
    const id = randomCardId(run, r, ids);
    ids.push(id);
    const base = r === "commune" ? 50 : r === "rare" ? 78 : 145;
    cards.push({ card: mkCard(run, id), price: Math.round((base + int(run.rng, -6, 8)) * priceMult(run)), sold: false });
  }
  const relics = [];
  const taken: string[] = [];
  for (let i = 0; i < 2; i++) {
    const pool = RELICS.filter((r) => (r.rarity === "commune" || r.rarity === "rare") && !run.relics.includes(r.id) && !taken.includes(r.id));
    if (!pool.length) break;
    const r = pick(run.rng, pool);
    taken.push(r.id);
    relics.push({ id: r.id, price: Math.round((r.rarity === "rare" ? 210 : 150) * priceMult(run) + int(run.rng, -10, 10)), sold: false });
  }
  return { cards, relics, removePrice: Math.round(75 * priceMult(run)), removeUsed: false };
}


export function applyRunEffects(run: RunState, effects: RunEffect[]): GameEvent[] {
  let ev: GameEvent[] = [];
  for (const fx of effects) {
    switch (fx.k) {
      case "gold":
        gainGold(run, fx.n);
        break;
      case "hp":
        run.hp = Math.max(1, Math.min(run.maxHp, run.hp + fx.n));
        break;
      case "maxHp":
        run.maxHp = Math.max(10, run.maxHp + fx.n);
        run.hp = Math.max(1, Math.min(run.maxHp, run.hp + Math.max(0, fx.n)));
        break;
      case "card":
        run.deck.push(mkCard(run, fx.id));
        break;
      case "randomCard":
        run.deck.push(mkCard(run, randomCardId(run, fx.rarity)));
        break;
      case "curse":
        run.deck.push(mkCard(run, fx.id));
        break;
      case "upgradeRandom": {
        const ups = shuffle(run.rng, run.deck.filter(canUpgrade)).slice(0, fx.n);
        for (const c of ups) c.up = true;
        break;
      }
      case "removeBase": {
        for (let i = 0; i < fx.n; i++) {
          const idx = run.deck.findIndex((c) => cardDef(c.id).rarity === "base");
          if (idx >= 0 && run.deck.length > 5) run.deck.splice(idx, 1);
        }
        break;
      }
      case "relic": {
        const r = randomRelic(run);
        if (r) gainRelic(run, r);
        else gainGold(run, 50);
        break;
      }
      case "fight": {
        run.event = null; // l'événement est terminé : on enchaîne sur le combat
        const enc = ENCOUNTERS[run.act];
        ev = ev.concat(startCombat(run, fx.kind, pick(run.rng, fx.kind === "elite" ? enc.elite : enc.normal)));
        break;
      }
    }
  }
  return ev;
}

