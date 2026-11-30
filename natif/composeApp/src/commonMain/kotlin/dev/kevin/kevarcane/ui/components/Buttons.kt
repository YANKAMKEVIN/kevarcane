package dev.kevin.kevarcane.ui.components

import androidx.compose.animation.core.Spring
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.spring
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.interaction.collectIsPressedAsState
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.defaultMinSize
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Icon
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.alpha
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.shadow
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import dev.kevin.kevarcane.ui.theme.Dimens
import dev.kevin.kevarcane.ui.theme.KevColors
import dev.kevin.kevarcane.ui.theme.KevTheme
import dev.kevin.kevarcane.ui.theme.Spacing

/** Les rangs de bouton du jeu web (`.btn`, `.primary`, `.ghost`, `.danger`). */
enum class ButtonStyle { PRIMARY, NORMAL, GHOST, DANGER }

private val ButtonShape = RoundedCornerShape(14.dp)

/** Pression : le bouton s'enfonce (ressort). */
@Composable
private fun pressScale(interaction: MutableInteractionSource): Float {
    val pressed by interaction.collectIsPressedAsState()
    val scale by animateFloatAsState(if (pressed) PRESSED_SCALE else 1f, spring(dampingRatio = Spring.DampingRatioMediumBouncy))
    return scale
}

/** Bouton laqué au filet d'or : s'enfonce sous le doigt, joue le son d'interface et un effleurement. */
@Composable
fun AppButton(
    text: String,
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
    style: ButtonStyle = ButtonStyle.NORMAL,
    enabled: Boolean = true,
    small: Boolean = false,
    icon: ImageVector? = null,
) {
    val feedback = LocalUiFeedback.current
    val interaction = remember { MutableInteractionSource() }
    val scale = pressScale(interaction)
    val fill =
        when (style) {
            ButtonStyle.PRIMARY -> Brush.verticalGradient(listOf(KevColors.Gold2, KevColors.Gold, KevColors.GoldDeep))
            ButtonStyle.NORMAL -> Brush.verticalGradient(listOf(Color(0xF0402A78), Color(0xF5221646)))
            ButtonStyle.GHOST -> Brush.verticalGradient(listOf(Color(0x33141A3A), Color(0x55141A3A)))
            ButtonStyle.DANGER -> Brush.verticalGradient(listOf(Color(0xFFB8334C), Color(0xFF6E1428)))
        }
    val edge =
        when (style) {
            ButtonStyle.PRIMARY -> KevColors.Gold2
            ButtonStyle.GHOST -> KevColors.Gold.copy(alpha = 0.35f)
            ButtonStyle.DANGER -> KevColors.Danger
            ButtonStyle.NORMAL -> KevColors.Gold.copy(alpha = 0.6f)
        }
    val ink = if (style == ButtonStyle.PRIMARY) KevColors.CardInk else KevColors.Ink
    Row(
        modifier =
            modifier
                .graphicsLayer {
                    scaleX = scale
                    scaleY = scale
                }.alpha(if (enabled) 1f else DISABLED_ALPHA)
                .shadow(if (style == ButtonStyle.GHOST) 0.dp else 6.dp, ButtonShape, clip = false)
                .clip(ButtonShape)
                .background(fill)
                .border(Dimens.border, edge, ButtonShape)
                .clickable(interactionSource = interaction, indication = null, enabled = enabled, role = Role.Button) {
                    feedback()
                    onClick()
                }.defaultMinSize(minHeight = if (small) Dimens.buttonHeightSmall else Dimens.buttonHeight)
                .padding(horizontal = Spacing.l, vertical = Spacing.s),
        horizontalArrangement = Arrangement.spacedBy(Spacing.s, Alignment.CenterHorizontally),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        if (icon != null) Icon(icon, contentDescription = null, tint = ink, modifier = Modifier.size(Dimens.icon))
        Text(text, style = KevTheme.type.button.copy(color = ink), textAlign = TextAlign.Center)
    }
}

/** Bouton rond à icône (menu, retour, fermer). */
@Composable
fun RoundIconButton(
    icon: ImageVector,
    contentDescription: String,
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
    tint: Color = KevColors.Ink,
) {
    val feedback = LocalUiFeedback.current
    val interaction = remember { MutableInteractionSource() }
    val scale = pressScale(interaction)
    Box(
        modifier =
            modifier
                .size(Dimens.iconButton)
                .graphicsLayer {
                    scaleX = scale
                    scaleY = scale
                }.clip(CircleShape)
                .background(Brush.radialGradient(listOf(KevColors.Violet, KevColors.Night2)))
                .border(Dimens.border, KevColors.Gold.copy(alpha = 0.5f), CircleShape)
                .clickable(interactionSource = interaction, indication = null, role = Role.Button) {
                    feedback()
                    onClick()
                },
        contentAlignment = Alignment.Center,
    ) {
        Icon(icon, contentDescription = contentDescription, tint = tint, modifier = Modifier.size(Dimens.icon))
    }
}

private const val PRESSED_SCALE = 0.95f
private const val DISABLED_ALPHA = 0.45f
