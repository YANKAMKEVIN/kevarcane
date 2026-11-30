package dev.kevin.kevarcane.ui.run.combat

import androidx.compose.animation.core.Animatable
import androidx.compose.animation.core.CubicBezierEasing
import androidx.compose.animation.core.LinearEasing
import androidx.compose.animation.core.keyframes
import androidx.compose.animation.core.tween
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxScope
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.wrapContentSize
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.key
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.BlendMode
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Shadow
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.layout.layout
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.semantics.LiveRegionMode
import androidx.compose.ui.semantics.liveRegion
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import dev.kevin.kevarcane.domain.engine.Resonance
import dev.kevin.kevarcane.domain.model.CombatKind
import dev.kevin.kevarcane.domain.model.FusionId
import dev.kevin.kevarcane.presentation.run.Banner
import dev.kevin.kevarcane.presentation.run.FloatText
import dev.kevin.kevarcane.resources.Res
import dev.kevin.kevarcane.resources.combat_banner
import dev.kevin.kevarcane.resources.combat_banner_elite
import dev.kevin.kevarcane.resources.combat_blocked
import dev.kevin.kevarcane.resources.combat_enemy_turn
import dev.kevin.kevarcane.resources.combat_lose
import dev.kevin.kevarcane.resources.combat_revive
import dev.kevin.kevarcane.resources.combat_win
import dev.kevin.kevarcane.resources.combat_your_turn
import dev.kevin.kevarcane.ui.components.LocalReducedMotion
import dev.kevin.kevarcane.ui.game.statusColor
import dev.kevin.kevarcane.ui.text.Labels
import dev.kevin.kevarcane.ui.theme.KevColors
import dev.kevin.kevarcane.ui.theme.KevTheme
import org.jetbrains.compose.resources.stringResource
import kotlin.math.roundToInt

private val Spring = CubicBezierEasing(0.2f, 1.4f, 0.4f, 1f)
private val Rebound = CubicBezierEasing(0.2f, 1.3f, 0.4f, 1f)
private val Rise = CubicBezierEasing(0.2f, 0.8f, 0.2f, 1f)

/** Couche des effets passagers du combat : nombres flottants, bandeaux, Fusions. */
@Composable
fun BoxScope.CombatOverlay(fx: CombatFxState) {
    for (f in fx.floats) key(f.id) { FloatingText(f) }
    fx.fusion?.let { key(it.id) { FusionFlash(it.fusion, it.power) } }
    fx.banner?.let { key(it.id) { BannerView(it.banner) } }
}

@Composable
private fun FloatingText(f: FloatItem) {
    val p = remember { Animatable(0f) }
    LaunchedEffect(Unit) { p.animateTo(1f, tween(FLOAT_MS, easing = LinearEasing)) }
    val (text, style) = floatStyle(f.text)
    Text(
        text,
        modifier =
            Modifier
                .layout { measurable, constraints ->
                    val pl = measurable.measure(constraints.copy(minWidth = 0, maxWidth = Int.MAX_VALUE))
                    layout(0, 0) { pl.place((f.at.x - pl.width / 2f).roundToInt(), (f.at.y - pl.height / 2f).roundToInt()) }
                }.graphicsLayer {
                    // keyframes `floatUp` : apparition gonflée, puis montée et fondu.
                    val t = p.value
                    val (y, s, a) =
                        when {
                            t < 0.15f -> Triple(10f - 20f * Rise.transform(t / 0.15f), 0.6f + 0.55f * t / 0.15f, t / 0.15f)
                            else -> {
                                val k = Rise.transform((t - 0.15f) / 0.85f)
                                Triple(-10f - 80f * k, 1.15f - 0.15f * k, 1f - k)
                            }
                        }
                    translationY = y * density * WEB
                    scaleX = s
                    scaleY = s
                    alpha = a
                },
        style = style,
        maxLines = 1,
    )
}

@Composable
private fun floatStyle(t: FloatText): Pair<String, TextStyle> {
    val base =
        TextStyle(
            fontFamily = KevTheme.type.ui,
            fontWeight = FontWeight.Black,
            fontSize = 19.sp,
            shadow = Shadow(Color.Black, Offset(0f, 3f), 6f),
        )
    return when (t) {
        is FloatText.Damage ->
            "-${t.n}" to if (t.big) base.copy(fontSize = 30.sp, color = Color(0xFFFFD36B)) else base.copy(color = Color.White)
        is FloatText.Gain -> "+${t.n}" to base.copy(color = Color(0xFF8FDCFF))
        FloatText.Blocked -> stringResource(Res.string.combat_blocked) to base.copy(color = Color(0xFF8FDCFF))
        is FloatText.Heal -> "+${t.n}" to base.copy(color = Color(0xFF8FFFB0))
        is FloatText.Status ->
            "${Labels.status(t.key)} ${if (t.n > 0) "+" else ""}${t.n}" to base.copy(fontSize = 11.sp, color = statusColor(t.key))
        is FloatText.Move ->
            t.name to
                base.copy(
                    fontFamily = KevTheme.type.serif,
                    fontWeight = FontWeight.Bold,
                    fontStyle = FontStyle.Italic,
                    fontSize = 14.sp,
                    color = Color(0xFFFFCFD6),
                )
    }
}

@Composable
private fun BoxScope.BannerView(b: Banner) {
    val p = remember { Animatable(0f) }
    LaunchedEffect(Unit) { p.animateTo(1f, tween(BANNER_IN_MS, easing = Spring)) }
    val text =
        when (b) {
            is Banner.Start ->
                b.boss ?: stringResource(if (b.kind == CombatKind.ELITE) Res.string.combat_banner_elite else Res.string.combat_banner)
            Banner.EnemyTurn -> stringResource(Res.string.combat_enemy_turn)
            Banner.PlayerTurn -> stringResource(Res.string.combat_your_turn)
            is Banner.Phase -> b.line
            Banner.Revive -> stringResource(Res.string.combat_revive)
            Banner.Win -> stringResource(Res.string.combat_win)
            Banner.Lose -> stringResource(Res.string.combat_lose)
        }
    val title =
        TextStyle(fontFamily = KevTheme.type.title, fontWeight = FontWeight.Black, shadow = Shadow(Color(0xFF2A1606), Offset(0f, 4f), 2f))
    val style =
        when (b) {
            Banner.EnemyTurn, Banner.Lose -> title.copy(fontSize = 29.sp, color = Color(0xFFFF9AA8))
            is Banner.Phase, Banner.Revive ->
                TextStyle(
                    fontFamily = KevTheme.type.serif,
                    fontWeight = FontWeight.Bold,
                    fontStyle = FontStyle.Italic,
                    fontSize = 19.sp,
                    color = Color.White,
                    shadow = Shadow(Color.Black, blurRadius = 10f),
                )
            Banner.Win -> title.copy(fontSize = 40.sp, color = KevColors.Gold2)
            else -> title.copy(fontSize = 29.sp, color = KevColors.Gold2)
        }
    BoxWithConstraints(Modifier.fillMaxSize()) {
        Box(
            Modifier
                .fillMaxWidth()
                .offset(y = maxHeight * 0.4f)
                .graphicsLayer {
                    alpha = (p.value * 2).coerceAtMost(1f)
                    val s = 0.8f + 0.2f * p.value
                    scaleX = s
                    scaleY = s
                }.background(
                    Brush.horizontalGradient(
                        0f to Color.Transparent,
                        0.2f to KevColors.Night.copy(alpha = 0.8f),
                        0.8f to KevColors.Night.copy(alpha = 0.8f),
                        1f to Color.Transparent,
                    ),
                ).padding(vertical = 10.dp)
                .semantics { liveRegion = LiveRegionMode.Polite }
                .testTag("bandeau"),
            contentAlignment = Alignment.Center,
        ) {
            Text(text, style = style, textAlign = TextAlign.Center, modifier = Modifier.padding(horizontal = 12.dp))
        }
    }
}

// Composable d'animation : découpé, il perdrait la lecture d'un seul tenant de ses états.
@Suppress("LongMethod")
@Composable
private fun FusionFlash(
    id: FusionId,
    power: Int,
) {
    val reduced = LocalReducedMotion.current
    val flash = remember { Animatable(0f) }
    val title = remember { Animatable(0f) }
    LaunchedEffect(Unit) {
        flash.animateTo(
            0f,
            keyframes {
                durationMillis = FLASH_MS
                (if (reduced) 0.4f else 0.95f) at FLASH_MS * 12 / 100
            },
        )
    }
    LaunchedEffect(Unit) { title.animateTo(1f, tween(TITLE_MS, easing = LinearEasing)) }
    val (a, b) = KevColors.fusion(id)
    val hot = if (id == FusionId.INCENDIE) Color(0xFFFFB340) else a
    Box(
        Modifier
            .fillMaxSize()
            .drawBehind {
                drawRect(
                    Brush.radialGradient(
                        0f to Color.White,
                        0.25f to hot,
                        0.5f to b,
                        0.75f to Color.Transparent,
                        center = Offset(size.width / 2, size.height * 0.35f),
                        radius = size.maxDimension * 0.75f,
                    ),
                    alpha = flash.value,
                    blendMode = BlendMode.Screen,
                )
            },
    )
    BoxWithConstraints(Modifier.fillMaxSize()) {
        Column(
            Modifier
                .fillMaxWidth()
                .offset(y = maxHeight * 0.3f)
                .wrapContentSize(Alignment.TopCenter)
                .graphicsLayer {
                    // keyframes `ftitle` : jaillit de très grand, tient, puis s'élève en s'effaçant.
                    val t = title.value
                    val (s, al, ty) =
                        when {
                            t < 0.25f -> Triple(2.4f - 1.4f * Rebound.transform(t / 0.25f), t / 0.25f, 0f)
                            t < 0.8f -> Triple(1f, 1f, 0f)
                            else -> {
                                val k = (t - 0.8f) / 0.2f
                                Triple(1f + 0.1f * k, 1f - k, -20f * k)
                            }
                        }
                    scaleX = if (reduced) 1f else s
                    scaleY = if (reduced) 1f else s
                    alpha = al
                    translationY = ty * density * WEB
                }.testTag("fusion"),
            horizontalAlignment = Alignment.CenterHorizontally,
        ) {
            Text(
                Resonance.INFO.getValue(id).name,
                style =
                    TextStyle(
                        fontFamily = KevTheme.type.title,
                        fontWeight = FontWeight.Black,
                        fontSize = 46.sp,
                        letterSpacing = 1.5.sp,
                        brush = Brush.verticalGradient(listOf(Color.White, hot, b)),
                        shadow = Shadow(a, blurRadius = 30f),
                    ),
            )
            Text(
                "×$power",
                style =
                    TextStyle(
                        fontFamily = KevTheme.type.title,
                        fontWeight = FontWeight.Black,
                        fontSize = 25.sp,
                        color = Color.White,
                        shadow = Shadow(Color.White, blurRadius = 20f),
                    ),
            )
        }
    }
}

private const val WEB = 400f / 720f
private const val FLOAT_MS = 1100
private const val BANNER_IN_MS = 350
private const val FLASH_MS = 900
private const val TITLE_MS = 950
