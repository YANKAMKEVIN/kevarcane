package dev.kevin.kevarcane.ui.run

import androidx.compose.animation.AnimatedContent
import androidx.compose.animation.core.tween
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.togetherWith
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.layout.onGloballyPositioned
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.platform.testTag
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import dev.kevin.kevarcane.domain.model.Action
import dev.kevin.kevarcane.presentation.run.Fx
import dev.kevin.kevarcane.presentation.run.RunEvent
import dev.kevin.kevarcane.presentation.run.RunUiState
import dev.kevin.kevarcane.presentation.run.RunViewModel
import dev.kevin.kevarcane.presentation.run.ScreenModel
import dev.kevin.kevarcane.presentation.run.ToastKind
import dev.kevin.kevarcane.resources.Res
import dev.kevin.kevarcane.resources.combat_no_energy
import dev.kevin.kevarcane.resources.combat_unplayable
import dev.kevin.kevarcane.resources.restored
import dev.kevin.kevarcane.ui.components.LocalReducedMotion
import dev.kevin.kevarcane.ui.components.Stage
import dev.kevin.kevarcane.ui.components.Toast
import dev.kevin.kevarcane.ui.fx.ParticleLayer
import dev.kevin.kevarcane.ui.game.Hud
import dev.kevin.kevarcane.ui.run.combat.CombatFxState
import dev.kevin.kevarcane.ui.run.combat.CombatOverlay
import dev.kevin.kevarcane.ui.run.combat.CombatScreen
import dev.kevin.kevarcane.ui.run.combat.rememberCombatFxState
import dev.kevin.kevarcane.ui.theme.wpx
import dev.kevin.kit.ui.PlatformBackHandler
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.emptyFlow
import org.jetbrains.compose.resources.stringResource
import org.koin.compose.viewmodel.koinViewModel

@Composable
fun RunScreen(viewModel: RunViewModel = koinViewModel()) {
    val state by viewModel.state.collectAsStateWithLifecycle()
    PlatformBackHandler(enabled = true) { viewModel.onEvent(RunEvent.Back) }
    RunScreenContent(state, viewModel.fx, viewModel::onEvent)
}

private val ACT_BG = mapOf(1 to "fond_dunes", 2 to "fond_sylve", 3 to "fond_citadelle")

/** Fond et assombrissement de chaque écran du voyage (`setBackground` du web). */
private fun background(
    s: ScreenModel,
    act: Int,
): Pair<String, Float> {
    val actBg = ACT_BG[act] ?: "fond_dunes"
    return when (s) {
        is ScreenModel.Map -> "fond_carte" to 0f
        is ScreenModel.Combat -> actBg to 0f
        is ScreenModel.Reward, is ScreenModel.Treasure -> actBg to 1f
        is ScreenModel.Shop -> "fond_marchand" to 1f
        is ScreenModel.Rest -> "fond_feu" to 1f
        is ScreenModel.Event -> s.event.art to 1f
        is ScreenModel.ActEnd -> "fond_titre" to 1f
        is ScreenModel.End -> (if (s.end.win) "fond_titre" else "fond_citadelle") to 1f
    }
}

/** Le voyage : bandeau, puis l'écran qui suit `run.screen`, la fenêtre ouverte, les effets et les messages. */
@Composable
fun RunScreenContent(
    state: RunUiState,
    fxFlow: Flow<Fx> = emptyFlow(),
    onEvent: (RunEvent) -> Unit,
) {
    val fx = rememberCombatFxState()
    val reduced = LocalReducedMotion.current || state.reducedMotion
    fx.reduced = reduced
    fx.unit = with(LocalDensity.current) { 1.wpx.toPx() }
    LaunchedEffect(fxFlow) { fxFlow.collect(fx::play) }
    val (bg, dim) = background(state.screen, state.hud.act)
    Stage(background = bg, dim = dim, modifier = Modifier.testTag("ecran-voyage")) {
        Box(
            Modifier
                .fillMaxSize()
                .graphicsLayer {
                    translationX = fx.shakeX.value
                    translationY = fx.shakeY.value
                }.onGloballyPositioned { fx.root = it },
        ) {
            Column(Modifier.fillMaxSize()) {
                val showHud = state.screen !is ScreenModel.ActEnd && state.screen !is ScreenModel.End
                if (showHud) {
                    Hud(
                        state.hud,
                        onDeck = { onEvent(RunEvent.OpenDeck) },
                        onMenu = { onEvent(RunEvent.OpenMenu) },
                        onRelic = { onEvent(RunEvent.OpenRelic(it)) },
                        procs = fx.relicProcs,
                    )
                }
                AnimatedContent(
                    targetState = state.screen,
                    contentKey = { it::class },
                    transitionSpec = {
                        fadeIn(tween(if (reduced) 1 else FADE_MS)) togetherWith
                            fadeOut(tween(if (reduced) 1 else FADE_MS / 2))
                    },
                    modifier = Modifier.weight(1f).fillMaxWidth(),
                    label = "ecran",
                ) { s ->
                    Screen(s, state.busy, fx, onEvent)
                }
            }
            CombatOverlay(fx)
            ParticleLayer(fx.particles, Modifier.fillMaxSize())
        }
        state.sheet?.let { RunSheet(it, state.canAbandon, onEvent) }
        Toast(
            when (state.toast) {
                ToastKind.NO_ENERGY -> stringResource(Res.string.combat_no_energy)
                ToastKind.UNPLAYABLE -> stringResource(Res.string.combat_unplayable)
                ToastKind.RESTORED -> stringResource(Res.string.restored)
                null -> null
            },
            key = state.toastId,
            onShown = { onEvent(RunEvent.ToastShown) },
        )
    }
}

@Composable
private fun Screen(
    s: ScreenModel,
    busy: Boolean,
    fx: CombatFxState,
    onEvent: (RunEvent) -> Unit,
) {
    when (s) {
        is ScreenModel.Map -> MapScreen(s.map, onNode = { onEvent(RunEvent.Act(Action.Node(it))) })
        is ScreenModel.Combat -> CombatScreen(s.combat, busy, fx, onEvent)
        is ScreenModel.Reward -> RewardScreen(s.reward, onEvent)
        is ScreenModel.Shop -> ShopScreen(s.shop, onEvent)
        is ScreenModel.Rest -> RestScreen(s.rest, onEvent)
        is ScreenModel.Event -> EventScreen(s.event, onEvent)
        is ScreenModel.Treasure -> TreasureScreen(s.treasure, onEvent)
        is ScreenModel.ActEnd -> ActEndScreen(s.act, onEvent)
        is ScreenModel.End -> RunEndScreen(s.end, onEvent)
    }
}

private const val FADE_MS = 400
