package dev.kevin.kevarcane.presentation

import dev.kevin.kevarcane.domain.usecase.ObserveSaveUseCase
import dev.kevin.kevarcane.presentation.feedback.GameFeedback
import dev.kevin.kevarcane.presentation.feedback.Sfx
import dev.kevin.kevarcane.presentation.feedback.Sounds
import dev.kevin.kit.ui.SoundPlayer
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.flow.distinctUntilChanged
import kotlinx.coroutines.flow.map

/**
 * Vie de l'appli hors écrans : charge la banque de sons, suit le volume de la musique,
 * coupe le son quand l'appli passe en arrière-plan.
 */
class AppController(
    private val observeSave: ObserveSaveUseCase,
    private val feedback: GameFeedback,
    private val sounds: SoundPlayer,
) {
    var isLoaded: Boolean = false
        private set

    /** Charge les sons (un fichier illisible est ignoré : le jeu reste jouable en silence). */
    suspend fun loadSounds(read: suspend (path: String) -> ByteArray) {
        val bank = LinkedHashMap<String, ByteArray>()
        for (name in Sounds.ALL) {
            try {
                bank[name] = read(soundPath(name))
            } catch (e: CancellationException) {
                throw e
            } catch (
                @Suppress("TooGenericExceptionCaught") e: Exception,
            ) {
                println("Son introuvable : $name (${e.message})")
            }
        }
        sounds.load(bank)
        isLoaded = true
    }

    /** Lance la musique et la suit au gré des réglages (suspend tant que l'appli vit). */
    suspend fun followMusic() {
        observeSave()
            .map { it.settings.music }
            .distinctUntilChanged()
            .collect { feedback.music() }
    }

    fun onBackground(background: Boolean) = feedback.suspend(background)

    fun uiTap() = feedback.play(Sfx.CLICK)

    companion object {
        fun soundPath(name: String) = "files/sons/$name.wav"
    }
}
