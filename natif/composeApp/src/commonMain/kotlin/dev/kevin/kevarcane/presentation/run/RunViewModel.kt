package dev.kevin.kevarcane.presentation.run

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import dev.kevin.kevarcane.data.save.KevarcaneSaveFormat
import dev.kevin.kevarcane.domain.data.Cards
import dev.kevin.kevarcane.domain.data.Enemies
import dev.kevin.kevarcane.domain.engine.CardRules
import dev.kevin.kevarcane.domain.engine.Combat
import dev.kevin.kevarcane.domain.model.Action
import dev.kevin.kevarcane.domain.model.CombatKind
import dev.kevin.kevarcane.domain.model.RunState
import dev.kevin.kevarcane.domain.model.Screen
import dev.kevin.kevarcane.domain.repository.SaveRepository
import dev.kevin.kevarcane.domain.usecase.AbandonRunUseCase
import dev.kevin.kevarcane.domain.usecase.ActionResult
import dev.kevin.kevarcane.domain.usecase.ClearRunUseCase
import dev.kevin.kevarcane.domain.usecase.CurrentRunUseCase
import dev.kevin.kevarcane.domain.usecase.PlayActionUseCase
import dev.kevin.kevarcane.presentation.AppConfig
import dev.kevin.kevarcane.presentation.feedback.GameFeedback
import dev.kevin.kevarcane.presentation.feedback.Sfx
import dev.kevin.kevarcane.presentation.navigation.AppNavigator
import kotlinx.coroutines.channels.BufferOverflow
import kotlinx.coroutines.channels.Channel
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.receiveAsFlow
import kotlinx.coroutines.launch

/** Ce dont le voyage a besoin (regroupé pour Koin). */
class RunDeps(
    val repo: SaveRepository,
    val currentRun: CurrentRunUseCase,
    val play: PlayActionUseCase,
    val abandon: AbandonRunUseCase,
    val clear: ClearRunUseCase,
    val feedback: GameFeedback,
    val navigator: AppNavigator,
    val config: AppConfig,
)

sealed interface RunEvent {
    /** Une action du jeu (choix de carte, de nœud, achat…). */
    data class Act(
        val action: Action,
    ) : RunEvent

    /** Toucher une carte de la main : la sélectionne, ou la joue si elle l'était déjà. */
    data class TapCard(
        val uid: Int,
    ) : RunEvent

    /** Jouer une carte (glissée vers le haut, ou ennemi touché après sélection). */
    data class PlayCard(
        val uid: Int,
        val target: Int?,
    ) : RunEvent

    data class TapEnemy(
        val uid: Int,
    ) : RunEvent

    data object Deselect : RunEvent

    data object EndTurn : RunEvent

    data object OpenDeck : RunEvent

    data class OpenPile(
        val draw: Boolean,
    ) : RunEvent

    data class OpenRelic(
        val id: String,
    ) : RunEvent

    /** Retirer (marchand) ou améliorer (feu de camp) : ouvre le deck pour choisir. */
    data class PickFromDeck(
        val purpose: DeckPurpose,
    ) : RunEvent

    data class DeckCardChosen(
        val uid: Int,
    ) : RunEvent

    data object CloseSheet : RunEvent

    data object OpenMenu : RunEvent

    /** Retour système : ferme la fenêtre ouverte, sinon ouvre le menu. */
    data object Back : RunEvent

    data object ToTitle : RunEvent

    data object Abandon : RunEvent

    /** Fin du voyage : retour au titre, le voyage est oublié. */
    data object EndRun : RunEvent

    data object ToastShown : RunEvent
}

/**
 * Le voyage en cours : applique les actions du joueur au moteur (chaque action est sauvegardée),
 * anime le combat événement par événement, et tient les fenêtres (deck, talisman, menu).
 */
class RunViewModel(
    private val deps: RunDeps,
) : ViewModel() {
    private val run: RunState? = deps.currentRun()
    private var selected: Int? = null
    private var busy = false
    private var toastId = 0

    private val mutable = MutableStateFlow(build(sheet = null))
    val state: StateFlow<RunUiState> = mutable.asStateFlow()

    private val fxChannel = Channel<Fx>(FX_BUFFER, BufferOverflow.DROP_OLDEST)

    /**
     * Effets passagers du combat (dégâts flottants, bandeaux, Fusions…), joués par l'interface.
     * Gardés en attente tant que l'écran n'écoute pas encore (bandeau d'ouverture du combat).
     */
    val fx: Flow<Fx> = fxChannel.receiveAsFlow()

    init {
        val r = run
        if (r == null) {
            deps.navigator.home()
        } else {
            deps.feedback.music(r.act)
            announceCombat(r)
        }
    }

    private val settings get() = deps.repo.save.value.settings

    /** Facteur des durées : 0 en mode rapide des tests, 0,45 en « animations rapides » (comme le web). */
    private fun speed(ms: Int): Long =
        when {
            deps.config.fast -> 0L
            settings.fastMode -> (ms * FAST_FACTOR).toLong()
            else -> ms.toLong()
        }

    private fun build(
        display: CombatDisplay? = null,
        before: RunState? = null,
        sheet: SheetModel?,
        toast: ToastKind? = null,
    ): RunUiState {
        val r = run ?: return placeholder()
        return RunUiState(
            screen = RunPresenter.screen(r, deps.repo.save.value.profile, selected, display, before),
            hud = RunPresenter.hud(before ?: r, display),
            busy = busy,
            sheet = sheet,
            toast = toast,
            toastId = toastId,
            reducedMotion = settings.reducedMotion,
            canAbandon = !r.isOver,
        )
    }

    private fun placeholder(): RunUiState =
        RunUiState(ScreenModel.ActEnd(1), HudModel(0, 0, 0, 1, 0, emptyList()), busy = true, canAbandon = false)

    private fun refresh(
        sheet: SheetModel? = mutable.value.sheet,
        toast: ToastKind? = null,
    ) {
        mutable.value = build(sheet = sheet, toast = toast)
    }

    /** Aiguillage plat : un cas par événement de l'interface. */
    @Suppress("CyclomaticComplexMethod")
    fun onEvent(event: RunEvent) {
        val r = run ?: return
        when (event) {
            is RunEvent.Act -> act(r, event.action)
            is RunEvent.TapCard -> tapCard(r, event.uid)
            is RunEvent.PlayCard -> tryPlay(r, event.uid, event.target)
            is RunEvent.TapEnemy -> tapEnemy(r, event.uid)
            RunEvent.Deselect -> select(null)
            RunEvent.EndTurn -> endTurn(r)
            RunEvent.OpenDeck -> openDeck(r, DeckPurpose.VIEW)
            is RunEvent.OpenPile -> openPile(r, event.draw)
            is RunEvent.OpenRelic -> refresh(sheet = SheetModel.Relic(event.id))
            is RunEvent.PickFromDeck -> openDeck(r, event.purpose)
            is RunEvent.DeckCardChosen -> chooseFromDeck(r, event.uid)
            RunEvent.CloseSheet -> refresh(sheet = null)
            RunEvent.OpenMenu -> refresh(sheet = SheetModel.Menu)
            RunEvent.Back -> refresh(sheet = if (mutable.value.sheet != null) null else SheetModel.Menu)
            RunEvent.ToTitle -> deps.navigator.home()
            RunEvent.Abandon -> abandon(r)
            RunEvent.EndRun -> {
                deps.clear()
                deps.navigator.home()
            }
            RunEvent.ToastShown -> mutable.value = mutable.value.copy(toast = null)
        }
    }

    private fun sfx(s: Sfx) = deps.feedback.play(s)

    private fun emit(f: Fx) {
        fxChannel.trySend(f)
    }

    /** Bandeau d'ouverture du combat : « Combat », « Combat d'élite » ou le nom du gardien. */
    private fun announceCombat(r: RunState) {
        val c = r.combat ?: return
        if (r.screen != Screen.COMBAT) return
        val boss = if (c.kind == CombatKind.BOSS) c.enemies.firstOrNull()?.let { Enemies.def(it.id).name } else null
        emit(Fx.ShowBanner(Banner.Start(c.kind, boss), 900))
    }

    private fun act(
        r: RunState,
        action: Action,
    ) {
        if (busy) return
        val wasCombat = r.screen == Screen.COMBAT
        val actBefore = r.act
        val before = if (wasCombat) KevarcaneSaveFormat.copy(r) else null
        val result = deps.play(r, action)
        if (result !is ActionResult.Done) return
        actionSfx(action)?.let(::sfx)
        selected = null
        if (r.act != actBefore) deps.feedback.music(r.act)
        if (before != null) {
            animate(r, before, result)
        } else {
            settle(r, result.finished, wasCombat = false)
        }
    }

    private fun animate(
        r: RunState,
        before: RunState,
        result: ActionResult.Done,
    ) {
        busy = true
        mutable.value = build(display = CombatDisplay.of(before.combat!!), before = before, sheet = null)
        viewModelScope.launch {
            var shown = CombatDisplay.of(before.combat!!)
            for (beat in CombatScript.build(before, result.events, r)) {
                shown = beat.display
                beat.sfx.forEach(::sfx)
                beat.fx.forEach(::emit)
                mutable.value = build(display = shown, before = before, sheet = null)
                delay(speed(beat.waitMs))
            }
            if (r.screen != Screen.COMBAT) {
                val outro = CombatScript.outro(shown, win = r.screen != Screen.DEFAITE)
                outro.sfx.forEach(::sfx)
                outro.fx.forEach(::emit)
                delay(speed(outro.waitMs))
            }
            busy = false
            settle(r, result.finished, wasCombat = true)
        }
    }

    /** Le son d'une action hors combat, comme les boutons du jeu web. */
    private fun actionSfx(action: Action): Sfx? =
        when (action) {
            Action.TakeGold, is Action.BuyCard, is Action.BuyRelic -> Sfx.COIN
            is Action.TakeRelic, Action.RestHeal -> Sfx.HEAL
            is Action.TakeCard -> Sfx.CARD
            is Action.Node, Action.SkipCards, Action.Leave, is Action.EventChoice -> Sfx.CLICK
            Action.NextAct -> Sfx.TURN
            is Action.Play, Action.EndTurn, is Action.RestUpgrade, is Action.RemoveCard -> null
        }

    private fun settle(
        r: RunState,
        finished: Boolean,
        wasCombat: Boolean,
    ) {
        refresh(sheet = null)
        if (finished) sfx(if (r.screen == Screen.VICTOIRE) Sfx.VICTORY else Sfx.DEFEAT)
        if (!wasCombat && r.screen == Screen.COMBAT) announceCombat(r)
    }

    private fun select(uid: Int?) {
        selected = uid
        sfx(Sfx.CLICK)
        refresh()
    }

    private fun live(r: RunState) =
        r.combat
            ?.enemies
            ?.filter { !it.dead }
            .orEmpty()

    private fun tapCard(
        r: RunState,
        uid: Int,
    ) {
        if (busy) return
        val card = r.combat?.hand?.firstOrNull { it.uid == uid } ?: return
        if (selected != uid) return select(uid)
        if (!CardRules.needsTarget(card) || live(r).size == 1) tryPlay(r, uid, null) else select(null)
    }

    private fun tapEnemy(
        r: RunState,
        uid: Int,
    ) {
        val sel = selected ?: return
        val card = r.combat?.hand?.firstOrNull { it.uid == sel } ?: return
        if (CardRules.needsTarget(card)) tryPlay(r, card.uid, uid)
    }

    private fun tryPlay(
        r: RunState,
        uid: Int,
        target: Int?,
    ) {
        if (busy) return
        val card = r.combat?.hand?.firstOrNull { it.uid == uid } ?: return
        if (!Combat.canPlay(r, card)) {
            emit(Fx.Nope(uid))
            toastId++
            refresh(toast = if (Cards.def(card.id).unplayable) ToastKind.UNPLAYABLE else ToastKind.NO_ENERGY)
            return
        }
        val t = target ?: if (CardRules.needsTarget(card)) live(r).singleOrNull()?.uid else null
        if (CardRules.needsTarget(card) && t == null) return select(uid)
        act(r, Action.Play(uid, t))
    }

    private fun endTurn(r: RunState) {
        if (busy || r.combat == null || r.screen != Screen.COMBAT) return
        busy = true
        sfx(Sfx.TURN)
        emit(Fx.Discard)
        viewModelScope.launch {
            delay(speed(END_TURN_MS))
            busy = false
            act(r, Action.EndTurn)
        }
    }

    private fun openDeck(
        r: RunState,
        purpose: DeckPurpose,
    ) {
        if (purpose != DeckPurpose.VIEW) sfx(Sfx.CLICK)
        val cards =
            RunPresenter.sortedDeck(r.deck).map { c ->
                RunPresenter.card(c, playable = purpose != DeckPurpose.UPGRADE || CardRules.canUpgrade(c))
            }
        refresh(sheet = SheetModel.Deck(purpose, cards, r.deck.size))
    }

    private fun openPile(
        r: RunState,
        draw: Boolean,
    ) {
        val c = r.combat ?: return
        val pile = if (draw) c.draw else c.discard
        val cards = RunPresenter.sortedPile(pile).map { RunPresenter.card(it) }
        refresh(sheet = SheetModel.Deck(if (draw) DeckPurpose.DRAW_PILE else DeckPurpose.DISCARD_PILE, cards, pile.size))
    }

    private fun chooseFromDeck(
        r: RunState,
        uid: Int,
    ) {
        val sheet = mutable.value.sheet as? SheetModel.Deck ?: return
        when (sheet.purpose) {
            DeckPurpose.REMOVE -> {
                sfx(Sfx.CLICK)
                refresh(sheet = null)
                act(r, Action.RemoveCard(uid))
            }
            DeckPurpose.UPGRADE -> {
                if (r.deck.firstOrNull { it.uid == uid }?.let(CardRules::canUpgrade) != true) return
                sfx(Sfx.CHAIN)
                refresh(sheet = null)
                act(r, Action.RestUpgrade(uid))
            }
            else -> Unit
        }
    }

    private fun abandon(r: RunState) {
        if (r.isOver) return
        deps.abandon(r)
        selected = null
        busy = false
        sfx(Sfx.DEFEAT)
        refresh(sheet = null)
    }

    private companion object {
        const val FX_BUFFER = 64
        const val FAST_FACTOR = 0.45
        const val END_TURN_MS = 220
    }
}
