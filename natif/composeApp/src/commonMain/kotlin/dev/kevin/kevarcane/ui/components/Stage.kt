package dev.kevin.kevarcane.ui.components

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxScope
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.safeDrawingPadding
import androidx.compose.foundation.layout.size
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.drawWithCache
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.unit.Density
import androidx.compose.ui.unit.coerceIn
import dev.kevin.kevarcane.ui.theme.Dimens
import dev.kevin.kevarcane.ui.theme.KevColors

/**
 * La scène du jeu, comme celle du web (720 × 1280, mise à l'échelle) : une colonne de 400 dp de large,
 * allongée sur les téléphones très hauts, centrée dans la zone sûre (hors encoche). L'illustration de fond
 * remplit tout l'écran derrière elle, jusque sous l'encoche, assombrie selon [dim].
 */
@Composable
fun Stage(
    background: String?,
    modifier: Modifier = Modifier,
    dim: Float = 0f,
    content: @Composable BoxScope.() -> Unit,
) {
    Box(modifier.fillMaxSize().background(KevColors.Night)) {
        if (background != null) ArtImage(background, Modifier.fillMaxSize(), ContentScale.Crop)
        Box(
            Modifier.fillMaxSize().background(
                Brush.verticalGradient(
                    listOf(
                        KevColors.Night.copy(alpha = 0.25f + dim * 0.35f),
                        KevColors.Night.copy(alpha = dim * 0.45f),
                        KevColors.Night.copy(alpha = 0.55f + dim * 0.3f),
                    ),
                ),
            ),
        )
        Vignette()
        BoxWithConstraints(Modifier.fillMaxSize().safeDrawingPadding()) {
            val w = maxWidth
            val h = maxHeight
            val stageW = Dimens.stageWidth
            val stageH = (stageW * (h / w)).coerceIn(Dimens.stageMinHeight, Dimens.stageMaxHeight)
            val scale = minOf(w / stageW, h / stageH)
            val outer = LocalDensity.current
            val inner = Density(outer.density * scale, outer.fontScale.coerceIn(MIN_FONT_SCALE, MAX_FONT_SCALE))
            CompositionLocalProvider(LocalDensity provides inner) {
                Box(Modifier.align(Alignment.Center).size(stageW, stageH), content = content)
            }
        }
    }
}

/** Assombrit les bords de l'écran, pour poser la scène. */
@Composable
private fun Vignette() {
    Box(
        Modifier.fillMaxSize().drawWithCache {
            val brush =
                Brush.radialGradient(
                    0.5f to Color.Transparent,
                    1f to Color(0xB3050616),
                    center = Offset(size.width / 2, size.height / 2),
                    radius = size.maxDimension * VIGNETTE_RADIUS,
                )
            onDrawBehind { drawRect(brush) }
        },
    )
}

/** Au-delà, les textes déborderaient de la scène ; en deçà, ils deviendraient illisibles. */
private const val MAX_FONT_SCALE = 1.3f
private const val MIN_FONT_SCALE = 0.85f
private const val VIGNETTE_RADIUS = 0.62f
