package dev.kevin.kevarcane.ui.run

import androidx.compose.animation.core.Animatable
import androidx.compose.animation.core.tween
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Icon
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.onClick
import androidx.compose.ui.semantics.role
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import dev.kevin.kevarcane.domain.data.Relics
import dev.kevin.kevarcane.presentation.run.CardModel
import dev.kevin.kevarcane.resources.Res
import dev.kevin.kevarcane.resources.card_a11y
import dev.kevin.kevarcane.resources.card_a11y_unplayable
import dev.kevin.kevarcane.resources.take
import dev.kevin.kevarcane.ui.components.AppButton
import dev.kevin.kevarcane.ui.components.ButtonStyle
import dev.kevin.kevarcane.ui.components.EaseOutBack
import dev.kevin.kevarcane.ui.components.KevIcons
import dev.kevin.kevarcane.ui.components.LocalReducedMotion
import dev.kevin.kevarcane.ui.components.LocalUiFeedback
import dev.kevin.kevarcane.ui.game.CardView
import dev.kevin.kevarcane.ui.game.RelicIcon
import dev.kevin.kevarcane.ui.theme.Dimens
import dev.kevin.kevarcane.ui.theme.KevColors
import dev.kevin.kevarcane.ui.theme.KevTheme
import org.jetbrains.compose.resources.stringResource

/** Un talisman proposé (`relicBlock` du web) : médaillon, nom, effet, et « Prendre » ou une action à droite. */
@Composable
fun RelicOffer(
    id: String,
    onRelic: (String) -> Unit,
    modifier: Modifier = Modifier,
    trailing: @Composable () -> Unit = {},
) {
    val def = Relics.def(id)
    Row(
        modifier
            .fillMaxWidth()
            .background(Color(0x66000000), RoundedCornerShape(10.dp))
            .border(1.dp, Color(0x22FFFFFF), RoundedCornerShape(10.dp))
            .padding(horizontal = 8.dp, vertical = 7.dp),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(9.dp),
    ) {
        RelicIcon(id, Dimens.relicBig * 0.85f, onClick = { onRelic(id) })
        Column(Modifier.weight(1f)) {
            Text(def.name, style = KevTheme.type.subheading.copy(color = KevColors.Gold2, fontSize = 15.sp))
            Text(def.text, style = KevTheme.type.small.copy(fontSize = 11.sp, lineHeight = 14.sp))
        }
        trailing()
    }
}

@Composable
fun TakeButton(
    onClick: () -> Unit,
    tag: String,
) {
    AppButton(stringResource(Res.string.take), onClick, Modifier.testTag(tag), ButtonStyle.PRIMARY, small = true)
}

/** Une carte qu'on peut choisir (récompense, marchand, deck) : elle se soulève à l'appui et arrive en se retournant. */
@Composable
fun PickableCard(
    card: CardModel,
    width: Dp,
    tag: String,
    onClick: (() -> Unit)?,
    modifier: Modifier = Modifier,
    dealDelayMs: Int = -1,
    description: String? = null,
) {
    val feedback = LocalUiFeedback.current
    val reduced = LocalReducedMotion.current
    val deal = remember { Animatable(if (dealDelayMs >= 0 && !reduced) 0f else 1f) }
    LaunchedEffect(Unit) { deal.animateTo(1f, tween(500, dealDelayMs.coerceAtLeast(0), EaseOutBack)) }
    val text = description ?: cardText(card)
    Column(
        modifier
            .graphicsLayer {
                alpha = deal.value
                translationY = (1 - deal.value) * 44.dp.toPx()
                rotationY = (1 - deal.value) * 90f
                cameraDistance = 12 * density
            }.then(
                if (onClick != null) {
                    Modifier.clickable {
                        feedback()
                        onClick()
                    }
                } else {
                    Modifier
                },
            ).testTag(tag)
            .clearAndSetSemantics {
                contentDescription = text
                if (onClick != null) {
                    role = Role.Button
                    onClick {
                        onClick()
                        true
                    }
                }
            },
    ) {
        CardView(card, width)
    }
}

@Composable
fun cardText(card: CardModel): String =
    if (card.cost == null) {
        stringResource(Res.string.card_a11y_unplayable, card.name, card.text)
    } else {
        stringResource(Res.string.card_a11y, card.name, card.cost, card.text)
    }

/** Prix en or, rouge si l'on ne peut pas payer (et barré d'une icône : la couleur n'est pas le seul indice). */
@Composable
fun Price(
    text: String,
    affordable: Boolean,
) {
    Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(3.dp)) {
        Icon(KevIcons.Coin, null, tint = if (affordable) KevColors.Gold else Color(0xFFFF8A9A), modifier = Modifier.size(12.dp))
        Text(text, style = KevTheme.type.number.copy(fontSize = 12.sp, color = if (affordable) KevColors.Gold2 else Color(0xFFFF8A9A)))
    }
}

/** Grand bouton de choix (feu de camp, événement). */
@Composable
fun ChoiceButton(
    title: String,
    detail: String,
    enabled: Boolean,
    tag: String,
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
    leading: (@Composable () -> Unit)? = null,
    centered: Boolean = false,
) {
    val feedback = LocalUiFeedback.current
    val shape = RoundedCornerShape(10.dp)
    Column(
        modifier
            .graphicsLayer { alpha = if (enabled) 1f else 0.4f }
            .background(Brush.verticalGradient(listOf(Color(0xFF3A2F7A), Color(0xFF221A52))), shape)
            .border(1.dp, KevColors.Gold.copy(alpha = 0.4f), shape)
            .clickable(enabled = enabled) {
                feedback()
                onClick()
            }.padding(horizontal = 11.dp, vertical = 9.dp)
            .testTag(tag),
        horizontalAlignment = if (centered) Alignment.CenterHorizontally else Alignment.Start,
        verticalArrangement = Arrangement.spacedBy(3.dp),
    ) {
        leading?.invoke()
        Text(title, style = KevTheme.type.body.copy(fontWeight = FontWeight.Black, fontSize = 14.sp, color = KevColors.Gold2))
        Text(detail, style = KevTheme.type.small.copy(fontSize = 11.sp))
    }
}
