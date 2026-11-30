package dev.kevin.kevarcane.presentation.run

import dev.kevin.kevarcane.domain.model.CombatState
import dev.kevin.kevarcane.domain.model.Prism

/** PV et Bouclier montrés d'une unité, mis à jour au fil de l'animation. */
data class UnitView(
    val hp: Int,
    val maxHp: Int,
    val block: Int,
    val dead: Boolean,
)

/**
 * Ce que montre le combat pendant qu'une action s'anime : l'état d'avant l'action, corrigé événement par
 * événement (dégâts, Bouclier, morts, Résonance, cartes jouées, invocations). Jamais l'état du moteur.
 */
data class CombatDisplay(
    val units: Map<Int, UnitView>,
    val played: Set<Int> = emptySet(),
    val chainPrism: Prism?,
    val chainN: Int,
    val summoned: List<Int> = emptyList(),
) {
    companion object {
        fun of(c: CombatState): CombatDisplay {
            val units = LinkedHashMap<Int, UnitView>()
            units[PLAYER] = UnitView(c.player.hp, c.player.maxHp, c.player.block, false)
            for (e in c.enemies) units[e.uid] = UnitView(e.hp, e.maxHp, e.block, e.dead)
            return CombatDisplay(units, chainPrism = c.chain.prism, chainN = c.chain.n)
        }
    }
}
