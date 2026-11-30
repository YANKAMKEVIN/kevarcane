package dev.kevin.kevarcane.domain.engine

import dev.kevin.kevarcane.domain.data.Cards
import dev.kevin.kevarcane.domain.data.Enemies
import dev.kevin.kevarcane.domain.data.Relics
import dev.kevin.kevarcane.domain.engine.CombatCore.has
import dev.kevin.kevarcane.domain.model.CardInst
import dev.kevin.kevarcane.domain.model.CombatKind
import dev.kevin.kevarcane.domain.model.GameEvent
import dev.kevin.kevarcane.domain.model.Rarity
import dev.kevin.kevarcane.domain.model.RelicRarity
import dev.kevin.kevarcane.domain.model.RunEffect
import dev.kevin.kevarcane.domain.model.RunState
import dev.kevin.kevarcane.domain.model.ShopCard
import dev.kevin.kevarcane.domain.model.ShopRelic
import dev.kevin.kevarcane.domain.model.ShopState
import kotlin.math.floor
import kotlin.math.max
import kotlin.math.min

/** `Math.round` de JavaScript : au plus proche, les demis vers +∞. */
fun jsRound(x: Double): Int = floor(x + 0.5).toInt()

/** Butin et économie du voyage : cartes, talismans, or, marchand, effets d'événements (`src/engine/loot.ts`). */
object Loot {
    private enum class Table { NORMAL, ELITE, BOSS, SHOP }

    fun mkCard(
        run: RunState,
        id: String,
        up: Boolean = false,
    ): CardInst = CardInst(run.nextUid++, id, up)

    private fun rollRarity(
        run: RunState,
        table: Table,
    ): Rarity {
        val weights =
            when (table) {
                Table.NORMAL -> listOf(Rarity.COMMUNE to 62, Rarity.RARE to 33, Rarity.LEGENDAIRE to 5)
                Table.ELITE -> listOf(Rarity.COMMUNE to 42, Rarity.RARE to 46, Rarity.LEGENDAIRE to 12)
                Table.BOSS -> listOf(Rarity.RARE to 65, Rarity.LEGENDAIRE to 35)
                Table.SHOP -> listOf(Rarity.COMMUNE to 50, Rarity.RARE to 38, Rarity.LEGENDAIRE to 12)
            }
        return Rng.weighted(run.rng, weights)
    }

    fun randomCardId(
        run: RunState,
        rarity: Rarity,
        exclude: List<String> = emptyList(),
    ): String {
        var pool = Cards.REWARD_POOL.filter { it.rarity == rarity && it.id !in exclude }
        if (pool.isEmpty()) pool = Cards.REWARD_POOL.filter { it.id !in exclude }
        return Rng.pick(run.rng, pool).id
    }

    fun cardChoices(
        run: RunState,
        kind: CombatKind,
    ): List<CardInst> {
        val table =
            when (kind) {
                CombatKind.NORMAL -> Table.NORMAL
                CombatKind.ELITE -> Table.ELITE
                CombatKind.BOSS -> Table.BOSS
            }
        val ids = mutableListOf<String>()
        repeat(CHOICES) { ids += randomCardId(run, rollRarity(run, table), ids) }
        val upChance =
            when (run.act) {
                1 -> 0.0
                2 -> UP_ACT2
                else -> UP_ACT3
            }
        return ids.map { id ->
            val up = Rng.next(run.rng) < upChance
            mkCard(run, id, up)
        }
    }

    fun randomRelic(
        run: RunState,
        rarities: Set<RelicRarity> = setOf(RelicRarity.COMMUNE, RelicRarity.RARE),
    ): String? {
        val pool = Relics.ALL.filter { it.rarity in rarities && it.id !in run.relics }
        if (pool.isEmpty()) return null
        return Rng.pick(run.rng, pool).id
    }

    fun gainRelic(
        run: RunState,
        id: String,
    ) {
        if (id in run.relics) return
        run.relics += id
        if (id == "gland") {
            run.maxHp += GLAND
            run.hp += GLAND
        }
    }

    fun gainGold(
        run: RunState,
        n: Int,
    ) {
        run.gold = max(0, run.gold + n)
        if (n > 0) run.stats.goldEarned += n
    }

    fun priceMult(run: RunState): Double = if (has(run, "bourse")) BOURSE else 1.0

    fun buildShop(run: RunState): ShopState {
        val ids = mutableListOf<String>()
        val cards = mutableListOf<ShopCard>()
        repeat(SHOP_CARDS) {
            val r = rollRarity(run, Table.SHOP)
            val id = randomCardId(run, r, ids)
            ids += id
            val base =
                when (r) {
                    Rarity.COMMUNE -> 50
                    Rarity.RARE -> 78
                    else -> 145
                }
            val card = mkCard(run, id)
            cards += ShopCard(card, jsRound((base + Rng.int(run.rng, -6, 8)) * priceMult(run)), false)
        }
        val relics = mutableListOf<ShopRelic>()
        val taken = mutableListOf<String>()
        while (relics.size < SHOP_RELICS) {
            val pool =
                Relics.ALL.filter {
                    (it.rarity == RelicRarity.COMMUNE || it.rarity == RelicRarity.RARE) && it.id !in run.relics && it.id !in taken
                }
            if (pool.isEmpty()) break
            val r = Rng.pick(run.rng, pool)
            taken += r.id
            val base = (if (r.rarity == RelicRarity.RARE) 210 else 150) * priceMult(run)
            relics += ShopRelic(r.id, jsRound(base + Rng.int(run.rng, -10, 10)), false)
        }
        return ShopState(cards, relics, jsRound(REMOVE_PRICE * priceMult(run)), false)
    }

    @Suppress("CyclomaticComplexMethod")
    fun applyRunEffects(
        run: RunState,
        effects: List<RunEffect>,
    ): List<GameEvent> {
        val ev = mutableListOf<GameEvent>()
        for (fx in effects) {
            when (fx) {
                is RunEffect.Gold -> gainGold(run, fx.n)
                is RunEffect.Hp -> run.hp = max(1, min(run.maxHp, run.hp + fx.n))
                is RunEffect.MaxHp -> {
                    run.maxHp = max(MIN_MAX_HP, run.maxHp + fx.n)
                    run.hp = max(1, min(run.maxHp, run.hp + max(0, fx.n)))
                }
                is RunEffect.Card -> run.deck += mkCard(run, fx.id)
                is RunEffect.RandomCard -> run.deck += mkCard(run, randomCardId(run, fx.rarity))
                is RunEffect.Curse -> run.deck += mkCard(run, fx.id)
                is RunEffect.UpgradeRandom -> {
                    val ups = Rng.shuffle(run.rng, run.deck.filterTo(mutableListOf()) { CardRules.canUpgrade(it) }).take(fx.n)
                    for (c in ups) c.up = true
                }
                is RunEffect.RemoveBase ->
                    repeat(fx.n) {
                        val idx = run.deck.indexOfFirst { Cards.def(it.id).rarity == Rarity.BASE }
                        if (idx >= 0 && run.deck.size > MIN_DECK) run.deck.removeAt(idx)
                    }
                RunEffect.Relic -> {
                    val r = randomRelic(run)
                    if (r != null) gainRelic(run, r) else gainGold(run, RELIC_FALLBACK_GOLD)
                }
                is RunEffect.Fight -> {
                    run.event = null // l'événement est terminé : on enchaîne sur le combat
                    val enc = Enemies.encounters(run.act)
                    val group = Rng.pick(run.rng, if (fx.kind == CombatKind.ELITE) enc.elite else enc.normal)
                    ev += Combat.start(run, fx.kind, group)
                }
            }
        }
        return ev
    }

    private const val CHOICES = 3
    private const val UP_ACT2 = 0.12
    private const val UP_ACT3 = 0.25
    private const val GLAND = 10
    private const val BOURSE = 0.8
    private const val SHOP_CARDS = 5
    private const val SHOP_RELICS = 2
    private const val REMOVE_PRICE = 75
    private const val MIN_MAX_HP = 10
    const val MIN_DECK = 5
    private const val RELIC_FALLBACK_GOLD = 50
}
