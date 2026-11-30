package dev.kevin.kevarcane.presentation.title

import androidx.lifecycle.ViewModel
import dev.kevin.kevarcane.domain.repository.SaveRepository
import dev.kevin.kevarcane.domain.usecase.CurrentRunUseCase
import dev.kevin.kevarcane.domain.usecase.StartRunUseCase
import dev.kevin.kevarcane.presentation.AppConfig
import dev.kevin.kevarcane.presentation.navigation.AppNavigator
import dev.kevin.kevarcane.presentation.navigation.Route
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlin.random.Random

data class TitleUiState(
    val canContinue: Boolean = false,
    val runs: Int = 0,
    val wins: Int = 0,
    val bestScore: Int = 0,
    val version: String = "",
    /** « Nouveau voyage » alors qu'un voyage est en cours : on demande avant de l'écraser. */
    val confirmReplace: Boolean = false,
    /** La sauvegarde principale était abîmée : la copie de secours a été reprise (message une fois). */
    val restoredFromBackup: Boolean = false,
)

sealed interface TitleEvent {
    data object Continue : TitleEvent

    data object NewRun : TitleEvent

    data object ConfirmReplace : TitleEvent

    data object CancelReplace : TitleEvent

    data object HowTo : TitleEvent

    data object Settings : TitleEvent

    data object RestoredSeen : TitleEvent
}

class TitleViewModel(
    private val repo: SaveRepository,
    private val currentRun: CurrentRunUseCase,
    private val startRun: StartRunUseCase,
    private val navigator: AppNavigator,
    private val config: AppConfig,
    private val randomSeed: () -> Long = { Random.nextLong(0, SEED_LIMIT) },
) : ViewModel() {
    private val mutable = MutableStateFlow(read(confirm = false, restored = repo.restoredFromBackup))
    val state: StateFlow<TitleUiState> = mutable.asStateFlow()

    /** Relit la sauvegarde (le voyage a pu changer pendant qu'un autre écran était ouvert). */
    fun refresh() = mutable.update { read(confirm = false, restored = it.restoredFromBackup) }

    fun onEvent(event: TitleEvent) {
        when (event) {
            TitleEvent.Continue -> if (currentRun() != null) navigator.open(Route.Run)
            TitleEvent.NewRun -> if (currentRun() != null) mutable.update { it.copy(confirmReplace = true) } else start()
            TitleEvent.ConfirmReplace -> start()
            TitleEvent.CancelReplace -> mutable.update { it.copy(confirmReplace = false) }
            TitleEvent.HowTo -> navigator.open(Route.HowTo)
            TitleEvent.Settings -> navigator.open(Route.Settings)
            TitleEvent.RestoredSeen -> mutable.update { it.copy(restoredFromBackup = false) }
        }
    }

    private fun start() {
        startRun(config.seed ?: randomSeed())
        mutable.update { read(confirm = false, restored = it.restoredFromBackup) }
        navigator.open(Route.Run)
    }

    private fun read(
        confirm: Boolean,
        restored: Boolean,
    ): TitleUiState {
        val p = repo.save.value.profile
        return TitleUiState(
            canContinue = currentRun() != null,
            runs = p.runs,
            wins = p.wins,
            bestScore = p.bestScore,
            version = config.version,
            confirmReplace = confirm,
            restoredFromBackup = restored,
        )
    }

    private companion object {
        /** Graine entière non signée 32 bits, comme le jeu web. */
        const val SEED_LIMIT = 1L shl 32
    }
}
