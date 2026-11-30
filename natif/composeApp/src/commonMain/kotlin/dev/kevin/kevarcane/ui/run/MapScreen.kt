package dev.kevin.kevarcane.ui.run

import androidx.compose.animation.core.LinearEasing
import androidx.compose.animation.core.RepeatMode
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.animation.core.tween
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.ScrollState
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.requiredSize
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.wrapContentSize
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.compose.runtime.snapshotFlow
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.drawWithContent
import androidx.compose.ui.draw.shadow
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.BlendMode
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.ColorFilter
import androidx.compose.ui.graphics.ColorMatrix
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.PathEffect
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.disabled
import androidx.compose.ui.semantics.onClick
import androidx.compose.ui.semantics.role
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import dev.kevin.kevarcane.domain.model.NodeType
import dev.kevin.kevarcane.presentation.run.MapModel
import dev.kevin.kevarcane.presentation.run.MapNodeModel
import dev.kevin.kevarcane.resources.Res
import dev.kevin.kevarcane.resources.node_done
import dev.kevin.kevarcane.resources.node_here
import dev.kevin.kevarcane.resources.node_reachable
import dev.kevin.kevarcane.ui.components.ArtImage
import dev.kevin.kevarcane.ui.components.LocalReducedMotion
import dev.kevin.kevarcane.ui.components.LocalUiFeedback
import dev.kevin.kevarcane.ui.fx.Motes
import dev.kevin.kevarcane.ui.text.Labels
import dev.kevin.kevarcane.ui.theme.KevColors
import dev.kevin.kevarcane.ui.theme.KevTheme
import dev.kevin.kevarcane.ui.theme.TextGlow
import dev.kevin.kevarcane.ui.theme.wpx
import kotlinx.coroutines.flow.first
import org.jetbrains.compose.resources.stringResource

/** Géométrie de la carte du web (`src/ui/screens/map.ts`), en px de la scène de 720. */
internal object MapGeometry {
    const val ROW_H = 132f
    const val PAD_TOP = 140f
    const val PAD_BOTTOM = 160f
    const val WIDTH = 720f

    fun height(rows: Int) = PAD_TOP + PAD_BOTTOM + (rows - 1) * ROW_H

    /** Léger décalage pseudo-aléatoire stable, pour un rendu organique (même formule que le web). */
    fun jitter(
        id: Int,
        k: Int,
    ): Float = (((id * 9301 + k * 49297) % 233280) / 233280f - 0.5f) * 34f

    fun pos(
        n: MapNodeModel,
        map: MapModel,
    ): Offset {
        val h = height(map.rows)
        val colW = 600f / (map.cols - 1).coerceAtLeast(1)
        val boss = n.type == NodeType.BOSS
        val x = if (boss) WIDTH / 2 else 60 + n.col * colW + jitter(n.id, 1)
        val y = h - PAD_BOTTOM - n.row * ROW_H + if (boss) -20f else jitter(n.id, 2) * 0.6f
        return Offset(x, y)
    }
}

private val LEGEND = listOf(NodeType.COMBAT, NodeType.ELITE, NodeType.EVENEMENT, NodeType.MARCHAND, NodeType.FEU, NodeType.TRESOR)

/** La carte d'une contrée : chemins en pointillés d'or, étapes accessibles qui pulsent, gardien au sommet. */
@Composable
fun MapScreen(
    map: MapModel,
    onNode: (Int) -> Unit,
    modifier: Modifier = Modifier,
) {
    Column(modifier.fillMaxSize().testTag("ecran-carte")) {
        BoxWithConstraints(Modifier.weight(1f).fillMaxWidth()) {
            Motes(Modifier.fillMaxSize(), count = 18)
            val scroll = rememberScrollState()
            val density = LocalDensity.current
            val viewport = with(density) { maxHeight.toPx() }
            val byId = remember(map) { map.nodes.associateBy { it.id } }
            val heightPx = MapGeometry.height(map.rows)
            LaunchedEffect(map.pos, map.rows) {
                val max = snapshotMax(scroll)
                val cur = map.pos?.let { byId[it] }?.let { MapGeometry.pos(it, map).y } ?: heightPx
                val target = with(density) { cur.wpx.toPx() } - viewport * VIEW_ANCHOR
                scroll.scrollTo(target.toInt().coerceIn(0, max))
            }
            Box(
                Modifier
                    .fillMaxSize()
                    .fadeEdges()
                    .verticalScroll(scroll),
            ) {
                Box(Modifier.fillMaxWidth().height(heightPx.wpx)) {
                    Paths(map, byId)
                    for (n in map.nodes) MapNode(n, MapGeometry.pos(n, map), onNode)
                }
            }
        }
        Legend()
    }
}

private suspend fun snapshotMax(scroll: ScrollState): Int =
    snapshotFlow { scroll.maxValue }
        .first { it > 0 && it != Int.MAX_VALUE }

/** Fondu en haut et en bas de la zone qui défile (`mask-image` du web). */
private fun Modifier.fadeEdges(): Modifier =
    graphicsLayer { alpha = 0.99f }.drawWithContent {
        drawContent()
        drawRect(
            Brush.verticalGradient(0f to Color.Transparent, 0.06f to Color.Black, 0.92f to Color.Black, 1f to Color.Transparent),
            blendMode = BlendMode.DstIn,
        )
    }

@Composable
private fun Paths(
    map: MapModel,
    byId: Map<Int, MapNodeModel>,
) {
    val reduced = LocalReducedMotion.current
    val phase =
        if (reduced) {
            0f
        } else {
            val t = rememberInfiniteTransition(label = "chemins")
            val v by t.animateFloat(0f, -16f, infiniteRepeatable(tween(1000, easing = LinearEasing), RepeatMode.Restart), label = "dash")
            v
        }
    Canvas(Modifier.fillMaxSize()) {
        val u = size.width / MapGeometry.WIDTH
        val path = Path()
        for (n in map.nodes) {
            for (to in n.next) {
                val m = byId[to] ?: continue
                val a = MapGeometry.pos(n, map)
                val b = MapGeometry.pos(m, map)
                val mx = (a.x + b.x) / 2 + MapGeometry.jitter(n.id + to, 3) * 0.5f
                path.reset()
                path.moveTo(a.x * u, a.y * u)
                path.quadraticTo(mx * u, (a.y + b.y) / 2 * u, b.x * u, b.y * u)
                val walked = n.visited && m.visited
                val open = n.here && m.reachable
                when {
                    walked -> {
                        drawPath(path, KevColors.Gold.copy(alpha = 0.35f), style = Stroke(9f * u, cap = StrokeCap.Round))
                        drawPath(path, KevColors.Gold, style = Stroke(4f * u, cap = StrokeCap.Round))
                    }
                    open ->
                        drawPath(
                            path,
                            KevColors.Gold2,
                            style =
                                Stroke(
                                    4f * u,
                                    cap = StrokeCap.Round,
                                    pathEffect =
                                        PathEffect.dashPathEffect(
                                            floatArrayOf(8f * u, 8f * u),
                                            phase * u,
                                        ),
                                ),
                        )
                    else ->
                        drawPath(
                            path,
                            KevColors.Gold.copy(alpha = 0.27f),
                            style =
                                Stroke(
                                    3f * u,
                                    cap = StrokeCap.Round,
                                    pathEffect = PathEffect.dashPathEffect(floatArrayOf(2f * u, 9f * u)),
                                ),
                        )
                }
            }
        }
    }
}

private val Desaturate = ColorFilter.colorMatrix(ColorMatrix().apply { setToSaturation(0.4f) })

// Composable d'animation : découpé, il perdrait la lecture d'un seul tenant de ses états.
@Suppress("LongMethod", "CyclomaticComplexMethod")
@Composable
private fun MapNode(
    n: MapNodeModel,
    at: Offset,
    onNode: (Int) -> Unit,
) {
    val boss = n.type == NodeType.BOSS
    val size: Dp = if (boss) 150.wpx else 74.wpx
    val reduced = LocalReducedMotion.current
    val pulse =
        if (n.reachable && !reduced) {
            val t = rememberInfiniteTransition(label = "etape")
            val v by t.animateFloat(1f, 1.12f, infiniteRepeatable(tween(700), RepeatMode.Reverse), label = "pulse")
            v
        } else {
            1f
        }
    val feedback = LocalUiFeedback.current
    val label = Labels.node(n.type)
    val description =
        when {
            n.here -> stringResource(Res.string.node_here, label)
            n.reachable -> stringResource(Res.string.node_reachable, label)
            n.visited -> stringResource(Res.string.node_done, label)
            else -> label
        }
    val alpha =
        when {
            n.here || n.reachable || boss -> 1f
            n.visited -> 0.55f
            else -> 0.75f
        }
    val ring =
        when {
            n.here -> Color.White
            n.reachable -> KevColors.Gold2
            boss -> KevColors.Gold
            else -> KevColors.Gold.copy(alpha = 0.53f)
        }
    Box(
        Modifier
            .offset(at.x.wpx - size / 2, at.y.wpx - size / 2)
            .requiredSize(size)
            .graphicsLayer {
                scaleX = pulse
                scaleY = pulse
                this.alpha = alpha
            }.testTag(if (n.reachable) "etape-accessible-${n.id}" else "etape-${n.id}")
            .clearAndSetSemantics {
                contentDescription = description
                role = Role.Button
                if (n.reachable) {
                    onClick {
                        onNode(n.id)
                        true
                    }
                } else {
                    disabled()
                }
            },
        contentAlignment = Alignment.Center,
    ) {
        val glow = n.here || n.reachable || boss
        Box(
            Modifier
                .fillMaxSize()
                .shadow(
                    if (glow) 10.dp else 3.dp,
                    CircleShape,
                    ambientColor = KevColors.Gold,
                    spotColor = if (boss) KevColors.Danger else KevColors.Gold,
                ).background(
                    Brush.radialGradient(
                        if (boss) listOf(Color(0xFF5A1830), Color(0xFF17123A)) else listOf(Color(0xFF3A2F7A), Color(0xFF17123A)),
                    ),
                    CircleShape,
                ).border(if (boss) 2.5.dp else 1.5.dp, ring, CircleShape)
                .then(
                    if (n.reachable) {
                        Modifier.clickable {
                            feedback()
                            onNode(n.id)
                        }
                    } else {
                        Modifier
                    },
                ),
        )
        ArtImage(
            "n_${n.type.wire}",
            Modifier.requiredSize(size + 7.wpx),
            ContentScale.Fit,
            colorFilter = if (n.visited && !n.here) Desaturate else null,
        )
        if (n.reachable) {
            Text(
                label,
                modifier = Modifier.wrapContentSize(unbounded = true).offset(y = size / 2 + 9.dp),
                style = KevTheme.type.label.copy(color = KevColors.Gold2, fontSize = 10.sp, letterSpacing = 0.sp, shadow = TextGlow),
                maxLines = 1,
            )
        }
    }
}

@Composable
private fun Legend() {
    FlowRow(
        Modifier
            .fillMaxWidth()
            .background(Brush.verticalGradient(listOf(Color.Transparent, KevColors.Night.copy(alpha = 0.94f))))
            .padding(start = 8.dp, end = 8.dp, top = 6.dp, bottom = 12.dp),
        horizontalArrangement = Arrangement.spacedBy(8.dp, Alignment.CenterHorizontally),
        verticalArrangement = Arrangement.spacedBy(2.dp),
    ) {
        for (t in LEGEND) {
            Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(2.dp)) {
                ArtImage("n_${t.wire}", Modifier.size(16.dp), ContentScale.Fit)
                Text(Labels.node(t), style = KevTheme.type.small.copy(fontSize = 10.sp))
            }
        }
    }
}

private const val VIEW_ANCHOR = 0.7f
