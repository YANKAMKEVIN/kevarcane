import { enemyDef } from "../data/enemies";
import { shuffle } from "./rng";
import type { CombatState, EnemyState, GameEvent, RunState, Statuses } from "./types";

/**
 * Primitives du combat partagées par le moteur (dégâts, soins, pioche,
 * statuts, morts). Aucune logique de tour ici : voir combat.ts.
 */

export const HAND_SIZE = 5;
export const MAX_HAND = 10;
export const BASE_ENERGY = 3;
export const MAX_ENEMIES = 4;

export const zeroSt = (): Statuses => ({ burn: 0, frost: 0, fragile: 0, strength: 0, thorns: 0 });

export function has(run: RunState, relic: string): boolean {
  return run.relics.includes(relic);
}

export function cb(run: RunState): CombatState {
  if (!run.combat) throw new Error("Aucun combat en cours");
  return run.combat;
}

export function liveEnemies(c: CombatState): EnemyState[] {
  return c.enemies.filter((e) => !e.dead);
}

export function applyStatus(st: Statuses, k: keyof Statuses, n: number, target: "player" | number, ev: GameEvent[]) {
  st[k] += n;
  ev.push({ e: "status", target, status: k, amount: n });
}

export function drawCards(run: RunState, n: number, ev: GameEvent[]) {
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
    // -1 : l'ennemi termine le coup déjà annoncé, puis son compteur repasse à 0
    // et la phase 2 commence par le premier coup de son cycle.
    e.turn = -1;
    ev.push({ e: "phase2", uid: e.uid, line: d.phase2.line });
  }
}

/** Inflige des dégâts à un ennemi (bouclier, fragilité). Renvoie les PV perdus. */
export function hurtEnemy(run: RunState, e: EnemyState, raw: number, ev: GameEvent[], fromAttack: boolean): number {
  if (e.dead) return 0;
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
  return lost;
}

/** Brûlure : ignore le bouclier et la fragilité. */
export function hurtEnemyRaw(run: RunState, e: EnemyState, n: number, ev: GameEvent[]) {
  const lost = Math.min(e.hp, n);
  e.hp -= n;
  run.stats.damageDealt += lost;
  ev.push({ e: "damage", target: e.uid, amount: n, blocked: 0 });
  phaseCheck(e, ev);
  killCheck(run, e, ev);
}

export function hurtPlayer(run: RunState, amount: number, ev: GameEvent[], attacker: EnemyState | null, ignoreBlock = false) {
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

/** Givre sur le joueur : ses cartes infligent 25 % de dégâts en moins. */
export function playerDamage(run: RunState, base: number): number {
  return cb(run).player.st.frost > 0 ? Math.floor(base * 0.75) : base;
}

export function gainBlock(run: RunState, n: number, ev: GameEvent[]) {
  const c = cb(run);
  const v = Math.max(0, Math.floor(n));
  c.player.block += v;
  ev.push({ e: "block", target: "player", amount: v });
}

export function heal(run: RunState, n: number, ev: GameEvent[]) {
  const p = cb(run).player;
  const before = p.hp;
  p.hp = Math.min(p.maxHp, p.hp + n);
  ev.push({ e: "heal", target: "player", amount: p.hp - before });
}
