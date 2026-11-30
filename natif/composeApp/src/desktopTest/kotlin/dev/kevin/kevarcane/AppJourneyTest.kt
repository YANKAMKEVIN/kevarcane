package dev.kevin.kevarcane

import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.remember
import androidx.compose.ui.test.ComposeUiTest
import androidx.compose.ui.test.ExperimentalTestApi
import androidx.compose.ui.test.hasTestTag
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.test.performClick
import androidx.compose.ui.test.runComposeUiTest
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.LifecycleOwner
import androidx.lifecycle.LifecycleRegistry
import androidx.lifecycle.compose.LocalLifecycleOwner
import dev.kevin.kevarcane.Autopilot.click
import dev.kevin.kevarcane.Autopilot.exists
import dev.kevin.kevarcane.Autopilot.over
import dev.kevin.kevarcane.Autopilot.screen
import dev.kevin.kevarcane.Autopilot.step
import dev.kevin.kevarcane.di.appModules
import dev.kevin.kevarcane.domain.repository.SaveRepository
import dev.kevin.kevarcane.presentation.AppConfig
import dev.kevin.kit.save.MemoryStore
import dev.kevin.kit.ui.NoHaptics
import dev.kevin.kit.ui.NoSounds
import dev.kevin.kit.ui.PlatformServices
import org.koin.core.context.GlobalContext
import org.koin.core.context.startKoin
import org.koin.core.context.stopKoin
import kotlin.test.AfterTest
import kotlin.test.BeforeTest
import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertNotNull
import kotlin.test.assertNull
import kotlin.test.assertTrue
import kotlin.time.Duration.Companion.minutes

/**
 * Parcours de l'interface complète (bureau) : menus, nouveau voyage, carte, combats joués au doigt,
 * récompenses, retour au titre et reprise, jusqu'à la fin du voyage. Mode rapide, graine fixe.
 */
@OptIn(ExperimentalTestApi::class)
class AppJourneyTest {
    @BeforeTest
    fun start() {
        stopKoin()
        startKoin {
            modules(
                appModules(
                    PlatformServices(MemoryStore(), NoHaptics, NoSounds, edgeSwipeBack = false),
                    AppConfig(fast = true, seed = SEED, version = "test"),
                ),
            )
        }
    }

    @AfterTest
    fun stop() = stopKoin()

    private fun repo() = GlobalContext.get().get<SaveRepository>()

    private fun ComposeUiTest.waitTag(tag: String) =
        waitUntil(timeoutMillis = TIMEOUT) {
            onAllNodes(hasTestTag(tag)).fetchSemanticsNodes().isNotEmpty()
        }

    @Test
    fun `menus, voyage joue au doigt, reprise et fin du voyage`() =
        runComposeUiTest(testTimeout = TEST_TIMEOUT) {
            setContent { TestHost { App() } }
            waitTag("ecran-titre")
            assertEquals(false, exists("continuer"))
            onNodeWithTag("comment-jouer").performClick()
            waitTag("ecran-regles")
            onNodeWithTag("retour").performClick()
            waitTag("ecran-titre")
            onNodeWithTag("reglages").performClick()
            waitTag("ecran-reglages")
            onNodeWithTag("interrupteur-rapide").performClick()
            waitForIdle()
            assertTrue(
                repo()
                    .save.value.settings.fastMode,
            )
            onNodeWithTag("retour").performClick()
            waitTag("ecran-titre")

            // Nouveau voyage : la carte, puis la première étape.
            onNodeWithTag("nouveau-voyage").performClick()
            waitTag("ecran-carte")
            assertEquals(
                1,
                repo()
                    .save.value.profile.runs,
            )
            val seen = mutableSetOf<String>()
            var steps = 0
            var idle = 0
            val recent = ArrayDeque<String>()

            fun advance() {
                waitForIdle()
                screen()?.let(seen::add)
                val done = step()
                if (done != null) {
                    recent.addLast("${screen()}: $done")
                    if (recent.size > HISTORY) recent.removeFirst()
                    steps++
                    idle = 0
                } else {
                    assertTrue(++idle < MAX_IDLE, "bloqué sur ${screen()} après $steps actions")
                    mainClock.advanceTimeBy(FRAME)
                }
            }
            while (steps < PAUSE_AFTER) advance()

            // Menu du voyage, retour au titre : le voyage continue.
            onNodeWithTag("hud-menu").performClick()
            waitTag("fenetre-menu")
            click("ecran-titre-menu")
            waitTag("ecran-titre")
            waitTag("continuer")
            assertNotNull(repo().save.value.run)

            // « Nouveau voyage » demande avant d'écraser ; on annule.
            onNodeWithTag("nouveau-voyage").performClick()
            waitTag("confirmer-remplacement")
            onNodeWithTag("annuler").performClick()
            waitForIdle()
            onNodeWithTag("continuer").performClick()
            waitTag("ecran-voyage")

            // Jusqu'au bout du voyage.
            while (!over() && steps < MAX_STEPS) advance()
            assertTrue(
                over(),
                "voyage non terminé après $steps actions, écrans vus : $seen, dernières actions :\n${recent.joinToString("\n")}",
            )
            assertTrue("ecran-combat" in seen && "ecran-recompense" in seen, "écrans vus : $seen")
            val profile = repo().save.value.profile
            assertTrue(profile.bestScore > 0)
            click("retour-titre")
            waitTag("ecran-titre")
            assertNull(repo().save.value.run)
            assertEquals(false, exists("continuer"))
        }

    private companion object {
        const val SEED = 20_240_611L
        const val TIMEOUT = 20_000L
        const val PAUSE_AFTER = 12
        const val MAX_STEPS = 1500
        const val HISTORY = 40
        const val MAX_IDLE = 2000
        const val FRAME = 50L
        val TEST_TIMEOUT = 10.minutes
    }
}

/** Cycle de vie « au premier plan » : la fenêtre de bureau le fournit, pas l'hôte de test. */
private class ResumedOwner : LifecycleOwner {
    private val registry = LifecycleRegistry.createUnsafe(this)
    override val lifecycle: Lifecycle get() = registry

    init {
        registry.currentState = Lifecycle.State.RESUMED
    }
}

@Composable
private fun TestHost(content: @Composable () -> Unit) {
    val owner = remember { ResumedOwner() }
    CompositionLocalProvider(LocalLifecycleOwner provides owner, content = content)
}
