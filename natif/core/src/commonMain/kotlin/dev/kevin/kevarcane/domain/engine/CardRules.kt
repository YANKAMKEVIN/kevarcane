package dev.kevin.kevarcane.domain.engine

import dev.kevin.kevarcane.domain.data.Cards
import dev.kevin.kevarcane.domain.model.CardInst
import dev.kevin.kevarcane.domain.model.Effect
import dev.kevin.kevarcane.domain.model.PowerId
import dev.kevin.kevarcane.domain.model.StatusKey

/** Ce que vaut une carte (améliorée ou non) et son texte, comme `src/engine/cards.ts`. */
object CardRules {
    fun cost(c: CardInst): Int {
        val d = Cards.def(c.id)
        return if (c.up) d.up.cost ?: d.cost else d.cost
    }

    fun effects(c: CardInst): List<Effect> {
        val d = Cards.def(c.id)
        return if (c.up) d.up.effects ?: d.effects else d.effects
    }

    fun exhaust(c: CardInst): Boolean {
        val d = Cards.def(c.id)
        if (c.up && d.up.exhaust != null) return d.up.exhaust
        return d.exhaust
    }

    fun canUpgrade(c: CardInst): Boolean = !c.up && !Cards.def(c.id).unplayable

    fun name(c: CardInst): String = Cards.def(c.id).name + if (c.up) "+" else ""

    /** Les cartes qui ciblent un seul ennemi. */
    fun needsTarget(c: CardInst): Boolean = needsTarget(effects(c))

    private fun needsTarget(es: List<Effect>): Boolean =
        es.any {
            when (it) {
                is Effect.IfChain -> needsTarget(it.then)
                is Effect.Dmg -> !it.all
                is Effect.Debuff -> !it.all
                is Effect.Detonate, is Effect.Rainbow -> true
                else -> false
            }
        }

    fun text(c: CardInst): String {
        val d = Cards.def(c.id)
        if (d.unplayable) return "Injouable. Encombre ta main."
        var t = describe(effects(c))
        if (exhaust(c)) t += " Consumée."
        return t
    }

    fun describe(effects: List<Effect>): String = effects.joinToString(" ") { one(it) }

    private fun perChain(n: Int) = if (n != 0) " (+$n/Résonance)" else ""

    private fun allTxt(all: Boolean) = if (all) " à tous les ennemis" else ""

    private val DEBUFF_NAME = mapOf(StatusKey.BURN to "Brûlure", StatusKey.FROST to "Givre", StatusKey.FRAGILE to "Fragilité")

    @Suppress("CyclomaticComplexMethod")
    private fun one(e: Effect): String =
        when (e) {
            is Effect.Dmg -> {
                val hits = if (e.hits > 1) " ${e.hits} fois" else ""
                "Inflige ${e.n}${perChain(e.perChain)} dégâts${allTxt(e.all)}$hits."
            }
            is Effect.Block -> "Gagne ${e.n}${perChain(e.perChain)} Bouclier."
            is Effect.Draw -> "Pioche ${e.n} carte${if (e.n > 1) "s" else ""}."
            is Effect.Energy -> "Gagne ${e.n} énergie."
            is Effect.Debuff -> "Applique ${e.n} ${DEBUFF_NAME[e.status]}${allTxt(e.all)}."
            is Effect.Heal -> "Soigne ${e.n} PV."
            is Effect.Strength -> "Gagne ${e.n} Force."
            is Effect.Thorns -> "Gagne ${e.n} Épines."
            is Effect.Chain -> "+${e.n} Résonance supplémentaire."
            Effect.Echo -> "La prochaine carte jouée ce tour s'active deux fois."
            is Effect.Detonate -> "Inflige ${e.mult}× la Brûlure de la cible en dégâts, puis retire sa Brûlure."
            is Effect.Rainbow -> "Inflige ${e.n} dégâts par Prisme différent joué ce tour."
            is Effect.IfChain -> "Résonance ${e.min}+ : ${e.then.joinToString(" ") { one(it) }.removeSuffix(".")}."
            is Effect.Power -> powerText(e.id, e.n)
        }

    fun powerText(
        id: PowerId,
        n: Int,
    ): String =
        when (id) {
            PowerId.FOURNAISE -> "Au début de chaque tour, inflige $n Brûlure à tous les ennemis."
            PowerId.ABYSSES -> "À la fin de chaque tour, gagne $n Bouclier."
            PowerId.CROISSANCE -> "Au début de chaque tour, gagne $n Force."
            PowerId.CRISTALLISATION -> "Les Fusions se déclenchent avec 1 Résonance de moins."
            PowerId.AUBE -> "Au début de chaque tour, gagne $n énergie."
        }
}
