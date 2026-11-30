package dev.kevin.kevarcane.di

import dev.kevin.kevarcane.data.repository.SaveRepositoryImpl
import dev.kevin.kevarcane.domain.repository.SaveRepository
import dev.kevin.kevarcane.domain.usecase.AbandonRunUseCase
import dev.kevin.kevarcane.domain.usecase.ClearRunUseCase
import dev.kevin.kevarcane.domain.usecase.CurrentRunUseCase
import dev.kevin.kevarcane.domain.usecase.ObservePrefsUseCase
import dev.kevin.kevarcane.domain.usecase.ObserveSaveUseCase
import dev.kevin.kevarcane.domain.usecase.PlayActionUseCase
import dev.kevin.kevarcane.domain.usecase.StartRunUseCase
import dev.kevin.kevarcane.domain.usecase.UpdatePrefsUseCase
import dev.kevin.kevarcane.domain.usecase.UpdateSettingsUseCase
import dev.kevin.kevarcane.presentation.AppConfig
import dev.kevin.kevarcane.presentation.AppController
import dev.kevin.kevarcane.presentation.feedback.GameFeedback
import dev.kevin.kevarcane.presentation.navigation.AppNavigator
import dev.kevin.kevarcane.presentation.run.RunDeps
import dev.kevin.kevarcane.presentation.run.RunViewModel
import dev.kevin.kevarcane.presentation.settings.SettingsViewModel
import dev.kevin.kevarcane.presentation.title.TitleViewModel
import dev.kevin.kit.ui.PlatformServices
import org.koin.core.module.Module
import org.koin.core.module.dsl.viewModel
import org.koin.dsl.module
import kotlin.time.Clock
import kotlin.time.ExperimentalTime

/** Services du système fournis par la plateforme (stockage, vibrations, sons) et réglages de lancement. */
fun platformModule(
    services: PlatformServices,
    config: AppConfig,
): Module =
    module {
        single { services }
        single { services.store }
        single { services.haptics }
        single { services.sounds }
        single { config }
    }

@OptIn(ExperimentalTime::class)
val dataModule: Module =
    module {
        single<SaveRepository> { SaveRepositoryImpl(get()) { Clock.System.now().toEpochMilliseconds() } }
    }

val domainModule: Module =
    module {
        factory { ObserveSaveUseCase(get()) }
        factory { ObservePrefsUseCase(get()) }
        factory { CurrentRunUseCase(get()) }
        factory { StartRunUseCase(get()) }
        factory { PlayActionUseCase(get()) }
        factory { AbandonRunUseCase(get()) }
        factory { ClearRunUseCase(get()) }
        factory { UpdateSettingsUseCase(get()) }
        factory { UpdatePrefsUseCase(get()) }
    }

val presentationModule: Module =
    module {
        single { AppNavigator() }
        single {
            val repo = get<SaveRepository>()
            GameFeedback(get(), get(), { repo.save.value.settings }, { repo.prefs.value })
        }
        single { AppController(get(), get(), get()) }
        factory { RunDeps(get(), get(), get(), get(), get(), get(), get(), get()) }
        viewModel { TitleViewModel(get(), get(), get(), get(), get()) }
        viewModel { SettingsViewModel(get(), get(), get(), get(), get()) }
        viewModel { RunViewModel(get()) }
    }

/** Tous les modules de l'appli. */
fun appModules(
    services: PlatformServices,
    config: AppConfig,
): List<Module> = listOf(platformModule(services, config), dataModule, domainModule, presentationModule)
