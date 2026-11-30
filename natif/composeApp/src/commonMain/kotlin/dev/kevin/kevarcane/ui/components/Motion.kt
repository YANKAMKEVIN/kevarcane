package dev.kevin.kevarcane.ui.components

import androidx.compose.animation.core.Animatable
import androidx.compose.animation.core.CubicBezierEasing
import androidx.compose.animation.core.tween
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.remember
import androidx.compose.ui.Modifier
import androidx.compose.ui.composed
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.unit.dp

/** Courbe « jaillissante » du web (`cubic-bezier(.2,.8,.2,1)`). */
val EaseOutBack = CubicBezierEasing(0.2f, 0.8f, 0.2f, 1f)

/**
 * Entrée en douceur (fondu et montée, comme `@keyframes rise` / `panelIn` du web), après [delayMs].
 * Instantanée si l'on réduit les effets visuels.
 */
fun Modifier.rise(
    delayMs: Int = 0,
    durationMs: Int = 700,
    distance: Float = 16f,
): Modifier =
    composed {
        val reduced = LocalReducedMotion.current
        val p = remember { Animatable(if (reduced) 1f else 0f) }
        LaunchedEffect(Unit) { p.animateTo(1f, tween(durationMs, delayMs, EaseOutBack)) }
        graphicsLayer {
            alpha = p.value
            translationY = (1f - p.value) * distance.dp.toPx()
        }
    }
