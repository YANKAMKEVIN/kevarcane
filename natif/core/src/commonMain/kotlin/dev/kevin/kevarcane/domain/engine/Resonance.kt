package dev.kevin.kevarcane.domain.engine

import dev.kevin.kevarcane.domain.engine.CombatCore.applyStatus
import dev.kevin.kevarcane.domain.engine.CombatCore.cb
import dev.kevin.kevarcane.domain.engine.CombatCore.drawCards
import dev.kevin.kevarcane.domain.engine.CombatCore.gainBlock
import dev.kevin.kevarcane.domain.engine.CombatCore.has
import dev.kevin.kevarcane.domain.engine.CombatCore.heal
import dev.kevin.kevarcane.domain.engine.CombatCore.hurtEnemy
import dev.kevin.kevarcane.domain.model.FusionId
import dev.kevin.kevarcane.domain.model.GameEvent
import dev.kevin.kevarcane.domain.model.PowerId
import dev.kevin.kevarcane.domain.model.Prism
import dev.kevin.kevarcane.domain.model.RunState
import dev.kevin.kevarcane.domain.model.StatusKey
import dev.kevin.kevarcane.domain.model.Target
import kotlin.math.max

/** Nom, règle et couleurs d'une Fusion. */
data class FusionInfo(
    val name: String,
    val text: String,
    val colors: Pair<Prism, Prism>,
)

/** Résonance (chaîne d'un même Prisme) et Fusions (changement de Prisme au seuil), comme `src/engine/resonance.ts`. */
object Resonance {
    val INFO: Map<FusionId, FusionInfo> =
        mapOf(
            FusionId.VAPEUR to
                FusionInfo("Vapeur", "Braise + Marée : 3 dégâts × Résonance à tous les ennemis.", Prism.BRAISE to Prism.MAREE),
            FusionId.INCENDIE to
                FusionInfo("Incendie", "Braise + Sève : 2 Brûlure × Résonance à tous les ennemis.", Prism.BRAISE to Prism.SEVE),
            FusionId.FLORAISON to
                FusionInfo("Floraison", "Marée + Sève : soigne la Résonance et gagne 3 Bouclier × Résonance.", Prism.MAREE to Prism.SEVE),
        )

    fun threshold(run: RunState): Int {
        val c = cb(run)
        var t = BASE_THRESHOLD
        if (has(run, "oeil")) t -= 1
        t -= c.player.power(PowerId.CRISTALLISATION)
        return max(MIN_THRESHOLD, t)
    }

    fun fusionOf(
        a: Prism,
        b: Prism,
    ): FusionId? {
        val key = listOf(a.wire, b.wire).sorted().joinToString("+")
        return when (key) {
            "braise+maree" -> FusionId.VAPEUR
            "braise+seve" -> FusionId.INCENDIE
            "maree+seve" -> FusionId.FLORAISON
            else -> null
        }
    }

    fun advance(
        run: RunState,
        prism: Prism?,
        ev: Events,
    ) {
        val c = cb(run)
        if (prism == null) return
        if (prism !in c.prismsThisTurn) c.prismsThisTurn += prism
        val ch = c.chain
        val current = ch.prism
        if (prism == Prism.ECLAT) {
            ch.n += 1 + if (has(run, "sceau")) 1 else 0
        } else if (current == null || current == prism) {
            ch.prism = prism
            ch.n += 1
        } else {
            val fusion = fusionOf(current, prism)
            if (fusion != null && ch.n >= threshold(run)) trigger(run, fusion, ch.n, ev)
            ch.prism = prism
            ch.n = 1
        }
        run.stats.maxChain = max(run.stats.maxChain, ch.n)
        ev += GameEvent.ChainChanged(ch.prism, ch.n)
    }

    fun trigger(
        run: RunState,
        id: FusionId,
        power: Int,
        ev: Events,
    ) {
        val c = cb(run)
        c.fusionsThisCombat++
        run.stats.fusions++
        ev += GameEvent.Fusion(id, power)
        val bonus = if (has(run, "lanterne")) LANTERN_BONUS else 0
        when (id) {
            FusionId.VAPEUR -> for (e in c.liveEnemies()) hurtEnemy(run, e, 3 * power + bonus, ev, false)
            FusionId.INCENDIE -> {
                for (e in c.liveEnemies()) applyStatus(e.st, StatusKey.BURN, 2 * power, Target.Enemy(e.uid), ev)
                if (bonus > 0) for (e in c.liveEnemies()) hurtEnemy(run, e, bonus, ev, false)
            }
            FusionId.FLORAISON -> {
                heal(run, power, ev)
                gainBlock(run, 3 * power, ev)
                if (bonus > 0) for (e in c.liveEnemies()) hurtEnemy(run, e, bonus, ev, false)
            }
        }
        if (has(run, "lanterne")) ev += GameEvent.Relic("lanterne")
        if (has(run, "miroir") && c.outcome == null) {
            ev += GameEvent.Relic("miroir")
            drawCards(run, 1, ev)
        }
    }

    private const val BASE_THRESHOLD = 3
    private const val MIN_THRESHOLD = 2
    private const val LANTERN_BONUS = 4
}
