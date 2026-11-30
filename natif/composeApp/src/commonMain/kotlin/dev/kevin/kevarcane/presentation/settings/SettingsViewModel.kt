package dev.kevin.kevarcane.presentation.settings

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import dev.kevin.kevarcane.domain.model.NativePrefs
import dev.kevin.kevarcane.domain.model.Settings
import dev.kevin.kevarcane.domain.usecase.ObservePrefsUseCase
import dev.kevin.kevarcane.domain.usecase.ObserveSaveUseCase
import dev.kevin.kevarcane.domain.usecase.UpdatePrefsUseCase
import dev.kevin.kevarcane.domain.usecase.UpdateSettingsUseCase
import dev.kevin.kevarcane.presentation.navigation.AppNavigator
import kotlinx.coroutines.flow.SharingStarted
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.combine
import kotlinx.coroutines.flow.stateIn
import kotlin.math.roundToInt

/** Réglages du jeu web (volumes, animations rapides, effets réduits) et vibrations (applis natives). */
data class SettingsUiState(
    val sfx: Float = 0.8f,
    val music: Float = 0.5f,
    val fastMode: Boolean = false,
    val reducedMotion: Boolean = false,
    val haptics: Boolean = true,
)

sealed interface SettingsEvent {
    data class SfxChanged(
        val value: Float,
    ) : SettingsEvent

    data class MusicChanged(
        val value: Float,
    ) : SettingsEvent

    data object FastModeToggled : SettingsEvent

    data object ReducedMotionToggled : SettingsEvent

    data object HapticsToggled : SettingsEvent

    data object BackClicked : SettingsEvent
}

class SettingsViewModel(
    observeSave: ObserveSaveUseCase,
    observePrefs: ObservePrefsUseCase,
    private val updateSettings: UpdateSettingsUseCase,
    private val updatePrefs: UpdatePrefsUseCase,
    private val navigator: AppNavigator,
) : ViewModel() {
    val state: StateFlow<SettingsUiState> =
        combine(observeSave(), observePrefs()) { s, p -> toUiState(s.settings, p) }
            .stateIn(viewModelScope, SharingStarted.Eagerly, toUiState(observeSave().value.settings, observePrefs().value))

    fun onEvent(event: SettingsEvent) {
        when (event) {
            // Le jeu web règle les volumes au centième (curseur 0 à 100).
            is SettingsEvent.SfxChanged -> updateSettings { it.copy(sfx = percent(event.value)) }
            is SettingsEvent.MusicChanged -> updateSettings { it.copy(music = percent(event.value)) }
            SettingsEvent.FastModeToggled -> updateSettings { it.copy(fastMode = !it.fastMode) }
            SettingsEvent.ReducedMotionToggled -> updateSettings { it.copy(reducedMotion = !it.reducedMotion) }
            SettingsEvent.HapticsToggled -> updatePrefs { it.copy(haptics = !it.haptics) }
            SettingsEvent.BackClicked -> navigator.back()
        }
    }

    private fun percent(v: Float): Double = (v.coerceIn(0f, 1f) * PERCENT).roundToInt() / PERCENT.toDouble()

    private fun toUiState(
        s: Settings,
        p: NativePrefs,
    ) = SettingsUiState(s.sfx.toFloat(), s.music.toFloat(), s.fastMode, s.reducedMotion, p.haptics)

    private companion object {
        const val PERCENT = 100
    }
}
