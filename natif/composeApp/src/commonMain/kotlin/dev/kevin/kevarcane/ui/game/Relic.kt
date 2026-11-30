package dev.kevin.kevarcane.ui.game

import androidx.compose.animation.core.Animatable
import androidx.compose.animation.core.tween
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.shadow
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import dev.kevin.kevarcane.domain.data.Relics
import dev.kevin.kevarcane.ui.components.Art
import dev.kevin.kevarcane.ui.components.ArtImage
import dev.kevin.kevarcane.ui.components.LocalUiFeedback
import dev.kevin.kevarcane.ui.theme.KevColors
import dev.kevin.kevarcane.ui.theme.KevTheme

/**
 * Un talisman : médaillon de vitrail cerclé d'or. [proc] change quand le talisman se déclenche
 * (il enfle et s'illumine, comme `.relic.proc` du web).
 */
@Composable
fun RelicIcon(
    id: String,
    size: Dp,
    modifier: Modifier = Modifier,
    proc: Int = 0,
    onClick: (() -> Unit)? = null,
) {
    val def = Relics.def(id)
    val feedback = LocalUiFeedback.current
    val pop = remember { Animatable(1f) }
    LaunchedEffect(proc) {
        if (proc == 0) return@LaunchedEffect
        pop.animateTo(PROC_SCALE, tween(PROC_MS))
        pop.animateTo(1f, tween(PROC_MS * 2))
    }
    val click =
        if (onClick != null) {
            Modifier.clickable(role = Role.Button) {
                feedback()
                onClick()
            }
        } else {
            Modifier
        }
    Box(
        modifier
            .size(size)
            .graphicsLayer {
                scaleX = pop.value
                scaleY = pop.value
            }.shadow(3.dp, CircleShape)
            .background(Brush.radialGradient(listOf(KevColors.Violet, KevColors.Night2)), CircleShape)
            .border(if (pop.value > 1.05f) 2.dp else 1.5.dp, if (pop.value > 1.05f) KevColors.Ink else KevColors.PanelEdge, CircleShape)
            .then(click)
            .semantics { contentDescription = def.name }
            .testTag("talisman-$id"),
        contentAlignment = Alignment.Center,
    ) {
        ArtImage(def.art, Modifier.fillMaxSize().padding(size * 0.07f), ContentScale.Fit)
        if (Art.of(def.art) == null) Text(def.name.take(1), style = KevTheme.type.heading)
    }
}

private const val PROC_SCALE = 1.5f
private const val PROC_MS = 210
