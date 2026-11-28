import type { RunState } from "../engine/types";

/**
 * Invariants d'un voyage, vérifiés après chaque action par les tests et la
 * simulation en CI. Lève une erreur explicite au premier écart.
 */
export function checkInvariants(run: RunState): void {
  const fail = (msg: string) => {
    throw new Error(`Invariant violé (graine ${run.seed}, écran ${run.screen}) : ${msg}`);
  };
  if (run.hp > run.maxHp) fail(`PV ${run.hp} > PV max ${run.maxHp}`);
  if (run.hp < 0) fail(`PV négatifs ${run.hp}`);
  if (run.gold < 0) fail(`or négatif ${run.gold}`);
  if (!Number.isFinite(run.hp) || !Number.isFinite(run.gold)) fail("valeur non finie");
  const uids = run.deck.map((c) => c.uid);
  if (new Set(uids).size !== uids.length) fail("uid de carte en double dans le deck");
  if (run.deck.some((c) => c.uid >= run.nextUid)) fail("uid de carte ≥ nextUid");
  if (new Set(run.relics).size !== run.relics.length) fail("talisman en double");
  const c = run.combat;
  if (run.screen === "combat" && !c) fail("écran de combat sans combat");
  if (c) {
    if (c.player.energy < 0) fail(`énergie négative ${c.player.energy}`);
    if (c.player.hp > c.player.maxHp) fail("PV de combat > PV max");
    if (c.player.block < 0) fail("bouclier négatif");
    if (c.hand.length > 10) fail(`main de ${c.hand.length} cartes`);
    for (const e of c.enemies) {
      if (e.hp > e.maxHp) fail(`ennemi ${e.id} au-dessus de ses PV max`);
      if (e.block < 0) fail(`bouclier ennemi négatif (${e.id})`);
      if (e.dead && e.hp > 0) fail(`ennemi mort avec des PV (${e.id})`);
      if (!e.dead && e.hp <= 0) fail(`ennemi vivant à ${e.hp} PV (${e.id})`);
    }
    if (c.enemies.filter((e) => !e.dead).length > 4) fail("plus de 4 ennemis vivants");
    const all = [...c.draw, ...c.hand, ...c.discard, ...c.exhausted].map((x) => x.uid);
    if (new Set(all).size !== all.length) fail("carte présente dans deux piles");
  }
}
