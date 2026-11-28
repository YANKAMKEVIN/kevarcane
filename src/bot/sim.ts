import { shuffle, type RngState } from "../engine/rng";
import type { CombatState, RunState } from "../engine/types";

/**
 * Copies légères pour la recherche du bot. Seul ce que le combat modifie est
 * copié (combat, statistiques, drapeaux, aléa) ; le reste est partagé en
 * lecture. Le bot ne voit jamais l'aléa réel : chaque simulation tourne avec
 * un générateur privé et une pioche remélangée (il connaît le contenu de sa
 * pioche, pas son ordre).
 */

function cloneCombat(c: CombatState): CombatState {
  return {
    ...c,
    enemies: c.enemies.map((e) => ({ ...e, st: { ...e.st } })),
    player: { ...c.player, st: { ...c.player.st }, powers: { ...c.player.powers } },
    draw: c.draw.slice(),
    hand: c.hand.slice(),
    discard: c.discard.slice(),
    exhausted: c.exhausted.slice(),
    chain: { ...c.chain },
    prismsThisTurn: c.prismsThisTurn.slice(),
  };
}

export function simClone(run: RunState, rng: RngState): RunState {
  return {
    ...run,
    rng,
    stats: { ...run.stats },
    flags: { ...run.flags },
    combat: run.combat ? cloneCombat(run.combat) : null,
  };
}

/** Graine privée dérivée de l'état visible (le bot reste déterministe). */
export function privateSeed(run: RunState): number {
  const c = run.combat;
  let h = (run.seed ^ 0x9e3779b9) >>> 0;
  const mix = (n: number) => {
    h = Math.imul(h ^ n, 16777619) >>> 0;
  };
  mix(run.stats.floors);
  mix(run.stats.turns);
  if (c) {
    mix(c.turn);
    mix(c.player.energy);
    for (const card of c.hand) mix(card.uid);
  }
  return h;
}

/** Copie de travail : aléa privé et pioche remélangée, l'ordre réel reste caché. */
export function hiddenInfoClone(run: RunState): RunState {
  const sim = simClone(run, { s: privateSeed(run) });
  if (sim.combat) {
    // ordre canonique avant le mélange : la copie ne dépend pas de l'ordre réel
    sim.combat.draw.sort((a, b) => a.uid - b.uid);
    shuffle(sim.rng, sim.combat.draw);
  }
  return sim;
}
