package dev.kevin.kevarcane.domain.engine

import dev.kevin.kevarcane.domain.data.Cards
import dev.kevin.kevarcane.domain.engine.CombatCore.BASE_ENERGY
import dev.kevin.kevarcane.domain.engine.CombatCore.HAND_SIZE
import dev.kevin.kevarcane.domain.engine.CombatCore.applyStatus
import dev.kevin.kevarcane.domain.engine.CombatCore.cb
import dev.kevin.kevarcane.domain.engine.CombatCore.drawCards
import dev.kevin.kevarcane.domain.engine.CombatCore.gainBlock
import dev.kevin.kevarcane.domain.engine.CombatCore.has
import dev.kevin.kevarcane.domain.engine.CombatCore.heal
import dev.kevin.kevarcane.domain.engine.CombatCore.hurtEnemy
import dev.kevin.kevarcane.domain.engine.CombatCore.hurtEnemyRaw
import dev.kevin.kevarcane.domain.engine.CombatCore.hurtPlayer
import dev.kevin.kevarcane.domain.engine.CombatCore.playerDamage
import dev.kevin.kevarcane.domain.model.CardInst
import dev.kevin.kevarcane.domain.model.CardType
import dev.kevin.kevarcane.domain.model.Chain
import dev.kevin.kevarcane.domain.model.CombatKind
import dev.kevin.kevarcane.domain.model.CombatState
import dev.kevin.kevarcane.domain.model.Effect
import dev.kevin.kevarcane.domain.model.EnemyState
import dev.kevin.kevarcane.domain.model.GameEvent
import dev.kevin.kevarcane.domain.model.PlayerCombat
import dev.kevin.kevarcane.domain.model.PowerId
import dev.kevin.kevarcane.domain.model.RunState
import dev.kevin.kevarcane.domain.model.Screen
import dev.kevin.kevarcane.domain.model.StatusKey
import dev.kevin.kevarcane.domain.model.Statuses
import dev.kevin.kevarcane.domain.model.Target
import kotlin.math.max

/** Déroulé d'un combat : mise en place, cartes jouées, tours (`src/engine/combat.ts`). */
object Combat {
    fun start(
        run: RunState,
        kind: CombatKind,
        enemyIds: List<String>,
    ): List<GameEvent> {
        val deck = Rng.shuffle(run.rng, run.deck.mapTo(mutableListOf()) { it.copy() })
        val c =
            CombatState(
                kind = kind,
                enemies = mutableListOf(),
                player =
                    PlayerCombat(
                        hp = run.hp,
                        maxHp = run.maxHp,
                        block = 0,
                        energy = 0,
                        maxEnergy = BASE_ENERGY + if (has(run, "couronne")) 1 else 0,
                        st = Statuses(),
                    ),
                draw = deck,
                hand = mutableListOf(),
                discard = mutableListOf(),
                exhausted = mutableListOf(),
                turn = 0,
                chain = Chain(null, 0),
                prismsThisTurn = mutableListOf(),
                fusionsThisCombat = 0,
                echo = false,
                attacksThisTurn = 0,
                nextEnemyUid = 1,
                outcome = null,
            )
        run.combat = c
        run.screen = Screen.COMBAT
        for (id in enemyIds) c.enemies += EnemyBrain.spawnEnemy(run, c, id)
        val ev = mutableListOf<GameEvent>()
        if (has(run, "braise")) {
            ev += GameEvent.Relic("braise")
            for (e in c.liveEnemies()) applyStatus(e.st, StatusKey.BURN, 2, Target.Enemy(e.uid), ev)
        }
        startPlayerTurn(run, ev)
        return ev
    }

    // ───────────────────────── Jouer une carte ─────────────────────────

    fun canPlay(
        run: RunState,
        card: CardInst,
    ): Boolean {
        val c = run.combat ?: return false
        if (c.outcome != null) return false
        if (Cards.def(card.id).unplayable) return false
        return CardRules.cost(card) <= c.player.energy
    }

    @Suppress("CyclomaticComplexMethod", "LongMethod")
    private fun resolve(
        run: RunState,
        effects: List<Effect>,
        target: EnemyState?,
        ev: Events,
        isAttack: Boolean,
    ) {
        val c = cb(run)
        for (fx in effects) {
            if (c.outcome != null) return
            val chainN = c.chain.n
            when (fx) {
                is Effect.Dmg -> {
                    var base = fx.n + fx.perChain * chainN + c.player.st.strength
                    if (isAttack && c.attacksThisTurn == 0 && has(run, "dague")) base += DAGUE
                    base = playerDamage(run, base)
                    repeat(fx.hits) {
                        if (fx.all) {
                            for (e in c.liveEnemies()) hurtEnemy(run, e, base, ev, true)
                        } else if (target != null && !target.dead) {
                            hurtEnemy(run, target, base, ev, true)
                        }
                    }
                }
                is Effect.Block -> gainBlock(run, fx.n + fx.perChain * chainN, ev)
                is Effect.Draw -> drawCards(run, fx.n, ev)
                is Effect.Energy -> c.player.energy += fx.n
                is Effect.Debuff ->
                    if (fx.all) {
                        for (e in c.liveEnemies()) applyStatus(e.st, fx.status, fx.n, Target.Enemy(e.uid), ev)
                    } else if (target != null && !target.dead) {
                        applyStatus(target.st, fx.status, fx.n, Target.Enemy(target.uid), ev)
                    }
                is Effect.Heal -> heal(run, fx.n, ev)
                is Effect.Strength -> applyStatus(c.player.st, StatusKey.STRENGTH, fx.n, Target.Player, ev)
                is Effect.Thorns -> applyStatus(c.player.st, StatusKey.THORNS, fx.n, Target.Player, ev)
                is Effect.Chain -> {
                    c.chain.n += fx.n
                    run.stats.maxChain = max(run.stats.maxChain, c.chain.n)
                    ev += GameEvent.ChainChanged(c.chain.prism, c.chain.n)
                }
                Effect.Echo -> c.echo = true
                is Effect.Detonate ->
                    if (target != null && !target.dead) {
                        val dmg = playerDamage(run, fx.mult * target.st.burn)
                        target.st.burn = 0
                        hurtEnemy(run, target, dmg, ev, true)
                    }
                is Effect.Rainbow ->
                    if (target != null && !target.dead) {
                        val dmg = playerDamage(run, fx.n * c.prismsThisTurn.size + c.player.st.strength)
                        hurtEnemy(run, target, dmg, ev, true)
                    }
                is Effect.IfChain -> if (chainN >= fx.min) resolve(run, fx.then, target, ev, isAttack)
                is Effect.Power -> {
                    val cur = c.player.power(fx.id)
                    c.player.powers[fx.id.wire] = cur + fx.n
                    ev += GameEvent.Power(fx.id, cur + fx.n)
                }
            }
        }
    }

    fun playCard(
        run: RunState,
        uid: Int,
        targetUid: Int?,
    ): List<GameEvent> {
        val c = cb(run)
        val idx = c.hand.indexOfFirst { it.uid == uid }
        require(idx >= 0) { "Carte $uid absente de la main" }
        val card = c.hand[idx]
        require(canPlay(run, card)) { "Carte ${card.id} injouable" }
        val d = Cards.def(card.id)
        var target: EnemyState? = null
        if (CardRules.needsTarget(card)) {
            val live = c.liveEnemies()
            target = (if (targetUid != null) live.firstOrNull { it.uid == targetUid } else null) ?: live.firstOrNull()
        }
        val ev = mutableListOf<GameEvent>()
        c.player.energy -= CardRules.cost(card)
        c.hand.removeAt(idx)
        ev += GameEvent.Play(uid, card.id, d.prism)
        Resonance.advance(run, d.prism, ev)
        val isAttack = d.type == CardType.ATTAQUE
        val times = if (c.echo && d.type != CardType.POUVOIR) 2 else 1
        if (times == 2) c.echo = false
        repeat(times) { resolve(run, CardRules.effects(card), target, ev, isAttack) }
        if (isAttack) c.attacksThisTurn++
        if (d.type == CardType.POUVOIR || CardRules.exhaust(card)) c.exhausted += card else c.discard += card
        return ev
    }

    // ───────────────────────── Tours ─────────────────────────

    private fun startPlayerTurn(
        run: RunState,
        ev: Events,
    ) {
        val c = cb(run)
        val p = c.player
        c.turn++
        run.stats.turns++
        ev += GameEvent.Turn(enemy = false, turn = c.turn)
        p.block = 0
        // Coquillage : accordé après la remise à zéro du bouclier (sinon il était perdu).
        if (c.turn == 1 && has(run, "coquillage")) {
            p.block += COQUILLAGE
            ev += GameEvent.Relic("coquillage")
            ev += GameEvent.Block(Target.Player, COQUILLAGE)
        }
        if (p.st.burn > 0) {
            hurtPlayer(run, p.st.burn, ev, null, true)
            p.st.burn--
            if (c.outcome != null) return
        }
        c.chain = Chain(null, 0)
        c.prismsThisTurn = mutableListOf()
        c.attacksThisTurn = 0
        c.echo = false
        p.energy = p.maxEnergy + p.power(PowerId.AUBE) + if (c.turn == 1 && has(run, "sablier")) 1 else 0
        val croissance = p.power(PowerId.CROISSANCE)
        if (croissance != 0) applyStatus(p.st, StatusKey.STRENGTH, croissance, Target.Player, ev)
        val fournaise = p.power(PowerId.FOURNAISE)
        if (fournaise != 0) for (e in c.liveEnemies()) applyStatus(e.st, StatusKey.BURN, fournaise, Target.Enemy(e.uid), ev)
        drawCards(run, HAND_SIZE, ev)
    }

    @Suppress("CyclomaticComplexMethod") // suit pas à pas `endTurn` du jeu web (combat.ts)
    fun endTurn(run: RunState): List<GameEvent> {
        val c = cb(run)
        check(c.outcome == null) { "Combat terminé" }
        val ev = mutableListOf<GameEvent>()
        val p = c.player
        c.discard.addAll(c.hand)
        c.hand = mutableListOf()
        val abysses = p.power(PowerId.ABYSSES)
        if (abysses != 0) gainBlock(run, abysses, ev)
        // Les malus du joueur s'usent à la fin du tour ennemi, et seulement ceux
        // déjà présents avant : un Givre ou une Fragilité infligé ce tour-ci
        // s'applique bien au tour suivant.
        val hadFrost = p.st.frost > 0
        val hadFragile = p.st.fragile > 0
        ev += GameEvent.Turn(enemy = true, turn = c.turn)
        for (e in c.liveEnemies()) {
            if (c.outcome != null) break
            if (e.dead) continue
            e.block = 0
            if (e.st.burn > 0) {
                val b = e.st.burn
                e.st.burn--
                hurtEnemyRaw(run, e, b, ev)
                if (e.dead || c.outcome != null) continue
            }
            EnemyBrain.act(run, e, ev)
            if (e.st.frost > 0) e.st.frost--
            if (e.st.fragile > 0) e.st.fragile--
            e.lastMove = e.moveId
            e.turn++
        }
        if (c.outcome != null) return ev
        if (hadFrost && p.st.frost > 0) p.st.frost--
        if (hadFragile && p.st.fragile > 0) p.st.fragile--
        for (e in c.liveEnemies()) {
            if (e.lastMove == e.moveId || e.turn > 0) e.moveId = EnemyBrain.chooseMove(run, e)
        }
        startPlayerTurn(run, ev)
        return ev
    }

    private const val DAGUE = 4
    private const val COQUILLAGE = 8
}
