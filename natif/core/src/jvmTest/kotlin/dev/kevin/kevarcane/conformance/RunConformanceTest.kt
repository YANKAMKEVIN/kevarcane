package dev.kevin.kevarcane.conformance

import dev.kevin.kevarcane.data.save.KevarcaneSaveFormat
import dev.kevin.kevarcane.domain.engine.RunEngine
import dev.kevin.kevarcane.domain.model.RunState
import kotlinx.serialization.json.JsonElement
import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertFails
import kotlin.test.assertTrue

/**
 * Voyages entiers et combats sur mesure rejoués action par action : après chaque action, l'état complet
 * (en JSON, octet pour octet), les événements émis et la vue du joueur doivent être ceux du jeu web.
 */
class RunConformanceTest {
    private fun state(run: RunState) = KevarcaneSaveFormat.encodeRun(run)

    private fun replay(
        label: String,
        run: RunState,
        steps: List<JsonElement>,
    ): Int {
        steps.forEachIndexed { k, step ->
            val a = WebJson.parseAction(step["a"])
            val where = "$label, pas $k ($a, écran ${run.screen})"
            if (step.obj["x"] != null) {
                assertFails(where) { RunEngine.dispatch(run, a) }
            } else {
                val ev = RunEngine.dispatch(run, a)
                assertEquals(step["e"].s, WebJson.fp(WebJson.events(ev)), "$where : événements ${WebJson.events(ev)}")
            }
            assertEquals(step["h"].s, WebJson.fp(state(run)), "$where : état ${state(run)}")
            assertEquals(step["l"].s, WebJson.fp(WebJson.view(run)), "$where : vue ${WebJson.view(run)}")
        }
        return steps.size
    }

    @Test
    fun `voyages complets identiques au jeu web (bot et hasard)`() {
        var total = 0
        for (r in Fixtures.load("voyages").arr) {
            val seed = r["seed"].l
            val run = RunEngine.newRun(seed)
            assertEquals(r["start"].s, WebJson.fp(state(run)), "état initial, graine $seed")
            total += replay("voyage ${r["policy"].s} $seed", run, r["steps"].arr)
            assertEquals(r["final"].toString(), state(run), "état final, graine $seed")
        }
        assertTrue(total > 4000, "assez de pas rejoués ($total)")
    }

    @Test
    fun `combats sur mesure identiques au jeu web (chaque carte, talisman et rencontre)`() {
        for (c in Fixtures.load("combats").arr) {
            val start = c["start"]
            val run = KevarcaneSaveFormat.decodeRun(start.toString())
            assertEquals(start.toString(), state(run), "relecture de l'état, graine ${c["seed"]}")
            replay("combat ${c["seed"]}", run, c["steps"].arr)
            assertEquals(c["final"].s, WebJson.fp(state(run)), "état final, combat ${c["seed"]}")
        }
    }
}
