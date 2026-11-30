package dev.kevin.kevarcane.domain.engine

import dev.kevin.kevarcane.domain.data.Enemies
import dev.kevin.kevarcane.domain.model.CombatState
import dev.kevin.kevarcane.domain.model.EnemyState
import dev.kevin.kevarcane.domain.model.GameEvent
import dev.kevin.kevarcane.domain.model.Outcome
import dev.kevin.kevarcane.domain.model.RunState
import dev.kevin.kevarcane.domain.model.StatusKey
import dev.kevin.kevarcane.domain.model.Statuses
import dev.kevin.kevarcane.domain.model.Target
import dev.kevin.kevarcane.domain.model.Tier
import kotlin.math.floor
import kotlin.math.max
import kotlin.math.min

typealias Events = MutableList<GameEvent>

/**
 * Primitives du combat partagées par le moteur (dégâts, soins, pioche, statuts, morts),
 * comme `src/engine/combat-core.ts`. Aucune logique de tour ici : voir [Combat].
 */
object CombatCore {
    const val HAND_SIZE = 5
    const val MAX_HAND = 10
    const val BASE_ENERGY = 3
    const val MAX_ENEMIES = 4

    fun has(
        run: RunState,
        relic: String,
    ): Boolean = relic in run.relics

    fun cb(run: RunState): CombatState = checkNotNull(run.combat) { "Aucun combat en cours" }

    fun applyStatus(
        st: Statuses,
        k: StatusKey,
        n: Int,
        target: Target,
        ev: Events,
    ) {
        st[k] = st[k] + n
        ev += GameEvent.Status(target, k, n)
    }

    fun drawCards(
        run: RunState,
        n: Int,
        ev: Events,
    ) {
        val c = cb(run)
        var drawn = 0
        while (drawn < n) {
            if (c.hand.size >= MAX_HAND) break
            if (c.draw.isEmpty()) {
                if (c.discard.isEmpty()) break
                c.draw = Rng.shuffle(run.rng, c.discard)
                c.discard = mutableListOf()
                ev += GameEvent.Shuffle
            }
            val card = c.draw.removeLastOrNull() ?: break
            c.hand += card
            drawn++
        }
        if (drawn > 0) ev += GameEvent.Draw(drawn)
    }

    private fun killCheck(
        run: RunState,
        e: EnemyState,
        ev: Events,
    ) {
        val c = cb(run)
        if (e.dead || e.hp > 0) return
        e.hp = 0
        e.dead = true
        run.stats.kills++
        ev += GameEvent.Death(e.uid)
        if (Enemies.def(e.id).tier == Tier.BOSS) {
            for (o in c.liveEnemies()) {
                o.hp = 0
                o.dead = true
                ev += GameEvent.Death(o.uid)
            }
        }
        if (c.liveEnemies().isEmpty() && c.outcome == null) {
            c.outcome = Outcome.WIN
            ev += GameEvent.OutcomeReached(Outcome.WIN)
        }
    }

    private fun phaseCheck(
        e: EnemyState,
        ev: Events,
    ) {
        val p2 = Enemies.def(e.id).phase2 ?: return
        if (!e.dead && e.phase == 1 && e.hp < e.maxHp * p2.below) {
            e.phase = 2
            // -1 : l'ennemi termine le coup déjà annoncé, puis son compteur repasse à 0
            // et la phase 2 commence par le premier coup de son cycle.
            e.turn = -1
            ev += GameEvent.Phase2(e.uid, p2.line)
        }
    }

    /** Inflige des dégâts à un ennemi (bouclier, fragilité). Renvoie les PV perdus. */
    fun hurtEnemy(
        run: RunState,
        e: EnemyState,
        raw: Int,
        ev: Events,
        fromAttack: Boolean,
    ): Int {
        if (e.dead) return 0
        var d = raw
        if (e.st.fragile > 0) d = floor(d * FRAGILE).toInt()
        d = max(0, d)
        val blocked = min(e.block, d)
        e.block -= blocked
        val lost = min(e.hp, d - blocked)
        e.hp -= d - blocked
        run.stats.damageDealt += lost
        ev += GameEvent.Damage(Target.Enemy(e.uid), d - blocked, blocked)
        if (fromAttack && e.st.thorns > 0) hurtPlayer(run, e.st.thorns, ev, null, true)
        phaseCheck(e, ev)
        killCheck(run, e, ev)
        return lost
    }

    /** Brûlure : ignore le bouclier et la fragilité. */
    fun hurtEnemyRaw(
        run: RunState,
        e: EnemyState,
        n: Int,
        ev: Events,
    ) {
        val lost = min(e.hp, n)
        e.hp -= n
        run.stats.damageDealt += lost
        ev += GameEvent.Damage(Target.Enemy(e.uid), n, 0)
        phaseCheck(e, ev)
        killCheck(run, e, ev)
    }

    fun hurtPlayer(
        run: RunState,
        amount: Int,
        ev: Events,
        attacker: EnemyState?,
        ignoreBlock: Boolean = false,
    ) {
        val c = cb(run)
        val p = c.player
        if (c.outcome != null) return
        var d = max(0, amount)
        var blocked = 0
        if (!ignoreBlock) {
            blocked = min(p.block, d)
            p.block -= blocked
            d -= blocked
        }
        p.hp -= d
        ev += GameEvent.Damage(Target.Player, d, blocked)
        if (attacker != null && p.st.thorns > 0 && !attacker.dead) {
            hurtEnemy(run, attacker, p.st.thorns, ev, false)
        }
        if (p.hp <= 0) {
            if (has(run, "plume") && !run.flags.plumeUsed) {
                run.flags.plumeUsed = true
                p.hp = max(1, floor(p.maxHp * PLUME).toInt())
                ev += GameEvent.Relic("plume")
                ev += GameEvent.Revive
            } else {
                p.hp = 0
                c.outcome = Outcome.LOSE
                ev += GameEvent.OutcomeReached(Outcome.LOSE)
            }
        }
    }

    /** Givre sur le joueur : ses cartes infligent 25 % de dégâts en moins. */
    fun playerDamage(
        run: RunState,
        base: Int,
    ): Int = if (cb(run).player.st.frost > 0) floor(base * FROST).toInt() else base

    fun gainBlock(
        run: RunState,
        n: Int,
        ev: Events,
    ) {
        val c = cb(run)
        val v = max(0, n)
        c.player.block += v
        ev += GameEvent.Block(Target.Player, v)
    }

    fun heal(
        run: RunState,
        n: Int,
        ev: Events,
    ) {
        val p = cb(run).player
        val before = p.hp
        p.hp = min(p.maxHp, p.hp + n)
        ev += GameEvent.Heal(Target.Player, p.hp - before)
    }

    private const val FRAGILE = 1.5
    const val FROST = 0.75
    private const val PLUME = 0.4
}
