package dev.kevin.kevarcane.presentation

import dev.kevin.kevarcane.data.repository.SaveRepositoryImpl
import dev.kevin.kevarcane.domain.repository.SaveRepository
import dev.kevin.kevarcane.domain.usecase.AbandonRunUseCase
import dev.kevin.kevarcane.domain.usecase.ClearRunUseCase
import dev.kevin.kevarcane.domain.usecase.CurrentRunUseCase
import dev.kevin.kevarcane.domain.usecase.PlayActionUseCase
import dev.kevin.kevarcane.domain.usecase.StartRunUseCase
import dev.kevin.kevarcane.presentation.feedback.GameFeedback
import dev.kevin.kevarcane.presentation.navigation.AppNavigator
import dev.kevin.kevarcane.presentation.run.RunDeps
import dev.kevin.kit.save.MemoryStore
import dev.kevin.kit.ui.Haptics
import dev.kevin.kit.ui.SoundPlayer
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.ExperimentalCoroutinesApi
import kotlinx.coroutines.test.UnconfinedTestDispatcher
import kotlinx.coroutines.test.resetMain
import kotlinx.coroutines.test.setMain

class RecordingSounds : SoundPlayer {
    val played = mutableListOf<String>()
    val loaded = mutableMapOf<String, ByteArray>()
    var looping: Pair<String, Float>? = null
    var suspended = false

    override suspend fun load(sounds: Map<String, ByteArray>) {
        loaded += sounds
    }

    override fun play(
        name: String,
        volume: Float,
    ) {
        played += name
    }

    override fun loop(
        name: String,
        volume: Float,
    ) {
        looping = name to volume
    }

    override fun stopLoop() {
        looping = null
    }

    override fun suspendAll(suspended: Boolean) {
        this.suspended = suspended
    }
}

class RecordingHaptics : Haptics {
    val calls = mutableListOf<String>()

    override fun tick() {
        calls += "tick"
    }

    override fun click() {
        calls += "click"
    }

    override fun thud(strength: Float) {
        calls += "thud"
    }

    override fun success() {
        calls += "success"
    }

    override fun failure() {
        calls += "failure"
    }
}

/** Une sauvegarde neuve, en mémoire. */
fun newRepo(): SaveRepository = SaveRepositoryImpl(MemoryStore()) { 0L }

fun feedbackFor(
    repo: SaveRepository,
    sounds: RecordingSounds = RecordingSounds(),
    haptics: RecordingHaptics = RecordingHaptics(),
): GameFeedback = GameFeedback(sounds, haptics, { repo.save.value.settings }, { repo.prefs.value })

/** Tout ce qu'il faut à un RunViewModel, autour d'une même sauvegarde. */
class RunHarness(
    val repo: SaveRepository = newRepo(),
    val sounds: RecordingSounds = RecordingSounds(),
    val haptics: RecordingHaptics = RecordingHaptics(),
    val navigator: AppNavigator = AppNavigator(),
    val config: AppConfig = AppConfig(fast = true),
) {
    val feedback = feedbackFor(repo, sounds, haptics)

    fun start(seed: Long) = StartRunUseCase(repo)(seed)

    fun deps() =
        RunDeps(
            repo,
            CurrentRunUseCase(repo),
            PlayActionUseCase(repo),
            AbandonRunUseCase(repo),
            ClearRunUseCase(repo),
            feedback,
            navigator,
            config,
        )
}

/** Exécute un test avec un fil principal de test (les ViewModels lancent leurs tâches sur Dispatchers.Main). */
@OptIn(ExperimentalCoroutinesApi::class)
fun withMain(block: () -> Unit) {
    Dispatchers.setMain(UnconfinedTestDispatcher())
    try {
        block()
    } finally {
        Dispatchers.resetMain()
    }
}
