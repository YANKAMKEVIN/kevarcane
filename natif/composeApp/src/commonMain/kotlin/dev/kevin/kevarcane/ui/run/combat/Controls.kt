package dev.kevin.kevarcane.ui.run.combat

import androidx.compose.animation.core.Animatable
import androidx.compose.animation.core.RepeatMode
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.keyframes
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.animation.core.tween
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.defaultMinSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.shadow
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Shadow
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.semantics.LiveRegionMode
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.liveRegion
import androidx.compose.ui.semantics.role
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import dev.kevin.kevarcane.domain.engine.Resonance
import dev.kevin.kevarcane.presentation.run.ResonanceHint
import dev.kevin.kevarcane.presentation.run.ResonanceModel
import dev.kevin.kevarcane.resources.Res
import dev.kevin.kevarcane.resources.combat_discard
import dev.kevin.kevarcane.resources.combat_discard_a11y
import dev.kevin.kevarcane.resources.combat_draw
import dev.kevin.kevarcane.resources.combat_draw_a11y
import dev.kevin.kevarcane.resources.combat_energy
import dev.kevin.kevarcane.resources.resonance
import dev.kevin.kevarcane.resources.resonance_option
import dev.kevin.kevarcane.resources.resonance_remaining
import dev.kevin.kevarcane.resources.resonance_start
import dev.kevin.kevarcane.ui.components.LocalReducedMotion
import dev.kevin.kevarcane.ui.components.LocalUiFeedback
import dev.kevin.kevarcane.ui.text.Labels
import dev.kevin.kevarcane.ui.theme.KevColors
import dev.kevin.kevarcane.ui.theme.KevTheme
import dev.kevin.kevarcane.ui.theme.TextGlow
import dev.kevin.kevarcane.ui.theme.wpx
import org.jetbrains.compose.resources.pluralStringResource
import org.jetbrains.compose.resources.stringResource

/** Orbe d'énergie en fusion, cerclée d'or (`.energy` du web). */
@Composable
fun EnergyOrb(
    energy: Int,
    maxEnergy: Int,
    modifier: Modifier = Modifier,
) {
    val description = stringResource(Res.string.combat_energy, energy, maxEnergy)
    Box(
        modifier
            .size(96.wpx)
            .shadow(10.dp, CircleShape, ambientColor = Color(0xFFFFB340), spotColor = Color(0xFFFFB340))
            .background(KevColors.Gold, CircleShape)
            .padding(1.6.dp)
            .background(KevColors.CardInk, CircleShape)
            .padding(2.dp)
            .background(
                Brush.radialGradient(
                    0f to Color(0xFFFFFBE0),
                    0.3f to Color(0xFFFFD15A),
                    0.7f to Color(0xFFE07A1A),
                    1f to Color(0xFF6B2A08),
                    center = Offset.Unspecified,
                ),
                CircleShape,
            ).testTag("energie")
            .clearAndSetSemantics { contentDescription = description },
        contentAlignment = Alignment.Center,
    ) {
        Row(verticalAlignment = Alignment.Bottom) {
            Text(
                "$energy",
                style =
                    TextStyle(
                        fontFamily = KevTheme.type.title,
                        fontWeight = FontWeight.Black,
                        fontSize = 25.sp,
                        lineHeight = 25.sp,
                        color = Color.White,
                        shadow = Shadow(Color(0xFF6B2A08), Offset(0f, 2f), 4f),
                    ),
            )
            Text(
                "/$maxEnergy",
                modifier = Modifier.padding(bottom = 2.dp),
                style =
                    TextStyle(
                        fontFamily = KevTheme.type.ui,
                        fontWeight = FontWeight.Black,
                        fontSize = 10.sp,
                        color = Color(0x99FFFFFF),
                    ),
            )
        }
    }
}

/** Bouton d'une pile (pioche, défausse) : nombre et étiquette. */
@Composable
fun PileButton(
    count: Int,
    draw: Boolean,
    onClick: () -> Unit,
) {
    val feedback = LocalUiFeedback.current
    val label = stringResource(if (draw) Res.string.combat_draw else Res.string.combat_discard)
    val description =
        if (draw) {
            pluralStringResource(Res.plurals.combat_draw_a11y, count, count)
        } else {
            pluralStringResource(Res.plurals.combat_discard_a11y, count, count)
        }
    Column(
        Modifier
            .defaultMinSize(minWidth = 76.wpx, minHeight = 34.dp)
            .background(Color(0xAA000000), RoundedCornerShape(6.dp))
            .border(1.dp, Color(0x22FFFFFF), RoundedCornerShape(6.dp))
            .clickable {
                feedback()
                onClick()
            }.padding(horizontal = 6.dp, vertical = 2.dp)
            .testTag(if (draw) "pioche" else "defausse")
            .clearAndSetSemantics {
                contentDescription = description
                role = Role.Button
            },
        horizontalAlignment = Alignment.CenterHorizontally,
        verticalArrangement = Arrangement.Center,
    ) {
        Text(
            "$count",
            style =
                TextStyle(
                    fontFamily = KevTheme.type.ui,
                    fontWeight = FontWeight.Black,
                    fontSize = 12.sp,
                    lineHeight = 13.sp,
                    color = KevColors.Ink,
                ),
        )
        Text(
            label.uppercase(),
            style =
                TextStyle(
                    fontFamily = KevTheme.type.ui,
                    fontWeight = FontWeight.ExtraBold,
                    fontSize = 7.sp,
                    letterSpacing = 0.8.sp,
                    color = KevColors.InkDim,
                ),
        )
    }
}

/**
 * Jauge de Résonance (`resonanceMeter` du web) : compteur qui bondit, segments jusqu'au seuil de Fusion
 * (le seuil est cerclé d'or), et l'indice : comment monter, ce qu'il manque, ou quelles Fusions sont prêtes.
 */
@Suppress("LongMethod")
@Composable
fun ResonanceMeter(
    r: ResonanceModel,
    modifier: Modifier = Modifier,
) {
    val color = CombatFxState.prismColor(r.prism).takeIf { r.prism != null || r.n > 0 } ?: KevColors.Neutre
    val pop = remember { Animatable(1f) }
    val reduced = LocalReducedMotion.current
    LaunchedEffect(r.n) {
        if (r.n == 0 || reduced) return@LaunchedEffect
        pop.animateTo(
            1f,
            keyframes {
                durationMillis = 350
                1.6f at 140
            },
        )
    }
    Column(
        modifier
            .fillMaxWidth()
            .background(Brush.verticalGradient(listOf(Color(0xDD0D1030), Color(0xAA0D1030))), RoundedCornerShape(9.dp))
            .border(1.dp, KevColors.Gold.copy(alpha = 0.33f), RoundedCornerShape(9.dp))
            .padding(horizontal = 8.dp, vertical = 4.dp)
            .testTag("resonance"),
    ) {
        Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(6.dp)) {
            Text(stringResource(Res.string.resonance), style = KevTheme.type.subheading.copy(color = KevColors.Gold2, fontSize = 12.sp))
            Text(
                "${r.n}",
                modifier =
                    Modifier.graphicsLayer {
                        scaleX = pop.value
                        scaleY = pop.value
                    },
                style =
                    TextStyle(
                        fontFamily = KevTheme.type.title,
                        fontWeight = FontWeight.Black,
                        fontSize = 17.sp,
                        lineHeight = 17.sp,
                        color = Color.White,
                        shadow = Shadow(color, blurRadius = 12f),
                    ),
            )
            r.prism?.let {
                Text(
                    Labels.prism(it).uppercase(),
                    modifier = Modifier.background(Color(0x88000000), RoundedCornerShape(50)).padding(horizontal = 6.dp, vertical = 1.dp),
                    style =
                        TextStyle(
                            fontFamily = KevTheme.type.ui,
                            fontWeight = FontWeight.Black,
                            fontSize = 8.sp,
                            letterSpacing = 1.sp,
                            color = color,
                        ),
                )
            }
        }
        Row(Modifier.fillMaxWidth().padding(vertical = 3.dp), horizontalArrangement = Arrangement.spacedBy(3.dp)) {
            for (i in 0 until r.segments) {
                val on = i < r.n
                val thr = i == r.threshold - 1
                Box(
                    Modifier
                        .weight(1f)
                        .height(7.dp)
                        .then(
                            if (on) Modifier.shadow(4.dp, RoundedCornerShape(2.dp), ambientColor = color, spotColor = color) else Modifier,
                        ).background(if (on) color else Color(0x14FFFFFF), RoundedCornerShape(2.dp))
                        .border(if (thr) 1.dp else 0.5.dp, if (thr) KevColors.Gold else Color(0x22FFFFFF), RoundedCornerShape(2.dp)),
                )
            }
        }
        Hint(r.hint)
    }
}

@Composable
private fun Hint(h: ResonanceHint) {
    val ready = h is ResonanceHint.Ready
    val text =
        when (h) {
            ResonanceHint.Start -> stringResource(Res.string.resonance_start)
            is ResonanceHint.Remaining -> pluralStringResource(Res.plurals.resonance_remaining, h.n, h.n)
            is ResonanceHint.Ready ->
                h.options
                    .map { (p, f) -> stringResource(Res.string.resonance_option, Labels.prism(p), Resonance.INFO.getValue(f).name) }
                    .joinToString("  ·  ")
        }
    val alpha =
        if (ready && !LocalReducedMotion.current) {
            val t = rememberInfiniteTransition(label = "fusion-prete")
            val a by t.animateFloat(1f, 0.5f, infiniteRepeatable(tween(600), RepeatMode.Reverse), label = "a")
            a
        } else {
            1f
        }
    Text(
        text,
        modifier =
            Modifier
                .graphicsLayer { this.alpha = alpha }
                .semantics { liveRegion = LiveRegionMode.Polite },
        style =
            TextStyle(
                fontFamily = KevTheme.type.ui,
                fontWeight = FontWeight.ExtraBold,
                fontSize = 9.sp,
                lineHeight = 11.sp,
                color = if (ready) KevColors.Gold2 else KevColors.InkDim,
                shadow = if (ready) TextGlow else null,
            ),
        maxLines = 2,
    )
}
