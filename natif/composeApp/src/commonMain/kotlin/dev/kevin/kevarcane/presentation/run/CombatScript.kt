package dev.kevin.kevarcane.presentation.run

import dev.kevin.kevarcane.domain.data.Enemies
import dev.kevin.kevarcane.domain.model.FusionId
import dev.kevin.kevarcane.domain.model.GameEvent
import dev.kevin.kevarcane.domain.model.Prism
import dev.kevin.kevarcane.domain.model.RunState
import dev.kevin.kevarcane.domain.model.StatusKey
import dev.kevin.kevarcane.domain.model.Target
import dev.kevin.kevarcane.presentation.feedback.Sfx

/** Un temps de l'animation : l'affichage après ce temps, ses effets, ses sons, puis une attente (ms, vitesse normale). */
data class Beat(
    val display: CombatDisplay,
    val fx: List<Fx> = emptyList(),
    val sfx: List<Sfx> = emptyList(),
    val waitMs: Int = 0,
)

/**
 * Traduit les événements du moteur en temps d'animation, avec les durées de `src/ui/screens/combat-fx.ts`.
 * Fonction pure : l'état du jeu n'est jamais modifié, seul l'affichage avance.
 */
object CombatScript {
    const val BIG_HIT = 15

    fun build(
        before: RunState,
        events: List<GameEvent>,
        after: RunState,
    ): List<Beat> {
        val c = before.combat ?: return emptyList()
        var d = CombatDisplay.of(c)
        var enemyPhase = false
        val beats = mutableListOf<Beat>()
        for (ev in events) {
            val beat = step(ev, d, enemyPhase, before, after) ?: continue
            if (ev is GameEvent.Turn && ev.enemy) enemyPhase = true
            d = beat.display
            beats += beat
        }
        return beats
    }

    private fun key(t: Target): Int =
        when (t) {
            Target.Player -> PLAYER
            is Target.Enemy -> t.uid
        }

    private fun CombatDisplay.withUnit(
        k: Int,
        f: (UnitView) -> UnitView,
    ): CombatDisplay = units[k]?.let { copy(units = units + (k to f(it))) } ?: this

    @Suppress("CyclomaticComplexMethod", "LongMethod")
    private fun step(
        ev: GameEvent,
        d: CombatDisplay,
        enemyPhase: Boolean,
        before: RunState,
        after: RunState,
    ): Beat? =
        when (ev) {
            is GameEvent.Play ->
                Beat(
                    d.copy(played = d.played + ev.uid),
                    listOf(Fx.CardPlayed(ev.uid, ev.prism)),
                    listOf(Sfx.CARD),
                    160,
                )
            is GameEvent.ChainChanged ->
                Beat(
                    d.copy(chainPrism = ev.prism, chainN = ev.n),
                    sfx =
                        if (ev.n >=
                            2
                        ) {
                            listOf(Sfx.CHAIN)
                        } else {
                            emptyList()
                        },
                )
            is GameEvent.Fusion -> fusion(d, ev.id, ev.power)
            is GameEvent.Turn -> turn(d, ev.enemy, enemyPhase)
            is GameEvent.EnemyMove -> {
                val id =
                    (
                        before.combat?.enemies?.firstOrNull { it.uid == ev.uid }
                            ?: after.combat?.enemies?.firstOrNull { it.uid == ev.uid }
                    )?.id
                val move = id?.let { Enemies.def(it).moves.firstOrNull { m -> m.id == ev.moveId } }
                Beat(d, listOfNotNull(Fx.Lunge(ev.uid), move?.let { Fx.FloatUp(ev.uid, FloatText.Move(it.name)) }), waitMs = 320)
            }
            is GameEvent.Damage -> damage(d, key(ev.target), ev.amount, ev.blocked, enemyPhase)
            is GameEvent.Block -> {
                val k = key(ev.target)
                Beat(
                    d.withUnit(k) { it.copy(block = it.block + ev.amount) },
                    if (ev.amount > 0) listOf(Fx.FloatUp(k, FloatText.Gain(ev.amount))) else emptyList(),
                    if (ev.amount > 0) listOf(Sfx.BLOCK) else emptyList(),
                    90,
                )
            }
            is GameEvent.Heal -> {
                val k = key(ev.target)
                val fx =
                    if (ev.amount >
                        0
                    ) {
                        listOf(Fx.FloatUp(k, FloatText.Heal(ev.amount)), Fx.Burst(k, Sparks.OfPrism(Prism.SEVE), 24))
                    } else {
                        emptyList()
                    }
                Beat(d.withUnit(k) { it.copy(hp = it.hp + ev.amount) }, fx, if (ev.amount > 0) listOf(Sfx.HEAL) else emptyList(), 90)
            }
            is GameEvent.Status ->
                Beat(
                    d,
                    listOf(Fx.FloatUp(key(ev.target), FloatText.Status(ev.status, ev.amount))),
                    if (ev.status == StatusKey.BURN) listOf(Sfx.BURN) else emptyList(),
                    70,
                )
            is GameEvent.Death ->
                Beat(
                    d.withUnit(ev.target) { it.copy(dead = true) },
                    listOf(Fx.Dying(ev.target), Fx.Burst(ev.target, Sparks.Death, 60)),
                    listOf(Sfx.DEATH),
                    380,
                )
            is GameEvent.Summon -> summon(d, ev.uid, after)
            is GameEvent.Phase2 -> Beat(d, listOf(Fx.ShowBanner(Banner.Phase(ev.line), 1600), Fx.Shake(ShakeLevel.M)), waitMs = 900)
            is GameEvent.Relic -> Beat(d, listOf(Fx.RelicProc(ev.id)))
            GameEvent.Revive ->
                Beat(
                    d,
                    listOf(Fx.ShowBanner(Banner.Revive, 1400), Fx.Burst(PLAYER, Sparks.OfPrism(Prism.BRAISE), 120)),
                    waitMs = 900,
                )
            is GameEvent.OutcomeReached -> Beat(d, waitMs = 300)
            is GameEvent.Draw, GameEvent.Shuffle, is GameEvent.Power -> null
        }

    private fun fusion(
        d: CombatDisplay,
        id: FusionId,
        power: Int,
    ) = Beat(
        d,
        listOf(Fx.Shake(ShakeLevel.L), Fx.Fusion(id, power)),
        listOf(Sfx.FUSION),
        if (id == FusionId.FLORAISON) 650 else 800,
    )

    private fun turn(
        d: CombatDisplay,
        enemy: Boolean,
        enemyPhase: Boolean,
    ): Beat? =
        when {
            enemy -> Beat(d, listOf(Fx.ShowBanner(Banner.EnemyTurn, 700)), waitMs = 500)
            enemyPhase -> Beat(d, listOf(Fx.ShowBanner(Banner.PlayerTurn, 700)), listOf(Sfx.TURN), 300)
            else -> null
        }

    private fun damage(
        d: CombatDisplay,
        k: Int,
        amount: Int,
        blocked: Int,
        enemyPhase: Boolean,
    ): Beat {
        val shown = d.withUnit(k) { it.copy(block = maxOf(0, it.block - blocked), hp = it.hp - amount) }
        val wait = if (enemyPhase) 220 else 110
        if (amount <= 0) {
            return if (blocked >
                0
            ) {
                Beat(shown, listOf(Fx.FloatUp(k, FloatText.Blocked)), listOf(Sfx.BLOCK), wait)
            } else {
                Beat(shown, waitMs = wait)
            }
        }
        val big = amount >= BIG_HIT
        val fx =
            mutableListOf(
                Fx.Hit(k),
                Fx.FloatUp(k, FloatText.Damage(amount, big)),
                Fx.Burst(k, if (k == PLAYER) Sparks.PlayerHit else Sparks.EnemyHit, 10 + minOf(30, amount)),
            )
        when {
            k == PLAYER -> fx += Fx.Shake(if (big) ShakeLevel.M else ShakeLevel.S)
            big -> fx += Fx.Shake(ShakeLevel.S)
        }
        return Beat(shown, fx, listOf(if (big) Sfx.BIG_HIT else Sfx.HIT), wait)
    }

    private fun summon(
        d: CombatDisplay,
        uid: Int,
        after: RunState,
    ): Beat {
        val e = after.combat?.enemies?.firstOrNull { it.uid == uid }
        val units = if (e != null) d.units + (uid to UnitView(e.hp, e.maxHp, e.block, false)) else d.units
        return Beat(d.copy(units = units, summoned = d.summoned + uid), listOf(Fx.Summoned(uid)), waitMs = 400)
    }

    /** Fin du combat : bandeau de victoire ou de défaite. */
    fun outro(
        d: CombatDisplay,
        win: Boolean,
    ): Beat =
        if (win) {
            Beat(d, listOf(Fx.ShowBanner(Banner.Win, 1100), Fx.Burst(null, Sparks.OfPrism(Prism.ECLAT), 120)), listOf(Sfx.VICTORY), 1100)
        } else {
            Beat(d, listOf(Fx.ShowBanner(Banner.Lose, 1300)), waitMs = 1100)
        }
}
