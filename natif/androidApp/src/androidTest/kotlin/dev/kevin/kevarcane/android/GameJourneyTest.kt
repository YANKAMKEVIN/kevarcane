package dev.kevin.kevarcane.android

import android.content.Intent
import android.graphics.Bitmap
import android.util.Log
import androidx.compose.ui.test.hasTestTag
import androidx.compose.ui.test.junit4.ComposeTestRule
import androidx.compose.ui.test.junit4.createEmptyComposeRule
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.test.performClick
import androidx.test.core.app.ActivityScenario
import androidx.test.ext.junit.runners.AndroidJUnit4
import androidx.test.platform.app.InstrumentationRegistry
import dev.kevin.kevarcane.android.Autopilot.exists
import dev.kevin.kevarcane.android.Autopilot.over
import dev.kevin.kevarcane.android.Autopilot.screen
import dev.kevin.kevarcane.android.Autopilot.step
import org.junit.After
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import java.io.File

/**
 * Parcours complet sur un vrai Android : titre, nouveau voyage, carte, combats joués au doigt, retour système
 * (menu du voyage) et reprise, jusqu'à la fin du voyage. Captures d'écran à chaque étape (récupérées par la CI).
 */
@RunWith(AndroidJUnit4::class)
class GameJourneyTest {
    @get:Rule
    val rule = createEmptyComposeRule()

    private lateinit var scenario: ActivityScenario<MainActivity>
    private val instrumentation = InstrumentationRegistry.getInstrumentation()
    private val context = instrumentation.targetContext

    @Before
    fun launch() {
        context
            .getSharedPreferences("kevarcane", 0)
            .edit()
            .clear()
            .commit()
        val intent =
            Intent(context, MainActivity::class.java)
                .putExtra(MainActivity.EXTRA_FAST, true)
                .putExtra(MainActivity.EXTRA_SEED, SEED)
        scenario = ActivityScenario.launch(intent)
    }

    @After
    fun close() = scenario.close()

    private fun ComposeTestRule.waitTag(tag: String) = waitUntil(TIMEOUT) { onAllNodes(hasTestTag(tag)).fetchSemanticsNodes().isNotEmpty() }

    private fun capture(name: String) {
        rule.waitForIdle()
        val shot: Bitmap = instrumentation.uiAutomation.takeScreenshot() ?: return
        val dir = File(context.getExternalFilesDir(null), "captures").apply { mkdirs() }
        File(dir, "$name.png").outputStream().use { shot.compress(Bitmap.CompressFormat.PNG, PNG_QUALITY, it) }
    }

    @Test
    fun voyageComplet() {
        rule.waitTag("ecran-titre")
        capture("01-titre")
        rule.onNodeWithTag("nouveau-voyage").performClick()
        rule.waitTag("ecran-carte")
        capture("02-carte")

        val captured = mutableSetOf<String>()
        var steps = 0
        var idle = 0
        var backDone = false
        val recent = ArrayDeque<String>()
        while (!rule.over() && steps < MAX_STEPS) {
            rule.waitForIdle()
            val screen = rule.screen()
            if (screen != null && captured.add(screen)) capture("${(captured.size + 2).toString().padStart(2, '0')}-$screen")
            if (screen == "ecran-combat" && !backDone && steps > 2) {
                // Retour système : le menu du voyage s'ouvre ; « Reprendre » le referme.
                scenario.onActivity { it.onBackPressedDispatcher.onBackPressed() }
                rule.waitTag("fenetre-menu")
                capture("menu")
                rule.onNodeWithTag("reprendre").performClick()
                rule.waitUntil(TIMEOUT) { !rule.exists("fenetre-menu") }
                backDone = true
            }
            val done = rule.step()
            if (done != null) {
                recent.addLast("$screen: $done")
                Log.i(TAG, "${steps + 1} $screen: $done")
                if (recent.size > HISTORY) recent.removeFirst()
                steps++
                idle = 0
            } else {
                idle++
                assertTrue("bloqué sur $screen après $steps actions", idle < MAX_IDLE)
                Thread.sleep(IDLE_MS)
            }
        }
        assertTrue("voyage non terminé après $steps actions, dernières :\n${recent.joinToString("\n")}", rule.over())
        capture("99-fin")
        rule.onNodeWithTag("retour-titre").performClick()
        rule.waitTag("ecran-titre")
    }

    private companion object {
        const val SEED = 20_240_611L
        const val TIMEOUT = 30_000L
        const val TAG = "Parcours"
        const val MAX_STEPS = 1500
        const val HISTORY = 40
        const val MAX_IDLE = 400
        const val IDLE_MS = 25L
        const val PNG_QUALITY = 100
    }
}
