package dev.kevin.kevarcane.presentation

import dev.kevin.kevarcane.domain.usecase.ObserveSaveUseCase
import dev.kevin.kevarcane.domain.usecase.UpdatePrefsUseCase
import dev.kevin.kevarcane.domain.usecase.UpdateSettingsUseCase
import dev.kevin.kevarcane.presentation.feedback.Sfx
import dev.kevin.kevarcane.presentation.feedback.Sounds
import dev.kevin.kevarcane.presentation.navigation.AppNavigator
import dev.kevin.kevarcane.presentation.navigation.Route
import kotlinx.coroutines.ExperimentalCoroutinesApi
import kotlinx.coroutines.launch
import kotlinx.coroutines.test.UnconfinedTestDispatcher
import kotlinx.coroutines.test.runTest
import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertFalse
import kotlin.test.assertNull
import kotlin.test.assertTrue

@OptIn(ExperimentalCoroutinesApi::class)
class AppControllerTest {
    private val repo = newRepo()
    private val sounds = RecordingSounds()
    private val haptics = RecordingHaptics()
    private val feedback = feedbackFor(repo, sounds, haptics)
    private val controller = AppController(ObserveSaveUseCase(repo), feedback, sounds)

    @Test
    fun `les sons illisibles sont ignores - les autres charges`() =
        runTest {
            controller.loadSounds { path ->
                if ("musique" in path) error("absent") else path.encodeToByteArray()
            }
            assertTrue(controller.isLoaded)
            assertEquals(Sfx.entries.size, sounds.loaded.size)
            assertEquals("files/sons/card.wav", sounds.loaded.getValue("card").decodeToString())
            assertEquals(Sfx.entries.size + 3, Sounds.ALL.size)
        }

    @Test
    fun `la musique suit son volume et se coupe a zero`() =
        runTest(UnconfinedTestDispatcher()) {
            val job = launch { controller.followMusic() }
            assertEquals("musique_1" to 0.5f, sounds.looping)
            UpdateSettingsUseCase(repo)({ it.copy(music = 0.0) })
            assertNull(sounds.looping)
            feedback.music(3)
            UpdateSettingsUseCase(repo)({ it.copy(music = 0.2) })
            assertEquals("musique_3", sounds.looping?.first)
            job.cancel()
        }

    @Test
    fun `arriere-plan - toucher et vibrations`() {
        controller.onBackground(true)
        assertTrue(sounds.suspended)
        controller.onBackground(false)
        assertFalse(sounds.suspended)
        controller.uiTap()
        assertEquals(listOf("click"), sounds.played)
        assertEquals(listOf("tick"), haptics.calls)
        UpdatePrefsUseCase(repo)({ it.copy(haptics = false) })
        feedback.play(Sfx.BIG_HIT)
        assertEquals(listOf("tick"), haptics.calls)
        UpdatePrefsUseCase(repo)({ it.copy(haptics = true) })
        Sfx.entries.forEach(feedback::play)
        assertTrue(listOf("thud", "click", "success", "failure").all { it in haptics.calls })
    }

    @Test
    fun `la pile de navigation`() {
        val n = AppNavigator()
        assertEquals(Route.Title, n.current)
        assertFalse(n.back())
        n.open(Route.Settings)
        assertFalse(n.lastWasPop)
        assertTrue(n.back())
        assertTrue(n.lastWasPop)
        n.home(Route.Run)
        assertEquals(listOf(Route.Title, Route.Run), n.entries.value.map { it.route })
        assertEquals(
            n.entries.value
                .map { it.id }
                .distinct()
                .size,
            2,
        )
    }
}
