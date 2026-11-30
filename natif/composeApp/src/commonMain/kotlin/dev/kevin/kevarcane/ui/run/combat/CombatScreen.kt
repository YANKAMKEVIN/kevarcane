package dev.kevin.kevarcane.ui.run.combat

import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.core.tween
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.slideInVertically
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.gestures.detectTapGestures
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxScope
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import dev.kevin.kevarcane.presentation.run.CombatModel
import dev.kevin.kevarcane.presentation.run.RunEvent
import dev.kevin.kevarcane.resources.Res
import dev.kevin.kevarcane.resources.combat_end_turn
import dev.kevin.kevarcane.resources.combat_pick_target
import dev.kevin.kevarcane.resources.tuto_drag
import dev.kevin.kevarcane.resources.tuto_fusion
import dev.kevin.kevarcane.resources.tuto_ok
import dev.kevin.kevarcane.ui.components.AppButton
import dev.kevin.kevarcane.ui.components.ButtonStyle
import dev.kevin.kevarcane.ui.theme.KevColors
import dev.kevin.kevarcane.ui.theme.KevTheme
import dev.kevin.kevarcane.ui.theme.wpx
import kotlinx.coroutines.delay
import org.jetbrains.compose.resources.stringResource

/**
 * Écran de combat (`CombatView` du web) : ennemis, Arcaniste, énergie et piles, fin du tour,
 * jauge de Résonance, main en éventail. Les effets passagers viennent de [fx].
 */
@Suppress("LongMethod")
@Composable
fun CombatScreen(
    combat: CombatModel,
    busy: Boolean,
    fx: CombatFxState,
    onEvent: (RunEvent) -> Unit,
    modifier: Modifier = Modifier,
) {
    var hovered by remember { mutableStateOf<Int?>(null) }
    val selectedCard = combat.hand.firstOrNull { it.uid == combat.selected }
    val targeting = selectedCard?.needsTarget == true && combat.enemies.size > 1
    Box(modifier.fillMaxSize().testTag("ecran-combat")) {
        Column(
            Modifier
                .fillMaxSize()
                .pointerInput(combat.selected) {
                    // Toucher le décor désélectionne la carte (sans nœud d'accessibilité superflu).
                    detectTapGestures { if (combat.selected != null) onEvent(RunEvent.Deselect) }
                },
        ) {
            EnemyZone(
                enemies = combat.enemies,
                targeting = targeting,
                hovered = hovered,
                fx = fx,
                onTap = { onEvent(RunEvent.TapEnemy(it)) },
                modifier = Modifier.weight(1f).fillMaxWidth(),
            )
            Row(
                Modifier.fillMaxWidth().padding(end = 18.wpx),
                verticalAlignment = Alignment.Bottom,
            ) {
                HeroView(combat.hero, fx, Modifier.weight(1f).padding(start = 12.wpx))
                Column(
                    Modifier.padding(bottom = 14.wpx),
                    horizontalAlignment = Alignment.End,
                    verticalArrangement = Arrangement.spacedBy(6.dp),
                ) {
                    Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(5.dp)) {
                        EnergyOrb(combat.energy, combat.maxEnergy)
                        Column(verticalArrangement = Arrangement.spacedBy(3.dp)) {
                            PileButton(combat.draw, draw = true) { onEvent(RunEvent.OpenPile(draw = true)) }
                            PileButton(combat.discard, draw = false) { onEvent(RunEvent.OpenPile(draw = false)) }
                        }
                    }
                    AppButton(
                        stringResource(Res.string.combat_end_turn),
                        { onEvent(RunEvent.EndTurn) },
                        Modifier.testTag("fin-du-tour"),
                        ButtonStyle.PRIMARY,
                        enabled = !busy,
                        small = true,
                    )
                }
            }
            ResonanceMeter(combat.resonance, Modifier.padding(horizontal = 22.wpx))
            Hand(
                hand = combat.hand,
                selected = combat.selected,
                busy = busy,
                enemies = combat.enemies.size,
                fx = fx,
                onTap = { onEvent(RunEvent.TapCard(it)) },
                onPlay = { uid, target -> onEvent(RunEvent.PlayCard(uid, target)) },
                onHover = { hovered = it },
            )
        }
        if (targeting) {
            Text(
                stringResource(Res.string.combat_pick_target),
                modifier =
                    Modifier
                        .align(Alignment.TopCenter)
                        .offset(y = 6.dp)
                        .background(KevColors.Night.copy(alpha = 0.85f), RoundedCornerShape(50))
                        .padding(horizontal = 10.dp, vertical = 3.dp)
                        .testTag("choisir-cible"),
                style = KevTheme.type.small.copy(color = KevColors.Gold2),
            )
        }
        Tutorial(combat.tutorial)
    }
}

@Composable
private fun BoxScope.Tutorial(show: Boolean) {
    var dismissed by rememberSaveable { mutableStateOf(false) }
    LaunchedEffect(show) {
        if (show) {
            delay(TUTO_MS)
            dismissed = true
        }
    }
    AnimatedVisibility(
        visible = show && !dismissed,
        enter = fadeIn(tween(500, delayMillis = 600)) + slideInVertically(tween(500, delayMillis = 600)) { it / 3 },
        exit = fadeOut(),
        modifier = Modifier.align(Alignment.Center).padding(horizontal = 17.dp),
    ) {
        Column(
            Modifier
                .background(KevColors.Night.copy(alpha = 0.93f), RoundedCornerShape(9.dp))
                .border(1.dp, KevColors.Gold, RoundedCornerShape(9.dp))
                .padding(horizontal = 12.dp, vertical = 9.dp)
                .testTag("tutoriel"),
            horizontalAlignment = Alignment.CenterHorizontally,
            verticalArrangement = Arrangement.spacedBy(4.dp),
        ) {
            Text(
                stringResource(Res.string.tuto_drag),
                style = KevTheme.type.body.copy(color = KevColors.Gold2, fontSize = 13.sp),
                textAlign = TextAlign.Center,
            )
            Text(stringResource(Res.string.tuto_fusion), style = KevTheme.type.body.copy(color = Color.White), textAlign = TextAlign.Center)
            AppButton(
                stringResource(Res.string.tuto_ok),
                { dismissed = true },
                Modifier.testTag("compris"),
                ButtonStyle.GHOST,
                small = true,
            )
        }
    }
}

private const val TUTO_MS = 12_000L
