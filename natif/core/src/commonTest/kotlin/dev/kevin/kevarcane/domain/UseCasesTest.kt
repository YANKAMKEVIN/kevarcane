package dev.kevin.kevarcane.domain

import dev.kevin.kevarcane.data.repository.SaveRepositoryImpl
import dev.kevin.kevarcane.domain.engine.Legal
import dev.kevin.kevarcane.domain.model.Action
import dev.kevin.kevarcane.domain.model.FusionId
import dev.kevin.kevarcane.domain.model.GameEvent
import dev.kevin.kevarcane.domain.model.Screen
import dev.kevin.kevarcane.domain.usecase.AbandonRunUseCase
import dev.kevin.kevarcane.domain.usecase.ActionResult
import dev.kevin.kevarcane.domain.usecase.ClearRunUseCase
import dev.kevin.kevarcane.domain.usecase.CurrentRunUseCase
import dev.kevin.kevarcane.domain.usecase.ObservePrefsUseCase
import dev.kevin.kevarcane.domain.usecase.ObserveSaveUseCase
import dev.kevin.kevarcane.domain.usecase.PersistRunUseCase
import dev.kevin.kevarcane.domain.usecase.PlayActionUseCase
import dev.kevin.kevarcane.domain.usecase.ProfileRules
import dev.kevin.kevarcane.domain.usecase.StartRunUseCase
import dev.kevin.kevarcane.domain.usecase.UpdatePrefsUseCase
import dev.kevin.kevarcane.domain.usecase.UpdateSettingsUseCase
import dev.kevin.kit.save.MemoryStore
import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertFalse
import kotlin.test.assertIs
import kotlin.test.assertNotNull
import kotlin.test.assertNull
import kotlin.test.assertTrue

class UseCasesTest {
    private val store = MemoryStore()
    private val repo = SaveRepositoryImpl(store, now = { 1_000L })

    @Test
    fun `un nouveau voyage compte dans le bilan et devient le voyage en cours`() {
        val run = StartRunUseCase(repo)(seed = 3)
        assertEquals(1, ObserveSaveUseCase(repo)().value.profile.runs)
        assertEquals(run.seed, CurrentRunUseCase(repo)()?.seed)
        StartRunUseCase(repo)(seed = 4)
        assertEquals(2, repo.save.value.profile.runs)
        assertEquals(
            4,
            repo.save.value.run
                ?.seed,
        )
    }

    @Test
    fun `une action legale est jouee et enregistree - une illegale est refusee sans rien changer`() {
        val run = StartRunUseCase(repo)(seed = 3)
        val before = store.read("kevarcane.save")
        val refused = PlayActionUseCase(repo)(run, Action.EndTurn)
        assertIs<ActionResult.Rejected>(refused)
        assertEquals(before, store.read("kevarcane.save"))

        val done = PlayActionUseCase(repo)(run, Legal.actions(run).first())
        assertIs<ActionResult.Done>(done)
        assertFalse(done.finished)
        assertEquals(
            Screen.COMBAT,
            repo.save.value.run
                ?.screen,
        )
        assertTrue(
            repo.save.value.profile.seenCards
                .isNotEmpty(),
        )
    }

    @Test
    fun `abandonner termine le voyage comme une defaite`() {
        val run = StartRunUseCase(repo)(seed = 8)
        AbandonRunUseCase(repo)(run)
        assertEquals(
            Screen.DEFAITE,
            repo.save.value.run
                ?.screen,
        )
        assertNull(CurrentRunUseCase(repo)())
        assertEquals(0, repo.save.value.profile.wins)
        AbandonRunUseCase(repo)(run)
        ClearRunUseCase(repo)()
        assertNull(repo.save.value.run)
    }

    @Test
    fun `le bilan compte fusions - cartes vues - meilleur score et victoires`() {
        val run = StartRunUseCase(repo)(seed = 1)
        val p0 =
            repo.save.value.profile
                .copy(seenCards = listOf("vague"))
        val tracked = ProfileRules.track(p0, run, listOf(GameEvent.Fusion(FusionId.VAPEUR, 1)))
        assertEquals(1, tracked.totalFusions)
        assertEquals("vague", tracked.seenCards.first())
        assertTrue(tracked.seenCards.containsAll(run.deck.map { it.id }))
        run.screen = Screen.VICTOIRE
        run.act = 3
        val done = ProfileRules.finish(tracked, run)
        assertEquals(1, done.wins)
        assertEquals(3, done.bestAct)
        assertEquals(Legal.score(run), done.bestScore)
    }

    @Test
    fun `reglages - preferences et sauvegarde en arriere-plan`() {
        assertTrue(UpdateSettingsUseCase(repo)({ it.copy(fastMode = true, music = 0.25) }))
        assertTrue(repo.save.value.settings.fastMode)
        UpdatePrefsUseCase(repo)({ it.copy(haptics = false) })
        assertFalse(ObservePrefsUseCase(repo)().value.haptics)
        val run = StartRunUseCase(repo)(seed = 2)
        run.gold = 500
        assertTrue(PersistRunUseCase(repo)(run))
        val reloaded = SaveRepositoryImpl(store, now = { 2_000L })
        assertEquals(
            500,
            reloaded.save.value.run
                ?.gold,
        )
        assertFalse(reloaded.prefs.value.haptics)
        assertNotNull(reloaded.save.value.settings)
        assertEquals(0.25, reloaded.save.value.settings.music)
    }
}
