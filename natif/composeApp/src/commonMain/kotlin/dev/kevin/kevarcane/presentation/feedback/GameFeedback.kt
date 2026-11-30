package dev.kevin.kevarcane.presentation.feedback

import dev.kevin.kevarcane.domain.model.NativePrefs
import dev.kevin.kevarcane.domain.model.Settings
import dev.kevin.kit.ui.Haptics
import dev.kevin.kit.ui.SoundPlayer

/** Les sons du jeu web (`audio.play`), rendus en fichiers par natif/outils/sons.ts. */
enum class Sfx(
    val file: String,
) {
    CARD("card"),
    HIT("hit"),
    BIG_HIT("bighit"),
    BLOCK("block"),
    FUSION("fusion"),
    COIN("coin"),
    CLICK("click"),
    HEAL("heal"),
    BURN("burn"),
    DEATH("death"),
    TURN("turn"),
    VICTORY("victory"),
    DEFEAT("defeat"),
    CHAIN("chain"),
}

object Sounds {
    /** Musique d'ambiance d'un acte (une gamme par contrée). */
    fun music(act: Int) = "musique_${act.coerceIn(1, ACTS)}"

    val ALL: List<String> = Sfx.entries.map { it.file } + (1..ACTS).map(::music)

    private const val ACTS = 3
}

/** Sons et vibrations du jeu, selon les réglages du joueur. */
class GameFeedback(
    private val sounds: SoundPlayer,
    private val haptics: Haptics,
    private val settings: () -> Settings,
    private val prefs: () -> NativePrefs,
) {
    /** Acte dont la musique joue (la gamme change à chaque contrée). */
    var act: Int = 1
        private set

    fun play(s: Sfx) {
        sounds.play(s.file, settings().sfx.toFloat())
        if (prefs().haptics) vibrate(s)
    }

    private fun vibrate(s: Sfx) {
        when (s) {
            Sfx.HIT -> haptics.thud(LIGHT)
            Sfx.BIG_HIT, Sfx.DEATH -> haptics.thud(HEAVY)
            Sfx.FUSION -> haptics.thud(1f)
            Sfx.CARD, Sfx.CLICK, Sfx.CHAIN -> haptics.tick()
            Sfx.COIN, Sfx.BLOCK -> haptics.click()
            Sfx.VICTORY -> haptics.success()
            Sfx.DEFEAT -> haptics.failure()
            Sfx.HEAL, Sfx.BURN, Sfx.TURN -> Unit
        }
    }

    /** Musique de l'acte en cours (coupée si le volume est nul). */
    fun music(act: Int = this.act) {
        this.act = act
        val v = settings().music.toFloat()
        if (v <= 0f) sounds.stopLoop() else sounds.loop(Sounds.music(act), v)
    }

    fun suspend(background: Boolean) = sounds.suspendAll(background)

    private companion object {
        const val LIGHT = 0.3f
        const val HEAVY = 0.75f
    }
}
