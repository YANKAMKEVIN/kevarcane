import { enemyDef } from "../data/enemies";
import { MAX_ENEMIES, applyStatus, cb, hurtPlayer, liveEnemies, zeroSt } from "./combat-core";
import { int, weighted } from "./rng";
import type { CombatState, EnemyAi, EnemyMove, EnemyState, GameEvent, RunState } from "./types";

/** IA ennemie : choix des coups, intentions affichées, exécution des coups. */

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

export function moveOf(e: EnemyState): EnemyMove {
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

export function enemyHitDamage(run: RunState, e: EnemyState, base: number): number {
  const c = cb(run);
  let d = base + e.st.strength;
  if (e.st.frost > 0) d *= 0.75;
  if (c.player.st.fragile > 0) d *= 1.5;
  return Math.max(0, Math.floor(d));
}

export function spawnEnemy(run: RunState, c: CombatState, id: string): EnemyState {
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

/** Exécute le coup annoncé d'un ennemi. */
export function enemyAct(run: RunState, e: EnemyState, ev: GameEvent[]) {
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
