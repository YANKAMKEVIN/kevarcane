package dev.kevin.kevarcane.ui.fx

import androidx.compose.animation.core.LinearEasing
import androidx.compose.animation.core.RepeatMode
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.animation.core.tween
import androidx.compose.foundation.Canvas
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.BlendMode
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import dev.kevin.kevarcane.ui.components.LocalReducedMotion
import dev.kevin.kevarcane.ui.theme.KevColors
import kotlin.math.PI
import kotlin.math.sin
import kotlin.random.Random

private class Mote(
    val x: Float,
    val speed: Float,
    val phase: Float,
    val size: Float,
    val sway: Float,
    val color: Color,
)

/**
 * Poussière de Prisme qui monte lentement derrière les écrans calmes (titre, carte, feu de camp) :
 * quelques lueurs aux couleurs des quatre Prismes. Immobile si l'on réduit les effets visuels.
 */
@Composable
fun Motes(
    modifier: Modifier = Modifier,
    count: Int = 26,
    colors: List<Color> = listOf(KevColors.Braise, KevColors.Maree, KevColors.Seve, KevColors.Eclat, KevColors.Gold2),
) {
    val reduced = LocalReducedMotion.current
    val motes =
        remember(count, colors) {
            val r = Random(SEED)
            List(count) {
                Mote(
                    x = r.nextFloat(),
                    speed = 0.4f + r.nextFloat() * 0.8f,
                    phase = r.nextFloat(),
                    size = 1.2f + r.nextFloat() * 2.6f,
                    sway = 6f + r.nextFloat() * 18f,
                    color = colors[it % colors.size],
                )
            }
        }
    val time =
        if (reduced) {
            0f
        } else {
            val t = rememberInfiniteTransition(label = "poussiere")
            val v by t.animateFloat(0f, 1f, infiniteRepeatable(tween(CYCLE_MS, easing = LinearEasing), RepeatMode.Restart), label = "t")
            v
        }
    Canvas(modifier) {
        val unit = density
        for (m in motes) {
            val p = (m.phase + time * m.speed) % 1f
            val y = size.height * (1.05f - p * 1.15f)
            val x = size.width * m.x + sin((p * 2 * PI * 2 + m.phase * 6).toFloat()) * m.sway * unit
            val fade = sin((p * PI).toFloat())
            val r = m.size * unit
            drawCircle(
                brush =
                    Brush.radialGradient(
                        listOf(m.color.copy(alpha = 0.55f * fade), Color.Transparent),
                        center = Offset(x, y),
                        radius =
                            r * GLOW,
                    ),
                radius = r * GLOW,
                center = Offset(x, y),
                blendMode = BlendMode.Plus,
            )
            drawCircle(Color.White.copy(alpha = 0.8f * fade), r * 0.5f, Offset(x, y), blendMode = BlendMode.Plus)
        }
    }
}

private const val SEED = 7
private const val CYCLE_MS = 24_000
private const val GLOW = 4f
