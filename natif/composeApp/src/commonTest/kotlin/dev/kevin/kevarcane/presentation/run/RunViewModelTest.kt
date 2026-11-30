package dev.kevin.kevarcane.presentation.run

import dev.kevin.kevarcane.domain.model.Action
import dev.kevin.kevarcane.presentation.RunHarness
import dev.kevin.kevarcane.presentation.navigation.Route
import dev.kevin.kevarcane.presentation.withMain
import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertFalse
import kotlin.test.assertIs
import kotlin.test.assertNotNull
import kotlin.test.assertNull
import kotlin.test.assertTrue

class RunViewModelTest {
    private val h = RunHarness()

    private fun vm(seed: Long = SEED): RunViewModel {
        h.start(seed)
        h.navigator.open(Route.Run)
        return RunViewModel(h.deps())
    }

    /** Une décision simple sur l'écran affiché ; faux quand le voyage est fini. */
    @Suppress("CyclomaticComplexMethod", "LongMethod")
    private fun RunViewModel.step(): Boolean {
        val s = state.value
        s.sheet?.let { sheet ->
            val pick = (sheet as? SheetModel.Deck)?.takeIf { it.purpose == DeckPurpose.REMOVE || it.purpose == DeckPurpose.UPGRADE }
            val card = pick?.cards?.firstOrNull { it.playable }
            onEvent(if (card != null) RunEvent.DeckCardChosen(card.uid) else RunEvent.CloseSheet)
            return true
        }
        val event: RunEvent =
            when (val sc = s.screen) {
                is ScreenModel.End -> return false
                is ScreenModel.Combat -> {
                    val c = sc.combat
                    val card = c.hand.firstOrNull { it.playable }
                    if (card == null) {
                        RunEvent.EndTurn
                    } else {
                        RunEvent.PlayCard(
                            card.uid,
                            if (card.needsTarget) {
                                c.enemies
                                    .first()
                                    .unit.key
                            } else {
                                null
                            },
                        )
                    }
                }
                is ScreenModel.Map ->
                    RunEvent.Act(
                        Action.Node(
                            sc.map.nodes
                                .first { it.reachable }
                                .id,
                        ),
                    )
                is ScreenModel.Reward -> {
                    val r = sc.reward
                    RunEvent.Act(
                        when {
                            !r.goldTaken -> Action.TakeGold
                            r.relic != null -> Action.TakeRelic()
                            r.relicChoices != null -> Action.TakeRelic(0)
                            r.cards != null -> Action.TakeCard(0)
                            else -> Action.Leave
                        },
                    )
                }
                is ScreenModel.Shop -> {
                    val i = sc.shop.cards.indexOfFirst { !it.sold && it.affordable }
                    when {
                        sc.shop.canRemove -> RunEvent.PickFromDeck(DeckPurpose.REMOVE)
                        i >= 0 -> RunEvent.Act(Action.BuyCard(i))
                        else -> RunEvent.Act(Action.Leave)
                    }
                }
                is ScreenModel.Rest ->
                    if (sc.rest.canUpgrade &&
                        s.hud.hp * 2 > s.hud.maxHp
                    ) {
                        RunEvent.PickFromDeck(DeckPurpose.UPGRADE)
                    } else {
                        RunEvent.Act(Action.RestHeal)
                    }
                is ScreenModel.Event -> {
                    val e = sc.event
                    val i = e.choices.indexOfFirst { it.enabled }
                    RunEvent.Act(if (e.resolved == null && i >= 0) Action.EventChoice(i) else Action.Leave)
                }
                is ScreenModel.Treasure ->
                    RunEvent.Act(
                        if (!sc.treasure.taken &&
                            sc.treasure.relic.isNotEmpty()
                        ) {
                            Action.TakeRelic()
                        } else {
                            Action.Leave
                        },
                    )
                is ScreenModel.ActEnd -> RunEvent.Act(Action.NextAct)
            }
        onEvent(event)
        return true
    }

    @Test
    fun `un voyage se joue jusqu'au bout depuis l'interface`() =
        withMain {
            for (seed in listOf(SEED, 7L, 123_456L)) {
                val vm = vm(seed)
                assertIs<ScreenModel.Map>(vm.state.value.screen)
                val seen = mutableSetOf<String>()
                var steps = 0
                while (vm.step()) {
                    seen += vm.state.value.screen::class.simpleName.orEmpty()
                    assertFalse(vm.state.value.busy, "animation non terminée")
                    assertTrue(++steps < MAX_STEPS, "voyage interminable")
                }
                val end = assertIs<ScreenModel.End>(vm.state.value.screen).end
                assertTrue("Combat" in seen && "Reward" in seen, "écrans : $seen")
                assertTrue(end.score > 0)
                assertTrue(h.repo.save.value.profile.bestScore >= end.score)
                vm.onEvent(RunEvent.EndRun)
                assertNull(h.repo.save.value.run)
                assertEquals(Route.Title, h.navigator.current)
            }
            assertTrue("card" in h.sounds.played && "hit" in h.sounds.played)
            assertTrue(h.haptics.calls.isNotEmpty())
        }

    @Test
    fun `fenetres - menu - retour systeme et abandon`() =
        withMain {
            val vm = vm()
            vm.onEvent(RunEvent.OpenDeck)
            val deck = assertIs<SheetModel.Deck>(vm.state.value.sheet)
            assertEquals(DeckPurpose.VIEW, deck.purpose)
            assertEquals(vm.state.value.hud.deckSize, deck.count)
            vm.onEvent(RunEvent.Back)
            assertNull(vm.state.value.sheet)
            vm.onEvent(RunEvent.Back)
            assertEquals(SheetModel.Menu, vm.state.value.sheet)
            vm.onEvent(RunEvent.CloseSheet)
            vm.onEvent(RunEvent.OpenMenu)
            assertEquals(SheetModel.Menu, vm.state.value.sheet)
            vm.onEvent(RunEvent.CloseSheet)
            h.repo.save.value.run
                ?.relics
                ?.firstOrNull()
                ?.let {
                    vm.onEvent(RunEvent.OpenRelic(it))
                    assertEquals(SheetModel.Relic(it), vm.state.value.sheet)
                    vm.onEvent(RunEvent.CloseSheet)
                }
            vm.onEvent(RunEvent.ToTitle)
            assertEquals(Route.Title, h.navigator.current)
            assertNotNull(h.repo.save.value.run)
            vm.onEvent(RunEvent.Abandon)
            assertIs<ScreenModel.End>(vm.state.value.screen)
            assertFalse(vm.state.value.canAbandon)
            assertTrue("defeat" in h.sounds.played)
        }

    @Test
    fun `en combat - toucher choisit - retoucher joue - et l'energie manque`() =
        withMain {
            val vm = vm()
            vm.onEvent(RunEvent.Act(Action.Node(firstReachable(vm))))
            while (vm.state.value.screen !is ScreenModel.Combat) vm.step()
            var c = (vm.state.value.screen as ScreenModel.Combat).combat
            assertEquals(c.maxEnergy, c.energy)
            vm.onEvent(RunEvent.OpenPile(draw = true))
            assertEquals(DeckPurpose.DRAW_PILE, (vm.state.value.sheet as SheetModel.Deck).purpose)
            vm.onEvent(RunEvent.CloseSheet)
            val card = c.hand.first { it.playable }
            vm.onEvent(RunEvent.TapCard(card.uid))
            c = (vm.state.value.screen as ScreenModel.Combat).combat
            assertEquals(card.uid, c.selected)
            vm.onEvent(RunEvent.Deselect)
            assertNull((vm.state.value.screen as ScreenModel.Combat).combat.selected)
            // On dépense toute l'énergie, puis une carte de plus est refusée.
            while (true) {
                c = (vm.state.value.screen as? ScreenModel.Combat)?.combat ?: return@withMain
                val next = c.hand.firstOrNull { it.playable } ?: break
                vm.onEvent(
                    RunEvent.PlayCard(
                        next.uid,
                        if (next.needsTarget) {
                            c.enemies
                                .firstOrNull()
                                ?.unit
                                ?.key
                        } else {
                            null
                        },
                    ),
                )
            }
            val refused = c.hand.firstOrNull { it.cost != null && it.cost!! > c.energy }
            if (refused != null) {
                vm.onEvent(
                    RunEvent.PlayCard(
                        refused.uid,
                        c.enemies
                            .first()
                            .unit.key,
                    ),
                )
                assertEquals(ToastKind.NO_ENERGY, vm.state.value.toast)
                vm.onEvent(RunEvent.ToastShown)
                assertNull(vm.state.value.toast)
            }
            val discardBefore = c.discard
            vm.onEvent(RunEvent.EndTurn)
            val after = (vm.state.value.screen as? ScreenModel.Combat)?.combat
            if (after != null) {
                assertEquals(after.maxEnergy, after.energy)
                assertTrue(after.discard >= discardBefore || after.draw > 0)
            }
        }

    private fun firstReachable(vm: RunViewModel) =
        (vm.state.value.screen as ScreenModel.Map)
            .map.nodes
            .first { it.reachable }
            .id

    private companion object {
        const val SEED = 20_240_611L
        const val MAX_STEPS = 5000
    }
}
