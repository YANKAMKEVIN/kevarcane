package dev.kevin.kevarcane.domain.usecase

import dev.kevin.kevarcane.domain.engine.IllegalAction
import dev.kevin.kevarcane.domain.engine.Legal
import dev.kevin.kevarcane.domain.engine.RunEngine
import dev.kevin.kevarcane.domain.model.Action
import dev.kevin.kevarcane.domain.model.GameEvent
import dev.kevin.kevarcane.domain.model.NativePrefs
import dev.kevin.kevarcane.domain.model.Profile
import dev.kevin.kevarcane.domain.model.RunState
import dev.kevin.kevarcane.domain.model.SaveData
import dev.kevin.kevarcane.domain.model.Screen
import dev.kevin.kevarcane.domain.model.Settings
import dev.kevin.kevarcane.domain.repository.SaveRepository
import kotlinx.coroutines.flow.StateFlow
import kotlin.math.max

/** Bilan du joueur au fil des voyages, comme `trackProfile` et `finishRun` du jeu web (`src/ui/app.ts`). */
object ProfileRules {
    /** Fusions comptées et cartes découvertes (celles du deck), dans l'ordre de découverte. */
    fun track(
        p: Profile,
        run: RunState,
        events: List<GameEvent>,
    ): Profile {
        val fusions = events.count { it is GameEvent.Fusion }
        val seen = LinkedHashSet(p.seenCards)
        for (c in run.deck) seen += c.id
        return p.copy(totalFusions = p.totalFusions + fusions, seenCards = seen.toList())
    }

    /** Fin de voyage : meilleur score, acte le plus loin, victoires. */
    fun finish(
        p: Profile,
        run: RunState,
    ): Profile =
        p.copy(
            bestScore = max(p.bestScore, Legal.score(run)),
            bestAct = max(p.bestAct, run.act),
            wins = p.wins + if (run.screen == Screen.VICTOIRE) 1 else 0,
        )
}

class ObserveSaveUseCase(
    private val repo: SaveRepository,
) {
    operator fun invoke(): StateFlow<SaveData> = repo.save
}

/** Le voyage en cours, s'il n'est pas terminé (bouton « Continuer »). */
class CurrentRunUseCase(
    private val repo: SaveRepository,
) {
    operator fun invoke(): RunState? =
        repo.save.value.run
            ?.takeIf { !it.isOver }
}

/** Nouveau voyage : remplace le précédent et compte un voyage de plus. */
class StartRunUseCase(
    private val repo: SaveRepository,
) {
    operator fun invoke(seed: Long): RunState {
        val run = RunEngine.newRun(seed)
        val s = repo.save.value
        repo.write(s.copy(run = run, profile = s.profile.copy(runs = s.profile.runs + 1)))
        return run
    }
}

/** Résultat d'une action : événements à animer, ou refus (l'état n'a pas bougé). */
sealed interface ActionResult {
    data class Done(
        val events: List<GameEvent>,
        /** Le voyage vient de se terminer (victoire ou défaite). */
        val finished: Boolean,
    ) : ActionResult

    data class Rejected(
        val reason: String,
    ) : ActionResult
}

/** Applique une action au voyage, tient le bilan à jour et enregistre (chaque action est sauvegardée). */
class PlayActionUseCase(
    private val repo: SaveRepository,
) {
    operator fun invoke(
        run: RunState,
        action: Action,
    ): ActionResult {
        val events =
            try {
                RunEngine.dispatch(run, action)
            } catch (e: IllegalAction) {
                return ActionResult.Rejected(e.message ?: "")
            }
        val s = repo.save.value
        var profile = ProfileRules.track(s.profile, run, events)
        val finished = run.isOver
        if (finished) profile = ProfileRules.finish(profile, run)
        repo.write(s.copy(run = run, profile = profile))
        return ActionResult.Done(events, finished)
    }
}

/** Abandonne le voyage : il compte comme une défaite. */
class AbandonRunUseCase(
    private val repo: SaveRepository,
) {
    operator fun invoke(run: RunState) {
        if (run.isOver) return
        run.screen = Screen.DEFAITE
        val s = repo.save.value
        repo.write(s.copy(run = run, profile = ProfileRules.finish(s.profile, run)))
    }
}

/** Retour à l'écran titre après un voyage terminé : il est oublié. */
class ClearRunUseCase(
    private val repo: SaveRepository,
) {
    operator fun invoke() {
        repo.write(repo.save.value.copy(run = null))
    }
}

/** Réenregistre le voyage (passage en arrière-plan). */
class PersistRunUseCase(
    private val repo: SaveRepository,
) {
    operator fun invoke(run: RunState): Boolean = repo.write(repo.save.value.copy(run = run))
}

class UpdateSettingsUseCase(
    private val repo: SaveRepository,
) {
    operator fun invoke(transform: (Settings) -> Settings): Boolean {
        val s = repo.save.value
        return repo.write(s.copy(settings = transform(s.settings)))
    }
}

class ObservePrefsUseCase(
    private val repo: SaveRepository,
) {
    operator fun invoke(): StateFlow<NativePrefs> = repo.prefs
}

class UpdatePrefsUseCase(
    private val repo: SaveRepository,
) {
    operator fun invoke(transform: (NativePrefs) -> NativePrefs) = repo.updatePrefs(transform)
}
