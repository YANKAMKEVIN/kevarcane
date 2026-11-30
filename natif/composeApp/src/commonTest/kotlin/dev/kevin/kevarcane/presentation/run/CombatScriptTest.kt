package dev.kevin.kevarcane.presentation.run

import dev.kevin.kevarcane.presentation.feedback.Sfx
import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertTrue

class CombatScriptTest {
    private val display =
        CombatDisplay(
            units = mapOf(PLAYER to UnitView(50, 70, 0, false), 1 to UnitView(0, 30, 0, true)),
            chainPrism = null,
            chainN = 0,
        )

    @Test
    fun `la victoire sonne et illumine la scene`() {
        val b = CombatScript.outro(display, win = true)
        assertTrue(Sfx.VICTORY in b.sfx)
        assertTrue(b.fx.any { it is Fx.ShowBanner && it.banner == Banner.Win })
        assertTrue(b.fx.any { it is Fx.Burst && it.target == null })
        assertEquals(display, b.display)
    }

    @Test
    fun `la defaite affiche son bandeau`() {
        val b = CombatScript.outro(display, win = false)
        assertTrue(b.fx.any { it is Fx.ShowBanner && it.banner == Banner.Lose })
        assertTrue(b.waitMs > 0)
    }
}
