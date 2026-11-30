package dev.kevin.kevarcane.ui.run.combat

import androidx.compose.animation.core.Animatable
import androidx.compose.animation.core.CubicBezierEasing
import androidx.compose.animation.core.keyframes
import androidx.compose.animation.core.tween
import androidx.compose.foundation.clickable
import androidx.compose.foundation.gestures.detectDragGestures
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.key
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberUpdatedState
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.TransformOrigin
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.layout.LayoutCoordinates
import androidx.compose.ui.layout.onGloballyPositioned
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.onClick
import androidx.compose.ui.semantics.role
import androidx.compose.ui.semantics.selected
import androidx.compose.ui.zIndex
import dev.kevin.kevarcane.presentation.run.CardModel
import dev.kevin.kevarcane.resources.Res
import dev.kevin.kevarcane.resources.card_a11y
import dev.kevin.kevarcane.resources.card_a11y_unplayable
import dev.kevin.kevarcane.resources.card_off
import dev.kevin.kevarcane.resources.card_selected
import dev.kevin.kevarcane.ui.components.LocalReducedMotion
import dev.kevin.kevarcane.ui.game.CardView
import dev.kevin.kevarcane.ui.theme.wpx
import kotlinx.coroutines.coroutineScope
import kotlinx.coroutines.launch
import org.jetbrains.compose.resources.stringResource
import kotlin.math.abs
import kotlin.math.max
import kotlin.math.min

/** Pose d'une carte de la main, en px de la scène web (720) et en degrés. */
private data class Pose(
    val x: Float,
    val y: Float,
    val rot: Float = 0f,
    val scale: Float = 1f,
    val alpha: Float = 1f,
)

private const val CARD_W = 168f
private const val HAND_H = 290f
private const val ZOOM = 1.55f
private const val ARMED_DY = -150f
private const val DRAG_SCALE = 1.15f
private const val HALF_STAGE = 360f
private val Ease = CubicBezierEasing(0.2f, 0.8f, 0.2f, 1f)

/** L'éventail de la main (`renderHand` du web) : écart, rotation et courbure selon le nombre de cartes. */
private fun fan(
    i: Int,
    n: Int,
): Pose {
    val spread = min(104f, 470f / max(1, n - 1))
    val off = i - (n - 1) / 2f
    val rot = off * min(5f, 26f / max(1, n))
    return Pose(off * spread, abs(off) * abs(off) * 3.2f, rot)
}

private fun zoomed(base: Pose): Pose {
    val limit = HALF_STAGE - CARD_W * ZOOM / 2 - 8
    return Pose(base.x.coerceIn(-limit, limit), -150f, 0f, ZOOM)
}

private val DEAL = Pose(-260f, 160f, -30f, 0.5f, 0f)
private val PLAYED = Pose(0f, -520f, 0f, 0.6f, 0f)

private fun discarded(p: Pose) = Pose(p.x + 320f, p.y + 80f, 30f, 0.4f, 0f)

private class DragState(
    val uid: Int,
    val start: Offset,
) {
    var dx by mutableStateOf(0f)
    var dy by mutableStateOf(0f)
}

/**
 * La main du joueur. Toucher une carte la sélectionne (elle grandit), la toucher encore la joue ;
 * la glisser vers le haut la joue, ou la lâcher sur un ennemi pour le cibler. Les cartes jouées s'envolent,
 * la fin du tour les balaie vers la défausse, les nouvelles arrivent depuis la pioche.
 */
@Suppress("LongMethod", "CyclomaticComplexMethod")
@Composable
fun Hand(
    hand: List<CardModel>,
    selected: Int?,
    busy: Boolean,
    enemies: Int,
    fx: CombatFxState,
    onTap: (Int) -> Unit,
    onPlay: (uid: Int, target: Int?) -> Unit,
    onHover: (Int?) -> Unit,
    modifier: Modifier = Modifier,
) {
    val (slots, leaving) = rememberLeaving(hand) { it.uid }
    val initial = remember { hand.map { it.uid }.toSet() }
    val uids = hand.map { it.uid }
    LaunchedEffect(uids) { fx.handChanged() }
    var drag by remember { mutableStateOf<DragState?>(null) }
    val unit = with(LocalDensity.current) { 1.wpx.toPx() }
    val presentIndex = hand.withIndex().associate { (i, c) -> c.uid to i }
    Box(
        modifier
            .fillMaxWidth()
            .height(HAND_H.wpx)
            .onGloballyPositioned { fx.handCoords = it }
            .testTag("main"),
    ) {
        slots.forEach { slot ->
            key(slot.key) {
                val i = presentIndex[slot.key]
                val base = if (i != null) fan(i, hand.size) else null
                val d = drag?.takeIf { it.uid == slot.key }
                val target =
                    when {
                        base == null -> PLAYED
                        fx.discarding -> discarded(base)
                        d != null -> Pose(base.x + d.dx / unit, base.y + d.dy / unit, 0f, DRAG_SCALE)
                        selected == slot.key && drag == null -> zoomed(base)
                        else -> base
                    }
                val z =
                    when {
                        d != null -> 80f
                        selected == slot.key -> 60f
                        else -> 10f + (i ?: hand.size)
                    }
                HandCard(
                    card = slot.item,
                    target = target,
                    dealt = slot.key !in initial,
                    present = slot.present,
                    snap = d != null,
                    lifted = d != null || selected == slot.key,
                    armed = d != null && d.dy / unit < ARMED_DY,
                    selected = selected == slot.key,
                    unit = unit,
                    nope = fx.nopes[slot.key] ?: 0,
                    modifier = Modifier.align(Alignment.BottomCenter).padding(bottom = 18.wpx).zIndex(z),
                    enabled = !busy && slot.present && !fx.discarding,
                    onTap = { onTap(slot.key) },
                    onDragStart = { coords ->
                        val root = fx.root
                        val c =
                            if (root != null && root.isAttached &&
                                coords.isAttached
                            ) {
                                root.localBoundingBoxOf(coords, false).center
                            } else {
                                Offset.Zero
                            }
                        drag = DragState(slot.key, c)
                    },
                    onDrag = { delta ->
                        val s = drag ?: return@HandCard
                        s.dx += delta.x
                        s.dy += delta.y
                        if (slot.item.needsTarget) onHover(hoverTarget(fx, s, unit))
                    },
                    onDragEnd = {
                        val s = drag
                        drag = null
                        onHover(null)
                        if (s != null) release(slot.item, s, unit, enemies, fx, onPlay)
                    },
                    onGone = { leaving.gone(slot.key) },
                )
            }
        }
    }
}

/** L'ennemi sous la carte glissée (le haut de la carte fait office de viseur). */
private fun hoverTarget(
    fx: CombatFxState,
    s: DragState,
    unit: Float,
): Int? {
    val p = Offset(s.start.x + s.dx, s.start.y + s.dy - CARD_W * 0.5f * unit)
    return fx
        .enemyRects()
        .entries
        .firstOrNull { it.value.contains(p) }
        ?.key
}

private fun release(
    card: CardModel,
    s: DragState,
    unit: Float,
    enemies: Int,
    fx: CombatFxState,
    onPlay: (Int, Int?) -> Unit,
) {
    val armed = s.dy / unit < ARMED_DY
    if (card.needsTarget) {
        val t = hoverTarget(fx, s, unit) ?: if (enemies == 1 && armed) fx.enemyRects().keys.firstOrNull() else null
        if (t != null) onPlay(card.uid, t)
    } else if (armed) {
        onPlay(card.uid, null)
    }
}

// Composable d'animation : découpé, il perdrait la lecture d'un seul tenant de ses états.
@Suppress("LongMethod")
@Composable
private fun HandCard(
    card: CardModel,
    target: Pose,
    dealt: Boolean,
    present: Boolean,
    snap: Boolean,
    lifted: Boolean,
    armed: Boolean,
    selected: Boolean,
    unit: Float,
    nope: Int,
    modifier: Modifier,
    enabled: Boolean,
    onTap: () -> Unit,
    onDragStart: (LayoutCoordinates) -> Unit,
    onDrag: (Offset) -> Unit,
    onDragEnd: () -> Unit,
    onGone: () -> Unit,
) {
    val reduced = LocalReducedMotion.current
    val start = if (dealt && !reduced) DEAL else target
    val x = remember { Animatable(start.x) }
    val y = remember { Animatable(start.y) }
    val rot = remember { Animatable(start.rot) }
    val scale = remember { Animatable(start.scale) }
    val alpha = remember { Animatable(start.alpha) }
    val shake = remember { Animatable(0f) }
    LaunchedEffect(target, snap) {
        val ms =
            when {
                reduced -> 1
                !present -> 350
                dealt && x.value == DEAL.x -> 380
                else -> 180
            }
        if (snap) {
            x.snapTo(target.x)
            y.snapTo(target.y)
            rot.snapTo(target.rot)
            scale.snapTo(target.scale)
            alpha.snapTo(target.alpha)
            return@LaunchedEffect
        }
        coroutineScope {
            launch { x.animateTo(target.x, tween(ms, easing = Ease)) }
            launch { y.animateTo(target.y, tween(ms, easing = Ease)) }
            launch { rot.animateTo(target.rot, tween(ms, easing = Ease)) }
            launch { scale.animateTo(target.scale, tween(ms, easing = Ease)) }
            launch { alpha.animateTo(target.alpha, tween(ms)) }
        }
        if (!present) onGone()
    }
    LaunchedEffect(nope) {
        if (nope == 0) return@LaunchedEffect
        shake.animateTo(
            0f,
            keyframes {
                durationMillis = 350
                -12f at 90
                12f at 260
            },
        )
    }
    var coords by remember { mutableStateOf<LayoutCoordinates?>(null) }
    val tap by rememberUpdatedState(onTap)
    val dragStart by rememberUpdatedState(onDragStart)
    val dragMove by rememberUpdatedState(onDrag)
    val dragEnd by rememberUpdatedState(onDragEnd)
    val description = cardDescription(card, selected)
    Box(
        modifier
            .onGloballyPositioned { coords = it }
            .graphicsLayer {
                translationX = (x.value + shake.value) * unit
                translationY = y.value * unit
                rotationZ = rot.value
                scaleX = scale.value
                scaleY = scale.value
                this.alpha = alpha.value
                transformOrigin = TransformOrigin(0.5f, 1.2f)
            }.then(
                if (enabled) {
                    Modifier
                        .pointerInput(card.uid) {
                            detectDragGestures(
                                onDragStart = { coords?.let(dragStart) },
                                onDragEnd = { dragEnd() },
                                onDragCancel = { dragEnd() },
                                onDrag = { change, amount ->
                                    change.consume()
                                    dragMove(amount)
                                },
                            )
                        }.clickable(remember { MutableInteractionSource() }, indication = null) { tap() }
                } else {
                    Modifier
                },
            ).testTag("carte-${card.uid}")
            .clearAndSetSemantics {
                contentDescription = description
                role = Role.Button
                this.selected = selected
                if (enabled) {
                    onClick {
                        tap()
                        true
                    }
                }
            },
    ) {
        CardView(card, CARD_W.wpx, lifted = lifted || armed)
    }
}

@Composable
private fun cardDescription(
    card: CardModel,
    selected: Boolean,
): String {
    val base =
        if (card.cost == null) {
            stringResource(Res.string.card_a11y_unplayable, card.name, card.text)
        } else {
            stringResource(Res.string.card_a11y, card.name, card.cost, card.text)
        }
    val extra =
        listOfNotNull(
            stringResource(Res.string.card_off).takeIf { !card.playable && card.cost != null },
            stringResource(Res.string.card_selected).takeIf { selected },
        )
    return (listOf(base) + extra).joinToString(", ")
}
