package dev.kevin.kevarcane.domain.engine

import dev.kevin.kevarcane.domain.data.Cards
import dev.kevin.kevarcane.domain.data.Enemies
import dev.kevin.kevarcane.domain.data.Events
import dev.kevin.kevarcane.domain.data.Relics
import dev.kevin.kevarcane.domain.engine.CombatCore.has
import dev.kevin.kevarcane.domain.model.Action
import dev.kevin.kevarcane.domain.model.CombatKind
import dev.kevin.kevarcane.domain.model.EventState
import dev.kevin.kevarcane.domain.model.GameEvent
import dev.kevin.kevarcane.domain.model.NodeType
import dev.kevin.kevarcane.domain.model.Outcome
import dev.kevin.kevarcane.domain.model.RelicRarity
import dev.kevin.kevarcane.domain.model.RewardState
import dev.kevin.kevarcane.domain.model.RunState
import dev.kevin.kevarcane.domain.model.Screen
import dev.kevin.kevarcane.domain.model.TreasureState
import kotlin.math.max
import kotlin.math.min

/** Action refusée par le moteur (l'état n'a pas changé). */
class IllegalAction(
    message: String,
) : IllegalStateException(message)

private fun fail(msg: String): Nothing = throw IllegalAction(msg)

/** Le voyage : création, navigation entre étapes, écrans et actions (`src/engine/run.ts`). */
object RunEngine {
    const val START_HP = 75
    const val START_GOLD = 99

    fun newRun(seed: Long): RunState {
        val rng = Rng.create(seed)
        val run =
            RunState(
                seed = seed,
                rng = rng,
                act = 1,
                map = MapGen.generate(rng),
                pos = null,
                visited = mutableListOf(),
                hp = START_HP,
                maxHp = START_HP,
                gold = START_GOLD,
                deck = mutableListOf(),
                relics = mutableListOf("lanterne"),
                screen = Screen.MAP,
                combat = null,
                reward = null,
                shop = null,
                event = null,
                treasure = null,
                nextUid = 1,
            )
        for (id in Cards.STARTER_DECK) run.deck += Loot.mkCard(run, id)
        return run
    }

    // ───────────────────────── Navigation ─────────────────────────

    private fun enterNode(
        run: RunState,
        id: Int,
    ): List<GameEvent> {
        val node = MapGen.node(run.map, id)
        run.pos = id
        run.visited += id
        run.stats.floors++
        val enc = Enemies.encounters(run.act)
        return when (node.type) {
            NodeType.COMBAT -> {
                val group = Rng.pick(run.rng, if (node.row < EASY_ROWS) enc.easy else enc.normal)
                Combat.start(run, CombatKind.NORMAL, group)
            }
            NodeType.ELITE -> Combat.start(run, CombatKind.ELITE, Rng.pick(run.rng, enc.elite))
            NodeType.BOSS -> Combat.start(run, CombatKind.BOSS, enc.boss)
            NodeType.FEU -> {
                run.screen = Screen.FEU
                emptyList()
            }
            NodeType.MARCHAND -> {
                run.shop = Loot.buildShop(run)
                run.screen = Screen.SHOP
                emptyList()
            }
            NodeType.TRESOR -> {
                val r = Loot.randomRelic(run)
                run.treasure = TreasureState(r ?: "", false)
                if (r == null) Loot.gainGold(run, TREASURE_GOLD)
                run.screen = Screen.TRESOR
                emptyList()
            }
            NodeType.EVENEMENT -> {
                var pool = Events.ALL.filter { it.id !in run.flags.seenEvents }
                if (pool.isEmpty()) pool = Events.ALL
                val ev = Rng.pick(run.rng, pool)
                run.flags.seenEvents += ev.id
                run.event = EventState(ev.id, null)
                run.screen = Screen.EVENEMENT
                emptyList()
            }
        }
    }

    private fun afterCombat(run: RunState) {
        val c = run.combat ?: return
        val outcome = c.outcome ?: return
        if (outcome == Outcome.LOSE) {
            run.hp = 0
            run.screen = Screen.DEFAITE
            run.combat = null
            return
        }
        run.hp = max(1, c.player.hp)
        if (has(run, "graine")) run.hp = min(run.maxHp, run.hp + GRAINE)
        val kind = c.kind
        val gold =
            when (kind) {
                CombatKind.BOSS -> Rng.int(run.rng, 90, 110)
                CombatKind.ELITE -> Rng.int(run.rng, 28, 38) + if (has(run, "carte_ciel")) CARTE_CIEL else 0
                CombatKind.NORMAL -> Rng.int(run.rng, 12, 20)
            }
        val cards = Loot.cardChoices(run, kind)
        val relic = if (kind == CombatKind.ELITE) Loot.randomRelic(run) else null
        val reward = RewardState(gold = gold, goldTaken = false, cards = cards, relic = relic, relicChoices = null)
        run.reward = reward
        if (kind == CombatKind.BOSS) {
            val choices = mutableListOf<String>()
            repeat(BOSS_RELICS) {
                val pool =
                    Relics.ALL.filter {
                        (it.rarity == RelicRarity.BOSS || it.rarity == RelicRarity.RARE) && it.id !in run.relics && it.id !in choices
                    }
                if (pool.isNotEmpty()) choices += Rng.pick(run.rng, pool).id
            }
            reward.relicChoices = choices.ifEmpty { null }
        }
        run.combat = null
        run.screen = Screen.REWARD
    }

    private fun leaveReward(run: RunState) {
        val node = run.pos?.let { MapGen.node(run.map, it) }
        run.reward = null
        run.screen =
            when {
                node?.type != NodeType.BOSS -> Screen.MAP
                run.act == 3 -> Screen.VICTOIRE
                else -> Screen.ACTE
            }
    }

    // ───────────────────────── Écrans ─────────────────────────

    private fun onMap(
        run: RunState,
        a: Action,
    ): List<GameEvent> {
        if (a !is Action.Node) fail("Action $a impossible sur la carte")
        if (MapGen.reachable(run.map, run.pos).none { it.id == a.id }) fail("Nœud ${a.id} inaccessible")
        return enterNode(run, a.id)
    }

    private fun onCombat(
        run: RunState,
        a: Action,
    ): List<GameEvent> {
        val ev =
            when (a) {
                is Action.Play -> {
                    val c = run.combat
                    val card = c?.hand?.firstOrNull { it.uid == a.uid }
                    if (c == null || card == null || !Combat.canPlay(run, card)) fail("Carte injouable")
                    Combat.playCard(run, a.uid, a.target)
                }
                Action.EndTurn -> Combat.endTurn(run)
                else -> fail("Action $a impossible en combat")
            }
        if (run.combat?.outcome != null) afterCombat(run)
        return ev
    }

    private fun onReward(
        run: RunState,
        a: Action,
    ): List<GameEvent> {
        val r = run.reward ?: fail("Pas de récompense")
        when (a) {
            Action.TakeGold -> {
                if (r.goldTaken) fail("Or déjà pris")
                r.goldTaken = true
                Loot.gainGold(run, r.gold)
            }
            is Action.TakeCard -> {
                val c = r.cards?.getOrNull(a.index) ?: fail("Carte absente")
                run.deck += c
                r.cards = null
            }
            Action.SkipCards -> r.cards = null
            is Action.TakeRelic -> takeRewardRelic(run, r, a)
            Action.Leave -> {
                if (!r.goldTaken) Loot.gainGold(run, r.gold)
                leaveReward(run)
            }
            else -> fail("Action $a impossible")
        }
        return emptyList()
    }

    private fun takeRewardRelic(
        run: RunState,
        r: RewardState,
        a: Action.TakeRelic,
    ) {
        val choices = r.relicChoices
        val single = r.relic
        if (choices != null) {
            val id = choices.getOrNull(a.index ?: 0) ?: fail("Talisman absent")
            Loot.gainRelic(run, id)
            r.relicChoices = null
        } else if (single != null) {
            Loot.gainRelic(run, single)
            r.relic = null
        } else {
            fail("Pas de talisman")
        }
    }

    private fun onRest(
        run: RunState,
        a: Action,
    ): List<GameEvent> {
        when (a) {
            Action.RestHeal -> run.hp = min(run.maxHp, run.hp + restHealAmount(run))
            is Action.RestUpgrade -> {
                val c = run.deck.firstOrNull { it.uid == a.uid }
                if (c == null || !CardRules.canUpgrade(c)) fail("Carte non améliorable")
                c.up = true
            }
            else -> fail("Action $a impossible au feu")
        }
        run.screen = Screen.MAP
        return emptyList()
    }

    /** PV rendus par « Se reposer » (30 % des PV max, plus la Tisane). */
    fun restHealAmount(run: RunState): Int = jsRound(run.maxHp * REST) + if (has(run, "tisane")) TISANE else 0

    private fun onShop(
        run: RunState,
        a: Action,
    ): List<GameEvent> {
        val s = run.shop ?: fail("Pas de marchand")
        when (a) {
            is Action.BuyCard -> {
                val it = s.cards.getOrNull(a.index)
                if (it == null || it.sold || run.gold < it.price) fail("Achat impossible")
                run.gold -= it.price
                it.sold = true
                run.deck += it.card
            }
            is Action.BuyRelic -> {
                val it = s.relics.getOrNull(a.index)
                if (it == null || it.sold || run.gold < it.price) fail("Achat impossible")
                run.gold -= it.price
                it.sold = true
                Loot.gainRelic(run, it.id)
            }
            is Action.RemoveCard -> {
                val idx = run.deck.indexOfFirst { it.uid == a.uid }
                if (s.removeUsed || run.gold < s.removePrice || idx < 0 || run.deck.size <= Loot.MIN_DECK) fail("Retrait impossible")
                run.gold -= s.removePrice
                s.removeUsed = true
                run.deck.removeAt(idx)
            }
            Action.Leave -> {
                run.shop = null
                run.screen = Screen.MAP
            }
            else -> fail("Action $a impossible chez le marchand")
        }
        return emptyList()
    }

    private fun onEvent(
        run: RunState,
        a: Action,
    ): List<GameEvent> {
        val e = run.event ?: fail("Pas d'événement")
        if (a is Action.EventChoice && e.resolved == null) {
            val ch = Events.def(e.id).choices.getOrNull(a.index) ?: fail("Choix absent")
            val need = ch.needGold
            if (need != null && run.gold < need) fail("Pas assez d'or")
            e.resolved = ch.label
            return Loot.applyRunEffects(run, ch.effects)
        }
        if (a == Action.Leave && e.resolved != null) {
            run.event = null
            run.screen = Screen.MAP
            return emptyList()
        }
        fail("Action $a impossible pendant l'événement")
    }

    private fun onTreasure(
        run: RunState,
        a: Action,
    ): List<GameEvent> {
        val t = run.treasure ?: fail("Pas de trésor")
        if (a is Action.TakeRelic && !t.taken && t.relic.isNotEmpty()) {
            t.taken = true
            Loot.gainRelic(run, t.relic)
            return listOf(GameEvent.Relic(t.relic))
        }
        if (a == Action.Leave) {
            run.treasure = null
            run.screen = Screen.MAP
            return emptyList()
        }
        fail("Action $a impossible au trésor")
    }

    private fun onActEnd(
        run: RunState,
        a: Action,
    ): List<GameEvent> {
        if (a != Action.NextAct || run.act == 3) fail("Action impossible")
        run.act += 1
        run.map = MapGen.generate(run.rng)
        run.pos = null
        run.visited = mutableListOf()
        run.hp = min(run.maxHp, run.hp + jsRound((run.maxHp - run.hp) * ACT_HEAL))
        run.screen = Screen.MAP
        return emptyList()
    }

    /** Applique une action au voyage. Lève [IllegalAction] si elle n'est pas permise. */
    fun dispatch(
        run: RunState,
        a: Action,
    ): List<GameEvent> =
        when (run.screen) {
            Screen.MAP -> onMap(run, a)
            Screen.COMBAT -> onCombat(run, a)
            Screen.REWARD -> onReward(run, a)
            Screen.FEU -> onRest(run, a)
            Screen.SHOP -> onShop(run, a)
            Screen.EVENEMENT -> onEvent(run, a)
            Screen.TRESOR -> onTreasure(run, a)
            Screen.ACTE -> onActEnd(run, a)
            Screen.VICTOIRE, Screen.DEFAITE -> fail("Le voyage est terminé")
        }

    private const val EASY_ROWS = 3
    private const val TREASURE_GOLD = 75
    private const val GRAINE = 5
    private const val CARTE_CIEL = 25
    private const val BOSS_RELICS = 3
    private const val REST = 0.3
    private const val TISANE = 12
    private const val ACT_HEAL = 0.75
}
