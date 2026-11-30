package dev.kevin.kevarcane.ui.components

import androidx.compose.animation.core.Animatable
import androidx.compose.animation.core.Spring
import androidx.compose.animation.core.spring
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ColumnScope
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.paneTitle
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import dev.kevin.kevarcane.resources.Res
import dev.kevin.kevarcane.resources.close
import dev.kevin.kevarcane.ui.theme.KevColors
import dev.kevin.kevarcane.ui.theme.KevTheme
import dev.kevin.kevarcane.ui.theme.Spacing
import org.jetbrains.compose.resources.stringResource

/**
 * Fenêtre par-dessus la scène (deck, talisman, menu, confirmation) : voile sombre (le toucher ferme),
 * panneau de vitrail qui s'ouvre en ressort, titre et bouton fermer.
 */
@Composable
fun KevSheet(
    title: String,
    onClose: () -> Unit,
    modifier: Modifier = Modifier,
    tag: String = "fenetre",
    maxHeight: Dp = 640.dp,
    content: @Composable ColumnScope.() -> Unit,
) {
    val enter = remember { Animatable(0f) }
    LaunchedEffect(Unit) { enter.animateTo(1f, spring(dampingRatio = Spring.DampingRatioLowBouncy, stiffness = Spring.StiffnessMediumLow)) }
    Box(
        modifier
            .fillMaxSize()
            .graphicsLayer { alpha = enter.value.coerceIn(0f, 1f) }
            .background(KevColors.Scrim)
            .clickable(interactionSource = remember { MutableInteractionSource() }, indication = null, onClick = onClose),
        contentAlignment = Alignment.Center,
    ) {
        Column(
            Modifier
                .padding(Spacing.m)
                .fillMaxWidth()
                .heightIn(max = maxHeight)
                .graphicsLayer {
                    val s = 0.9f + 0.1f * enter.value
                    scaleX = s
                    scaleY = s
                }.vitrail()
                .clickable(interactionSource = remember { MutableInteractionSource() }, indication = null) {}
                .semantics { paneTitle = title }
                .testTag(tag)
                .padding(Spacing.l),
            verticalArrangement = Arrangement.spacedBy(Spacing.m),
        ) {
            Row(verticalAlignment = Alignment.CenterVertically) {
                Text(title, style = KevTheme.type.heading, modifier = Modifier.weight(1f).semantics { heading() })
                RoundIconButton(KevIcons.Close, stringResource(Res.string.close), onClose, Modifier.testTag("fermer"))
            }
            content()
        }
    }
}
