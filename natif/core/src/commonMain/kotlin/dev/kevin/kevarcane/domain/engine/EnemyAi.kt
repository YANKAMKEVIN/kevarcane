package dev.kevin.kevarcane.domain.engine

import dev.kevin.kevarcane.domain.data.Enemies
import dev.kevin.kevarcane.domain.engine.CombatCore.MAX_ENEMIES
import dev.kevin.kevarcane.domain.engine.CombatCore.applyStatus
import dev.kevin.kevarcane.domain.engine.CombatCore.cb
import dev.kevin.kevarcane.domain.engine.CombatCore.hurtPlayer
import dev.kevin.kevarcane.domain.model.CardInst
import dev.kevin.kevarcane.domain.model.CombatState
import dev.kevin.kevarcane.domain.model.EnemyAi
import dev.kevin.kevarcane.domain.model.EnemyEffect
import dev.kevin.kevarcane.domain.model.EnemyMove
import dev.kevin.kevarcane.domain.model.EnemyState
import dev.kevin.kevarcane.domain.model.GameEvent
import dev.kevin.kevarcane.domain.model.RunState
import dev.kevin.kevarcane.domain.model.StatusKey
import dev.kevin.kevarcane.domain.model.Statuses
import dev.kevin.kevarcane.domain.model.Target
import kotlin.math.floor
import kotlin.math.max
import kotlin.math.min

/** Dégâts annoncés par une intention : par coup, et nombre de coups. */
data class IntentDamage(
    val per: Int,
    val hits: Int,
)

/** IA ennemie : choix des coups, intentions affichées, exécution des coups (`src/engine/enemy-ai.ts`). */
object EnemyBrain {
    private fun currentAi(e: EnemyState): EnemyAi {
        val d = Enemies.def(e.id)
        val p2 = d.phase2
        return if (e.phase == 2 && p2 != null) p2.ai else d.ai
    }

    fun chooseMove(
        run: RunState,
        e: EnemyState,
    ): String {
        val d = Enemies.def(e.id)
        if (e.turn == 0 && e.phase == 1 && d.opener != null) return d.opener
        return when (val ai = currentAi(e)) {
            is EnemyAi.Cycle -> {
                val size = ai.order.size
                val idx = (if (d.opener != null && e.phase == 1) e.turn - 1 else e.turn) % size
                ai.order[(idx + size) % size]
            }
            is EnemyAi.Random -> {
                val pool = if (ai.noRepeat && ai.weights.size > 1) ai.weights.filter { it.first != e.lastMove } else ai.weights
                Rng.weighted(run.rng, pool)
            }
        }
    }

    fun moveOf(e: EnemyState): EnemyMove =
        Enemies.def(e.id).moves.firstOrNull { it.id == e.moveId } ?: error("Coup inconnu ${e.moveId} pour ${e.id}")

    /** Dégâts affichés sur l'intention (par coup) en tenant compte des statuts. */
    fun intentDamage(
        run: RunState,
        e: EnemyState,
    ): IntentDamage? {
        val atk = moveOf(e).effects.firstOrNull { it is EnemyEffect.Atk } as? EnemyEffect.Atk ?: return null
        return IntentDamage(enemyHitDamage(run, e, atk.n), atk.hits)
    }

    fun enemyHitDamage(
        run: RunState,
        e: EnemyState,
        base: Int,
    ): Int {
        val c = cb(run)
        var d = (base + e.st.strength).toDouble()
        if (e.st.frost > 0) d *= CombatCore.FROST
        if (c.player.st.fragile > 0) d *= PLAYER_FRAGILE
        return max(0, floor(d).toInt())
    }

    fun spawnEnemy(
        run: RunState,
        c: CombatState,
        id: String,
    ): EnemyState {
        val d = Enemies.def(id)
        val hp = Rng.int(run.rng, d.hp.first, d.hp.last)
        val e =
            EnemyState(
                uid = c.nextEnemyUid++,
                id = id,
                hp = hp,
                maxHp = hp,
                block = 0,
                st = Statuses(),
                moveId = "",
                lastMove = null,
                turn = 0,
                phase = 1,
                dead = false,
            )
        e.moveId = chooseMove(run, e)
        return e
    }

    /** Exécute le coup annoncé d'un ennemi. */
    @Suppress("CyclomaticComplexMethod")
    fun act(
        run: RunState,
        e: EnemyState,
        ev: Events,
    ) {
        val c = cb(run)
        val m = moveOf(e)
        ev += GameEvent.EnemyMove(e.uid, m.id)
        for (fx in m.effects) {
            if (c.outcome != null || e.dead) return
            when (fx) {
                is EnemyEffect.Atk ->
                    repeat(fx.hits) {
                        if (c.outcome == null && !e.dead) hurtPlayer(run, enemyHitDamage(run, e, fx.n), ev, e)
                    }
                is EnemyEffect.Block -> {
                    e.block += fx.n
                    ev += GameEvent.Block(Target.Enemy(e.uid), fx.n)
                }
                is EnemyEffect.BlockAll ->
                    for (o in c.liveEnemies()) {
                        o.block += fx.n
                        ev += GameEvent.Block(Target.Enemy(o.uid), fx.n)
                    }
                is EnemyEffect.Str -> applyStatus(e.st, StatusKey.STRENGTH, fx.n, Target.Enemy(e.uid), ev)
                is EnemyEffect.Thorns -> applyStatus(e.st, StatusKey.THORNS, fx.n, Target.Enemy(e.uid), ev)
                is EnemyEffect.Heal -> {
                    val before = e.hp
                    e.hp = min(e.maxHp, e.hp + fx.n)
                    ev += GameEvent.Heal(Target.Enemy(e.uid), e.hp - before)
                }
                is EnemyEffect.Debuff -> applyStatus(c.player.st, fx.status, fx.n, Target.Player, ev)
                is EnemyEffect.AddCard -> repeat(fx.n) { c.discard += CardInst(run.nextUid++, fx.id, false) }
                is EnemyEffect.Summon ->
                    if (c.liveEnemies().size < MAX_ENEMIES) {
                        val s = spawnEnemy(run, c, fx.id)
                        c.enemies += s
                        ev += GameEvent.Summon(s.uid)
                    } else {
                        e.block += SUMMON_BLOCK
                        ev += GameEvent.Block(Target.Enemy(e.uid), SUMMON_BLOCK)
                    }
            }
        }
    }

    private const val PLAYER_FRAGILE = 1.5
    private const val SUMMON_BLOCK = 10
}
