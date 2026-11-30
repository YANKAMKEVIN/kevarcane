package dev.kevin.kevarcane.domain.engine

import dev.kevin.kevarcane.domain.data.Events
import dev.kevin.kevarcane.domain.model.Action
import dev.kevin.kevarcane.domain.model.RunState
import dev.kevin.kevarcane.domain.model.Screen

/** Actions légales sur chaque écran et score de fin (`src/engine/legal.ts`). */
object Legal {
    @Suppress("CyclomaticComplexMethod")
    fun actions(run: RunState): List<Action> {
        val out = mutableListOf<Action>()
        when (run.screen) {
            Screen.MAP -> MapGen.reachable(run.map, run.pos).forEach { out += Action.Node(it.id) }
            Screen.COMBAT -> {
                val c = run.combat ?: return out
                for (card in c.hand) {
                    if (!Combat.canPlay(run, card)) continue
                    for (e in c.liveEnemies()) out += Action.Play(card.uid, e.uid)
                }
                out += Action.EndTurn
            }
            Screen.REWARD -> {
                val r = run.reward ?: return out
                if (!r.goldTaken) out += Action.TakeGold
                r.cards?.indices?.forEach { out += Action.TakeCard(it) }
                if (r.cards != null) out += Action.SkipCards
                val choices = r.relicChoices
                if (choices != null) {
                    choices.indices.forEach { out += Action.TakeRelic(it) }
                } else if (r.relic != null) {
                    out += Action.TakeRelic()
                }
                out += Action.Leave
            }
            Screen.FEU -> {
                out += Action.RestHeal
                for (c in run.deck) if (CardRules.canUpgrade(c)) out += Action.RestUpgrade(c.uid)
            }
            Screen.SHOP -> {
                val s = run.shop ?: return out
                s.cards.forEachIndexed { i, card -> if (!card.sold && run.gold >= card.price) out += Action.BuyCard(i) }
                s.relics.forEachIndexed { i, relic -> if (!relic.sold && run.gold >= relic.price) out += Action.BuyRelic(i) }
                if (!s.removeUsed && run.gold >= s.removePrice && run.deck.size > Loot.MIN_DECK) {
                    for (c in run.deck) out += Action.RemoveCard(c.uid)
                }
                out += Action.Leave
            }
            Screen.EVENEMENT -> {
                val e = run.event ?: return out
                if (e.resolved == null) {
                    Events.def(e.id).choices.forEachIndexed { i, ch ->
                        val need = ch.needGold
                        if (need == null || run.gold >= need) out += Action.EventChoice(i)
                    }
                } else {
                    out += Action.Leave
                }
            }
            Screen.TRESOR -> {
                val t = run.treasure
                if (t != null && !t.taken && t.relic.isNotEmpty()) out += Action.TakeRelic()
                out += Action.Leave
            }
            Screen.ACTE -> out += Action.NextAct
            Screen.VICTOIRE, Screen.DEFAITE -> Unit
        }
        return out
    }

    /** Score de fin de voyage. */
    fun score(run: RunState): Int {
        val s = run.stats
        return s.floors * 10 + s.kills * 5 + s.fusions * 8 + s.maxChain * 15 + (if (run.screen == Screen.VICTOIRE) 500 else 0) +
            (run.act - 1) * 150
    }
}
