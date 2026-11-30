package dev.kevin.kevarcane.presentation

import dev.kevin.kevarcane.domain.usecase.CurrentRunUseCase
import dev.kevin.kevarcane.domain.usecase.ObservePrefsUseCase
import dev.kevin.kevarcane.domain.usecase.ObserveSaveUseCase
import dev.kevin.kevarcane.domain.usecase.StartRunUseCase
import dev.kevin.kevarcane.domain.usecase.UpdatePrefsUseCase
import dev.kevin.kevarcane.domain.usecase.UpdateSettingsUseCase
import dev.kevin.kevarcane.presentation.navigation.AppNavigator
import dev.kevin.kevarcane.presentation.navigation.Route
import dev.kevin.kevarcane.presentation.settings.SettingsEvent
import dev.kevin.kevarcane.presentation.settings.SettingsViewModel
import dev.kevin.kevarcane.presentation.title.TitleEvent
import dev.kevin.kevarcane.presentation.title.TitleViewModel
import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertFalse
import kotlin.test.assertTrue

class MenuViewModelsTest {
    private val repo = newRepo()
    private val navigator = AppNavigator()

    private fun title(config: AppConfig = AppConfig(seed = SEED)) =
        TitleViewModel(repo, CurrentRunUseCase(repo), StartRunUseCase(repo), navigator, config) { 7L }

    @Test
    fun `un premier voyage part de la graine et compte un voyage`() =
        withMain {
            val vm = title()
            assertFalse(vm.state.value.canContinue)
            vm.onEvent(TitleEvent.NewRun)
            assertEquals(Route.Run, navigator.current)
            assertEquals(
                SEED,
                repo.save.value.run
                    ?.seed,
            )
            assertEquals(1, repo.save.value.profile.runs)
            assertTrue(vm.state.value.canContinue)
        }

    @Test
    fun `sans graine imposee - la graine est tiree au hasard`() =
        withMain {
            title(AppConfig()).onEvent(TitleEvent.NewRun)
            assertEquals(
                7L,
                repo.save.value.run
                    ?.seed,
            )
        }

    @Test
    fun `un voyage en cours n'est jamais ecrase sans confirmation`() =
        withMain {
            val vm = title()
            vm.onEvent(TitleEvent.NewRun)
            navigator.home()
            vm.refresh()
            vm.onEvent(TitleEvent.NewRun)
            assertTrue(vm.state.value.confirmReplace)
            assertEquals(Route.Title, navigator.current)
            vm.onEvent(TitleEvent.CancelReplace)
            assertFalse(vm.state.value.confirmReplace)
            assertEquals(1, repo.save.value.profile.runs)
            vm.onEvent(TitleEvent.NewRun)
            vm.onEvent(TitleEvent.ConfirmReplace)
            assertEquals(2, repo.save.value.profile.runs)
            assertEquals(Route.Run, navigator.current)
        }

    @Test
    fun `continuer - regles et reglages ouvrent leur ecran`() =
        withMain {
            val vm = title()
            vm.onEvent(TitleEvent.Continue)
            assertEquals(Route.Title, navigator.current)
            vm.onEvent(TitleEvent.HowTo)
            assertEquals(Route.HowTo, navigator.current)
            navigator.back()
            vm.onEvent(TitleEvent.Settings)
            assertEquals(Route.Settings, navigator.current)
            navigator.back()
            vm.onEvent(TitleEvent.NewRun)
            navigator.home()
            vm.onEvent(TitleEvent.Continue)
            assertEquals(Route.Run, navigator.current)
            vm.onEvent(TitleEvent.RestoredSeen)
            assertFalse(vm.state.value.restoredFromBackup)
        }

    @Test
    fun `les reglages suivent la sauvegarde - volumes au centieme`() =
        withMain {
            val vm =
                SettingsViewModel(
                    ObserveSaveUseCase(repo),
                    ObservePrefsUseCase(repo),
                    UpdateSettingsUseCase(repo),
                    UpdatePrefsUseCase(repo),
                    navigator,
                )
            vm.onEvent(SettingsEvent.SfxChanged(0.333f))
            vm.onEvent(SettingsEvent.MusicChanged(1.4f))
            assertEquals(0.33, repo.save.value.settings.sfx)
            assertEquals(1.0, repo.save.value.settings.music)
            vm.onEvent(SettingsEvent.FastModeToggled)
            vm.onEvent(SettingsEvent.ReducedMotionToggled)
            vm.onEvent(SettingsEvent.HapticsToggled)
            val s = vm.state.value
            assertTrue(s.fastMode && s.reducedMotion)
            assertFalse(s.haptics)
            assertEquals(0.33f, s.sfx, 0.001f)
            navigator.open(Route.Settings)
            vm.onEvent(SettingsEvent.BackClicked)
            assertEquals(Route.Title, navigator.current)
        }

    private companion object {
        const val SEED = 42L
    }
}
