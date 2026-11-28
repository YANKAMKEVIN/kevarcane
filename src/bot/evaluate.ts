import { enemyDef } from "../data/enemies";
import { liveEnemies } from "../engine/combat";
import type { CombatState, EnemyState, RunState } from "../engine/types";

/**
 * Évaluation d'une position de combat, prise au début du tour suivant du
 * joueur (après le tour ennemi simulé). Plus haut = mieux.
 */

export interface EvalWeights {
  hp: number;
  enemyHp: number;
  lowHp: number;
  bossHp: number;
}

export const WEIGHTS: EvalWeights = { hp: 6, enemyHp: 1, lowHp: 5, bossHp: 0.75 };

/** Dégâts potentiels d'un ennemi : son plus gros coup + sa Force. */
const threatCache = new Map<string, number>();
function baseThreat(id: string): number {
  let t = threatCache.get(id);
  if (t === undefined) {
    t = 0;
    for (const m of enemyDef(id).moves)
      for (const fx of m.effects) if (fx.k === "atk") t = Math.max(t, fx.n * (fx.hits ?? 1));
    threatCache.set(id, t);
  }
  return t;
}

function enemyValue(e: EnemyState, turnsLeft: number): number {
  // valeur (négative pour le joueur) d'un ennemi encore debout
  let v = -(e.hp + e.block * 0.7) * WEIGHTS.enemyHp;
  v -= 6 + (baseThreat(e.id) + e.st.strength * 2) * 0.9;
  v -= e.st.strength * 2.5 * Math.min(turnsLeft, 4);
  const b = e.st.burn;
  v += Math.min(e.hp, (b * (b + 1)) / 2) * 0.85;
  v += Math.min(e.st.frost, turnsLeft) * (1 + baseThreat(e.id) * 0.12);
  v += Math.min(e.st.fragile, turnsLeft) * 2.5;
  if (e.st.thorns > 0) v -= e.st.thorns * 1.5;
  return v;
}

function curses(c: CombatState): number {
  let n = 0;
  for (const pile of [c.draw, c.discard, c.hand]) for (const x of pile) if (x.id === "felure") n++;
  return n;
}

export function evalPosition(run: RunState, before: RunState): number {
  const c = run.combat as CombatState;
  if (c.outcome === "lose") return -1e6 - liveEnemies(c).reduce((s, e) => s + e.hp, 0);
  const p = c.player;
  if (c.outcome === "win") return 1e6 + p.hp * 50 - (run.flags.plumeUsed && !before.flags.plumeUsed ? 2000 : 0);
  const live = liveEnemies(c);
  const totalHp = live.reduce((s, e) => s + e.hp + e.block, 0);
  // estimation grossière du nombre de tours restants
  const turnsLeft = Math.max(1, Math.min(8, Math.ceil(totalHp / 14)));
  let v = 0;
  for (const e of live) v += enemyValue(e, turnsLeft);
  // les PV comptent moins face à un boss : le repos de fin d'acte les rend
  const hpW = c.kind === "boss" ? WEIGHTS.hp * WEIGHTS.bossHp : WEIGHTS.hp;
  v += p.hp * hpW;
  if (p.hp < 20) v -= (20 - p.hp) * WEIGHTS.lowHp;
  if (run.flags.plumeUsed && !before.flags.plumeUsed) v -= 600;
  v += p.st.strength * 3 * Math.min(turnsLeft, 5) + p.st.thorns * 1.2 * Math.min(turnsLeft, 5);
  v += p.block * 0.3; // bouclier qui reste (Abysses, Coquillage…)
  const pw = p.powers;
  // le premier tour d'un pouvoir est déjà compté par le tour simulé
  const tl = Math.min(turnsLeft, 6);
  const later = Math.max(0, tl - 1);
  v += (pw.fournaise ?? 0) * 1.5 * later * Math.max(1, live.length * 0.8);
  v += (pw.abysses ?? 0) * 1.1 * later;
  v += (pw.croissance ?? 0) * 2 * later;
  v += (pw.aube ?? 0) * 6 * later;
  v += (pw.cristallisation ?? 0) * 1.5 * tl;
  v -= Math.min(p.st.frost, tl) * 2.5 + Math.min(p.st.fragile, tl) * 4 + (p.st.burn * (p.st.burn + 1)) / 2 * hpW;
  // cartes encombrantes ajoutées par l'ennemi
  v -= (curses(c) - curses(before.combat as CombatState)) * 1.5;
  return v;
}
