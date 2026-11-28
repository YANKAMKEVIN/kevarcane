import { cardDef } from "../data/cards";
import { effCost, effEffects, effExhaust, needsTarget } from "./cards";
import {
  BASE_ENERGY,
  HAND_SIZE,
  applyStatus,
  cb,
  drawCards,
  gainBlock,
  has,
  heal,
  hurtEnemy,
  hurtEnemyRaw,
  hurtPlayer,
  liveEnemies,
  playerDamage,
  zeroSt,
} from "./combat-core";
import { chooseMove, enemyAct, spawnEnemy } from "./enemy-ai";
import { advanceChain } from "./resonance";
import { shuffle } from "./rng";
import type { CardInst, CombatState, Effect, EnemyState, GameEvent, RunState } from "./types";

/** Déroulé d'un combat : mise en place, cartes jouées, tours. */

export { BASE_ENERGY, HAND_SIZE, MAX_ENEMIES, MAX_HAND, has, liveEnemies } from "./combat-core";
export { chooseMove, intentDamage, moveOf } from "./enemy-ai";
export { FUSION_INFO, fusionOf, fusionThreshold, triggerFusion } from "./resonance";

export function startCombat(run: RunState, kind: CombatState["kind"], enemyIds: string[]): GameEvent[] {
  const deck = shuffle(run.rng, run.deck.map((x) => ({ ...x })));
  const c: CombatState = {
    kind,
    enemies: [],
    player: {
      hp: run.hp,
      maxHp: run.maxHp,
      block: 0,
      energy: 0,
      maxEnergy: BASE_ENERGY + (has(run, "couronne") ? 1 : 0),
      st: zeroSt(),
      powers: {},
    },
    draw: deck,
    hand: [],
    discard: [],
    exhausted: [],
    turn: 0,
    chain: { prism: null, n: 0 },
    prismsThisTurn: [],
    fusionsThisCombat: 0,
    echo: false,
    attacksThisTurn: 0,
    nextEnemyUid: 1,
    outcome: null,
  };
  run.combat = c;
  run.screen = "combat";
  for (const id of enemyIds) c.enemies.push(spawnEnemy(run, c, id));
  const ev: GameEvent[] = [];
  if (has(run, "braise")) {
    ev.push({ e: "relic", id: "braise" });
    for (const e of liveEnemies(c)) applyStatus(e.st, "burn", 2, e.uid, ev);
  }
  startPlayerTurn(run, ev);
  return ev;
}

// ───────────────────────── Jouer une carte ─────────────────────────

export function canPlay(run: RunState, card: CardInst): boolean {
  const c = run.combat;
  if (!c || c.outcome) return false;
  const d = cardDef(card.id);
  if (d.unplayable) return false;
  return effCost(card) <= c.player.energy;
}

function resolveEffects(run: RunState, effects: Effect[], target: EnemyState | null, ev: GameEvent[], isAttack: boolean) {
  const c = cb(run);
  for (const fx of effects) {
    if (c.outcome) return;
    const chainN = c.chain.n;
    switch (fx.k) {
      case "dmg": {
        let base = fx.n + (fx.perChain ?? 0) * chainN + c.player.st.strength;
        if (isAttack && c.attacksThisTurn === 0 && has(run, "dague")) base += 4;
        base = playerDamage(run, base);
        const hits = fx.hits ?? 1;
        for (let h = 0; h < hits; h++) {
          if (fx.all) for (const e of liveEnemies(c)) hurtEnemy(run, e, base, ev, true);
          else if (target && !target.dead) hurtEnemy(run, target, base, ev, true);
        }
        break;
      }
      case "block":
        gainBlock(run, fx.n + (fx.perChain ?? 0) * chainN, ev);
        break;
      case "draw":
        drawCards(run, fx.n, ev);
        break;
      case "energy":
        c.player.energy += fx.n;
        break;
      case "burn":
      case "frost":
      case "fragile": {
        const k = fx.k;
        if (fx.all) for (const e of liveEnemies(c)) applyStatus(e.st, k, fx.n, e.uid, ev);
        else if (target && !target.dead) applyStatus(target.st, k, fx.n, target.uid, ev);
        break;
      }
      case "heal":
        heal(run, fx.n, ev);
        break;
      case "strength":
        applyStatus(c.player.st, "strength", fx.n, "player", ev);
        break;
      case "thorns":
        applyStatus(c.player.st, "thorns", fx.n, "player", ev);
        break;
      case "chain":
        c.chain.n += fx.n;
        run.stats.maxChain = Math.max(run.stats.maxChain, c.chain.n);
        ev.push({ e: "chain", prism: c.chain.prism, n: c.chain.n });
        break;
      case "echo":
        c.echo = true;
        break;
      case "detonate":
        if (target && !target.dead) {
          const dmg = playerDamage(run, fx.mult * target.st.burn);
          target.st.burn = 0;
          hurtEnemy(run, target, dmg, ev, true);
        }
        break;
      case "rainbow":
        if (target && !target.dead) hurtEnemy(run, target, playerDamage(run, fx.n * c.prismsThisTurn.length + c.player.st.strength), ev, true);
        break;
      case "ifChain":
        if (chainN >= fx.min) resolveEffects(run, fx.then, target, ev, isAttack);
        break;
      case "power": {
        const cur = c.player.powers[fx.id] ?? 0;
        c.player.powers[fx.id] = cur + fx.n;
        ev.push({ e: "power", id: fx.id, n: cur + fx.n });
        break;
      }
    }
  }
}

export function playCard(run: RunState, uid: number, targetUid?: number): GameEvent[] {
  const c = cb(run);
  const idx = c.hand.findIndex((h) => h.uid === uid);
  if (idx < 0) throw new Error(`Carte ${uid} absente de la main`);
  const card = c.hand[idx] as CardInst;
  if (!canPlay(run, card)) throw new Error(`Carte ${card.id} injouable`);
  const d = cardDef(card.id);
  let target: EnemyState | null = null;
  if (needsTarget(card)) {
    const live = liveEnemies(c);
    target = (targetUid !== undefined ? live.find((e) => e.uid === targetUid) : undefined) ?? live[0] ?? null;
  }
  const ev: GameEvent[] = [];
  c.player.energy -= effCost(card);
  c.hand.splice(idx, 1);
  ev.push({ e: "play", uid, cardId: card.id, prism: d.prism });
  advanceChain(run, d.prism, ev);
  const isAttack = d.type === "attaque";
  const times = c.echo && d.type !== "pouvoir" ? 2 : 1;
  if (times === 2) c.echo = false;
  for (let i = 0; i < times; i++) resolveEffects(run, effEffects(card), target, ev, isAttack);
  if (isAttack) c.attacksThisTurn++;
  if (d.type === "pouvoir" || effExhaust(card)) c.exhausted.push(card);
  else c.discard.push(card);
  return ev;
}

// ───────────────────────── Tours ─────────────────────────

function startPlayerTurn(run: RunState, ev: GameEvent[]) {
  const c = cb(run);
  const p = c.player;
  c.turn++;
  run.stats.turns++;
  ev.push({ e: "turn", who: "player", turn: c.turn });
  p.block = 0;
  // Coquillage : accordé après la remise à zéro du bouclier (sinon il était perdu).
  if (c.turn === 1 && has(run, "coquillage")) {
    p.block += 8;
    ev.push({ e: "relic", id: "coquillage" }, { e: "block", target: "player", amount: 8 });
  }
  if (p.st.burn > 0) {
    hurtPlayer(run, p.st.burn, ev, null, true);
    p.st.burn--;
    if (c.outcome) return;
  }
  c.chain = { prism: null, n: 0 };
  c.prismsThisTurn = [];
  c.attacksThisTurn = 0;
  c.echo = false;
  p.energy = p.maxEnergy + (p.powers.aube ?? 0) + (c.turn === 1 && has(run, "sablier") ? 1 : 0);
  if (p.powers.croissance) applyStatus(p.st, "strength", p.powers.croissance, "player", ev);
  if (p.powers.fournaise) for (const e of liveEnemies(c)) applyStatus(e.st, "burn", p.powers.fournaise, e.uid, ev);
  drawCards(run, HAND_SIZE, ev);
}

export function endTurn(run: RunState): GameEvent[] {
  const c = cb(run);
  if (c.outcome) throw new Error("Combat terminé");
  const ev: GameEvent[] = [];
  const p = c.player;
  c.discard.push(...c.hand);
  c.hand = [];
  if (p.powers.abysses) gainBlock(run, p.powers.abysses, ev);
  // Les malus du joueur s'usent à la fin du tour ennemi, et seulement ceux
  // déjà présents avant : un Givre ou une Fragilité infligé ce tour-ci
  // s'applique bien au tour suivant (sinon « Fragilité 1 » ne servait à rien).
  const hadFrost = p.st.frost > 0;
  const hadFragile = p.st.fragile > 0;
  ev.push({ e: "turn", who: "enemy", turn: c.turn });
  for (const e of [...liveEnemies(c)]) {
    if (c.outcome) break;
    if (e.dead) continue;
    e.block = 0;
    if (e.st.burn > 0) {
      const b = e.st.burn;
      e.st.burn--;
      hurtEnemyRaw(run, e, b, ev);
      if (e.dead || c.outcome) continue;
    }
    enemyAct(run, e, ev);
    if (e.st.frost > 0) e.st.frost--;
    if (e.st.fragile > 0) e.st.fragile--;
    e.lastMove = e.moveId;
    e.turn++;
  }
  if (c.outcome) return ev;
  if (hadFrost && p.st.frost > 0) p.st.frost--;
  if (hadFragile && p.st.fragile > 0) p.st.fragile--;
  for (const e of liveEnemies(c)) {
    if (e.lastMove === e.moveId || e.turn > 0) e.moveId = chooseMove(run, e);
  }
  startPlayerTurn(run, ev);
  return ev;
}
