import { cardDef } from "../data/cards";
import { enemyDef } from "../data/enemies";
import { effCost, effEffects, effExhaust, needsTarget } from "./cards";
import { int, shuffle, weighted } from "./rng";
import type {
  CardInst,
  CombatState,
  Effect,
  EnemyAi,
  EnemyState,
  FusionId,
  GameEvent,
  Prism,
  RunState,
  Statuses,
} from "./types";

export const HAND_SIZE = 5;
export const MAX_HAND = 10;
export const BASE_ENERGY = 3;
export const MAX_ENEMIES = 4;

const zeroSt = (): Statuses => ({ burn: 0, frost: 0, fragile: 0, strength: 0, thorns: 0 });

export function has(run: RunState, relic: string): boolean {
  return run.relics.includes(relic);
}

function cb(run: RunState): CombatState {
  if (!run.combat) throw new Error("Aucun combat en cours");
  return run.combat;
}

export function liveEnemies(c: CombatState): EnemyState[] {
  return c.enemies.filter((e) => !e.dead);
}

export function fusionThreshold(run: RunState): number {
  const c = cb(run);
  let t = 3;
  if (has(run, "oeil")) t -= 1;
  t -= c.player.powers.cristallisation ?? 0;
  return Math.max(2, t);
}

export function fusionOf(a: Prism, b: Prism): FusionId | null {
  const key = [a, b].sort().join("+");
  switch (key) {
    case "braise+maree":
      return "vapeur";
    case "braise+seve":
      return "incendie";
    case "maree+seve":
      return "floraison";
    default:
      return null;
  }
}

export const FUSION_INFO: Record<FusionId, { name: string; text: string; colors: [Prism, Prism] }> = {
  vapeur: { name: "Vapeur", text: "Braise + Marée : 3 dégâts × Résonance à tous les ennemis.", colors: ["braise", "maree"] },
  incendie: { name: "Incendie", text: "Braise + Sève : 2 Brûlure × Résonance à tous les ennemis.", colors: ["braise", "seve"] },
  floraison: { name: "Floraison", text: "Marée + Sève : soigne la Résonance et gagne 3 Bouclier × Résonance.", colors: ["maree", "seve"] },
};

// ───────────────────────── IA ennemie ─────────────────────────

function currentAi(e: EnemyState): EnemyAi {
  const d = enemyDef(e.id);
  return e.phase === 2 && d.phase2 ? d.phase2.ai : d.ai;
}

export function chooseMove(run: RunState, e: EnemyState): string {
  const d = enemyDef(e.id);
  if (e.turn === 0 && e.phase === 1 && d.opener) return d.opener;
  const ai = currentAi(e);
  if (ai.type === "cycle") {
    const idx = (d.opener && e.phase === 1 ? e.turn - 1 : e.turn) % ai.order.length;
    return ai.order[(idx + ai.order.length) % ai.order.length] as string;
  }
  const pool = ai.noRepeat && ai.weights.length > 1 ? ai.weights.filter(([m]) => m !== e.lastMove) : ai.weights;
  return weighted(run.rng, pool);
}

export function moveOf(e: EnemyState) {
  const m = enemyDef(e.id).moves.find((mv) => mv.id === e.moveId);
  if (!m) throw new Error(`Coup inconnu ${e.moveId} pour ${e.id}`);
  return m;
}

/** Dégâts affichés sur l'intention (par coup) en tenant compte des statuts. */
export function intentDamage(run: RunState, e: EnemyState): { per: number; hits: number } | null {
  const m = moveOf(e);
  const atk = m.effects.find((x) => x.k === "atk");
  if (!atk || atk.k !== "atk") return null;
  return { per: enemyHitDamage(run, e, atk.n), hits: atk.hits ?? 1 };
}

function enemyHitDamage(run: RunState, e: EnemyState, base: number): number {
  const c = cb(run);
  let d = base + e.st.strength;
  if (e.st.frost > 0) d *= 0.75;
  if (c.player.st.fragile > 0) d *= 1.5;
  return Math.max(0, Math.floor(d));
}

// ───────────────────────── Création ─────────────────────────

function spawnEnemy(run: RunState, c: CombatState, id: string): EnemyState {
  const d = enemyDef(id);
  const hp = int(run.rng, d.hp[0], d.hp[1]);
  const e: EnemyState = {
    uid: c.nextEnemyUid++,
    id,
    hp,
    maxHp: hp,
    block: 0,
    st: zeroSt(),
    moveId: "",
    lastMove: null,
    turn: 0,
    phase: 1,
    dead: false,
  };
  e.moveId = chooseMove(run, e);
  return e;
}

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
  if (has(run, "coquillage")) {
    c.player.block += 8;
    ev.push({ e: "relic", id: "coquillage" }, { e: "block", target: "player", amount: 8 });
  }
  if (has(run, "braise")) {
    ev.push({ e: "relic", id: "braise" });
    for (const e of liveEnemies(c)) applyStatus(e.st, "burn", 2, e.uid, ev);
  }
  startPlayerTurn(run, ev);
  return ev;
}

// ───────────────────────── Utilitaires ─────────────────────────

function applyStatus(st: Statuses, k: keyof Statuses, n: number, target: "player" | number, ev: GameEvent[]) {
  st[k] += n;
  ev.push({ e: "status", target, status: k, amount: n });
}

function drawCards(run: RunState, n: number, ev: GameEvent[]) {
  const c = cb(run);
  let drawn = 0;
  for (let i = 0; i < n; i++) {
    if (c.hand.length >= MAX_HAND) break;
    if (c.draw.length === 0) {
      if (c.discard.length === 0) break;
      c.draw = shuffle(run.rng, c.discard);
      c.discard = [];
      ev.push({ e: "shuffle" });
    }
    const card = c.draw.pop();
    if (!card) break;
    c.hand.push(card);
    drawn++;
  }
  if (drawn > 0) ev.push({ e: "draw", n: drawn });
}

function killCheck(run: RunState, e: EnemyState, ev: GameEvent[]) {
  const c = cb(run);
  if (e.dead || e.hp > 0) return;
  e.hp = 0;
  e.dead = true;
  run.stats.kills++;
  ev.push({ e: "death", target: e.uid });
  if (enemyDef(e.id).tier === "boss") {
    for (const o of liveEnemies(c)) {
      o.hp = 0;
      o.dead = true;
      ev.push({ e: "death", target: o.uid });
    }
  }
  if (liveEnemies(c).length === 0 && !c.outcome) {
    c.outcome = "win";
    ev.push({ e: "outcome", result: "win" });
  }
}

function phaseCheck(e: EnemyState, ev: GameEvent[]) {
  const d = enemyDef(e.id);
  if (!e.dead && d.phase2 && e.phase === 1 && e.hp < e.maxHp * d.phase2.below) {
    e.phase = 2;
    e.turn = 0;
    ev.push({ e: "phase2", uid: e.uid, line: d.phase2.line });
  }
}

/** Inflige des dégâts à un ennemi (bouclier, fragilité). Renvoie les PV perdus. */
function hurtEnemy(run: RunState, e: EnemyState, raw: number, ev: GameEvent[], fromAttack: boolean): number {
  if (e.dead) return 0;
  const c = cb(run);
  let d = raw;
  if (e.st.fragile > 0) d = Math.floor(d * 1.5);
  d = Math.max(0, d);
  const blocked = Math.min(e.block, d);
  e.block -= blocked;
  const lost = Math.min(e.hp, d - blocked);
  e.hp -= d - blocked;
  run.stats.damageDealt += lost;
  ev.push({ e: "damage", target: e.uid, amount: d - blocked, blocked });
  if (fromAttack && e.st.thorns > 0) hurtPlayer(run, e.st.thorns, ev, null, true);
  phaseCheck(e, ev);
  killCheck(run, e, ev);
  void c;
  return lost;
}

function hurtPlayer(run: RunState, amount: number, ev: GameEvent[], attacker: EnemyState | null, ignoreBlock = false) {
  const c = cb(run);
  const p = c.player;
  if (c.outcome) return;
  let d = Math.max(0, amount);
  let blocked = 0;
  if (!ignoreBlock) {
    blocked = Math.min(p.block, d);
    p.block -= blocked;
    d -= blocked;
  }
  p.hp -= d;
  ev.push({ e: "damage", target: "player", amount: d, blocked });
  if (attacker && p.st.thorns > 0 && !attacker.dead) {
    hurtEnemy(run, attacker, p.st.thorns, ev, false);
  }
  if (p.hp <= 0) {
    if (has(run, "plume") && !run.flags.plumeUsed) {
      run.flags.plumeUsed = true;
      p.hp = Math.max(1, Math.floor(p.maxHp * 0.4));
      ev.push({ e: "relic", id: "plume" }, { e: "revive" });
    } else {
      p.hp = 0;
      c.outcome = "lose";
      ev.push({ e: "outcome", result: "lose" });
    }
  }
}

function gainBlock(run: RunState, n: number, ev: GameEvent[]) {
  const c = cb(run);
  const v = Math.max(0, Math.floor(n));
  c.player.block += v;
  ev.push({ e: "block", target: "player", amount: v });
}

function heal(run: RunState, n: number, ev: GameEvent[]) {
  const p = cb(run).player;
  const before = p.hp;
  p.hp = Math.min(p.maxHp, p.hp + n);
  ev.push({ e: "heal", target: "player", amount: p.hp - before });
}

// ───────────────────────── Résonance & Fusions ─────────────────────────

function advanceChain(run: RunState, prism: Prism | null, ev: GameEvent[]) {
  const c = cb(run);
  if (prism === null) return;
  if (!c.prismsThisTurn.includes(prism)) c.prismsThisTurn.push(prism);
  const ch = c.chain;
  if (prism === "eclat") {
    ch.n += 1 + (has(run, "sceau") ? 1 : 0);
  } else if (ch.prism === null || ch.prism === prism) {
    ch.prism = prism;
    ch.n += 1;
  } else {
    const fusion = fusionOf(ch.prism, prism);
    if (fusion && ch.n >= fusionThreshold(run)) triggerFusion(run, fusion, ch.n, ev);
    ch.prism = prism;
    ch.n = 1;
  }
  run.stats.maxChain = Math.max(run.stats.maxChain, ch.n);
  ev.push({ e: "chain", prism: ch.prism, n: ch.n });
}

export function triggerFusion(run: RunState, id: FusionId, power: number, ev: GameEvent[]) {
  const c = cb(run);
  c.fusionsThisCombat++;
  run.stats.fusions++;
  ev.push({ e: "fusion", id, power });
  const bonus = has(run, "lanterne") ? 4 : 0;
  if (id === "vapeur") {
    for (const e of liveEnemies(c)) hurtEnemy(run, e, 3 * power + bonus, ev, false);
  } else if (id === "incendie") {
    for (const e of liveEnemies(c)) applyStatus(e.st, "burn", 2 * power, e.uid, ev);
    if (bonus) for (const e of liveEnemies(c)) hurtEnemy(run, e, bonus, ev, false);
  } else {
    heal(run, power, ev);
    gainBlock(run, 3 * power, ev);
    if (bonus) for (const e of liveEnemies(c)) hurtEnemy(run, e, bonus, ev, false);
  }
  if (has(run, "lanterne")) ev.push({ e: "relic", id: "lanterne" });
  if (has(run, "miroir") && !c.outcome) {
    ev.push({ e: "relic", id: "miroir" });
    drawCards(run, 1, ev);
  }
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
          const dmg = fx.mult * target.st.burn;
          target.st.burn = 0;
          hurtEnemy(run, target, dmg, ev, true);
        }
        break;
      case "rainbow":
        if (target && !target.dead) hurtEnemy(run, target, fx.n * c.prismsThisTurn.length + c.player.st.strength, ev, true);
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

function enemyAct(run: RunState, e: EnemyState, ev: GameEvent[]) {
  const c = cb(run);
  const m = moveOf(e);
  ev.push({ e: "enemyMove", uid: e.uid, moveId: m.id });
  for (const fx of m.effects) {
    if (c.outcome || e.dead) return;
    switch (fx.k) {
      case "atk":
        for (let h = 0; h < (fx.hits ?? 1); h++) {
          if (c.outcome || e.dead) break;
          hurtPlayer(run, enemyHitDamage(run, e, fx.n), ev, e);
        }
        break;
      case "block":
        e.block += fx.n;
        ev.push({ e: "block", target: e.uid, amount: fx.n });
        break;
      case "blockAll":
        for (const o of liveEnemies(c)) {
          o.block += fx.n;
          ev.push({ e: "block", target: o.uid, amount: fx.n });
        }
        break;
      case "str":
        applyStatus(e.st, "strength", fx.n, e.uid, ev);
        break;
      case "thorns":
        applyStatus(e.st, "thorns", fx.n, e.uid, ev);
        break;
      case "heal": {
        const before = e.hp;
        e.hp = Math.min(e.maxHp, e.hp + fx.n);
        ev.push({ e: "heal", target: e.uid, amount: e.hp - before });
        break;
      }
      case "burn":
      case "frost":
      case "fragile":
        applyStatus(c.player.st, fx.k, fx.n, "player", ev);
        break;
      case "addCard":
        for (let i = 0; i < fx.n; i++) c.discard.push({ uid: run.nextUid++, id: fx.id, up: false });
        break;
      case "summon":
        if (liveEnemies(c).length < MAX_ENEMIES) {
          const s = spawnEnemy(run, c, fx.id);
          c.enemies.push(s);
          ev.push({ e: "summon", uid: s.uid });
        } else {
          e.block += 10;
          ev.push({ e: "block", target: e.uid, amount: 10 });
        }
        break;
    }
  }
}

export function endTurn(run: RunState): GameEvent[] {
  const c = cb(run);
  if (c.outcome) throw new Error("Combat terminé");
  const ev: GameEvent[] = [];
  const p = c.player;
  c.discard.push(...c.hand);
  c.hand = [];
  if (p.powers.abysses) gainBlock(run, p.powers.abysses, ev);
  if (p.st.frost > 0) p.st.frost--;
  if (p.st.fragile > 0) p.st.fragile--;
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
  for (const e of liveEnemies(c)) {
    if (e.lastMove === e.moveId || e.turn > 0) e.moveId = chooseMove(run, e);
  }
  startPlayerTurn(run, ev);
  return ev;
}

/** Brûlure : ignore le bouclier et la fragilité. */
function hurtEnemyRaw(run: RunState, e: EnemyState, n: number, ev: GameEvent[]) {
  const lost = Math.min(e.hp, n);
  e.hp -= n;
  run.stats.damageDealt += lost;
  ev.push({ e: "damage", target: e.uid, amount: n, blocked: 0 });
  phaseCheck(e, ev);
  killCheck(run, e, ev);
}
