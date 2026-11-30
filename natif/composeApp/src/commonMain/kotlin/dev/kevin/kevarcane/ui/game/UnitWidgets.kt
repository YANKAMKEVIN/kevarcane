package dev.kevin.kevarcane.ui.game

import androidx.compose.animation.core.Spring
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.spring
import androidx.compose.animation.core.tween
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Icon
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import dev.kevin.kevarcane.domain.model.StatusKey
import dev.kevin.kevarcane.presentation.run.StatusChip
import dev.kevin.kevarcane.ui.components.KevIcons
import dev.kevin.kevarcane.ui.text.Labels
import dev.kevin.kevarcane.ui.theme.KevColors
import dev.kevin.kevarcane.ui.theme.KevTheme
import dev.kevin.kevarcane.ui.theme.TextGlow

private val BarShape = RoundedCornerShape(50)

/**
 * Barre de PV du web : remplissage rouge (bleu sous Bouclier), traînée claire qui rattrape les dégâts,
 * texte « PV/max » et écusson de Bouclier qui surgit à gauche.
 */
@Suppress("LongMethod")
@Composable
fun HpBar(
    hp: Int,
    maxHp: Int,
    block: Int,
    modifier: Modifier = Modifier,
    height: Dp = 12.dp,
    textSize: Float = 10f,
) {
    val pct = if (maxHp > 0) (hp.coerceAtLeast(0).toFloat() / maxHp).coerceIn(0f, 1f) else 0f
    val fill by animateFloatAsState(pct, tween(FILL_MS), label = "pv")
    val lag by animateFloatAsState(pct, tween(LAG_MS, delayMillis = LAG_DELAY), label = "traine")
    val shielded = block > 0
    val badge by animateFloatAsState(if (shielded) 1f else 0f, spring(dampingRatio = Spring.DampingRatioMediumBouncy), label = "bouclier")
    Box(modifier.clearAndSetSemantics { }, contentAlignment = Alignment.CenterStart) {
        Box(
            Modifier
                .fillMaxWidth()
                .height(height)
                .background(Color(0xFF1A0B16), BarShape)
                .border(1.dp, KevColors.Gold.copy(alpha = 0.47f), BarShape)
                .padding(1.5.dp),
        ) {
            Box(Modifier.fillMaxWidth(lag).fillMaxHeight().background(KevColors.HpLag, BarShape))
            Box(
                Modifier
                    .fillMaxWidth(fill)
                    .fillMaxHeight()
                    .background(
                        Brush.verticalGradient(
                            if (shielded) {
                                listOf(Color(0xFF8FE7FF), Color(0xFF2A8FD0), Color(0xFF1A5590))
                            } else {
                                listOf(Color(0xFFFF7D8F), Color(0xFFD42C4A), Color(0xFF8C1830))
                            },
                        ),
                        BarShape,
                    ),
            )
            Text(
                "${hp.coerceAtLeast(0)}/$maxHp",
                modifier = Modifier.align(Alignment.Center),
                style =
                    TextStyle(
                        fontFamily = KevTheme.type.ui,
                        fontWeight = FontWeight.Black,
                        fontSize = textSize.sp,
                        color = Color.White,
                        shadow = TextGlow,
                    ),
            )
        }
        if (badge > 0.01f) {
            Box(
                Modifier
                    .offset(x = -height * 0.9f)
                    .size(height * 1.8f)
                    .graphicsLayer {
                        scaleX = badge
                        scaleY = badge
                    },
                contentAlignment = Alignment.Center,
            ) {
                Icon(KevIcons.Shield, null, tint = Color(0xFF3AA6E8), modifier = Modifier.size(height * 1.8f))
                Text(
                    "$block",
                    style =
                        TextStyle(
                            fontFamily = KevTheme.type.ui,
                            fontWeight = FontWeight.Black,
                            fontSize = (textSize + 1).sp,
                            color = Color.White,
                            shadow = TextGlow,
                        ),
                )
            }
        }
    }
}

/** Couleur d'un statut (comme les classes `.st-*` du web). */
fun statusColor(k: StatusKey?): Color =
    when (k) {
        StatusKey.BURN -> Color(0xFFFF8A4D)
        StatusKey.FROST -> Color(0xFF7FE6FF)
        StatusKey.FRAGILE -> Color(0xFFD29BFF)
        StatusKey.STRENGTH -> Color(0xFFFFCF6B)
        StatusKey.THORNS -> Color(0xFF7FF0A0)
        null -> KevColors.Gold2
    }

/** Pastilles de statuts et de pouvoirs, icône et valeur (la couleur n'est jamais le seul indice : l'icône aussi). */
@Composable
fun StatusRow(
    chips: List<StatusChip>,
    modifier: Modifier = Modifier,
) {
    FlowRow(
        modifier,
        horizontalArrangement = Arrangement.spacedBy(3.dp, Alignment.CenterHorizontally),
        verticalArrangement = Arrangement.spacedBy(2.dp),
    ) {
        for (chip in chips) {
            val c = statusColor(chip.status)
            Row(
                Modifier
                    .background(Color(0xAA000000), BarShape)
                    .border(1.dp, c, BarShape)
                    .padding(start = 2.dp, end = 5.dp, top = 1.dp, bottom = 1.dp),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(1.dp),
            ) {
                val label =
                    when {
                        chip.status != null -> {
                            Icon(KevIcons.status(chip.status), Labels.status(chip.status), tint = c, modifier = Modifier.size(10.dp))
                            "${chip.value}"
                        }
                        chip.power != null -> {
                            Icon(KevIcons.Star, null, tint = c, modifier = Modifier.size(9.dp))
                            "${Labels.power(chip.power)} ${chip.value}"
                        }
                        else -> "${chip.value}"
                    }
                Text(label, style = TextStyle(fontFamily = KevTheme.type.ui, fontWeight = FontWeight.Black, fontSize = 9.sp, color = c))
            }
        }
    }
}

private const val FILL_MS = 300
private const val LAG_MS = 600
private const val LAG_DELAY = 150
