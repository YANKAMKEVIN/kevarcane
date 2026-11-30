package dev.kevin.kevarcane.presentation.run

import dev.kevin.kevarcane.domain.data.Cards
import dev.kevin.kevarcane.domain.data.Enemies
import dev.kevin.kevarcane.domain.data.Events
import dev.kevin.kevarcane.domain.engine.CardRules
import dev.kevin.kevarcane.domain.engine.Combat
import dev.kevin.kevarcane.domain.engine.EnemyBrain
import dev.kevin.kevarcane.domain.engine.Legal
import dev.kevin.kevarcane.domain.engine.Loot
import dev.kevin.kevarcane.domain.engine.MapGen
import dev.kevin.kevarcane.domain.engine.Resonance
import dev.kevin.kevarcane.domain.engine.RunEngine
import dev.kevin.kevarcane.domain.model.CardInst
import dev.kevin.kevarcane.domain.model.CardType
import dev.kevin.kevarcane.domain.model.CombatState
import dev.kevin.kevarcane.domain.model.EnemyState
import dev.kevin.kevarcane.domain.model.PowerId
import dev.kevin.kevarcane.domain.model.Prism
import dev.kevin.kevarcane.domain.model.Profile
import dev.kevin.kevarcane.domain.model.RunState
import dev.kevin.kevarcane.domain.model.Screen
import dev.kevin.kevarcane.domain.model.StatusKey
import dev.kevin.kevarcane.domain.model.Statuses

/** Construit les modèles d'affichage à partir de l'état du moteur (fonctions pures, testées sans interface). */
object RunPresenter {
    private const val MAX_SEGMENTS = 10
    private const val END_DECK = 40
    private val PLAYABLE_PRISMS = listOf(Prism.BRAISE, Prism.MAREE, Prism.SEVE)

    fun card(
        c: CardInst,
        playable: Boolean = true,
    ): CardModel {
        val d = Cards.def(c.id)
        return CardModel(
            uid = c.uid,
            id = c.id,
            name = CardRules.name(c),
            cost = if (d.unplayable) null else CardRules.cost(c),
            prism = d.prism,
            type = d.type,
            rarity = d.rarity,
            upgraded = c.up,
            text = CardRules.text(c),
            art = d.art,
            playable = playable,
            needsTarget = CardRules.needsTarget(c),
        )
    }

    fun hud(
        run: RunState,
        display: CombatDisplay? = null,
    ): HudModel {
        val c = run.combat
        val shown = display?.units?.get(PLAYER)
        return HudModel(
            hp = shown?.hp ?: c?.player?.hp ?: run.hp,
            maxHp = shown?.maxHp ?: c?.player?.maxHp ?: run.maxHp,
            gold = run.gold,
            act = run.act,
            deckSize = run.deck.size,
            relics = run.relics.toList(),
        )
    }

    /**
     * L'écran courant. Pendant une animation, le combat est montré depuis [before] (l'état d'avant l'action)
     * corrigé par [display] ; les ennemis invoqués viennent de l'état courant.
     */
    fun screen(
        run: RunState,
        profile: Profile,
        selected: Int? = null,
        display: CombatDisplay? = null,
        before: RunState? = null,
    ): ScreenModel =
        when (run.screen) {
            Screen.MAP -> ScreenModel.Map(map(run))
            Screen.COMBAT -> ScreenModel.Combat(combat(before ?: run, run, profile, selected, display))
            Screen.REWARD -> ScreenModel.Reward(reward(run))
            Screen.SHOP -> ScreenModel.Shop(shop(run))
            Screen.FEU ->
                ScreenModel.Rest(
                    RestModel(minOf(RunEngine.restHealAmount(run), run.maxHp - run.hp), run.deck.any(CardRules::canUpgrade)),
                )
            Screen.EVENEMENT -> ScreenModel.Event(event(run))
            Screen.TRESOR -> ScreenModel.Treasure(run.treasure!!.let { TreasureModel(it.relic, it.taken) })
            Screen.ACTE -> ScreenModel.ActEnd(run.act)
            Screen.VICTOIRE, Screen.DEFAITE -> ScreenModel.End(end(run))
        }

    fun map(run: RunState): MapModel {
        val reach = MapGen.reachable(run.map, run.pos).map { it.id }.toSet()
        val visited = run.visited.toSet()
        return MapModel(
            nodes =
                run.map.nodes.map { n ->
                    MapNodeModel(n.id, n.row, n.col, n.type, n.next.toList(), n.id in reach, n.id in visited, n.id == run.pos)
                },
            rows = run.map.rows,
            cols = run.map.cols,
            pos = run.pos,
        )
    }

    /** Le combat de [shown] (état montré), jouabilité calculée sur [live] (état réel). */
    fun combat(
        shown: RunState,
        live: RunState,
        profile: Profile,
        selected: Int?,
        display: CombatDisplay?,
    ): CombatModel {
        val c = shown.combat!!
        val d = display ?: CombatDisplay.of(c)
        val liveCombat = live.combat
        val enemies = c.enemies.filter { !it.dead && d.units[it.uid]?.dead != true }.toMutableList()
        for (uid in d.summoned) {
            liveCombat?.enemies?.firstOrNull { it.uid == uid }?.let {
                if (enemies.none { e -> e.uid == uid }) {
                    enemies +=
                        it
                }
            }
        }
        val hand = c.hand.filter { it.uid !in d.played }.map { handCard(shown, it, animating = display != null) }
        return CombatModel(
            kind = c.kind,
            enemies = enemies.map { enemy(shown, it, d) },
            hero = hero(c, d),
            hand = hand,
            energy = c.player.energy,
            maxEnergy = c.player.maxEnergy,
            draw = c.draw.size,
            discard = c.discard.size,
            resonance = resonance(shown, d),
            selected = selected?.takeIf { uid -> hand.any { it.uid == uid } },
            tutorial = profile.runs <= 1 && shown.stats.floors <= 1 && c.turn == 1,
        )
    }

    private fun handCard(
        run: RunState,
        c: CardInst,
        animating: Boolean,
    ): CardModel {
        val playable = !animating && Combat.canPlay(run, c)
        val base = card(c, playable)
        val prism = base.prism ?: return base
        val ch = run.combat!!.chain
        val chainPrism = ch.prism
        val fusion = if (chainPrism != null && prism != Prism.ECLAT) Resonance.fusionOf(chainPrism, prism) else null
        val glow =
            when {
                !playable -> CardGlow.None
                fusion != null && ch.n >= Resonance.threshold(run) -> CardGlow.Fuse(fusion)
                ch.n > 0 && (prism == chainPrism || prism == Prism.ECLAT) -> CardGlow.Chain
                else -> CardGlow.None
            }
        return base.copy(glow = glow)
    }

    private fun chips(
        st: Statuses,
        powers: Map<String, Int> = emptyMap(),
    ): List<StatusChip> =
        StatusKey.entries.filter { st[it] > 0 }.map { StatusChip(it, null, st[it]) } +
            powers.filter { it.value != 0 }.map { (k, v) -> StatusChip(null, PowerId.of(k), v) }

    private fun hero(
        c: CombatState,
        d: CombatDisplay,
    ): UnitModel {
        val p = c.player
        val v = d.units[PLAYER]
        return UnitModel(PLAYER, "", "heroine", v?.hp ?: p.hp, p.maxHp, v?.block ?: p.block, chips(p.st, p.powers))
    }

    private fun enemy(
        run: RunState,
        e: EnemyState,
        d: CombatDisplay,
    ): EnemyModel {
        val def = Enemies.def(e.id)
        val v = d.units[e.uid]
        val move = EnemyBrain.moveOf(e)
        val dmg = EnemyBrain.intentDamage(run, e)
        return EnemyModel(
            unit = UnitModel(e.uid, def.name, def.art, v?.hp ?: e.hp, e.maxHp, v?.block ?: e.block, chips(e.st), v?.dead ?: e.dead),
            id = e.id,
            tier = def.tier,
            intent = move.intent,
            moveName = move.name,
            damage = dmg?.per,
            hits = dmg?.hits ?: 0,
            phase2 = e.phase == 2,
        )
    }

    fun resonance(
        run: RunState,
        d: CombatDisplay = CombatDisplay.of(run.combat!!),
    ): ResonanceModel {
        val thr = Resonance.threshold(run)
        val n = d.chainN
        val prism = d.chainPrism
        val hint =
            when {
                prism != null && n >= thr ->
                    ResonanceHint.Ready(
                        PLAYABLE_PRISMS.filter { it != prism }.mapNotNull { o -> Resonance.fusionOf(prism, o)?.let { o to it } },
                    )
                n > 0 -> ResonanceHint.Remaining(maxOf(0, thr - n))
                else -> ResonanceHint.Start
            }
        return ResonanceModel(n, prism, thr, maxOf(thr, minOf(MAX_SEGMENTS, n + 1)), hint)
    }

    private fun reward(run: RunState): RewardModel {
        val r = run.reward!!
        return RewardModel(r.gold, r.goldTaken, r.relic, r.relicChoices, r.cards?.map { card(it) })
    }

    private fun shop(run: RunState): ShopModel {
        val s = run.shop!!
        return ShopModel(
            cards = s.cards.map { ShopCardModel(card(it.card, !it.sold && run.gold >= it.price), it.price, it.sold, run.gold >= it.price) },
            relics = s.relics.map { ShopRelicModel(it.id, it.price, it.sold, run.gold >= it.price) },
            removePrice = s.removePrice,
            removeUsed = s.removeUsed,
            canRemove = !s.removeUsed && run.gold >= s.removePrice && run.deck.size > Loot.MIN_DECK,
        )
    }

    private fun event(run: RunState): EventModel {
        val e = run.event!!
        val d = Events.def(e.id)
        return EventModel(
            title = d.title,
            text = d.text,
            art = d.art,
            choices = d.choices.map { c -> EventChoiceModel(c.label, c.detail, c.needGold == null || run.gold >= c.needGold!!) },
            resolved = e.resolved,
        )
    }

    private fun end(run: RunState): RunEndModel =
        RunEndModel(
            win = run.screen == Screen.VICTOIRE,
            act = run.act,
            score = Legal.score(run),
            stats = run.stats.copy(),
            deck = run.deck.take(END_DECK).map(CardRules::name),
        )

    private val TYPE_ORDER = listOf(CardType.ATTAQUE, CardType.SORT, CardType.POUVOIR, CardType.FARDEAU)

    /** Le deck trié comme le jeu web : par type, puis Prisme, puis nom. */
    fun sortedDeck(cards: List<CardInst>): List<CardInst> =
        cards.sortedWith(
            compareBy<CardInst> { TYPE_ORDER.indexOf(Cards.def(it.id).type) }
                .thenBy { Cards.def(it.id).prism?.wire ?: "" }
                .thenBy { sortKey(Cards.def(it.id).name) },
        )

    /** Une pile de combat, triée par nom. */
    fun sortedPile(cards: List<CardInst>): List<CardInst> = cards.sortedBy { sortKey(Cards.def(it.id).name) }

    /** Clé de tri sans accents (comme `localeCompare` en français). */
    fun sortKey(s: String): String =
        buildString {
            for (ch in s.lowercase()) {
                append(
                    when (ch) {
                        'à', 'â', 'ä' -> 'a'
                        'é', 'è', 'ê', 'ë' -> 'e'
                        'î', 'ï' -> 'i'
                        'ô', 'ö' -> 'o'
                        'ù', 'û', 'ü' -> 'u'
                        'ç' -> 'c'
                        'œ' -> 'o'
                        else -> ch
                    },
                )
            }
        }
}
