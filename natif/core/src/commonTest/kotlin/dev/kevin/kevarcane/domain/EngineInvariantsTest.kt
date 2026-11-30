package dev.kevin.kevarcane.domain

import dev.kevin.kevarcane.data.save.KevarcaneSaveFormat
import dev.kevin.kevarcane.domain.engine.CombatCore
import dev.kevin.kevarcane.domain.engine.Legal
import dev.kevin.kevarcane.domain.engine.Rng
import dev.kevin.kevarcane.domain.engine.RunEngine
import dev.kevin.kevarcane.domain.model.RunState
import dev.kevin.kevarcane.domain.model.Screen
import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertTrue

/** Propriétés du moteur vérifiées sur toutes les plateformes (JVM et iOS) en jouant des voyages au hasard. */
class EngineInvariantsTest {
    private fun play(
        seed: Long,
        maxSteps: Int = 3000,
    ): RunState {
        val run = RunEngine.newRun(seed)
        val pick = Rng.create(seed * 31 + 7)
        var steps = 0
        while (!run.isOver && steps < maxSteps) {
            val legal = Legal.actions(run)
            assertTrue(legal.isNotEmpty(), "aucune action légale, écran ${run.screen}")
            RunEngine.dispatch(run, Rng.pick(pick, legal))
            check(run)
            steps++
        }
        return run
    }

    private fun check(run: RunState) {
        assertTrue(run.hp in 0..run.maxHp, "PV ${run.hp}/${run.maxHp}")
        assertTrue(run.gold >= 0, "or ${run.gold}")
        run.combat?.let { c ->
            assertTrue(c.hand.size <= CombatCore.MAX_HAND, "main de ${c.hand.size} cartes")
            assertTrue(c.enemies.count { !it.dead } <= CombatCore.MAX_ENEMIES)
            assertTrue(c.player.energy >= 0)
        }
        if (run.screen == Screen.COMBAT) assertTrue(run.combat != null)
    }

    @Test
    fun `un voyage au hasard va jusqu'au bout sans casser les invariants`() {
        for (seed in 1L..6L) {
            val run = play(seed)
            assertTrue(run.isOver || run.screen != Screen.MAP || run.pos != null)
        }
    }

    @Test
    fun `meme graine - meme voyage`() {
        val a = KevarcaneSaveFormat.encodeRun(play(42, maxSteps = 400))
        val b = KevarcaneSaveFormat.encodeRun(play(42, maxSteps = 400))
        assertEquals(a, b)
    }

    @Test
    fun `un voyage se relit a l'identique apres sauvegarde`() {
        val run = play(9, maxSteps = 150)
        val copy = KevarcaneSaveFormat.copy(run)
        assertEquals(KevarcaneSaveFormat.encodeRun(run), KevarcaneSaveFormat.encodeRun(copy))
        assertEquals(Legal.actions(run), Legal.actions(copy))
    }

    @Test
    fun `le score croit avec la progression`() {
        val start = RunEngine.newRun(5)
        val later = play(5, maxSteps = 200)
        assertTrue(Legal.score(later) >= Legal.score(start))
    }
}
